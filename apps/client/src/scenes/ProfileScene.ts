import { balon, sawBalon } from '../balon';
import { balonCiz } from '../ui/balonCiz';
import Phaser from 'phaser';
import { FREE_SET_TIERS, type SeriView } from '@kut/core';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { DUR, HAPTIC, applyMotion, fadeDur, motionReduced } from '../ui/tokens';
import {
  AVATAR_COLORS,
  BADGES,
  badgesDue,
  claimBadges,
  BadgeCard,
  TIER_NAMES,
  TIERED_BADGES,
  badgeCards,
  badgeCount,
  badgeProgress,
  isTierOf,
  tierState,
  DAILY_REWARDS,
  KP,
  THEMES,
  SET_DISCOUNT,
  ThemeSet,
  ThemeItem,
  ThemeKind,
  VIDEO_DAILY_LIMIT,
  nextVideoReward,
  buyTheme,
  dailyAvailable,
  equipTheme,
  grant,
  levelOf,
  magazaSetleri,
  magazaTemalari,
  profile,
  saveProfile,
  buySet,
  ownsTheme,
  setPrice as setPriceOf,
  themeSlot,
  wearSet,
  wornUstaSet,
  videosLeft,
  xpForLevel,
} from '../profile';
import { claimTask, claimableCount, refreshTasks, taskDef } from '../progress';
import { sonGun } from '../gun';
import { sureliSon } from '../net/sureli';
import { haptic, sfx } from '../sfx';
import { createTextures, createThemePreviews } from '../textures';
import { Button } from '../ui/Button';
import { ustaGeri, ustaIpucu } from '../ui/anlatici';
import { requireAccount } from '../ui/login';
import { DavetIzle } from '../ui/davetIzle';
import { DAVET_DERINLIK_EKRAN } from '../view/davetKarti';
import { renamePlayer } from '../ui/rename';
import { fmt, holdBanners, showBadge, showDailyPopup, showGain } from '../ui/rewards';
import { fitText, header, onTap, panel, popIn, popOut, pressable, star8, txt } from '../ui/text';
import { playRewardedVideo } from '../ui/videoAd';
import { netButton, netYok } from '../ui/internetsiz';
import { IconName, icon } from '../ui/icons';
import { BadgeIcon, badgeIcon } from '../ui/badgeIcons';
import { avatar, creamTile, groove, kpPill, sectionTitle, menuBackdrop } from '../ui/hud';
import { canPlayOnline, ciftOkeyMorUntil, ciftOkeyUntil, galibiyetSerisi, isOwnerAccount, onCiftOkey, onGalibiyetSerisi, onOnlineProgress, onlineProgress } from '../account';
import { MASA_SEVIYE } from '../view/masaKilit';
import { ciftOkeyLabel, ciftOkeyPill, ciftOkeySeal } from '../ui/ciftOkeyRozet';
import { ownerPill, ownerPillWidth, ownerSeal } from '../ui/ownerMark';
import { seriIsareti } from '../ui/seriIsareti';
import { seriYazi } from '../seri';
import { showNotice } from '../ui/notice';
import type { TableData, Vitrin } from './MenuScene';
import { infoBadge } from '../ui/handsInfo';
import { setThemePreview } from '../themePreview';
import { backdropIn, backdropOut } from '../ui/backdrop';
import { kpAlCiz, type KpAlSayfa } from '../ui/kpAl';
import { kpAlGorunur } from '../paketler';
import { rackPreview } from '../ui/rackArt';
import { newFace, secilebilirYuzler } from '../ui/yuzler';
import { setGlow, setRibbon, setTiers, themeThumb, ustaSheen } from '../ui/usta';
import { type AlimAni, alimAni } from '../ui/alimAni';
import { harcamaTut } from '../ui/kpFly';
import { PARCA_GEREK, birlestirilebilir, derece, gunKutusuVar, onParca, parcaAcik, parcaView, parcalar } from '../parca';
import { PARCA_OLCEK, dereceEtiketi, esyaBoy, kapaliKutu, yapbozDoku, yapbozSimge } from '../ui/parcaCiz';
import { kuralKartlari } from '../ui/kuralKart';
import { kuralSayilari } from '../view/kurallar';
import { parcaGeri, parcaPencereAcik } from '../ui/parcaGeri';
import { birlestirAni } from '../ui/parcaKutusu';
import { videoYazi, videoYol, videoYolYazi, videoYoluCiz } from '../ui/videoYolu';
import { donusenBildir } from '../ui/parcaWin';

/** Sekme sırası (menü ve diğer ekranlar buna göre açar). */
export const PROFILE_TAB = { profil: 0, gorevler: 1, rozetler: 2, magaza: 3 } as const;

const TABS: { label: string; ic: IconName }[] = [
  { label: 'Profil', ic: 'user' },
  { label: 'Görevler', ic: 'check' },
  { label: 'Rozetler', ic: 'trophy' },
  { label: 'Mağaza', ic: 'shop' },
];


/** Madalyon renkleri: normal rozet safran; kademeliler bronz · gümüş · altın (altın daha parlak). */
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/** §72 A usta parçasının rozeti: kademeli rozet, kademe ve ilerleme. */
function ustaOf(t: ThemeItem) {
  if (!t.usta || !t.requires) return null;
  const [bid, lv] = t.requires.split('_');
  const def = TIERED_BADGES.find((d) => d.id === bid);
  if (!def) return null;
  const tier = Number(lv);
  const goal = def.counts[tier - 1];
  const { value } = tierState(def);
  return { def, tier, tierName: TIER_NAMES[tier - 1], goal, cur: Math.min(value, goal), desc: def.desc(goal) };
}

/** §72 A bir kademeli rozetin açtığı usta parçaları. */
function ustaFor(defId: string): ThemeItem[] {
  return THEMES.filter((t) => t.usta && t.requires?.startsWith(defId + '_'));
}

/** §72 A set parçası: katalog öğesi + sende mi. */
interface SetPiece {
  id: string;
  kind: ThemeKind;
  name: string;
  price: number;
  item: ThemeItem;
  has: boolean;
}

function setPieces(st: ThemeSet): SetPiece[] {
  const p = profile();
  return st.items.map((id) => {
    const t = THEMES.find((x) => x.id === id)!;
    return { id, kind: t.kind, name: t.name, price: t.price, item: t, has: ownsTheme(id, p) };
  });
}

/** §72 B: alınmamış pass parçasının durumu ("Pass · kademe 30"); pass parçası değilse null. */
function passPieceText(q: SetPiece): string | null {
  if (!q.item.pass) return null;
  const tier = Object.entries(FREE_SET_TIERS).find(([, slot]) => slot === q.kind)?.[0];
  return tier ? `Pass · kademe ${tier}` : 'Küt Pass';
}

/** KP seti: kalan parçaların tek tek toplamı ve indirimli set fiyatı (50'ye yuvarlı). */
function setPrice(st: ThemeSet) {
  const pr = setPriceOf(st);
  return { full: pr.full, set: pr.set, left: pr.left.length };
}


const MEDAL: Record<number, { face: number; edge: number; shine: number }> = {
  0: { face: 0xffc845, edge: 0xbd6d06, shine: 0.3 },
  1: { face: 0xd08a4e, edge: 0x7a4317, shine: 0.25 },
  2: { face: 0xe4e9ef, edge: 0x7f8a96, shine: 0.45 },
  3: { face: 0xffd54a, edge: 0xb35f00, shine: 0.55 },
  4: { face: 0x4fe0b8, edge: 0x0d7a5e, shine: 0.5 },
  5: { face: 0xc9a8ff, edge: 0x5b2fa8, shine: 0.6 },
};

const SHOP_KINDS: { kind: ThemeKind; label: string }[] = [
  { kind: 'tile', label: 'Taşlar' },
  { kind: 'felt', label: 'Masa' },
  { kind: 'back', label: 'Taş Arkası' },
  { kind: 'frame', label: 'Çerçeve' },
  { kind: 'rack', label: 'Istaka' },
];

/** Mağazanın alt sekmesi: tema türleri, Setler ve KP Al. */
type ShopKind = ThemeKind | 'set' | 'kpal';

/** K11: Istaka sekmesi ilk görüldüğü günden 7 gün "YENİ" rozeti taşır. */
const RACK_NEW_KEY = 'kut-istaka-yeni';
function rackTabIsNew(): boolean {
  try {
    const now = Date.now();
    const since = Number(localStorage.getItem(RACK_NEW_KEY) ?? '');
    if (!since) {
      localStorage.setItem(RACK_NEW_KEY, String(now));
      return true;
    }
    return now - since < 7 * 24 * 3600_000;
  } catch {
    return false;
  }
}

const DARK = '#123c41';
const SOFT = '#4d6b68';
const BADGES_PER_PAGE = 8;

interface ProfileData {
  tab?: number;
  /** Mağazada açık alt sekme. */
  shopKind?: ShopKind;
  shopPage?: number;
  /** Yeniden başlatma sonrası gösterilecek kısa bildirim (ör. tema açıldı). */
  toast?: string;
  /** K8 N1: açılışta bu görünümün §70 önizlemesi açılır (Küt Pass bilgi kartındaki "Masada Önizle"). */
  preview?: string;
  /** Önizleme kapanınca dönülecek yer: 'pass' = menüde Küt Pass ekranı. */
  back?: 'pass';
}

/** Profil · görevler · rozetler · mağaza. */
/** K33: mağaza şeridinin kaydırmada çıkış / giriş mesafesi (birim). */
const SHOP_SLIDE = 420;

/** Bu kartın ödülü bekleyen rozetleri (seviyeli kartta birden çok seviye olabilir). */
function dueOf(card: BadgeCard, due: readonly string[]): string[] {
  return due.filter((id) => (card.kind === 'tier' ? isTierOf(card.def, id) : id === card.badge.id));
}

export class ProfileScene extends Phaser.Scene {
  private tab = 0;
  private body: Phaser.GameObjects.Container | null = null;
  private kp!: ReturnType<typeof kpPill>;
  private tabBtns: Button[] = [];
  private taskDot!: Phaser.GameObjects.Container;
  /** Rozetler sekmesinde alınmayı bekleyen rozet ödülü sayısı. */
  private badgeDot: Phaser.GameObjects.Container | null = null;
  private sheet: Phaser.GameObjects.Container | null = null;
  /** Alım anı sürüyor (dokunma ve geri tuşu geçer; rozet şeritleri bitmesini bekler). */
  private alim: AlimAni | null = null;
  /** §70 önizleme penceresi (açıkken örnek masa 'table' sahnesinde vitrin olarak çizilir). */
  private pv: { c: Phaser.GameObjects.Container; close: (then?: () => void) => void } | null = null;
  /** K8 N1: önizleme Küt Pass'ten açıldı; kapanınca pass ekranına dönülür. */
  private backToPass = false;
  private profileSub: 'genel' | 'kurallar' | 'gorunum' = 'genel';
  /** Kurallar sekmesinin kaydırması: ekran kendiliğinden yeniden çizilince (sunucu yanıtı) yerinde kalır. */
  private kuralKonum = 0;
  private badgePage = 0;
  private shopKind: ShopKind = 'tile';
  /** KP Al sekmesinde açık paket türü. */
  private kpAlSayfa: KpAlSayfa = 'kp';
  private shopPage = 0;
  /** K33: kaydırmayla sayfa değişti: yeni şerit bu yönden kayarak gelir (0: animasyon yok). */
  private shopEnter = 0;
  /** n42-balon: rozet sayfası için aynısı. */
  private badgeEnter = 0;
  /** Açık rozet ayrıntı penceresi (açıkken kaydırma başlamaz). */
  private badgeInfo: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('profile');
  }

  create(data: ProfileData) {
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_W / 2, GAME_H / 2);
    applyMotion(this); // "Animasyonları azalt" (§26 G6)
    this.cameras.main.fadeIn(fadeDur(200), 7, 29, 21);
    createTextures(this);
    createThemePreviews(this);
    this.alim = null;
    holdBanners(this, () => !!this.alim || parcaPencereAcik(this)); // önceki sahneden kalan rozet şeritleri (§26 C)
    this.time.delayedCall(700, () => donusenBildir(this));
    // parça bilgisi değişti (sunucu yanıtı): açık pencere yoksa mağaza yeniden çizilir
    this.events.once(
      'shutdown',
      onParca(() => {
        donusenBildir(this);
        if (this.body && this.tab === PROFILE_TAB.magaza && !this.sheet && !this.pv && !this.alim && !parcaPencereAcik(this)) this.redraw();
      }),
    );
    refreshTasks();
    menuBackdrop(this);
    this.input.on('pointerdown', () => sfx.unlock());
    this.tab = data?.tab ?? 0;
    this.shopKind = data?.shopKind ?? 'tile';
    if (this.shopKind === 'kpal' && !kpAlGorunur()) this.shopKind = 'tile';
    this.kpAlSayfa = 'kp';
    this.kuralKonum = 0;
    this.body = null;
    this.sheet = null;
    this.pv = null;
    // §70: sahne önizleme açıkken kapanırsa vitrin masası da kapanır, önizlenen görünüm bırakılır
    // haftalık çift okey rozeti sunucunun profil yanıtıyla gelir: değişince profil sekmesi yeniden çizilir
    const offCift = onCiftOkey(() => this.sys.isActive() && this.tab === 0 && this.redraw());
    const offMasa = onOnlineProgress(() => this.sys.isActive() && this.tab === 0 && this.redraw());
    const offSeri = onGalibiyetSerisi(() => this.sys.isActive() && this.tab === 0 && this.redraw());
    this.events.once('shutdown', () => {
      offCift();
      offMasa();
      offSeri();
      if (!this.pv) return;
      this.pv = null;
      this.scene.stop('table');
      setThemePreview(null);
    });
    this.tabBtns = [];
    this.badgeDot = null;
    this.badgePage = this.firstDuePage();
    this.shopPage = data?.shopPage ?? 0;
    this.backToPass = data?.back === 'pass';
    const pvItem = data?.preview ? THEMES.find((t) => t.id === data.preview) : undefined;
    if (pvItem) this.time.delayedCall(60, () => this.sys.isActive() && this.showThemePreview(pvItem));

    // üst çubuk: geri · sekmeler (oluk içinde) · KP
    new Button(this, 48, 44, 56, 56, '', () => this.scene.start('menu'), UI.slate).setIcon(icon('back'), 30);
    const g = this.add.graphics();
    const tw = 168;
    groove(g, GAME_W / 2 - 2 * (tw + 6) - 8 - 60, 12, 4 * (tw + 6) + 16, 64, 24);
    TABS.forEach((t, i) => {
      const b = new Button(this, GAME_W / 2 - 60 + (i - 1.5) * (tw + 6), 44, tw, 52, t.label, () => this.show(i), UI.slate, 19).setIcon(icon(t.ic), 24);
      this.tabBtns.push(b);
    });
    // Görevler sekmesinde alınacak ödül sayısı
    const gx = GAME_W / 2 - 60 + (1 - 1.5) * (tw + 6) + tw / 2 - 8;
    this.taskDot = this.add.container(gx, 20).setDepth(5);
    this.kp = kpPill(this, GAME_W - 226, 44, profile().kp, () => this.show(PROFILE_TAB.magaza), kpAlGorunur() ? () => this.kpAlAc() : undefined);
    this.show(this.tab, false);
    // oda çağrısı kartı (menüdekinin aynısı) ekranın üstünde
    new DavetIzle(this, {
      derinlik: DAVET_DERINLIK_EKRAN,
      katil: (code) => {
        const go = () => this.scene.start('lobby', { join: code });
        if (canPlayOnline()) go();
        else void requireAccount(this).then((ok) => ok && this.sys.isActive() && go());
      },
    });
    if (data?.toast) this.time.delayedCall(250, () => showNotice(this, 'success', data.toast!));
  }

  /** Android geri tuşu: satın alma sayfası açıksa kapanır, yoksa ana menüye döner. */
  onBack(): boolean {
    if (this.alim) {
      this.alim.gec();
      return true;
    }
    if (parcaGeri(this)) return true;
    if (ustaGeri(this)) return true;
    if (this.pv) this.pv.close();
    else if (this.sheet) {
      this.sheet.destroy();
      this.sheet = null;
    } else this.scene.start('menu');
    return true;
  }

  /** Rozetler, ödülü bekleyen ilk rozetin sayfasında açılır (yoksa ilk sayfa). */
  private firstDuePage(): number {
    const due = badgesDue();
    return Math.floor(Math.max(0, badgeCards().findIndex((k) => dueOf(k, due).length > 0)) / BADGES_PER_PAGE);
  }

  private refreshTaskDot() {
    this.badgeDot?.destroy();
    const rb = this.tabBtns[PROFILE_TAB.rozetler];
    this.badgeDot = balonCiz(this, rb.x + rb.width / 2 - 8, 20, badgesDue().length);
    this.taskDot.removeAll(true);
    const n = claimableCount();
    if (!n) return;
    const dot = balonCiz(this, 0, 0, n); // öbür bildirim noktalarıyla aynı çizim (CILA.nokta)
    if (dot) this.taskDot.add(dot);
  }

  private show(i: number, animate = true) {
    if (animate && i === this.tab && this.body) return;
    const dir = i >= this.tab ? 1 : -1;
    if (animate && i === PROFILE_TAB.rozetler) this.badgePage = this.firstDuePage();
    this.tab = i;
    this.tabBtns.forEach((b, j) => b.setSelected(j === i, UI.slate));
    this.body?.destroy();
    this.body = this.add.container(0, 0);
    this.kp.set(profile().kp);
    this.refreshTaskDot();
    if (i === PROFILE_TAB.profil) this.renderProfile(this.body);
    else if (i === PROFILE_TAB.gorevler) this.renderTasks(this.body);
    else if (i === PROFILE_TAB.rozetler) this.renderBadges(this.body);
    else this.renderShop(this.body);
    ustaIpucu(this, (['profil', 'gorevler', 'rozetler', 'magaza'] as const)[i], { gecerli: () => this.tab === i && !this.pv && !this.sheet && !this.badgeInfo });
    // "yeni" noktası görülünce söner (N8)
    if (i === PROFILE_TAB.gorevler) sawBalon('gorevler');
    else if (i === PROFILE_TAB.rozetler) sawBalon('rozetler');
    else if (i === PROFILE_TAB.magaza && this.shopKind !== 'set' && this.shopKind !== 'kpal') sawBalon(this.shopKind);
    if (animate) {
      this.body.setAlpha(0).setX(24 * dir);
      this.tweens.add({ targets: this.body, alpha: 1, x: 0, duration: 180, ease: 'Cubic.easeOut' });
    }
  }

  /** KP sayacındaki "+": mağazanın KP Al sekmesi (mağaza zaten açıksa yalnız alt sekme değişir). */
  private kpAlAc() {
    this.shopKind = 'kpal';
    this.kpAlSayfa = 'kp';
    if (this.tab === PROFILE_TAB.magaza) this.redraw();
    else this.show(PROFILE_TAB.magaza);
  }

  /** Aynı sekmeyi yeniden çizer (alt sekme değişimi, ödül alma). */
  private redraw() {
    const t = this.tab;
    this.tab = -1;
    this.show(t, false);
  }

  /** Koyu oluk içinde alt sekmeler (segmentli seçici). */
  private subTabs<T extends string>(c: Phaser.GameObjects.Container, cx: number, y: number, items: { key: T; label: string; yeni?: boolean }[], cur: T, onPick: (k: T) => void, bw = 150) {
    const g = this.add.graphics();
    const w = items.length * (bw + 6) + 14;
    groove(g, cx - w / 2, y - 30, w, 60, 22);
    c.add(g);
    items.forEach((it, i) => {
      const b = new Button(this, cx - w / 2 + 7 + bw / 2 + i * (bw + 6) + 3, y, bw, 46, it.label, () => onPick(it.key), UI.slate, 17);
      b.setSelected(it.key === cur, UI.slate);
      c.add(b);
      // görülmemiş yeni içerik (N8); açık sekmenin noktası söner
      const dot = it.yeni && it.key !== cur ? balonCiz(this, b.x + bw / 2 - 6, y - 19, 'nokta') : null;
      if (dot) c.add(dot);
    });
  }

  // ---------------------------------------------------------------- profil

  private renderProfile(c: Phaser.GameObjects.Container) {
    const p = profile();
    const lvl = levelOf(p.xp);

    // oyuncu kartı: büyük krem taş
    const card = this.add.graphics();
    creamTile(card, 40, 98, 400, 592, 28, 10);
    c.add(card);
    const cx = 240;
    // §72 A set ışıltısı: beşi takılı usta seti (yalnız kendi cihazında)
    const glowSet = wornUstaSet();
    // dış kenar 96 + 14 + 3 = 113: kartın üst kenarına (y 98) taşmaz
    if (glowSet) c.add(setGlow(this, glowSet, cx, 212, 96, 14));
    const av = this.add.graphics();
    c.add(av);
    c.add(avatar(this, av, cx, 212, 70, p.color, p.avatar, p.frame));
    // seviye yıldızı
    const lv = this.add.graphics();
    lv.fillStyle(0x06191b, 1);
    star8(lv, cx + 60, 268, 30, 0.72);
    lv.fillStyle(0xbd6d06, 1);
    star8(lv, cx + 60, 270, 27, 0.72);
    lv.fillStyle(UI.gold, 1);
    star8(lv, cx + 60, 267, 27, 0.72);
    c.add(lv);
    c.add(txt(this, cx + 60, 267, String(lvl), 20, '#5a3300', 900).setOrigin(0.5));

    const name = txt(this, cx, 334, p.name, 30, DARK, 900).setOrigin(0.5);
    // §60: ad kalem düğmesinin altına girmez (kalem en sağda x 387'den başlar): önce küçülür, sonra "…"
    fitText(name, p.name, 282, 30, 22);
    c.add(name);
    // §64: yapımcı (sunucu doğruladıysa) — avatarda taç mührü, isim altında altın hap
    const owner = isOwnerAccount();
    if (owner) c.add(ownerSeal(this, cx - 52, 160, 15, true));
    const seriHap = seriIsareti(this, cx + 38, 156, 17, galibiyetSerisi()?.simdi, 'sol'); // galibiyet serisi: avatarın sağ üstü
    if (seriHap) c.add(seriHap);
    const cift = ciftOkeyUntil();
    if (cift) c.add(ciftOkeySeal(this, cx - 58, 266, 22, cift, !!ciftOkeyMorUntil())); // haftalık çift okey rozeti: avatarın sol altı
    // test oyuncusu ve yapımcı etiketleri isim altında yan yana, ortalı (dokununca açıklama). Yapımcı hapı
    // varsa satır kalem düğmesinin altından taşmasın diye 10 px, alttaki seviye bloğu 18 px aşağı iner.
    const ow = owner ? ownerPillWidth(this, 24, 13) : 0;
    const pillY = owner ? 374 : 364;
    const dy = owner ? 18 : 0;
    let px = cx - ((p.tester ? 150 : 0) + (p.tester && owner ? 8 : 0) + ow) / 2;
    if (p.tester) {
      const tg = this.add.graphics();
      tg.fillStyle(0x8a55ec, 1);
      tg.fillRoundedRect(px, pillY - 12, 150, 24, 12);
      c.add(tg);
      c.add(txt(this, px + 75, pillY, '★ TEST OYUNCUSU', 13, '#ffffff', 900).setOrigin(0.5));
      const z = this.add.zone(px + 75, pillY, 150, 24).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => showNotice(this, 'info', 'Test oyuncusu: maçtan çıkış gibi cezalar uygulanmaz'));
      c.add(z);
      px += 158;
    }
    if (owner) c.add(ownerPill(this, px, pillY, 24, 13));
    c.add(
      new Button(this, Math.min(410, cx + name.width / 2 + 34), 334, 46, 46, '', async () => {
        if (await renamePlayer(this, { x: cx, y: 290 })) this.redraw();
      }, UI.amber).setIcon(icon('edit'), 22),
    );

    const need = xpForLevel(lvl + 1) - xpForLevel(lvl);
    const have = p.xp - xpForLevel(lvl);
    c.add(txt(this, 72, 388 + dy, `Seviye ${lvl}`, 22, DARK, 900).setOrigin(0, 0.5));
    c.add(txt(this, 408, 388 + dy, `${have} / ${need} XP`, 17, SOFT, 900).setOrigin(1, 0.5));
    const xb = this.add.graphics();
    xb.fillStyle(0x06191b, 0.9);
    xb.fillRoundedRect(70, 408 + dy, 340, 22, 11);
    xb.fillStyle(0x21a957, 1);
    xb.fillRoundedRect(73, 411 + dy, Math.max(14, (334 * have) / need), 16, 8);
    xb.fillStyle(0xffffff, 0.35);
    xb.fillRoundedRect(76, 413 + dy, Math.max(8, (328 * have) / need), 5, 3);
    c.add(xb);
    c.add(txt(this, cx, 446 + dy, `Sonraki seviyede +${fmt(100 * (lvl + 1))} ${KP}`, 16, SOFT, 800).setOrigin(0.5, 0));
    // §72 A set şeridi: seviye bloğu ile not kutusu arasındaki boşlukta, ortalı (ad satırı hap/kalemle dolu)
    // çift okey süre hapı da aynı boşlukta: ikisi varsa yan yana, ortalı
    const rb = glowSet ? setRibbon(this, glowSet, 0, 493 + dy / 2, 14) : null;
    const hap = cift ? ciftOkeyPill(this, 0, 493 + dy / 2, ciftOkeyLabel(cift), cift) : null;
    const rw = rb ? (rb.getData('w') as number) : 0;
    const hw = hap ? (hap.getData('width') as number) : 0;
    let rx = cx - (rw + hw + (rb && hap ? 8 : 0)) / 2;
    if (rb) {
      rb.setX(rx);
      c.add(rb);
      rx += rw + 8;
    }
    if (hap) c.add(hap.setX(rx));

    // masa seviyesi (online masaları açar): seviye bloğunun altındaki boşlukta; orası doluysa not kutusu biraz kısalır
    const masa = onlineProgress();
    const dolu = !!masa && (!!rb || !!hap || dy > 0);
    if (masa) {
      const my = dolu ? 535 : 495;
      const h = dolu ? 30 : 34;
      const mg = this.add.graphics();
      mg.fillStyle(0x123c41, 0.1);
      mg.fillRoundedRect(70, my - h / 2, 340, h, h / 2);
      c.add(mg);
      c.add(this.add.image(90, my, icon('globe')).setDisplaySize(20, 20).setTint(0x1c6f8c));
      c.add(txt(this, 106, my, `${MASA_SEVIYE} ${masa.level}`, 17, DARK, 900).setOrigin(0, 0.5));
      c.add(txt(this, 396, my, 'masaları açar', 14, SOFT, 800).setOrigin(1, 0.5));
    }
    const ny = dolu ? 556 : 520;
    const nh = dolu ? 110 : 136;
    const note = this.add.graphics();
    note.fillStyle(0x123c41, 0.08);
    note.fillRoundedRect(64, ny, 352, nh, 16);
    c.add(note);
    c.add(
      txt(this, cx, ny + nh / 2, 'Profil resmin, rengin ve çerçeven online odalarda diğer oyunculara da görünür.', dolu ? 14 : 16, SOFT, 800, {
        align: 'center',
        wordWrap: { width: 320 },
      }).setOrigin(0.5),
    );

    // sağ taraf: Genel · Kurallar · Görünüm
    const sp = this.add.graphics();
    panel(sp, 470, 98, 770, 592, 22, UI.panel, 0.9, UI.stroke, 1);
    c.add(sp);
    this.subTabs(
      c,
      855,
      146, // N41: sekmeler pencere üst kenarından 24 px
      [
        { key: 'genel', label: 'Genel' },
        { key: 'kurallar', label: 'Kurallar' },
        { key: 'gorunum', label: 'Görünüm' },
      ],
      this.profileSub,
      (k) => {
        this.profileSub = k;
        this.kuralKonum = 0;
        this.redraw();
      },
    );
    if (this.profileSub === 'genel') this.renderGeneral(c);
    else if (this.profileSub === 'kurallar') this.renderRuleStats(c);
    else this.renderLooks(c);
  }

  private renderGeneral(c: Phaser.GameObjects.Container) {
    const s = profile().stats;
    const rate = s.gamesPlayed ? Math.round((100 * s.gamesWon) / s.gamesPlayed) : 0;
    const stats: [string, string][] = [
      [`${s.gamesPlayed}`, 'Oyun'],
      [`${s.gamesWon}`, `Birincilik · %${rate}`],
      [`${s.roundsWon}/${s.roundsPlayed}`, 'Bitirilen el'],
      [s.bestScore === null ? '—' : `${s.bestScore}`, 'En iyi skor'],
      [`${s.okeyFinishes}`, 'Okeyle bitiş'],
      [`${s.ciftOkeyFinishes}`, 'Çift okey'],
      [`${s.jokersTaken}`, 'Alınan okey'],
      [`${s.islekPenalties}`, 'İşlek cezası'],
      [`${s.eldenBitmeWins}`, 'Elden bitme'],
      [`${s.ciftEliWins}`, 'Çift Eli'],
      [`${s.onlineGames}`, 'Online oyun'],
      [`${s.tasksDone}`, 'Görev'],
    ];
    const tg = this.add.graphics();
    c.add(tg);
    // galibiyet serisi şeridi: sunucu sayıyı bildirdiyse (0 da yazılır); kutular o zaman biraz alçalır
    const seri = galibiyetSerisi();
    if (seri) this.seriSeridi(c, tg, seri);
    const o = seri ? { y0: 276, adim: 132, h: 112, v: 42, k: 81 } : { y0: 196, adim: 160, h: 138, v: 54, k: 100 };
    stats.forEach(([v, k], i) => {
      const x = 490 + (i % 4) * 184;
      const y = o.y0 + Math.floor(i / 4) * o.adim;
      creamTile(tg, x, y, 168, o.h, 18, 8);
      c.add(fitText(txt(this, x + 84, y + o.v, '', 34, DARK, 900).setOrigin(0.5), v, 144, 34, 16, false));
      c.add(txt(this, x + 84, y + o.k, k, 16, SOFT, 900).setOrigin(0.5));
    });
  }

  /** "Galibiyet serisi | En yüksek seri": alev, simge resimde görünürken renkli. */
  private seriSeridi(c: Phaser.GameObjects.Container, g: Phaser.GameObjects.Graphics, s: SeriView) {
    const y = 224;
    creamTile(g, 490, 196, 720, 62, 18, 6);
    g.fillStyle(0x123c41, 0.18).fillRect(859, y - 16, 2, 32);
    c.add(this.add.image(524, y, icon('flame')).setDisplaySize(34, 34).setTint(seriYazi(s.simdi) ? 0xd9622a : 0xa9a08c));
    for (const [ad, n, x0, x1] of [['Galibiyet serisi', s.simdi, 550, 836], ['En yüksek seri', s.en, 884, 1186]] as const) {
      const t = txt(this, x0, y, ad, 18, SOFT, 900).setOrigin(0, 0.5);
      c.add([t, fitText(txt(this, x1, y, '', 30, DARK, 900).setOrigin(1, 0.5), `${n}`, x1 - x0 - t.width - 12, 30, 16, false)]);
    }
  }

  /** Kural bazında istatistik: her kuralda oynanan, açılan, bitirilen el (kayan kartlar). */
  private renderRuleStats(c: Phaser.GameObjects.Container) {
    kuralKartlari(this, c, kuralSayilari(profile().stats.perContract), this.kuralKonum, (k) => (this.kuralKonum = k));
  }

  private renderLooks(c: Phaser.GameObjects.Container) {
    const p = profile();
    c.add(sectionTitle(this, 494, 200, 'PROFİL RESMİ'));
    // K13: 8 karakter, oyuncunun kendi renginde (eski resmi duruyorsa karşılığı seçili görünür)
    // Pass'te kazanılan resim varsa aynı alanda altı sütun; yoksa dört
    const yuzler = secilebilirYuzler(p.ownedThemes);
    const sut = yuzler.length > 8 ? 6 : 4;
    const adim = 688 / sut;
    const hw = adim / 2 - 8;
    yuzler.forEach((a, i) => {
      const x = 491 + adim * ((i % sut) + 0.5);
      const y = 264 + Math.floor(i / sut) * 94;
      const sel = a === newFace(p.avatar);
      const bg = this.add.graphics();
      bg.fillStyle(0x06191b, 1);
      bg.fillRoundedRect(x - hw, y - 42, 2 * hw, 84, 18);
      bg.fillStyle(sel ? UI.gold : 0x1c5158, 1);
      bg.fillRoundedRect(x - hw + 3, y - 39, 2 * hw - 6, 78, 16);
      if (sel) {
        bg.fillStyle(0xffffff, 0.35);
        bg.fillRoundedRect(x - hw + 9, y - 35, 2 * hw - 18, 12, 6);
      }
      c.add(bg);
      const disc = this.add.graphics();
      c.add([disc, avatar(this, disc, x, y, 32, p.color, a)]);
      c.add(
        this.add
          .zone(x, y, adim - 8, 90)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => {
            if (sel) return;
            p.avatar = a;
            saveProfile();
            sfx.select();
            this.redraw();
          }),
      );
    });
    c.add(sectionTitle(this, 494, 452, 'RENK'));
    AVATAR_COLORS.forEach((col, i) => {
      const x = 534 + i * 86;
      const y = 506;
      const sel = col === p.color;
      const g2 = this.add.graphics();
      g2.fillStyle(0x06191b, 1);
      g2.fillCircle(x, y, sel ? 30 : 26);
      if (sel) {
        g2.fillStyle(0xffffff, 1);
        g2.fillCircle(x, y, 28);
      }
      g2.fillStyle(col, 1);
      g2.fillCircle(x, y, 23);
      g2.fillStyle(0xffffff, 0.25);
      g2.fillCircle(x, y - 7, 13);
      c.add(g2);
      if (sel) c.add(this.add.image(x, y, icon('check')).setScale(0.3));
      c.add(
        this.add
          .zone(x, y, 64, 64)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => {
            if (sel) return;
            p.color = col;
            saveProfile();
            sfx.select();
            this.redraw();
          }),
      );
    });
    c.add(txt(this, 855, 600, 'Çerçeve, taş arkası ve ıstaka desenleri Mağaza\'da.', 16, UI.muted, 800).setOrigin(0.5));
    c.add(
      new Button(this, 855, 646, 240, 50, 'Mağazaya git', () => {
        this.shopKind = 'frame';
        this.show(PROFILE_TAB.magaza);
      }, 0x5b3f8f, 18).setIcon(icon('shop'), 24),
    );
  }

  // ---------------------------------------------------------------- görevler

  private renderTasks(c: Phaser.GameObjects.Container) {
    const p = profile();
    // sol: günlük + haftalık görevler
    const endOfDay = new Date();
    endOfDay.setHours(24, 0, 0, 0);
    const hrs = Math.max(1, Math.ceil((endOfDay.getTime() - Date.now()) / 3_600_000));
    const dow = (new Date().getDay() + 6) % 7;
    c.add(sectionTitle(this, 46, 112, 'GÜNLÜK GÖREVLER'));
    c.add(txt(this, 820, 112, `${hrs} saat sonra yenilenir`, 15, UI.muted, 800).setOrigin(1, 0.5));
    p.tasks.daily.forEach((t, i) => this.taskRow(c, t.id, 40, 134 + i * 86));
    c.add(sectionTitle(this, 46, 408, 'HAFTALIK GÖREVLER'));
    c.add(txt(this, 820, 408, `${7 - dow} gün sonra yenilenir`, 15, UI.muted, 800).setOrigin(1, 0.5));
    p.tasks.weekly.forEach((t, i) => this.taskRow(c, t.id, 40, 430 + i * 86));

    // sağ: 7 günlük giriş takvimi + ödüllü video
    const g = this.add.graphics();
    panel(g, 846, 98, 394, 300, 22, UI.panel, 0.9, UI.gold, 0.8);
    panel(g, 846, 416, 394, 274, 22, UI.panel, 0.9, UI.stroke, 1);
    c.add(g);
    c.add(sectionTitle(this, 868, 128, '7 GÜNLÜK GİRİŞ'));
    const d = dailyAvailable();
    const streakDay = d ? d.day : ((p.daily.streak - 1) % DAILY_REWARDS.length) + 1;
    DAILY_REWARDS.forEach((amt, i) => {
      const x = 878 + (i % 4) * 88;
      // §60: satırlar 8+6 px sıkıştı; "Al" düğmesi 7. gün kutusunun altına iner (eskiden "500"ün üstüne biniyordu)
      const y = 154 + Math.floor(i / 4) * 86; // N41: 4 px yukarı, "Al" alt kenara 24 px kalsın
      const past = i + 1 < streakDay || (!d && i + 1 === streakDay);
      const now = !!d && i + 1 === streakDay;
      // K15: 7. gün kutusu sağındaki boş yere genişler, jetonun yanında kapalı parça kutusu durur
      const kutulu = i === DAILY_REWARDS.length - 1 && gunKutusuVar(DAILY_REWARDS.length - streakDay);
      const gen = kutulu ? 164 : 76;
      const bg = this.add.graphics();
      bg.fillStyle(0x06191b, 1);
      bg.fillRoundedRect(x - 2, y - 2, gen + 4, 84, 14);
      bg.fillStyle(now ? UI.gold : past ? 0x21a957 : 0x184a50, 1);
      bg.fillRoundedRect(x, y, gen, 80, 12);
      c.add(bg);
      if (kutulu) c.add([kapaliKutu(this, x + 116, y + 34, 76), txt(this, x + 116, y + 68, 'kutu', 14, now ? '#5a3300' : '#fff', 900).setOrigin(0.5)]);
      c.add(txt(this, x + 38, y + 16, `${i + 1}. gün`, 13, now ? '#5a3300' : UI.muted, 900).setOrigin(0.5));
      if (past) c.add(this.add.image(x + 38, y + 44, icon('check')).setScale(0.32));
      else c.add(this.add.image(x + 38, y + 44, 'coin').setScale(0.42));
      c.add(txt(this, x + 38, y + 68, fmt(amt), 14, now ? '#5a3300' : '#fff', 900).setOrigin(0.5));
    });
    const db = new Button(this, 1145, 350, 140, 48, d ? 'Al' : 'Yarın', () => showDailyPopup(this, () => this.redraw()), UI.amber, 19).setIcon(icon('gift'), 24);
    db.setEnabled(!!d);
    c.add(db);
    c.add(txt(this, 872, 350, `Seri: ${p.daily.streak} gün`, 17, UI.cream, 900).setOrigin(0, 0.5));

    c.add(sectionTitle(this, 868, 446, 'ÖDÜLLÜ VİDEO'));
    const left = videosLeft();
    const yol = videoYol();
    if (yol) {
      videoYoluCiz(this, c, 1043, 492, yol, { ara: 68, jeton: 38, kutu: 72, yazili: true, dokun: { w: 96, h: 96, dy: 8 }, derinlik: 2600 });
      c.add(fitText(txt(this, 1043, 567, '', 16, UI.cream, 800).setOrigin(0.5), videoYolYazi(yol), 350, 16, 13));
    } else c.add(
      txt(
        this,
        1043,
        520,
        left > 0 ? `Sıradaki video +${nextVideoReward()} ${KP}\nHer video biraz daha fazla · kalan ${left}/${VIDEO_DAILY_LIMIT}` : 'Bugünkü video ödülleri bitti\nYarın yenilenir',
        17,
        UI.cream,
        800,
        { align: 'center', lineSpacing: 6 },
      ).setOrigin(0.5),
    );
    const vb = new Button(this, 1043, 620, 260, 62, left > 0 ? videoYazi(`İzle · +${nextVideoReward()}`) : 'Yarın', async () => {
      if (netYok(this)) return;
      const amount = nextVideoReward();
      if (amount <= 0) return;
      const ok = await playRewardedVideo(this, `+${amount} ${KP}`);
      if (ok) showGain(this, grant(amount));
      this.redraw();
    }, UI.green, 20).setIcon(icon('video'), 28);
    vb.setEnabled(left > 0);
    if (left > 0) netButton(vb, () => vb.setColor(UI.green));
    c.add(vb);
  }

  private taskRow(c: Phaser.GameObjects.Container, id: string, x: number, y: number) {
    const p = profile();
    const t = [...p.tasks.daily, ...p.tasks.weekly].find((q) => q.id === id);
    const d = taskDef(id);
    if (!t || !d) return;
    const w = 780;
    const h = 74;
    const done = t.progress >= d.target;
    const g = this.add.graphics();
    panel(g, x, y, w, h, 18, t.claimed ? 0x0d2c30 : UI.panel, 0.9, done && !t.claimed ? UI.gold : UI.stroke, done && !t.claimed ? 1 : 0.5);
    // ikon
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x + 40, y + h / 2, 24);
    g.fillStyle(d.weekly ? 0x8a55ec : 0x2384e0, 1);
    g.fillCircle(x + 40, y + h / 2, 21);
    // ilerleme çubuğu
    const bx = x + 80;
    const bw = 380;
    g.fillStyle(0x06191b, 0.9);
    g.fillRoundedRect(bx, y + 44, bw, 16, 8);
    g.fillStyle(done ? 0x21a957 : UI.gold, 1);
    if (t.progress) g.fillRoundedRect(bx + 2, y + 46, Math.max(12, (bw - 4) * Math.min(1, t.progress / d.target)), 12, 6);
    c.add(g);
    c.add(this.add.image(x + 40, y + h / 2, icon(d.weekly ? 'star' : 'check')).setScale(0.3));
    c.add(txt(this, bx, y + 22, d.text, 19, t.claimed ? UI.muted : '#ffffff', 900).setOrigin(0, 0.5));
    c.add(txt(this, bx + bw + 12, y + 52, `${t.progress}/${d.target}`, 15, UI.muted, 900).setOrigin(0, 0.5));
    // ödül
    c.add(this.add.image(x + 560, y + h / 2, 'coin').setScale(0.42));
    c.add(txt(this, x + 580, y + h / 2, `+${fmt(d.reward)}`, 18, UI.goldHex, 900).setOrigin(0, 0.5));
    if (t.claimed) {
      c.add(txt(this, x + w - 80, y + h / 2, 'Alındı ✓', 17, UI.greenHex, 900).setOrigin(0.5));
    } else {
      const b = new Button(this, x + w - 80, y + h / 2, 120, 48, done ? 'Al' : 'Devam', () => {
        const r = claimTask(id);
        if (!r) return;
        sfx.win();
        haptic(HAPTIC.medium);
        showGain(this, r.gain);
        r.badges.forEach((bd, i) => this.time.delayedCall(1200 + i * 2600, () => showBadge(this, bd)));
        this.redraw();
      }, done ? UI.green : UI.slate, 18);
      b.setEnabled(done);
      if (done) b.setShine('odul');
      c.add(b);
    }
  }

  // ---------------------------------------------------------------- rozetler

  private renderBadges(c: Phaser.GameObjects.Container) {
    const p = profile();
    const got = badgeCount(p);
    const cards = badgeCards();
    const pages = Math.ceil(cards.length / BADGES_PER_PAGE);
    this.badgePage = Math.min(this.badgePage, pages - 1);
    // ödülü bekleyen rozetler: kartında "Ödülü al", sayfasının noktası kırmızı
    const due = badgesDue(p);
    // ilerleme
    const pg = this.add.graphics();
    groove(pg, GAME_W / 2 - 250, 104, 500, 30, 15, 0.85);
    pg.fillStyle(UI.gold, 1);
    if (got) pg.fillRoundedRect(GAME_W / 2 - 246, 108, Math.max(22, (492 * got) / BADGES.length), 22, 11);
    c.add(pg);
    c.add(txt(this, GAME_W / 2, 119, `${got} / ${BADGES.length} rozet · seviyeler dahil`, 17, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4));
    if (!got) {
      c.add(txt(this, GAME_W / 2 - 270, 119, 'Henüz rozetin yok', 17, UI.cream, 900).setOrigin(1, 0.5));
      c.add(
        new Button(this, GAME_W / 2 + 360, 119, 200, 46, 'Öğreticiyle başla', () => this.scene.start('table', { mode: 'solo', tutorial: true } satisfies TableData), UI.amber, 16).setIcon(
          icon('cap'),
          24,
        ),
      );
    }

    const list = cards.slice(this.badgePage * BADGES_PER_PAGE, (this.badgePage + 1) * BADGES_PER_PAGE);
    // n42-balon (K33 yöntemi): kartlar kendi kabında; parmakla yana kaydırılınca birlikte kayar
    const outer = c;
    c = this.add.container(0, 0);
    outer.add(c);
    const strip = c;
    if (this.badgeEnter) {
      strip.setX(this.badgeEnter * SHOP_SLIDE).setAlpha(0);
      this.tweens.add({ targets: strip, x: 0, alpha: 1, duration: 200, ease: 'Cubic.easeOut' });
      this.badgeEnter = 0;
    }
    list.forEach((card, i) => {
      const w = 272;
      const h = 236;
      const x = 52 + (i % 4) * (w + 22);
      const y = 150 + Math.floor(i / 4) * (h + 14);
      const view = this.badgeView(card);
      const earned = view.tier > 0 || view.earned;
      const g = this.add.graphics();
      panel(g, x, y, w, h, 22, earned ? 0x123c41 : UI.panel, earned ? 0.95 : 0.75, earned ? UI.gold : 0x2c5a5f, 1);
      const mx = x + w / 2;
      const my = y + 70;
      this.drawMedal(g, mx, my, earned ? view.tier || 0 : -1);
      c.add(g);
      // gümüşte beyaz ikon okunmuyor: koyu boyanır (okey taşı kendi renginde)
      c.add(badgeIcon(this, mx, my, view.icon, 48, { alpha: earned ? 1 : 0.35, tint: earned && view.tier === 2 ? 0x55606c : undefined }));
      if (card.kind === 'tier') {
        // kademe şeridi: I · II · III — kazanılanlar renkli, sonrakiler sönük (devamı olduğu görünsün)
        const rg = this.add.graphics();
        const levels = card.def.counts.length;
        const mid = (levels + 1) / 2;
        const lv = Array.from({ length: levels }, (_, i) => i + 1);
        const ustaTiers = new Set(ustaFor(card.def.id).map((u) => Number(u.requires!.split('_')[1])));
        lv.forEach((t) => {
          const px = mx + (t - mid) * 30;
          rg.fillStyle(0x06191b, 1);
          rg.fillRoundedRect(px - 14, y + 110, 28, 20, 10);
          // §72: bu seviye bir usta parçası açar (açık altın kenar)
          if (ustaTiers.has(t)) {
            rg.lineStyle(2, 0xfff1b0, 1);
            rg.strokeRoundedRect(px - 15.5, y + 108.5, 31, 23, 11.5);
          }
          rg.fillStyle(view.tier >= t ? MEDAL[t].edge : 0x24474b, 1);
          rg.fillRoundedRect(px - 13, y + 111, 26, 18, 9);
        });
        c.add(rg);
        lv.forEach((t) => c.add(txt(this, mx + (t - mid) * 30, y + 120, ROMAN[t - 1], 13, view.tier >= t ? '#ffffff' : '#6f8f90', 900).setOrigin(0.5)));
      }
      if (!earned) {
        // kilit madalyonun sağ üstünde: alttaki kademe haplarına (I–IV) binmez
        const lk = this.add.graphics();
        lk.fillStyle(0x06191b, 1);
        lk.fillCircle(mx + 38, my - 34, 17);
        lk.fillStyle(0x3d5f63, 1);
        lk.fillCircle(mx + 38, my - 34, 14);
        c.add(lk);
        c.add(this.add.image(mx + 38, my - 35, icon('lock')).setScale(0.2));
      }
      c.add(txt(this, mx, y + 144, view.title, 19, earned ? UI.goldHex : '#ffffff', 900).setOrigin(0.5));
      const wait = dueOf(card, due);
      // ödül beklerken kazanılan (en yüksek) seviyenin açıklaması: tek satır, düğmenin altına girmez
      const desc = BADGES.find((b) => b.id === wait[wait.length - 1])?.desc ?? view.desc;
      c.add(txt(this, mx, y + 161, desc.replace(/ (\S+)$/, '\u00a0$1'), 13, UI.muted, 800, { align: 'center', wordWrap: { width: w - 24 }, lineSpacing: -1 }).setOrigin(0.5, 0));
      // alt şerit: kazanıldı · mini ilerleme (bir miktar yapıldıysa) · ödül
      const chip = this.add.graphics();
      const cw = 170;
      const cy = y + h - 26;
      if (!wait.length) {
        chip.fillStyle(0x06191b, 1);
        chip.fillRoundedRect(mx - cw / 2 - 2, cy - 16, cw + 4, 32, 16);
      }
      c.add(chip);
      if (wait.length) {
        // düğme aşağıda, dokunma alanının üstünde çizilir
      } else if (view.complete) {
        chip.fillStyle(0x21a957, 1);
        chip.fillRoundedRect(mx - cw / 2, cy - 14, cw, 28, 14);
        const done = txt(this, mx + 10, cy, card.kind === 'tier' ? `${TIER_NAMES[card.def.counts.length - 1]} · tamam` : 'Kazanıldı', 15, '#fff', 900).setOrigin(0.5);
        // onay işareti yazının soluna, uzun kademe adına değmeden
        c.add([this.add.image(Math.min(mx - 54, done.x - done.width / 2 - 16), cy, icon('check')).setScale(0.22), done]);
      } else if (view.progress && view.progress.cur > 0) {
        const { cur, goal } = view.progress;
        chip.fillStyle(0x184a50, 1);
        chip.fillRoundedRect(mx - cw / 2, cy - 14, cw, 28, 14);
        chip.fillStyle(0x5fe08a, 1);
        chip.fillRoundedRect(mx - cw / 2 + 2, cy - 12, Math.max(14, (cw - 4) * (cur / goal)), 24, 12);
        c.add(txt(this, mx, cy, `${fmt(cur)} / ${fmt(goal)}`, 14, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4));
      } else {
        chip.fillStyle(0x184a50, 1);
        chip.fillRoundedRect(mx - cw / 2, cy - 14, cw, 28, 14);
        if (view.reward > 0) {
          c.add(this.add.image(mx - 48, cy, 'coin').setScale(0.34));
          c.add(txt(this, mx + 10, cy, `+${fmt(view.reward)} ${KP}`, 15, UI.goldHex, 900).setOrigin(0.5));
        } else c.add(txt(this, mx, cy, '0 / 5', 14, '#ffffff', 900).setOrigin(0.5)); // §72 A set rozeti: KP yok, ilerleme
      }
      // dokununca ayrıntı penceresi
      const hit = this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
      // dokunuş bu kartta başlayıp bitmeli (açık pencereyi kapatan parmak kalkışı yeni pencere açmasın)
      pressable(hit, () => this.showBadgeInfo(card), 16);
      c.add(hit);
      if (wait.length) {
        const sum = BADGES.reduce((n, b) => n + (wait.includes(b.id) ? b.reward : 0), 0);
        const b = new Button(this, mx, y + h - 31, 232, 46, `Ödülü al · +${fmt(sum)}`, () => {
          const gain = claimBadges(wait);
          if (!gain) return;
          sfx.win();
          haptic(HAPTIC.medium);
          showGain(this, gain);
          this.redraw();
        }, UI.green, 18).setHitSize(256, 82).setShine('odul');
        c.add(b);
      }
    });
    c = outer;

    // sayfalar: oklar + noktalar + yana kaydırma
    if (pages > 1) {
      const y = 670;
      const go = (d: number) => {
        const n = Phaser.Math.Clamp(this.badgePage + d, 0, pages - 1);
        if (n === this.badgePage) return;
        this.badgePage = n;
        sfx.select();
        this.redraw();
      };
      const prev = new Button(this, GAME_W / 2 - 110, y, 52, 44, '', () => go(-1), UI.slate).setIcon(icon('back'), 22);
      const next = new Button(this, GAME_W / 2 + 110, y, 52, 44, '', () => go(1), UI.slate).setIcon(icon('play'), 22);
      prev.setEnabled(this.badgePage > 0);
      next.setEnabled(this.badgePage < pages - 1);
      c.add([prev, next]);
      const dots = this.add.graphics();
      for (let i = 0; i < pages; i++) {
        const has = cards.slice(i * BADGES_PER_PAGE, (i + 1) * BADGES_PER_PAGE).some((k) => dueOf(k, due).length > 0);
        dots.fillStyle(i === this.badgePage ? UI.gold : has ? 0xe8483c : 0x3d5f63, 1);
        dots.fillCircle(GAME_W / 2 + (i - (pages - 1) / 2) * 24, y, i === this.badgePage ? 8 : 6);
      }
      c.add(dots);
      // yana kaydırma: mağaza şeridiyle aynı (K33) — kartın üstünden başlayan sürükleme de sayılır
      this.pageSwipe(strip, () => this.badgePage, pages, 140, 650, (d) => {
        this.badgeEnter = d;
        go(d);
      });
    }
  }

  // ---------------------------------------------------------------- mağaza

  /** Kartın görünen hâli: başlık, açıklama, ilerleme, ödül, kazanıldı mı. */
  private badgeView(card: BadgeCard): {
    title: string;
    desc: string;
    icon: BadgeIcon;
    tier: number;
    earned: boolean;
    complete: boolean;
    progress: { cur: number; goal: number } | null;
    reward: number;
  } {
    const p = profile();
    if (card.kind === 'single') {
      const b = card.badge;
      const earned = p.badges.includes(b.id);
      return {
        title: b.name,
        desc: b.desc,
        icon: b.icon,
        tier: 0,
        earned,
        complete: earned,
        progress: earned ? null : badgeProgress(b.id),
        reward: b.reward,
      };
    }
    const d = card.def;
    const { tier, value } = tierState(d);
    const levels = d.counts.length;
    const next: number | null = tier < levels ? d.counts[tier] : null;
    return {
      title: d.name,
      desc: next !== null ? `${tier ? 'Sonraki seviye: ' : ''}${d.desc(next)}` : `En üst seviye: ${d.desc(d.counts[levels - 1])}`,
      icon: d.icon,
      tier,
      earned: tier > 0,
      complete: tier === levels,
      progress: next !== null ? (d.progress ? d.progress(p, next) : { cur: Math.min(value, next), goal: next }) : null,
      reward: tier < levels ? d.rewards[tier] : 0,
    };
  }

  /** Çini yıldız madalyon. tier: -1 kilitli · 0 normal rozet · 1/2/3 bronz/gümüş/altın. */
  private drawMedal(g: Phaser.GameObjects.Graphics, mx: number, my: number, tier: number, r = 52) {
    g.fillStyle(0x06191b, 1);
    star8(g, mx, my + 3, r + 4, 0.74);
    if (tier < 0) {
      g.fillStyle(0x2a4d51, 1);
      star8(g, mx, my, r, 0.74);
      return;
    }
    const medal = MEDAL[tier];
    if (tier === 3) {
      g.fillStyle(0xfff1a8, 0.35);
      star8(g, mx, my, r + 10, 0.74);
    }
    g.fillStyle(medal.edge, 1);
    star8(g, mx, my + 3, r, 0.74);
    g.fillStyle(medal.face, 1);
    star8(g, mx, my, r, 0.74);
    g.fillStyle(0xffffff, medal.shine);
    g.fillCircle(mx, my - r * 0.25, r * 0.38);
  }

  /** Rozet ayrıntısı: ilerleme, kalan, kademeler ve ödülleri (kademeli rozet nasıl gelişir). */
  private showBadgeInfo(card: BadgeCard) {
    sfx.select();
    const p0 = profile();
    const view = this.badgeView(card);
    const c = this.add.container(0, 0).setDepth(2500);
    this.badgeInfo = c;
    c.once('destroy', () => this.badgeInfo === c && (this.badgeInfo = null));
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
    onTap(dim, () => popOut(this, c));
    c.add(dim);
    const tierCard = card.kind === 'tier';
    const ustas = card.kind === 'tier' ? ustaFor(card.def.id) : [];
    const W = 620;
    const H = (tierCard ? 330 + card.def.counts.length * 46 : 340) + (ustas.length ? 118 : 0);
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 24, UI.panel, 0.99, view.earned ? UI.gold : UI.stroke, 1);
    // panelin kendisine dokunmak kapatmasın
    const block = this.add.zone(GAME_W / 2, GAME_H / 2, W, H).setInteractive();
    c.add([block, g]);
    c.add(header(this, GAME_W / 2, y0, view.title.toLocaleUpperCase('tr')));
    c.add(new Button(this, x0 + W - 10, y0 + 10, 44, 44, '', () => popOut(this, c), UI.red).setIcon(icon('close'), 20).setHitSize(88, 88));
    // madalyon + açıklama
    const mg = this.add.graphics();
    this.drawMedal(mg, x0 + 90, y0 + 104, view.earned ? view.tier : -1, 40);
    c.add(mg);
    c.add(
      badgeIcon(this, x0 + 90, y0 + 104, view.icon, 38, { alpha: view.earned ? 1 : 0.4, tint: view.earned && view.tier === 2 ? 0x55606c : undefined }),
    );
    const status = view.complete
      ? tierCard
        ? `En üst seviye (${TIER_NAMES[card.def.counts.length - 1]}) kazanıldı ✓`
        : 'Kazanıldı ✓'
      : view.earned
        ? `Seviye ${ROMAN[view.tier - 1]} · ${TIER_NAMES[view.tier - 1]} kazanıldı`
        : 'Henüz kazanılmadı';
    c.add(txt(this, x0 + 160, y0 + 70, status, 16, view.earned ? UI.greenHex : UI.muted, 900));
    c.add(txt(this, x0 + 160, y0 + 96, view.desc, 18, '#ffffff', 900, { wordWrap: { width: W - 190 } }));
    // ilerleme çubuğu
    let py = y0 + 168;
    if (view.progress) {
      const { cur, goal } = view.progress;
      const bw = W - 80;
      const pb = this.add.graphics();
      groove(pb, x0 + 40, py, bw, 30, 15, 0.9);
      if (cur > 0) {
        pb.fillStyle(0x5fe08a, 1);
        pb.fillRoundedRect(x0 + 44, py + 4, Math.max(22, (bw - 8) * (cur / goal)), 22, 11);
      }
      c.add(pb);
      c.add(txt(this, GAME_W / 2, py + 15, `${fmt(cur)} / ${fmt(goal)}`, 16, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4));
      const left = goal - cur;
      c.add(txt(this, GAME_W / 2, py + 44, left > 0 ? (view.reward > 0 ? `${fmt(left)} kaldı · ödül +${fmt(view.reward)} ${KP}` : `${fmt(left)} eşya kaldı`) : view.reward > 0 ? 'Tamamlandı · ödülü bu karttan alınır' : 'Tamamlandı', 15, UI.cream, 800).setOrigin(0.5, 0));
      py += 82;
    }
    if (card.kind === 'tier') {
      // kademe merdiveni: bronz → gümüş → altın
      const d = card.def;
      c.add(txt(this, x0 + 40, py, `Bu rozet kazandıkça gelişir: ${d.counts.length} seviye (${TIER_NAMES.slice(0, d.counts.length).join(' → ')})`, 14, UI.muted, 900));
      d.counts.forEach((n, i) => {
        const t = (i + 1) as 1 | 2 | 3;
        const ry = py + 36 + i * 46;
        const done = view.tier >= t;
        const rowG = this.add.graphics();
        rowG.fillStyle(done ? 0x173f2e : 0x0d2c30, 0.9);
        rowG.fillRoundedRect(x0 + 32, ry - 19, W - 64, 38, 14);
        rowG.fillStyle(MEDAL[t].edge, 1);
        star8(rowG, x0 + 58, ry + 1, 14, 0.74);
        rowG.fillStyle(MEDAL[t].face, 1);
        star8(rowG, x0 + 58, ry, 14, 0.74);
        c.add(rowG);
        c.add(txt(this, x0 + 84, ry, `${ROMAN[i]} · ${TIER_NAMES[i]} · ${d.desc(n)}`, 15, done ? '#ffffff' : UI.cream, 900).setOrigin(0, 0.5));
        c.add(txt(this, x0 + W - 48, ry, done ? 'Kazanıldı ✓' : `+${fmt(d.rewards[i])} ${KP}`, 14, done ? UI.greenHex : UI.goldHex, 900).setOrigin(1, 0.5));
      });
      if (ustas.length) {
        // §72: bu rozet şunu açar (usta parçaları; satılmaz)
        const sy = py + 36 + d.counts.length * 46 - 8;
        c.add(txt(this, x0 + 40, sy, 'Bu rozet şunu açar · satılmaz', 14, UI.goldHex, 900));
        const colW = (W - 64) / ustas.length;
        ustas.forEach((u, k) => {
          const ui = ustaOf(u)!;
          const bx = x0 + 32 + k * colW;
          const ub = this.add.graphics();
          ub.fillStyle(0x06191b, 0.85);
          ub.fillRoundedRect(bx + 2, sy + 26, colW - 4, 80, 14);
          ub.lineStyle(2, MEDAL[ui.tier].face, 0.9);
          ub.strokeRoundedRect(bx + 2, sy + 26, colW - 4, 80, 14);
          c.add(ub);
          this.preview(c, u, bx + 58, sy + 66, 0.42);
          const got = p0.ownedThemes.includes(u.id) || p0.badges.includes(u.requires!);
          c.add(fitText(txt(this, bx + 110, sy + 50, '', 17, '#ffffff', 900).setOrigin(0, 0.5), u.name, colW - 124, 17, 13));
          c.add(txt(this, bx + 110, sy + 78, `${ROMAN[ui.tier - 1]} · ${ui.tierName}${got ? ' · açıldı' : ''}`, 14, got ? UI.greenHex : UI.cream, 900).setOrigin(0, 0.5));
        });
      }
    }
    popIn(this, c);
  }

  private renderShop(c: Phaser.GameObjects.Container) {
    const p = profile();
    const g = this.add.graphics();
    panel(g, 40, 96, 1200, 92, 22, UI.panel, 0.92, UI.gold, 0.8);
    c.add(g);
    c.add(this.add.image(90, 142, 'coin').setScale(0.9));
    c.add(txt(this, 128, 106, 'KÜT PUANIN', 14, UI.muted, 900));
    const bakiye = txt(this, 128, 156, fmt(p.kp), 34, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 5);
    c.add(bakiye);
    // alım anında üstteki hapla birlikte düşer (iki sayı farklı görünmesin)
    const hap = this.kp.objects[2] as Phaser.GameObjects.Text;
    const esle = () => void (this.alim && hap.active && bakiye.setText(hap.text));
    this.events.on('update', esle);
    bakiye.once('destroy', () => this.events.off('update', esle));
    c.add(
      txt(this, 330, 142, 'Oynayarak, görevlerle, günlük ödülle ve video izleyerek kazanılır.\nGörünümleri açmak için harcanır.', 16, UI.cream, 800, {
        lineSpacing: 5,
      }).setOrigin(0, 0.5),
    );
    const left = videosLeft();
    const yol = videoYol();
    if (yol) videoYoluCiz(this, c, 920, 142, yol, { ara: 21, jeton: 17, kutu: 42, dokun: { w: 62, h: 88 }, derinlik: 2600 });
    const vb = new Button(this, 1116, 142, 210, 62, left > 0 ? videoYazi(`+${nextVideoReward()} · ${left}/${VIDEO_DAILY_LIMIT}`) : 'Yarın', async () => {
      if (netYok(this)) return;
      const amount = nextVideoReward();
      if (amount <= 0) return;
      const ok = await playRewardedVideo(this, `+${amount} ${KP}`);
      if (ok) showGain(this, grant(amount));
      this.redraw();
    }, UI.green, 19);
    vb.setIcon(icon('video'), 28).setEnabled(left > 0);
    if (left > 0) netButton(vb, () => vb.setColor(UI.green));
    c.add(vb);

    // §72 A (Y1): "Setler" 6. alt sekme
    // Istaka'da "YENİ" etiketi dururken ayrıca nokta çizilmez
    const tabs: { key: ShopKind; label: string; yeni?: boolean }[] = SHOP_KINDS.map((k) => ({ key: k.kind, label: k.label, yeni: balon(k.kind) !== 0 && !(k.kind === 'rack' && rackTabIsNew()) }));
    tabs.push({ key: 'set', label: 'Setler' });
    if (kpAlGorunur()) tabs.push({ key: 'kpal', label: 'KP Al' });
    this.subTabs(
      c,
      GAME_W / 2,
      232,
      tabs,
      this.shopKind,
      (k) => {
        this.shopKind = k;
        this.shopPage = 0;
        this.redraw();
      },
      150,
    );
    if (rackTabIsNew()) {
      // 5. sekmenin (Istaka) sağ üst köşesi: 150 genişlik, aradaki 6 boşlukla
      const bw = 150;
      const w = tabs.length * (bw + 6) + 14;
      const tx = GAME_W / 2 - w / 2 + 7 + bw / 2 + (SHOP_KINDS.length - 1) * (bw + 6) + 3 + bw / 2 - 22;
      const tag = this.add.graphics();
      tag.fillStyle(0x06191b, 1);
      tag.fillRoundedRect(tx - 30, 232 - 38, 60, 26, 13);
      tag.fillStyle(UI.red, 1);
      tag.fillRoundedRect(tx - 28, 232 - 36, 56, 22, 11);
      c.add(tag);
      c.add(txt(this, tx, 232 - 25, 'YENİ', 13, '#ffffff', 900).setOrigin(0.5));
    }
    if (this.shopKind === 'kpal') {
      kpAlCiz(this, c, this.kpAlSayfa, (s) => {
        this.kpAlSayfa = s;
        this.redraw();
      });
      return;
    }
    const isSet = this.shopKind === 'set';
    const all = isSet ? [] : magazaTemalari(this.shopKind as ThemeKind);
    const per = isSet ? 2 : 4;
    const setler = isSet ? magazaSetleri() : [];
    const pages = Math.ceil((isSet ? setler.length : all.length) / per);
    this.shopPage = Phaser.Math.Clamp(this.shopPage, 0, pages - 1);
    // K33: kartlar kendi kabında; parmakla yana kaydırılınca birlikte kayar
    const strip = this.add.container(0, 0);
    c.add(strip);
    if (isSet) setler.slice(this.shopPage * per, this.shopPage * per + per).forEach((st, i) => this.setRow(strip, st, 40, 280 + i * 192));
    else all.slice(this.shopPage * per, this.shopPage * per + per).forEach((t, i) => this.themeCard(strip, t, 40 + i * 306, 280));
    if (this.shopEnter) {
      strip.setX(this.shopEnter * SHOP_SLIDE).setAlpha(0);
      this.tweens.add({ targets: strip, x: 0, alpha: 1, duration: 200, ease: 'Cubic.easeOut' });
      this.shopEnter = 0;
    }
    if (pages > 1) {
      const y = 684;
      const go = (d: number) => {
        const n = Phaser.Math.Clamp(this.shopPage + d, 0, pages - 1);
        if (n === this.shopPage) return;
        this.shopPage = n;
        sfx.select();
        this.redraw();
      };
      const prev = new Button(this, GAME_W / 2 - 100, y, 52, 44, '', () => go(-1), UI.slate).setIcon(icon('back'), 22);
      const next = new Button(this, GAME_W / 2 + 100, y, 52, 44, '', () => go(1), UI.slate).setIcon(icon('play'), 22);
      prev.setEnabled(this.shopPage > 0);
      next.setEnabled(this.shopPage < pages - 1);
      c.add([prev, next]);
      const dots = this.add.graphics();
      const adim = Math.min(24, 120 / (pages - 1)); // yedi sayfada noktalar oklara değmesin
      for (let i = 0; i < pages; i++) {
        dots.fillStyle(i === this.shopPage ? UI.gold : 0x3d5f63, 1);
        dots.fillCircle(GAME_W / 2 + (i - (pages - 1) / 2) * adim, y, i === this.shopPage ? 8 : 6);
      }
      c.add(dots);
      this.pageSwipe(strip, () => this.shopPage, pages, 270, 664, (d) => {
        this.shopEnter = d;
        go(d);
      });
    }
  }

  /**
   * K33: mağaza şeridi parmakla (ya da fareyle) yana kaydırılır; oklar ve noktalar aynen kalır.
   * Kartın üstünden başlayan sürükleme de sayılır (sahne düzeyinde dinlenir). Yatay hareket 14 birimi
   * geçince sürükleme başlar ve kartlardaki basış iptal olur (bırakınca satın alma / önizleme açılmaz).
   * Yeterince çekilirse (150 birim ya da hızlı fiske) sayfa döner, yoksa yerine yaylanır; uçlarda direnç.
   * n42-balon: rozet sayfaları da aynı yöntemle kayar (page: şu anki sayfa; TOP/BOTTOM: dikey bant).
   */
  private pageSwipe(strip: Phaser.GameObjects.Container, page: () => number, pages: number, TOP: number, BOTTOM: number, turn: (d: number) => void) {
    // son 100 ms'nin örnekleri: tutup sonra fiskelemek de sayılır
    let st: { id: number; x0: number; y0: number; drag: boolean; samples: { x: number; t: number }[] } | null = null;
    const cancelTaps = () => {
      const walk = (o: Phaser.GameObjects.GameObject) => {
        if (o.input?.enabled) o.emit('pointerout');
        if (o instanceof Phaser.GameObjects.Container) o.list.forEach(walk);
      };
      strip.list.forEach(walk);
    };
    const down = (p: Phaser.Input.Pointer) => {
      if (st || this.pv || this.sheet || parcaPencereAcik(this) || this.badgeInfo?.active || !strip.active || p.worldY < TOP || p.worldY > BOTTOM) return;
      this.tweens.killTweensOf(strip);
      strip.setX(0).setAlpha(1);
      st = { id: p.id, x0: p.worldX, y0: p.worldY, drag: false, samples: [{ x: p.worldX, t: performance.now() }] };
    };
    const move = (p: Phaser.Input.Pointer) => {
      if (!st || p.id !== st.id || !p.isDown) return;
      const dx = p.worldX - st.x0;
      const dy = p.worldY - st.y0;
      const now = performance.now();
      st.samples.push({ x: p.worldX, t: now });
      while (st.samples.length > 2 && now - st.samples[0].t > 100) st.samples.shift();
      if (!st.drag) {
        if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        st.drag = true;
        cancelTaps();
      }
      const edge = (dx > 0 && page() === 0) || (dx < 0 && page() === pages - 1);
      strip.setX(edge ? dx * 0.25 : dx);
    };
    const up = (p: Phaser.Input.Pointer) => {
      if (!st || p.id !== st.id) return;
      const s = st;
      st = null;
      if (!s.drag || !strip.active) return;
      const dx = p.worldX - s.x0;
      const first = s.samples[0];
      const v = (p.worldX - first.x) / Math.max(16, performance.now() - first.t); // birim / ms, son ~100 ms
      const d = Math.abs(dx) > 150 || (Math.abs(dx) > 40 && Math.abs(v) > 0.45) ? (dx < 0 ? 1 : -1) : 0;
      const n = page() + d;
      if (d && n >= 0 && n < pages) this.tweens.add({ targets: strip, x: -d * SHOP_SLIDE, alpha: 0, duration: 140, ease: 'Cubic.easeIn', onComplete: () => turn(d) });
      else this.tweens.add({ targets: strip, x: 0, duration: 220, ease: 'Back.easeOut' });
    };
    this.input.on('pointerdown', down);
    this.input.on('pointermove', move);
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
    strip.once('destroy', () => {
      this.input.off('pointerdown', down);
      this.input.off('pointermove', move);
      this.input.off('pointerup', up);
      this.input.off('pointerupoutside', up);
    });
  }

  /** Temanın önizlemesi (kart penceresi ve onay sayfası). */
  private preview(c: Phaser.GameObjects.Container, t: ThemeItem, px: number, py: number, k = 1) {
    themeThumb(this, c, t, px, py, k);
  }

  private themeCard(c: Phaser.GameObjects.Container, t: ThemeItem, x: number, y: number) {
    const p = profile();
    const w = 282;
    const h = 370;
    const owned = p.ownedThemes.includes(t.id);
    const using = p[themeSlot(t.kind)] === t.id;
    // §72 A usta parçası: kademe renginde çift kenar, ışıltı, kilitliyken ilerleme çubuğu
    const usta = ustaOf(t);
    const ustaLocked = !!usta && !owned && !p.badges.includes(t.requires!);
    const g = this.add.graphics();
    panel(g, x, y, w, h, 20, UI.panel, 0.92, using ? UI.gold : usta ? MEDAL[usta.tier].edge : UI.stroke, 1);
    if (usta) {
      g.lineStyle(2, MEDAL[usta.tier].face, 0.9);
      g.strokeRoundedRect(x + 5, y + 5, w - 10, h - 10, 16);
    }
    g.fillStyle(0x06191b, 0.85);
    g.fillRoundedRect(x + 12, y + 12, w - 24, 200, 16);
    c.add(g);
    // §70: masa önizlemesi 7 px aşağıda (sağ üstteki ⓘ ve ✓ ile arası ≥ 4 px)
    const nos = parcalar(t.id);
    const resim = this.add.container(0, 0);
    c.add(resim);
    this.preview(resim, t, x + w / 2, y + (t.kind === 'felt' ? 119 : 112), 1.2);
    if (usta) ustaSheen(this, c, x + 12, y + 12, w - 24, 200);
    // §70: önizleme kutusuna ya da ⓘ'ye dokunmak oyunda nasıl görüneceğini açar
    const box = this.add.zone(x + 12, y + 12, w - 24, 200).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(box, () => this.showThemePreview(t));
    c.add(box);
    if (nos.length) this.parcaEtiketi(c, resim, t, nos, x + 12, y + 12, w - 24, 200);
    if (t.kind === 'rack') {
      // K11: ıstaka masadaki herkese görünür
      const lbl = txt(this, x + 50, y + 34, 'Herkes görür', 14, UI.goldHex, 900).setOrigin(0, 0.5);
      const pill = this.add.graphics();
      pill.fillStyle(0x0b2a2b, 1);
      pill.lineStyle(2, UI.gold, 0.8);
      pill.fillRoundedRect(x + 22, y + 20, lbl.width + 42, 28, 14);
      pill.strokeRoundedRect(x + 22, y + 20, lbl.width + 42, 28, 14);
      pill.lineStyle(2, UI.gold, 1);
      pill.strokeCircle(x + 38, y + 34, 7);
      pill.lineBetween(x + 31, y + 34, x + 45, y + 34);
      pill.strokeEllipse(x + 38, y + 34, 6, 14);
      c.add([pill, lbl]);
    }
    const satis = owned ? null : sureliSon(t.id);
    if (satis !== null) {
      // kısa süreli satış: son gün yazar, geri sayım yok
      const l = txt(this, x + 50, y + 283, `Süreli · son gün ${sonGun(satis)}`, 15, UI.goldHex, 900).setOrigin(0, 0.5);
      const q = this.add.graphics();
      q.fillStyle(0x0b2a2b, 1).fillRoundedRect(x + 16, y + 268, l.width + 48, 30, 15);
      q.lineStyle(2, UI.gold, 0.8).strokeRoundedRect(x + 16, y + 268, l.width + 48, 30, 15);
      c.add([q, this.add.image(x + 34, y + 283, icon('calendar')).setScale(0.16), l]);
    }
    if (using) {
      const tag = this.add.graphics();
      tag.fillStyle(0x06191b, 1);
      tag.fillCircle(x + w - 28, y + 28, 18);
      tag.fillStyle(UI.gold, 1);
      tag.fillCircle(x + w - 28, y + 28, 15);
      c.add(tag);
      c.add(this.add.image(x + w - 28, y + 28, icon('check')).setScale(0.21).setTint(0x5a3300));
    }
    // §70 ⓘ (oyun açıklamalarındaki rozet): kullanılan öğede ✓'nin solunda
    c.add(infoBadge(this, using ? x + w - 66 : x + w - 30, y + 28, 14, () => this.showThemePreview(t)));
    if (usta) {
      const chipT = txt(this, 0, 0, usta.tierName.toLocaleUpperCase('tr'), 13, '#2a1a00', 900).setOrigin(0.5);
      const cw = chipT.width + 22;
      const chip = this.add.graphics();
      chip.fillStyle(0x06191b, 1);
      chip.fillRoundedRect(x + w - 18 - cw - 1.5, y + 240 - 13.5, cw + 3, 27, 13.5);
      chip.fillStyle(MEDAL[usta.tier].face, 1);
      chip.fillRoundedRect(x + w - 18 - cw, y + 240 - 12, cw, 24, 12);
      chipT.setPosition(x + w - 18 - cw / 2, y + 240);
      c.add([chip, chipT]);
      c.add(fitText(txt(this, x + 18, y + 240, '', 22, '#ffffff', 900).setOrigin(0, 0.5), t.name, w - 36 - cw - 10, 22, 16));
      c.add(txt(this, x + 18, y + 270, ustaLocked ? 'Satılmaz · rozetle açılır' : 'Usta eşyası · satılmaz', 14, UI.muted, 900).setOrigin(0, 0.5));
      if (ustaLocked) {
        // ilerleme: rozet adı + şu an / hedef; dokununca rozetin ayrıntısı
        // §72 A şartı: yazı çubuğun üstünde, dolgunun içinde değil
        const bx = x + 14;
        const bw = w - 28;
        const byy = y + h - 36;
        c.add(txt(this, bx + 4, y + h - 58, usta.def.name, 16, '#ffffff', 900).setOrigin(0, 0.5));
        c.add(txt(this, bx + bw - 4, y + h - 58, `${fmt(usta.cur)} / ${fmt(usta.goal)}`, 16, UI.goldHex, 900).setOrigin(1, 0.5));
        const bar = this.add.graphics();
        groove(bar, bx, byy, bw, 20, 10, 0.95);
        if (usta.cur > 0) {
          bar.fillStyle(MEDAL[usta.tier].face, 0.95);
          bar.fillRoundedRect(bx + 3, byy + 3, Math.max(14, (bw - 6) * (usta.cur / usta.goal)), 14, 7);
        }
        c.add(bar);
        const hit = this.add.zone(bx, y + h - 72, bw, 58).setOrigin(0).setInteractive({ useHandCursor: true });
        onTap(hit, () => this.showBadgeInfo({ kind: 'tier', def: usta.def }));
        c.add(hit);
        return;
      }
    }
    const priceText = owned ? 'Senin' : birlestirilebilir(t.id) ? 'Tamam' : t.pass ? 'Küt Pass' : t.requires ? 'Rozet ödülü' : t.price === 0 ? 'Ücretsiz' : `${fmt(t.price)}`;
    if (!usta) {
      const pt = txt(this, x + w - 18, y + 246, priceText, 19, owned ? UI.muted : UI.goldHex, 900).setOrigin(1, 0.5);
      c.add(pt);
      if (!owned && t.price > 0 && !birlestirilebilir(t.id)) c.add(this.add.image(pt.x - pt.width - 17, y + 246, 'coin').setScale(0.38));
      // uzun ad (Su Deseni Çelik) fiyata değmesin: yalnız sığmayan ad biraz küçülür
      const yer = w - 36 - pt.width - (!owned && t.price > 0 ? 40 : 10);
      c.add(fitText(txt(this, x + 18, y + 246, '', 22, '#ffffff', 900).setOrigin(0, 0.5), t.name, yer, 22, 16, false));
      // K15 nadirlik: adın altında yazı + yıldız (mekanik kapalıyken yok)
      const d = parcaAcik() && !t.sureli ? derece(t) : null;
      if (d) c.add(dereceEtiketi(this, x + 18, y + 275, d, 14));
    }

    const a = this.themeAction(t);
    const btn = new Button(this, x + w / 2, y + h - 40, w - 28, 54, a.label, a.run, a.color, 19);
    if (a.ic) btn.setIcon(icon(a.ic), a.ic === 'check' ? 22 : 20);
    c.add(btn);
  }

  /**
   * Karttaki "3/7" etiketi (K15): önizleme kutusunun sol altında. Dokununca aynı yerde eşyanın yedi dilimli hâli
   * görünür (eldekiler renkli, eksikler gölge), yeniden dokununca olağan resim gelir. Pencere açılmaz.
   */
  private parcaEtiketi(c: Phaser.GameObjects.Container, resim: Phaser.GameObjects.Container, t: ThemeItem, nos: readonly number[], x: number, y: number, w: number, h: number) {
    let dilimli: Phaser.GameObjects.Image | null = null;
    const l = txt(this, 0, 0, `${nos.length}/${PARCA_GEREK}`, 15, UI.goldHex, 900).setOrigin(0, 0.5);
    const gw = l.width + 48;
    const gy = y + h - 22;
    const g = this.add.graphics();
    const ciz = () => {
      g.clear();
      g.fillStyle(dilimli?.visible ? 0x256a70 : 0x0b2a2b, 1).fillRoundedRect(x + 8, gy - 15, gw, 30, 15);
      g.lineStyle(2, UI.gold, 0.8).strokeRoundedRect(x + 8, gy - 15, gw, 30, 15);
      yapbozSimge(g, x + 26, gy + 1, 16);
    };
    l.setPosition(x + 40, gy);
    ciz();
    const z = this.add.zone(x + 8 + gw / 2, gy, Math.max(gw + 12, 96), 60).setInteractive({ useHandCursor: true });
    onTap(z, () => {
      sfx.select();
      if (!dilimli) {
        const { w: rw, h: rh } = esyaBoy(t);
        const k = Math.min(1, (w - 20) / rw, (h - 76) / rh);
        dilimli = this.add.image(x + w / 2, y + 98, yapbozDoku(this, t, nos)).setScale(PARCA_OLCEK * k).setVisible(false);
        c.addAt(dilimli, c.getIndex(resim) + 1);
      }
      dilimli.setVisible(!dilimli.visible);
      resim.setVisible(!dilimli.visible);
      ciz();
    });
    c.add([g, l, z]);
  }

  private kartaGit(t: ThemeItem) {
    this.shopKind = t.kind;
    this.shopPage = Math.floor(magazaTemalari(t.kind).indexOf(t) / 4);
    this.redraw();
  }

  /** Birleştirilen eşya takılır; sahne yeni görünümle açılır. */
  private parcaKullan(t: ThemeItem) {
    equipTheme(t.id);
    this.kartaGit(t);
    this.scene.restart({ tab: PROFILE_TAB.magaza, shopKind: t.kind, shopPage: this.shopPage, toast: `${t.name} kullanılıyor` } satisfies ProfileData);
  }

  /** Kartın düğmesi: yazı, renk, simge ve iş (kart ve önizleme penceresi aynı düğmeyi taşır, §70). */
  private themeAction(t: ThemeItem): { label: string; color: number; ic: IconName | null; run: () => void } {
    const p = profile();
    const owned = p.ownedThemes.includes(t.id);
    const using = p[themeSlot(t.kind)] === t.id;
    // K15: yedi parçası tamam eşya satın alınmaz, birleştirilir
    if (birlestirilebilir(t.id))
      return { label: 'Birleştir', color: UI.green, ic: null, run: () => !parcaPencereAcik(this) && birlestirAni(this, { esya: t.id, kullan: (q) => this.parcaKullan(q), bitince: () => this.redraw() }) };
    // rozetle açılan öğe: KP ile satılmaz
    const badge = t.requires ? BADGES.find((b) => b.id === t.requires) : undefined;
    const locked = !owned && !!t.requires && !p.badges.includes(t.requires);
    // §72 B: pass parçası KP ile satılmaz; yalnız Küt Pass'te kazanılır
    const passLocked = !owned && !!t.pass;
    const poor = !owned && p.kp < t.price;
    const label = using ? 'Kullanılıyor' : owned ? 'Kullan' : passLocked ? "Pass'te kazanılır" : locked ? 'Rozetle açılır' : poor ? `${fmt(t.price - p.kp)} ${KP} eksik` : 'Aç';
    const run = () => {
      if (using) return;
      if (owned) {
        equipTheme(t.id);
        sfx.select();
        this.scene.restart({ tab: PROFILE_TAB.magaza, shopKind: t.kind, shopPage: this.shopPage, toast: `${t.name} kullanılıyor` } satisfies ProfileData);
        return;
      }
      if (passLocked) {
        sfx.error();
        showNotice(this, 'info', `${t.name}: Küt Pass'in ücretsiz yolunda kazanılır · satılmaz`);
        return;
      }
      if (locked) {
        sfx.error();
        showNotice(this, 'info', `"${badge?.name ?? t.requires}" rozetini kazanınca açılır · ${badge?.desc ?? ''}`);
        return;
      }
      if (poor) {
        sfx.error();
        haptic(HAPTIC.strong);
        showNotice(this, 'warn', `${fmt(t.price - p.kp)} ${KP} daha gerekli · görevler, video ve günlük ödülle kazanabilirsin`);
        return;
      }
      this.confirmBuy(t);
    };
    const color = using ? 0xf5c451 : owned ? UI.blue : poor || locked || passLocked ? UI.slate : UI.green;
    const ic: IconName | null = using ? 'check' : passLocked ? 'star' : locked ? 'trophy' : poor ? 'lock' : null;
    return { label, color, ic, run };
  }

  /**
   * §70 önizleme penceresi (ⓘ): solda örnek masa öğe takılı çizilir (gerçek masa çizimi, 'table' sahnesi
   * vitrin olarak bu pencerenin dikdörtgeninde), değişen yer altın çizgili; "Bugünkü | Bu" şu anki görünüme
   * geçer. Sağda ad, tür · kim görür, fiyat, yakın görünüm (taş boyunda) ya da kim gördüğü, kartla aynı düğme. Profile yazmaz;
   * kapanınca oyuncunun kendi görünümü (dokular) aynen geri gelir.
   */
  private showThemePreview(t: ThemeItem) {
    if (this.pv || this.sheet) return;
    sfx.select();
    const p = profile();
    const owned = p.ownedThemes.includes(t.id);
    const kindName = SHOP_KINDS.find((k) => k.kind === t.kind)?.label ?? '';
    const everyone = t.kind === 'rack' || t.kind === 'frame';
    const c = this.add.container(0, 0).setDepth(2000);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
    c.add(dim);
    const W = 1160;
    const H = 632;
    const X0 = GAME_W / 2 - W / 2;
    const Y0 = 52;
    c.add(this.add.zone(GAME_W / 2, Y0 + H / 2, W, H).setInteractive()); // pencereye dokunuş kapatmaz
    const g = this.add.graphics();
    panel(g, X0, Y0, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, Y0, `ÖNİZLEME · ${t.name.toLocaleUpperCase('tr')}`));
    // örnek masa: oyundaki ekranın küçültülmüşü (16:9)
    const IW = 768;
    const IH = (IW * GAME_H) / GAME_W;
    const IX = X0 + 24;
    const IY = Y0 + 62;
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(IX - 4, IY - 4, IW + 8, IH + 8, 14);
    // değişen yer (masa koordinatı)
    // çerçevede çizgi yok: oyuncu kartının kendisi gösterilir (avatar halkası ile ad arasında çizgiye yer yok)
    const HL: Partial<Record<ThemeKind, [number, number, number, number]>> = {
      tile: [8, 492, 932, 198],
      rack: [8, 492, 932, 198],
      // çuhanın içi: kural kartı, koltuklar ve yığınlar çizginin dışında kalır
      felt: [168, 112, 944, 322],
      // deste (§71 gerçek yığın, 9 katmana dek; çizginin içi yığına ≥4, dışı altındaki sayıya ≥14)
      back: [604, 215, 72, 108],
    };
    const NOTE: Record<ThemeKind, string> = {
      tile: 'Altın çizgi: senin taşların',
      rack: 'Altın çizgi: senin ıstakan',
      felt: 'Altın çizgi: masa',
      back: 'Altın çizgi: deste',
      frame: 'Oyuncu kartında görünüm',
    };
    // sağ sütun
    const RX = IX + IW + 26;
    const RW = X0 + W - 24 - RX;
    c.add(fitText(txt(this, RX, IY + 4, '', 30, '#ffffff', 900).setOrigin(0, 0), t.name, RW, 30, 20));
    c.add(txt(this, RX, IY + 46, `${kindName} · ${everyone ? 'herkes görür' : 'yalnız sen görürsün'}`, 17, UI.muted, 800).setOrigin(0, 0));
    const usta = ustaOf(t);
    const ustaLocked = !!usta && !owned && !p.badges.includes(t.requires!);
    if (usta) {
      // §72 A: kademe rengi + satılmaz
      const chipT = txt(this, 0, 0, usta.tierName.toLocaleUpperCase('tr'), 14, '#2a1a00', 900).setOrigin(0.5);
      const cw = chipT.width + 24;
      const chip = this.add.graphics();
      chip.fillStyle(0x06191b, 1);
      chip.fillRoundedRect(RX - 1.5, IY + 92 - 14.5, cw + 3, 29, 14.5);
      chip.fillStyle(MEDAL[usta.tier].face, 1);
      chip.fillRoundedRect(RX, IY + 92 - 13, cw, 26, 13);
      chipT.setPosition(RX + cw / 2, IY + 92);
      c.add([chip, chipT]);
      c.add(txt(this, RX + cw + 12, IY + 92, owned ? 'Usta eşyası · senin' : 'Satılmaz · rozetle açılır', 16, UI.muted, 900).setOrigin(0, 0.5));
    } else if (!owned && !t.requires && t.price > 0 && !birlestirilebilir(t.id)) {
      c.add(this.add.image(RX + 14, IY + 92, 'coin').setScale(0.5));
      c.add(txt(this, RX + 36, IY + 92, fmt(t.price), 24, UI.goldHex, 900).setOrigin(0, 0.5));
    } else c.add(txt(this, RX, IY + 92, owned ? 'Senin' : t.pass ? "Küt Pass · satılmaz" : t.requires ? 'Rozet ödülü' : 'Ücretsiz', 22, UI.muted, 900).setOrigin(0, 0.5));
    const by = IY + 124;
    // yakın görünüm: taşlar, ıstaka, taş arkası gerçek boyutta (oyundaki taş boyu; masa resmi küçük kalır)
    const nearKind = t.kind === 'tile' || t.kind === 'rack' ? 'rack' : t.kind === 'back' ? 'back' : undefined;
    const near = nearKind ? { x: RX + 12, y: by + 44, w: RW - 24, h: 190, kind: nearKind } as const : undefined;
    const bh = near ? 246 : 230;
    g.fillStyle(0x06191b, 0.85);
    g.fillRoundedRect(RX, by, RW, bh, 14);
    c.add(txt(this, RX + 14, by + 12, t.kind === 'rack' ? 'Rakipler böyle görür' : near ? 'Yakından' : 'Rakipler', 16, UI.goldHex, 900).setOrigin(0, 0));
    const say =
      t.kind === 'frame'
        ? 'Çerçeve herkese görünür: el sonu tablosunda adının yanında ve oyuncu kartında.'
        : t.kind === 'rack'
          ? 'Kendi ıstakan da böyle görünür.'
          : 'Bu görünümü yalnız sen görürsün. Rakipler kendi seçtiklerini görür.';
    // yakın görünüm varsa bilgi kutunun altında, yoksa kutunun içinde
    c.add(txt(this, near ? RX : RX + 14, near ? by + bh + 14 : by + 44, say, 17, UI.cream, 800, { lineSpacing: 6, wordWrap: { width: near ? RW : RW - 28 } }).setOrigin(0, 0));
    // kartla aynı düğme (önce pencere kapanır, sonra kartın işi)
    const a = this.themeAction(t);
    if (ustaLocked && usta) {
      // §72 A: düğme yerine rozet ilerlemesi; dokununca rozetin ayrıntısı
      // §72 A şartı: yazı çubuğun üstünde
      const byy = Y0 + H - 48;
      c.add(txt(this, RX + 2, byy - 22, usta.def.name, 19, '#ffffff', 900).setOrigin(0, 0.5));
      c.add(txt(this, RX + RW - 2, byy - 22, `${fmt(usta.cur)} / ${fmt(usta.goal)}`, 19, UI.goldHex, 900).setOrigin(1, 0.5));
      const bar = this.add.graphics();
      groove(bar, RX, byy, RW, 24, 12, 0.95);
      if (usta.cur > 0) {
        bar.fillStyle(MEDAL[usta.tier].face, 0.95);
        bar.fillRoundedRect(RX + 3, byy + 3, Math.max(18, (RW - 6) * (usta.cur / usta.goal)), 18, 9);
      }
      c.add(bar);
      const hit = this.add.zone(RX, byy - 40, RW, 64).setOrigin(0).setInteractive({ useHandCursor: true });
      onTap(hit, () => close(() => this.showBadgeInfo({ kind: 'tier', def: usta.def })));
      c.add(hit);
    } else {
      const act = new Button(this, RX + RW / 2, Y0 + H - 52, RW, 58, a.label, () => {
        if (a.label === 'Kullanılıyor') return;
        close(a.run);
      }, a.color, 20);
      if (a.ic) act.setIcon(icon(a.ic), a.ic === 'check' ? 22 : 20);
      c.add(act);
    }
    // bugünkü ↔ bu
    const ty = IY + IH + 38;
    const segW = 150;
    const note = txt(this, IX, ty, '', 15, UI.muted, 800).setOrigin(0, 0.5);
    c.add(note);
    let cur = false;
    const segs = [true, false].map((isCur, i) => {
      const b = new Button(this, IX + IW / 2 + (i - 0.5) * (segW + 8), ty, segW, 46, isCur ? 'Bugünkü' : 'Bu', () => {
        if (cur === isCur) return;
        sfx.select();
        cur = isCur;
        paint();
        draw();
      }, UI.slate, 18);
      c.add(b);
      return b;
    });
    const paint = () => {
      segs.forEach((b, i) => b.setSelected((i === 0) === cur, UI.slate));
      note.setText(cur ? 'Şu an kullandığın' : NOTE[t.kind]);
    };
    // örnek masa: öğe takılı ('Bu') ya da bugünkü görünüm; vitrin sahnesi yeniden kurulur
    const draw = () => {
      setThemePreview(cur ? null : { [themeSlot(t.kind)]: t.id });
      const v: Vitrin = { x: IX, y: IY, w: IW, h: IH, hl: cur ? undefined : HL[t.kind], card: t.kind === 'frame', near };
      const data: TableData = { mode: 'solo', vitrin: v };
      if (this.scene.isActive('table')) this.scene.get('table').scene.restart(data);
      else this.scene.launch('table', data);
    };
    let closed = false;
    const close = (then?: () => void) => {
      if (closed) return;
      closed = true;
      opening.remove(false);
      this.scene.stop('table');
      // oyuncunun kendi görünümü: önizlenen dokular geri çizilir (yalnız değişen grup), mağaza önizlemeleri yerinde
      setThemePreview(null);
      createTextures(this);
      createThemePreviews(this);
      this.pv = null;
      popOut(this, c);
      then?.();
      // K8 N1: Küt Pass bilgi kartından gelindiyse pass ekranına geri dönülür
      if (this.backToPass && !then) {
        this.backToPass = false;
        this.scene.start('menu', { openPass: true });
      }
    };
    onTap(dim, () => close());
    c.add(new Button(this, X0 + W - 10, Y0 + 10, 46, 46, '', () => close(), UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
    paint();
    popIn(this, c);
    // pencere yerine oturunca masa çizilir (vitrin büyüyüp küçülmez)
    const opening = this.time.delayedCall(motionReduced() ? 0 : DUR.slow, draw);
    this.pv = { c, close };
  }

  /** Set rengi: usta setinde en zor kademenin rengi, KP setinde altın çizgi. */
  private setColors(st: ThemeSet) {
    if (st.type === 'usta') {
      const m = MEDAL[setTiers(st)[1]];
      return { edge: m.edge, face: m.face };
    }
    if (st.type === 'pass') return { edge: 0x1d3f7a, face: 0xcfe9ff };
    return { edge: UI.stroke, face: UI.gold };
  }

  /** §72 A set satırı: beş parça yan yana, ilerleme, "Seti tak", önizleme; KP setinde fiyat. */
  private setRow(c: Phaser.GameObjects.Container, st: ThemeSet, x: number, y: number) {
    const W = 1200;
    const H = 178;
    const pcs = setPieces(st);
    const n = pcs.filter((q) => q.has).length;
    const col = this.setColors(st);
    const g = this.add.graphics();
    panel(g, x, y, W, H, 20, UI.panel, 0.94, col.edge, 1);
    g.lineStyle(2, col.face, 0.85);
    g.strokeRoundedRect(x + 5, y + 5, W - 10, H - 10, 16);
    c.add(g);
    // sol sütun: ad, tür, ilerleme, ödül ya da fiyat
    c.add(fitText(txt(this, x + 22, y + 32, '', 24, '#ffffff', 900).setOrigin(0, 0.5), `${st.name} Seti`, 190, 24, 18));
    let sub = st.type === 'pass' ? 'Küt Pass · satılmaz' : 'KP seti · %25 indirim';
    if (st.type === 'usta') {
      const [a, b] = setTiers(st);
      sub = `Usta seti · ${TIER_NAMES[a - 1]} → ${TIER_NAMES[b - 1]}`;
    }
    c.add(txt(this, x + 22, y + 60, sub, 14, UI.muted, 900).setOrigin(0, 0.5));
    const done = n === pcs.length;
    c.add(txt(this, x + 22, y + 98, `${n} / ${pcs.length}`, 30, done ? UI.greenHex : UI.goldHex, 900).setOrigin(0, 0.5));
    const pb = this.add.graphics();
    groove(pb, x + 22, y + 120, 184, 16, 8, 0.95);
    if (n > 0) {
      pb.fillStyle(done ? 0x5fe08a : col.face, 1);
      pb.fillRoundedRect(x + 24, y + 122, Math.max(12, 180 * (n / pcs.length)), 12, 6);
    }
    c.add(pb);
    if (st.type === 'usta') {
      if (done) {
        const md = this.add.graphics();
        md.fillStyle(col.edge, 1);
        star8(md, x + 186, y + 98, 17, 0.7);
        md.fillStyle(col.face, 1);
        star8(md, x + 186, y + 96, 17, 0.7);
        c.add(md);
      }
      c.add(txt(this, x + 22, y + 155, done ? 'Set rozeti kazanıldı ✓' : 'Tamamla: set rozeti', 14, done ? UI.greenHex : UI.cream, 900).setOrigin(0, 0.5));
    } else if (st.type === 'pass') {
      c.add(txt(this, x + 22, y + 155, done ? 'Hepsi senin ✓' : "Pass'te birer birer", 14, done ? UI.greenHex : UI.cream, 900).setOrigin(0, 0.5));
    } else {
      const pr = setPrice(st);
      if (pr.left > 0) {
        c.add(this.add.image(x + 32, y + 155, 'coin').setScale(0.36));
        const sp = txt(this, x + 50, y + 155, fmt(pr.set), 19, UI.goldHex, 900).setOrigin(0, 0.5);
        const old = txt(this, sp.x + sp.width + 10, y + 156, fmt(pr.full), 14, UI.muted, 900).setOrigin(0, 0.5);
        const strike = this.add.graphics();
        strike.lineStyle(2, 0xb5452f, 1);
        strike.lineBetween(old.x - 2, old.y, old.x + old.width + 2, old.y);
        c.add([sp, old, strike]);
      } else c.add(txt(this, x + 22, y + 155, done ? 'Hepsi senin ✓' : 'Parçaları tamam', 14, done ? UI.greenHex : UI.goldHex, 900).setOrigin(0, 0.5));
    }
    // beş parça
    pcs.forEach((q, i) => {
      const bx = x + 222 + i * 160;
      const by = y + 12;
      const bw = 150;
      const bh = 154;
      const bg = this.add.graphics();
      bg.fillStyle(0x06191b, 0.85);
      bg.fillRoundedRect(bx, by, bw, bh, 14);
      const u = q.item ? ustaOf(q.item) : null;
      bg.lineStyle(2, q.has ? 0x5fe08a : u ? MEDAL[u.tier].face : UI.stroke, q.has ? 0.9 : 0.7).strokeRoundedRect(bx, by, bw, bh, 14);
      c.add(bg);
      // çerçevede hilal/taç süsü yukarı taşar: çerçeve biraz küçük ve aşağıda
      this.preview(c, q.item, bx + bw / 2, by + (q.kind === 'frame' ? 58 : q.kind === 'felt' ? 52 : 50), q.kind === 'rack' ? 0.62 : q.kind === 'frame' ? 0.6 : 0.56);
      if (u && !q.has) {
        // kilitli usta parçası: önizleme hafif karartılır, köşede kilit
        const sh = this.add.graphics();
        sh.fillStyle(0x06191b, 0.42);
        sh.fillRoundedRect(bx + 2, by + 2, bw - 4, 96, 12);
        sh.fillStyle(0x0b2a2d, 1);
        sh.fillCircle(bx + bw - 20, by + 20, 14);
        sh.lineStyle(2, MEDAL[u.tier].face, 0.9).strokeCircle(bx + bw - 20, by + 20, 14);
        c.add([sh, this.add.image(bx + bw - 20, by + 20, icon('lock')).setScale(0.16)]);
      }
      c.add(fitText(txt(this, bx + bw / 2, by + 112, '', 15, '#ffffff', 900).setOrigin(0.5), q.name, bw - 14, 15, 13));
      let stt = '';
      let sc = UI.cream;
      if (q.has) {
        stt = '✓ Senin';
        sc = UI.greenHex;
      } else if (u) stt = `${u.def.name} ${fmt(u.cur)}/${fmt(u.goal)}`;
      else if (passPieceText(q)) stt = passPieceText(q)!;
      else if (birlestirilebilir(q.id)) {
        stt = 'Birleştir';
        sc = UI.goldHex;
      } else {
        stt = `${fmt(q.price)} KP`;
        sc = UI.goldHex;
      }
      c.add(fitText(txt(this, bx + bw / 2, by + 136, '', 13, sc, 900).setOrigin(0.5), stt, bw - 12, 13, 13));
      if (q.item) {
        const hit = this.add.zone(bx, by, bw, bh).setOrigin(0).setInteractive({ useHandCursor: true });
        onTap(hit, () => this.showThemePreview(q.item!));
        c.add(hit);
      }
    });
    // sağ sütun: düğmeler
    const rx = x + W - 92;
    const btns: { label: string; color: number; ic: IconName | null; run: () => void; on: boolean }[] = [];
    if (st.type === 'kp' && setPrice(st).left > 0) btns.push({ label: 'Seti al', color: UI.amber, ic: null, run: () => this.showSetBuy(st), on: true });
    btns.push({ label: 'Seti tak', color: UI.green, ic: 'check', run: () => this.wearSet(st), on: n > 0 });
    btns.push({ label: 'Önizle', color: UI.slate, ic: null, run: () => this.showSetPreview(st), on: true });
    const step = btns.length === 3 ? 52 : 64;
    const y0b = y + H / 2 - ((btns.length - 1) * step) / 2;
    btns.forEach((b, i) => {
      const bt = new Button(this, rx, y0b + i * step, 156, 46, b.label, b.run, b.color, 17);
      if (b.ic) bt.setIcon(icon(b.ic), 18);
      bt.setEnabled(b.on);
      c.add(bt);
    });
  }

  /** "Seti tak": sahip olunan parçaların hepsi tek dokunuşla takılır (eksik türde bugünkü parça kalır). */
  private wearSet(st: ThemeSet) {
    const n = wearSet(st.id);
    createTextures(this);
    this.sheet?.destroy();
    this.sheet = null;
    this.redraw();
    showNotice(this, 'success', `${st.name} Seti takıldı · ${n} eşya`);
  }

  /** §72 set önizlemesi (ⓘ): örnek masa beş parçayla; sağda parça listesi. */
  private showSetPreview(st: ThemeSet) {
    if (this.pv) return;
    sfx.select();
    this.sheet?.destroy();
    this.sheet = null;
    const pcs = setPieces(st);
    const n = pcs.filter((q) => q.has).length;
    const col = this.setColors(st);
    const c = this.add.container(0, 0).setDepth(2000);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
    c.add(dim);
    const W = 1160;
    const H = 632;
    const X0 = GAME_W / 2 - W / 2;
    const Y0 = 52;
    c.add(this.add.zone(GAME_W / 2, Y0 + H / 2, W, H).setInteractive());
    const g = this.add.graphics();
    panel(g, X0, Y0, W, H, 26, UI.panel, 0.99, col.edge, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, Y0, `ÖNİZLEME · ${st.name.toLocaleUpperCase('tr')} SETİ`));
    const IW = 768;
    const IH = (IW * GAME_H) / GAME_W;
    const IX = X0 + 24;
    const IY = Y0 + 62;
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(IX - 4, IY - 4, IW + 8, IH + 8, 14);
    const RX = IX + IW + 26;
    const RW = X0 + W - 24 - RX;
    c.add(fitText(txt(this, RX, IY + 4, '', 30, '#ffffff', 900).setOrigin(0, 0), `${st.name} Seti`, RW, 30, 20));
    c.add(txt(this, RX, IY + 46, st.type === 'usta' ? 'Usta seti · satılmaz' : st.type === 'pass' ? 'Küt Pass seti · satılmaz' : 'KP seti · %25 indirim', 17, UI.muted, 800).setOrigin(0, 0));
    c.add(txt(this, RX, IY + 84, `${n} / ${pcs.length} eşya senin`, 20, n === pcs.length ? UI.greenHex : UI.goldHex, 900).setOrigin(0, 0.5));
    pcs.forEach((q, i) => {
      const ry = IY + 120 + i * 54;
      const rg = this.add.graphics();
      rg.fillStyle(q.has ? 0x173f2e : 0x0d2c30, 0.95);
      rg.fillRoundedRect(RX, ry, RW, 48, 12);
      c.add(rg);
      const kn = SHOP_KINDS.find((k) => k.kind === q.kind)?.label ?? '';
      c.add(txt(this, RX + 12, ry + 12, kn, 13, UI.muted, 900).setOrigin(0, 0.5));
      c.add(fitText(txt(this, RX + 12, ry + 34, '', 16, '#ffffff', 900).setOrigin(0, 0.5), q.name, RW - 150, 16, 13));
      const u = q.item ? ustaOf(q.item) : null;
      const pt = passPieceText(q);
      const s2 = q.has ? 'Senin ✓' : u ? `${u.tierName} · ${fmt(u.cur)}/${fmt(u.goal)}` : pt ? pt : `${fmt(q.price)} KP`;
      c.add(txt(this, RX + RW - 12, ry + 24, s2, 14, q.has ? UI.greenHex : u || pt ? UI.cream : UI.goldHex, 900).setOrigin(1, 0.5));
    });
    const say = 'Çerçeve oyuncu kartında, ıstaka herkese görünür.';
    c.add(txt(this, RX, IY + 400, say, 15, UI.cream, 800, { wordWrap: { width: RW } }).setOrigin(0, 0));
    const act =
      st.type === 'kp' && setPrice(st).left > 0
        ? new Button(this, RX + RW / 2, Y0 + H - 52, RW, 58, `Seti al · ${fmt(setPrice(st).set)}`, () => close(() => this.showSetBuy(st)), UI.amber, 20)
        : new Button(this, RX + RW / 2, Y0 + H - 52, RW, 58, 'Seti tak', () => close(() => this.wearSet(st)), UI.green, 20).setIcon(icon('check'), 22);
    if (st.type !== 'kp') act.setEnabled(n > 0);
    c.add(act);
    // bugünkü ↔ bu (beş parça birlikte)
    const ty = IY + IH + 38;
    const segW = 150;
    const note = txt(this, IX, ty, '', 15, UI.muted, 800).setOrigin(0, 0.5);
    c.add(note);
    let cur = false;
    const segs = [true, false].map((isCur, i) => {
      const b = new Button(this, IX + IW / 2 + (i - 0.5) * (segW + 8), ty, segW, 46, isCur ? 'Bugünkü' : 'Set', () => {
        if (cur === isCur) return;
        cur = isCur;
        paint();
        draw();
      }, UI.slate, 18);
      c.add(b);
      return b;
    });
    const paint = () => {
      segs.forEach((b, i) => b.setSelected((i === 0) === cur, UI.slate));
      note.setText(cur ? 'Şu an kullandığın' : 'Beş eşya birlikte');
    };
    const fields: Record<string, string> = {};
    for (const q of pcs) if (q.item) fields[themeSlot(q.kind)] = q.id;
    const draw = () => {
      // set satırlarındaki parça görselleri canlı dokuları kullanır: önizleme dokuları çizilirken arka sayfa gizli
      this.body?.setVisible(false);
      setThemePreview(cur ? null : fields);
      const v: Vitrin = { x: IX, y: IY, w: IW, h: IH, card: false };
      const data: TableData = { mode: 'solo', vitrin: v };
      if (this.scene.isActive('table')) this.scene.get('table').scene.restart(data);
      else this.scene.launch('table', data);
    };
    let closed = false;
    const close = (then?: () => void) => {
      if (closed) return;
      closed = true;
      opening.remove(false);
      this.scene.stop('table');
      setThemePreview(null);
      createTextures(this);
      createThemePreviews(this);
      this.pv = null;
      popOut(this, c);
      if (then) then();
      else this.redraw();
    };
    onTap(dim, () => close());
    c.add(new Button(this, X0 + W - 10, Y0 + 10, 46, 46, '', () => close(), UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
    paint();
    popIn(this, c);
    const opening = this.time.delayedCall(motionReduced() ? 0 : DUR.slow, draw);
    this.pv = { c, close };
  }

  /** §72 KP seti "Seti al" onayı: kalan parçalar, indirim, ödenecek, bakiye. */
  showSetBuy(st: ThemeSet) {
    const pcs = setPieces(st);
    const pr = setPrice(st);
    const p = profile();
    const enough = p.kp >= pr.set;
    const c = this.add.container(0, 0).setDepth(2600);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
    c.add(dim);
    const W = 780;
    const H = 470;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2 + 14;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 26, UI.panel, 0.99, UI.gold, 1);
    c.add(g);
    c.add(this.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
    c.add(header(this, GAME_W / 2, y0, `${st.name.toLocaleUpperCase('tr')} SETİ`));
    const close = () => popOut(this, c);
    onTap(dim, close);
    // beş parça
    const bw = 136;
    const gap = 10;
    const sx = GAME_W / 2 - (5 * bw + 4 * gap) / 2;
    pcs.forEach((q, i) => {
      const bx = sx + i * (bw + gap);
      const by = y0 + 44;
      const bg = this.add.graphics();
      bg.fillStyle(0x06191b, 0.9).fillRoundedRect(bx, by, bw, 150, 14);
      bg.lineStyle(2, q.has ? 0x5fe08a : UI.gold, q.has ? 0.9 : 0.8).strokeRoundedRect(bx, by, bw, 150, 14);
      c.add(bg);
      if (q.item) this.preview(c, q.item, bx + bw / 2, by + (q.kind === 'frame' ? 56 : 50), q.kind === 'rack' ? 0.56 : q.kind === 'frame' ? 0.56 : 0.5);
      c.add(fitText(txt(this, bx + bw / 2, by + 108, '', 15, '#ffffff', 900).setOrigin(0.5), q.name, bw - 12, 15, 13));
      c.add(txt(this, bx + bw / 2, by + 132, q.has ? '✓ Senin' : birlestirilebilir(q.id) ? 'Birleştir' : `${fmt(q.price)} KP`, 13, q.has ? UI.greenHex : UI.goldHex, 900).setOrigin(0.5));
      if (q.has) {
        const sh = this.add.graphics();
        sh.fillStyle(0x06191b, 0.45).fillRoundedRect(bx + 2, by + 2, bw - 4, 92, 12);
        c.add(sh);
      }
    });
    // hesap
    const lx = x0 + 120;
    const rx = x0 + W - 120;
    const row = (y: number, a: string, b: string, col: string, size = 18) => {
      c.add(txt(this, lx, y, a, size, UI.cream, 800).setOrigin(0, 0.5));
      c.add(txt(this, rx, y, b, size, col, 900).setOrigin(1, 0.5));
    };
    const off = pr.full - pr.set;
    row(y0 + 230, `Kalan ${pr.left} eşya, tek tek`, `${fmt(pr.full)} KP`, UI.cream);
    row(y0 + 264, `Set indirimi (%${Math.round(SET_DISCOUNT * 100)})`, `−${fmt(off)} KP`, UI.greenHex);
    const ln = this.add.graphics();
    ln.lineStyle(2, UI.stroke, 0.5).lineBetween(lx, y0 + 290, rx, y0 + 290);
    c.add(ln);
    c.add(txt(this, lx, y0 + 322, 'Ödenecek', 22, '#ffffff', 900).setOrigin(0, 0.5));
    const pay = txt(this, rx, y0 + 322, fmt(pr.set), 30, UI.goldHex, 900).setOrigin(1, 0.5);
    c.add([pay, this.add.image(pay.x - pay.width - 22, y0 + 322, 'coin').setScale(0.46)]);
    const after = p.kp - pr.set;
    c.add(txt(this, rx, y0 + 358, enough ? `Sonra kalan: ${fmt(after)} KP` : `KP yetmiyor: ${fmt(-after)} eksik`, 15, enough ? UI.muted : UI.redHex, 900).setOrigin(1, 0.5));
    c.add(txt(this, lx, y0 + 358, 'Sahip olduğun eşyaya yeniden ödemezsin.', 15, UI.muted, 800).setOrigin(0, 0.5));
    // çift dokunuş iki kez ödetmez: buySet ikinci çağrıda kalan parça bulamaz ('owned'); düğme de ilk dokunuşta kapanır
    const buy = new Button(this, GAME_W / 2 - 130, y0 + H - 60, 250, 60, `Al · ${fmt(pr.set)}`, () => {
      buy.setEnabled(false);
      // yedi parçası tamam eşya bu alımda yok (birleştirilir): anda da görünmez
      const alinan = pcs.filter((q) => !birlestirilebilir(q.id));
      const yeni = alinan.filter((q) => !q.has).map((q) => q.id);
      const harcama = harcamaTut(this);
      const r = buySet(st.id);
      if (r !== 'ok') {
        harcama.birak();
        if (r === 'poor') showNotice(this, 'warn', 'KP yetmiyor');
        close();
        return;
      }
      close();
      this.alim = alimAni(this, {
        parcalar: alinan.map((q) => q.item),
        yeni,
        ad: `${st.name} Seti`,
        alt: `${alinan.length} eşya`,
        damga: alinan.length === pcs.length ? 'SET SENİN' : 'SENİN',
        harcama,
        bitince: () => {
          this.alim = null;
          this.redraw();
          showNotice(this, 'success', `${st.name} Seti senin · 5 eşya`);
        },
      });
    }, UI.green, 21);
    buy.setEnabled(enough);
    c.add(buy);
    c.add(new Button(this, GAME_W / 2 + 140, y0 + H - 60, 200, 60, 'Vazgeç', close, UI.slate, 20));
    popIn(this, c);
    return c;
  }

  /** Satın alma onayı: alttan açılan sayfa (KP harcayan her işlem onaylı). */
  private confirmBuy(t: ThemeItem) {
    this.sheet?.destroy();
    const p = profile();
    const c = this.add.container(0, 0).setDepth(2000);
    this.sheet = c;
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
    const sheet = this.add.container(0, GAME_H);
    const close = () => {
      dim.disableInteractive();
      this.tweens.add({ targets: sheet, y: GAME_H, duration: 180, ease: 'Cubic.easeIn' });
      // karartma yerinde söner (§48)
      backdropOut(this, dim, () => c.destroy());
      this.sheet = null;
    };
    dim.on('pointerdown', close);
    c.add(dim);
    c.add(sheet);
    const W = 640;
    const H = 300;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H - H;
    const g = this.add.graphics();
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(x0 - 3, y0 - 3, W + 6, H + 40, 30);
    g.fillStyle(UI.stroke, 1);
    g.fillRoundedRect(x0 - 1, y0 - 1, W + 2, H + 40, 29);
    g.fillStyle(0x0f3337, 1);
    g.fillRoundedRect(x0 + 2, y0 + 2, W - 4, H + 40, 27);
    g.fillStyle(0xffffff, 0.3);
    g.fillRoundedRect(GAME_W / 2 - 34, y0 + 12, 68, 7, 4); // tutamaç
    sheet.add(g);
    const pv = this.add.graphics();
    pv.fillStyle(0x06191b, 0.85);
    pv.fillRoundedRect(x0 + 28, y0 + 40, 210, 150, 16);
    sheet.add(pv);
    this.preview(sheet, t, x0 + 133, y0 + 115, 0.9);
    const kindName = SHOP_KINDS.find((k) => k.kind === t.kind)?.label ?? '';
    sheet.add(txt(this, x0 + 262, y0 + 52, `${t.name}`, 30, '#ffffff', 900));
    const kt = txt(this, x0 + 262, y0 + 92, kindName, 17, UI.muted, 800);
    sheet.add(kt);
    // K15: eldeki parçalar ne olacak, almadan önce yazar
    const nos = parcalar(t.id).length;
    const dd = derece(t);
    const pkp = nos && dd && dd !== 'siradan' ? nos * (parcaView()?.oran?.kp[dd] ?? 0) : 0;
    if (pkp) sheet.add(fitText(txt(this, kt.x + kt.width + 14, y0 + 92, '', 16, UI.greenHex, 900), `${nos} parçan ${fmt(pkp)} ${KP} olacak`, 350 - kt.width - 14, 16, 13));
    sheet.add(this.add.image(x0 + 276, y0 + 144, 'coin').setScale(0.5));
    sheet.add(txt(this, x0 + 298, y0 + 144, `${fmt(t.price)} ${KP} harcanacak`, 20, UI.goldHex, 900).setOrigin(0, 0.5));
    sheet.add(txt(this, x0 + 262, y0 + 172, `Kalan: ${fmt(p.kp - t.price)} ${KP} · açınca hemen kullanılır`, 16, UI.cream, 800));
    sheet.add(new Button(this, GAME_W / 2 - 150, y0 + 240, 270, 60, 'Vazgeç', close, UI.slate, 20));
    let alindi = false;
    sheet.add(
      new Button(this, GAME_W / 2 + 150, y0 + 240, 270, 60, 'Aç', () => {
        if (alindi) return; // çift dokunuş
        alindi = true;
        const harcama = harcamaTut(this);
        const r = buyTheme(t.id);
        if (r !== 'ok') {
          harcama.birak();
          sfx.error();
          close();
          return;
        }
        // KP ve parça yazıldı: an yalnız gösterir, sonunda sahne yeni görünümle açılır
        close();
        this.alim = alimAni(this, {
          parcalar: [t],
          yeni: [t.id],
          ad: t.name,
          alt: kindName,
          damga: 'SENİN',
          harcama,
          bitince: () => this.scene.restart({ tab: PROFILE_TAB.magaza, shopKind: t.kind, shopPage: this.shopPage, toast: `${t.name} açıldı ve kullanılıyor!` } satisfies ProfileData),
        });
      }, UI.green, 22).setIcon(icon('check'), 26),
    );
    backdropIn(this, dim);
    this.tweens.add({ targets: sheet, y: 0, duration: 260, ease: 'Back.easeOut' });
  }
}
