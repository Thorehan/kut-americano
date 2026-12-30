import Phaser from 'phaser';
import { GameMode, PlayerState, ciftOkeyOn, teamOf } from '@kut/core';
import { RENDER_SCALE, UI } from '../layout';
import { fitName, fitText, pressable, txt } from '../ui/text';
import { bakeTexture, bakedImage, panelImage, repaintPanel } from '../ui/bake';
import { ownerSeal } from '../ui/ownerMark';
import { ciftOkeySeal } from '../ui/ciftOkeyRozet';
import { seriIsareti } from '../ui/seriIsareti';
import { siraYerleri } from '../seri';
import { TEAMS, teamBadge } from '../ui/team';
import { icon } from '../ui/icons';
import { botFace } from '../ui/badgeIcons';
import { rackImage } from '../ui/rackArt';
import { faceTexture } from '../ui/yuzCiz';
import { decorative } from '../ui/tokens';
import { KART_ALTI, RUTIN_BALON } from '../ui/masaBildirim';
import { adHarfi } from './koltukAdi';
import { HALKA_R, UST, YAN } from './koltukYer';

const AVATAR_COLORS = [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a];
/** Çift okey rozetinin (r 9,5) kapladığı genişlik. */
const CIFT_W = 22;

/**
 * Rakip oyuncu kartı: avatar, taş sayısı, kural rozeti, ad, puan ve sıra halkası.
 * Yandakiler: üstte avatar ile yanında taş ve AÇTI/AÇMADI, ortada ad (çift okey rozeti altında), altta puan şeridi.
 * Üstteki: avatar, taş ve AÇTI/AÇMADI, ad ve puan soldan sağa.
 */
export class SeatView {
  readonly root: Phaser.GameObjects.Container;
  /** K27: kart zemini tek görüntü (panel() çizimi bir kez dokuya pişirilir). */
  private bg: Phaser.GameObjects.Image;
  /** Kartın dünya konumu (pişmiş görüntüler tuval pikseline bu konuma göre oturur). */
  private at: { x: number; y: number };
  private ring: Phaser.GameObjects.Graphics;
  private ringTween: Phaser.Tweens.Tween;
  private nameT: Phaser.GameObjects.Text;
  private nameMaxW: number;
  private countT: Phaser.GameObjects.Text;
  private badgeBg: Phaser.GameObjects.Graphics;
  private badgeT: Phaser.GameObjects.Text;
  private scoreT: Phaser.GameObjects.Text;
  private thinkT: Phaser.GameObjects.Text;
  /** Olağan durum yazısı ("yan taşı düşünüyor…") ve onun yerinde kısa süre görünen not ("yan taşı almadı"). */
  private thinking = '';
  private not: string | null = null;
  private backs: Phaser.GameObjects.Image[] = [];
  /** K11: arka taşların oturduğu küçük ıstaka şeridi (o oyuncunun ıstakası). */
  private strip: Phaser.GameObjects.Image | null = null;
  private stripId = '';
  private w: number;
  private h: number;
  private last = '';
  private teamTag: Phaser.GameObjects.Container | null = null;
  private ownerMark: Phaser.GameObjects.Graphics | null = null;
  private ciftMark: Phaser.GameObjects.Graphics | null = null;
  /** Online süre halkası (avatarın çevresinde dolar; §26 G3). */
  private clock: Phaser.GameObjects.Graphics;
  private clockEvt: Phaser.Time.TimerEvent | null = null;

  constructor(
    private scene: Phaser.Scene,
    readonly seat: number,
    x: number,
    y: number,
    private vertical: boolean,
  ) {
    const yer = vertical ? YAN : UST;
    this.w = yer.w;
    // K9: dikey kart 146 → 152 (mini ıstaka, AÇMADI rozeti ve puan arası en az 4 px)
    // K9 sonrası: 152 → 154, yalnız alta uzar (merkez 1 px aşağı; üst kenar ve üstten konumlanan her şey yerinde):
    // "p" alt çizgisi turuncu/turkuaz alt kenara 0,7 px'e iniyordu; şimdi rozete ve kenara ≥ 4 px
    this.h = yer.h;
    const { w, h } = this;
    this.root = scene.add.container(x, vertical ? y + 1 : y).setDepth(50);
    this.ring = scene.add.graphics();
    this.ring.lineStyle(4, UI.gold, 1);
    this.ring.strokeRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 18);
    this.ring.setAlpha(0);
    this.ringTween = scene.tweens.add({ targets: this.ring, alpha: { from: 1, to: 0.35 }, duration: 650, yoyo: true, repeat: -1, paused: true });
    this.at = { x: this.root.x, y: this.root.y };
    this.bg = panelImage(scene, -w / 2, -h / 2, w, h, { r: 16 }, this.at);

    const { x: ax, y: ay } = yer.avatar;
    // K27: avatar dairesi renk başına bir kez dokuya pişirilir
    const av = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setScale(1 / RENDER_SCALE);
    this.setAvatar(av, ax, ay, AVATAR_COLORS[seat % 4], false);
    const initial = txt(scene, ax, ay, '', 20, '#fff', 900).setOrigin(0.5);
    this.root.setData('initial', initial);
    // bot yüzü: emoji yerine çizim ikon (§26 G5)
    const face = scene.add.image(ax, ay, icon('botRobot')).setScale(30 / 96).setVisible(false);
    this.root.setData('face', face);
    this.root.setData('av', av);
    this.root.setData('avPos', { x: ax, y: ay });

    // K8 N11: ad alanı (dikey: kart içi; yatay: taş ve durumdan kartın sağına kadar)
    this.nameMaxW = yer.ad.enCok;
    const alt: Phaser.GameObjects.Image[] = [];
    if (vertical) {
      // puan şeridi: kartın alt kenarında, köşeleri kartla aynı
      alt.push(bakedImage(scene, 'koltuk-serit', { x: -w / 2, y: 40, w, h: 38 }, (g) => {
        g.fillStyle(0x06191b, 0.55);
        g.fillRoundedRect(-w / 2 + 3, YAN.serit.y, w - 6, YAN.serit.h, { tl: 0, tr: 0, bl: 13, br: 13 });
      }, this.at));
      this.nameT = txt(scene, 0, YAN.ad.bos, '', 18, '#fff', 900).setOrigin(0.5, 0);
      this.scoreT = txt(scene, YAN.puan.x, YAN.puan.y, '', YAN.puan.boy, UI.goldHex, 900).setOrigin(0.5);
    } else {
      this.nameT = txt(scene, UST.ad.x, UST.ad.y, '', 18, '#fff', 900);
      this.scoreT = txt(scene, UST.puan.x, UST.puan.y, '', UST.puan.boy, UI.goldHex, 900);
    }
    this.countT = txt(scene, yer.sayi.x, yer.sayi.y, '', yer.sayi.boy, UI.cream, 900).setOrigin(0, 0.5);
    for (let i = 0; i < 3; i++) this.backs.push(scene.add.image(yer.sirt.x + i * 5, yer.sirt.y, 'tile-back').setScale(yer.sirt.olcek));
    this.badgeBg = scene.add.graphics();
    this.badgeT = txt(scene, yer.rozet.x, yer.rozet.y, '', 13, '#fff', 900).setOrigin(0.5);
    this.thinkT = txt(scene, 0, h / 2 + 8, '', 14, UI.cream, 800).setOrigin(0.5, 0).setAlign('center').setLineSpacing(-3).setStroke('#06191b', 4);
    this.clock = scene.add.graphics();
    this.root.add([this.ring, this.bg, ...alt, av, this.clock, initial, face, this.nameT, this.countT, ...this.backs, this.badgeBg, this.badgeT, this.scoreT, this.thinkT]);
    scene.events.once('shutdown', () => this.clockEvt?.remove());
  }

  private paintAvatar(color: number) {
    const { x, y } = this.root.getData('avPos') as { x: number; y: number };
    this.setAvatar(this.root.getData('av') as Phaser.GameObjects.Image, x, y, color, true);
  }

  /** K27: avatar dairesi (koyu kenar + renk; parlak: üstte ışık) renk başına bir kez dokuya pişirilir. */
  private setAvatar(av: Phaser.GameObjects.Image, x: number, y: number, color: number, shine: boolean) {
    const b = bakeTexture(this.scene, `avatar-${color.toString(16)}-${shine ? 1 : 0}`, { x: x - 25, y: y - 25, w: 50, h: 50 }, (g) => {
      g.fillStyle(0x06191b, 1);
      g.fillCircle(x, y, 24);
      g.fillStyle(color, 1);
      g.fillCircle(x, y, 21);
      if (shine) {
        g.fillStyle(0xffffff, 0.18);
        g.fillCircle(x, y - 6, 14);
      }
    }, this.at);
    av.setTexture(b.key).setPosition(b.x, b.y);
  }

  /** Arka taşların altına o oyuncunun ıstakası: yeni öğe değil, taşların oturduğu şerit (K11). */
  private paintStrip(rack: string) {
    this.stripId = rack;
    this.strip?.destroy();
    // süre halkasının (avatar + 30) sağından taş sayısının soluna kadar
    const box = this.yer.istaka;
    this.strip = rackImage(this.scene, rack, box.x, box.y, box.w, box.h, [], 4);
    this.root.addAt(this.strip, this.root.getIndex(this.backs[0]));
  }

  private get yer() {
    return this.vertical ? YAN : UST;
  }

  private seriMark: { n: number | undefined; c: Phaser.GameObjects.Container | null } | null = null;

  /** Yan kartta adın altındaki sırayı dizer; sıra doluysa ad yukarıda, boşsa ortada. */
  private siraDiz() {
    if (!this.vertical) return;
    const seri = this.seriMark?.c;
    const cift = this.ciftMark?.visible ? this.ciftMark : null;
    this.nameT.setY(this.hediye || seri || cift ? YAN.ad.dolu : YAN.ad.bos);
    const w = [...(seri ? [seri.getData('w') as number] : []), ...(cift ? [CIFT_W] : [])];
    const x = siraYerleri(w, YAN.sira.ara, this.hediye ? YAN.sira.sinir : undefined);
    seri?.setX(x[0]);
    cift?.setX(x[x.length - 1] + CIFT_W / 2);
  }

  private hediye = false;
  /** Küçük hediye etiketi kartın üstünde (adın altındaki sıranın sağında) duruyor. */
  hediyeVar(v: boolean) {
    if (v === this.hediye) return;
    this.hediye = v;
    this.siraDiz();
  }

  /** Oyuncu kartına dokununca (profil penceresi). */
  onTap(fn: () => void) {
    const z = this.scene.add.zone(0, 0, this.w + 8, this.h + 8).setInteractive({ useHandCursor: true });
    this.root.add(z);
    pressable(z, fn, 16);
  }

  get size() {
    return { w: this.w, h: this.h };
  }

  get anchor() {
    return { x: this.root.x, y: this.root.y };
  }

  /** Panonun altında yazı var mı ("yan taşı düşünüyor…", "bağlantı koptu"). */
  get noted(): boolean {
    return !!this.thinkT.text;
  }

  /** score: gösterilecek puan (el içinde yazılan cezalar dahil, N6); verilmezse p.score. */
  update(p: PlayerState, active: boolean, mode: GameMode, thinking: string, score = p.score) {
    const team = mode === 'team' ? (teamOf(p.seat) === 0 ? 'A' : 'B') : '';
    const rack = p.card?.rack ?? 'rack-ceviz';
    const seriN = p.isBot ? undefined : p.seri;
    const sig = [p.name, p.hand.length, p.opened, score, active, team, thinking, rack, !!p.owner, !!ciftOkeyOn(p.ciftOkey), !!ciftOkeyOn(p.ciftOkeyMor), seriN].join('|');
    if (sig === this.last) return;
    this.last = sig;
    if (rack !== this.stripId) this.paintStrip(rack);

    const look = p.avatar ?? adHarfi(p.name);
    const bot = botFace(look);
    const person = faceTexture(this.scene, look, 21); // K13 profil resmi: dairenin (r 21) içi
    (this.root.getData('initial') as Phaser.GameObjects.Text).setText(bot || person ? '' : look);
    const face = this.root.getData('face') as Phaser.GameObjects.Image;
    face.setVisible(!!bot || !!person);
    if (bot) face.setTexture(icon(bot)).setScale(30 / 96);
    else if (person) face.setTexture(person).setScale(1 / RENDER_SCALE);
    if (p.color !== undefined) this.paintAvatar(p.color);
    fitName(this.nameT, p.name, this.nameMaxW);
    // §64: yapımcı mührü avatarın sol üstünde (yalnız sunucunun yazdığı işaretle)
    if (p.owner && !this.ownerMark) {
      const { x, y } = this.root.getData('avPos') as { x: number; y: number };
      // süre halkasının (r 28) dışında, kartın köşesinde: halkaya binmez (§52)
      this.ownerMark = ownerSeal(this.scene, x - 27, y - 27, 8);
      this.root.add(this.ownerMark);
    }
    this.ownerMark?.setVisible(!!p.owner);
    // haftalık çift okey rozeti: yan kartta adın altındaki sırada, üstteki kartta avatarın sol altında
    const cift = ciftOkeyOn(p.ciftOkey);
    const mor = !!ciftOkeyOn(p.ciftOkeyMor); // Çift Eli'nde kazanılan rozet mor çerçeveli
    if (cift && (!this.ciftMark || this.ciftMark.getData('mor') !== mor)) {
      this.ciftMark?.destroy();
      const { x, y } = this.root.getData('avPos') as { x: number; y: number };
      this.ciftMark = ciftOkeySeal(this.scene, this.vertical ? 0 : x - 20, this.vertical ? YAN.sira.y : y + 11, 9.5, undefined, mor).setData('mor', mor);
      this.root.add(this.ciftMark);
    }
    this.ciftMark?.setVisible(!!cift);
    // galibiyet serisi: yan kartta adın altındaki sırada, üstteki kartta sağ altta (yalnız sunucunun yazdığı sayı)
    if (!this.seriMark || this.seriMark.n !== seriN) {
      this.seriMark?.c?.destroy();
      const c = seriIsareti(this.scene, UST.seri.x, this.vertical ? YAN.sira.y : UST.seri.y, this.yer.seriR, seriN, 'sag');
      if (c) this.root.add(c);
      this.seriMark = { n: seriN, c };
    }
    this.siraDiz();
    this.countT.setText(`${p.hand.length}`);
    // yan kartlarda uzun durum iki satır: tek satırda ekranın kenarından taşıyordu
    this.thinking = thinking;
    this.paintThink();

    const opened = p.opened;
    this.badgeT.setText(opened ? 'AÇTI ✓' : 'AÇMADI');
    // eşlide "Takım B · 1234": "puan" yazılırsa dört haneli puan yan karta sığmıyor
    const seriW = this.vertical || !this.seriMark?.c ? 0 : (this.seriMark.c.getData('w') as number);
    const puanW = seriW ? UST.seri.x - seriW - 4 - UST.puan.x : this.yer.puan.enCok;
    fitText(this.scoreT, team ? `Takım ${team} · ${score}` : `${score} puan`, puanW, this.yer.puan.boy, 13, false);
    // üstteki kartta "99+" seriyle dört haneli puan: puan kesilmesin, takım yalnız harfiyle yazılır
    if (team && this.scoreT.width > puanW) fitText(this.scoreT, `${team} · ${score}`, puanW, this.yer.puan.boy, 13);
    const bw = this.badgeT.width + this.yer.rozet.pay;
    const bx = this.badgeT.x - bw / 2;
    const by = this.badgeT.y - 10;
    this.badgeBg.clear();
    this.badgeBg.fillStyle(0x06191b, 1);
    this.badgeBg.fillRoundedRect(bx - 1.5, by - 1.5, bw + 3, 23, 11.5);
    this.badgeBg.fillStyle(opened ? 0x21a957 : 0x3d5f63, 1);
    this.badgeBg.fillRoundedRect(bx, by, bw, 20, 10);

    if (mode === 'team') {
      repaintPanel(this.bg, -this.w / 2, -this.h / 2, this.w, this.h, { r: 16, stroke: TEAMS[teamOf(p.seat)].color, strokeAlpha: 1 }, this.at);
      // takım rozeti avatarın sağ altında (§26 E2: her yerde aynı renk ve harf)
      if (!this.teamTag) {
        const { x, y } = this.root.getData('avPos') as { x: number; y: number };
        this.teamTag = teamBadge(this.scene, x + this.yer.takim.dx, y + this.yer.takim.dy, teamOf(p.seat), 9, 13, 2);
        this.root.add(this.teamTag);
      }
    }

    if (active) {
      // "Animasyon: az": halka yanıp sönmez, tam parlak durur
      if (decorative()) this.ringTween.resume();
      else this.ringTween.pause();
      this.ring.setAlpha(1);
    } else {
      this.ringTween.pause();
      this.ring.setAlpha(0);
    }
  }

  /**
   * Online süre halkası: `start`tan itibaren `totalMs` içinde avatarın çevresinde saat yönünde dolar;
   * son 10 sn kırmızı. null: gizle. Gerçek saate göre çizilir (animasyon hızından bağımsız).
   */
  /** §66 yerinde uyarı ("Sıranı bekle"): sırası olan oyuncunun koltuğu bir kez nabız atar, ışığı parlar. */
  pulse() {
    const r = this.root;
    if (r.scale !== 1) return; // nabız sürüyor
    this.scene.tweens.add({ targets: r, scale: 1.07, duration: 150, yoyo: true, ease: 'Sine.easeOut', onComplete: () => r.setScale(1) });
    // kutu kökün ortasında (ışık halkasıyla aynı çerçeve, biraz dışında)
    const { w, h } = this;
    const g = this.scene.add.graphics({ x: r.x, y: r.y }).setDepth(r.depth + 1);
    g.lineStyle(4, 0xd8433a, 1);
    g.strokeRoundedRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 20);
    this.scene.tweens.add({ targets: g, alpha: { from: 1, to: 0 }, delay: 300, duration: 300, onComplete: () => g.destroy() });
  }

  setTimer(start: number | null, totalMs = 45_000) {
    this.clockEvt?.remove();
    this.clockEvt = null;
    this.clock.clear();
    if (start === null) return;
    const { x, y } = this.root.getData('avPos') as { x: number; y: number };
    const draw = () => {
      const left = Math.max(0, totalMs - (Date.now() - start));
      const f = 1 - left / totalMs;
      const g = this.clock;
      g.clear();
      g.lineStyle(5, 0x06191b, 0.85);
      g.strokeCircle(x, y, HALKA_R);
      if (f <= 0) return;
      g.lineStyle(4, left <= 10_000 ? 0xff5a4a : UI.gold, 1);
      g.beginPath();
      g.arc(x, y, HALKA_R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, false);
      g.strokePath();
    };
    draw();
    this.clockEvt = this.scene.time.addEvent({ delay: 200, loop: true, callback: draw });
  }

  private paintThink() {
    const t = this.not ?? this.thinking;
    this.thinkT.setText(this.vertical ? t.replace(' · ', '\n') : t);
    // üstteki (yatay) kartta not karta yakın durur: altındaki perlerle arasında en az 4 birim kalsın (KART_ALTI.ustBosluk)
    this.thinkT.setY(this.h / 2 + (this.not !== null && !this.vertical ? KART_ALTI.ustBosluk : 8));
  }

  /**
   * Kartın altında kısa süreli not ("yan taşı aldı / almadı"): durum yazısının yerinde, onunla aynı görünümde.
   * null: not kalkar, durum yazısı (varsa) geri gelir. Süreyi çağıran tutar.
   */
  altNot(text: string | null) {
    this.not = text;
    this.paintThink();
  }

  /** Kısa süreli konuşma balonu (ör. "İSTEDİ!"). */
  /** pick (K9): bugünkü yer verilir; masa oraya per taşı varsa boş bir yer seçer. */
  bubble(text: string, color: number = UI.gold, dark = true, size = 17, pick?: (w: number, def: { x: number; y: number }) => { x: number; y: number }, rutin = false): Phaser.GameObjects.Container {
    const s = this.scene;
    const { x, y } = this.anchor;
    const bx = this.vertical ? x : x;
    // büyük yazılı balon (emoji) kartın üstüne binmesin: yüksekliği kadar dışarı
    const extra = (size - 17) / 2;
    const by = this.vertical ? y - this.h / 2 - 22 - extra : y + this.h / 2 + 22 + extra;
    return showBubble(s, bx, by, text, color, dark, pick && ((w) => pick(w, { x: bx, y: by })), size, rutin);
  }
}

export function showBubble(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  color: number = UI.gold,
  dark = true,
  /** Balonun genişliğini bilerek yer seçer (ör. masadaki taşlara ve etiketlere binmesin). */
  pick?: (w: number) => { x: number; y: number },
  /** Yazı boyu (emoji ifadeleri büyük gösterilir, §54 K9); balon yüksekliği buna göre. */
  size = 17,
  /** Olağan hamle ("Per dizdi", "İşledi"): küçük, koyu, kısa süreli balon; büyüyerek açılmaz, yükselmez. */
  rutin = false,
): Phaser.GameObjects.Container {
  if (rutin) {
    color = RUTIN_BALON.zemin;
    dark = false;
    size = RUTIN_BALON.boy;
  }
  const t = txt(scene, 0, 0, text, size, dark ? '#1b1405' : '#fff', 900).setOrigin(0.5);
  const h = size + 15;
  const w = Math.max(t.width + 30, h + 8);
  if (pick) ({ x, y } = pick(w));
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.3);
  g.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, h / 2);
  g.fillStyle(color, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  const c = scene.add.container(Phaser.Math.Clamp(x, w / 2 + 6, 1280 - w / 2 - 6), y, [g, t]).setDepth(3000).setScale(rutin ? 1 : 0.4).setAlpha(0);
  if (rutin) {
    g.lineStyle(RUTIN_BALON.cerceveKalin, RUTIN_BALON.cerceve, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    scene.tweens.add({ targets: c, alpha: 1, duration: RUTIN_BALON.belirMs });
    // süre saatle sayılır: azaltılmış animasyonda (ara geçişler hızlanır) okuma süresi kısalmaz
    scene.time.delayedCall(RUTIN_BALON.kalMs, () => {
      if (c.active) scene.tweens.add({ targets: c, alpha: 0, duration: RUTIN_BALON.sonMs, onComplete: () => c.destroy() });
    });
    return c;
  }
  scene.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, y: y - 14, alpha: 0, delay: 2600, duration: 450, onComplete: () => c.destroy() });
  return c;
}
