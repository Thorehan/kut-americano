import Phaser from 'phaser';
import { NoticeKind, noticeMs, showNotice, takeNotice } from './notice';
import { txt } from './text';
import { motionReduced } from './tokens';

/**
 * Süreli durum göstergesi (İstişare §46, S5): uyarı kartı → kalıcı küçük şerit sayaç. Kart bugünkü
 * yerinde, bugünkü süresince görünür; sonra yerinde dönüşür (§54 K3 B): kart kendi yerinde daralıp söner,
 * şerit kendi yerinde solarak ve hafifçe büyüyüp oturarak belirir. Hiçbir şey ekranda yol almaz, logonun ya
 * da başka bir şeyin üstünden geçmez. Süre bitince şerit söner. "Animasyon: az"da dönüşüm yok: kart bugünkü gibi kapanır, şerit doğrudan belirir.
 * Bugün tek kullanan: maçtan çıkış cezası (menü, ONLINE OYNA düğmesinin üstü).
 */
export interface TimedStripOpts {
  /** Kalan süre (ms); 0 ya da altı → şerit söner. */
  left: () => number;
  /** Şeridin yeri ve boyu (merkez). */
  rect: { x: number; y: number; w: number; h: number };
  /** Şeritteki yazı (her saniye). */
  label: (leftMs: number) => string;
  /** Soldaki simge (doku anahtarı). */
  icon?: string;
  /** Çerçeve ve simge rengi. */
  color?: number;
  /** Yazı boyu (dünya px). */
  fontSize?: number;
  /** Önce bu kart gösterilir ve şeride dönüşür; yoksa şerit doğrudan belirir. */
  card?: { kind: NoticeKind; text: string; amount?: string };
  /** Şeride dokununca. */
  onTap?: () => void;
  /** Süre bitip şerit söndükten sonra. */
  onEnd?: () => void;
  depth?: number;
}

const BG = 0x06191b;
/** Yerinde dönüşüm (§54 K3 B): kart CARD_OUT_MS'de söner; şerit STRIP_AT'te başlar, toplam ≈ 450 ms. */
const CARD_OUT_MS = 180;
const STRIP_AT = 110;
const STRIP_IN_MS = 240;
const STRIP_SETTLE_MS = 100;

export class TimedStrip {
  private readonly scene: Phaser.Scene;
  private readonly o: TimedStripOpts;
  private c: Phaser.GameObjects.Container | null = null;
  private text: Phaser.GameObjects.Text | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private pending: Phaser.Time.TimerEvent | null = null;
  /** Yazıyı kalan süreye göre tazeler (her saniye ve dokunulunca). */
  private tick: (() => void) | null = null;
  private dead = false;
  private morphing = false;

  constructor(scene: Phaser.Scene, opts: TimedStripOpts) {
    this.scene = scene;
    this.o = opts;
    scene.events.once('shutdown', () => this.destroy());
    if (opts.left() <= 0) {
      this.dead = true;
      return;
    }
    const card = opts.card;
    if (!card) {
      this.build(1, true);
      return;
    }
    showNotice(scene, card.kind, card.text, { amount: card.amount });
    if (motionReduced()) {
      this.build(1, true);
      return;
    }
    // kartın kendi süresi dolunca dönüşür (kart dokunularak kapatıldıysa şerit doğrudan belirir)
    this.pending = scene.time.delayedCall(noticeMs(card.text), () => {
      this.pending = null;
      if (this.dead) return;
      const got = takeNotice(scene, card.text);
      if (!got) return void this.build(1, true);
      this.morph(got.c);
    });
  }

  /** Şerit (ya da dönüşüm) hâlâ ekranda mı / gelecek mi. */
  get active(): boolean {
    return !this.dead;
  }

  /** Dikkat çekmek için kısa sallanma (dönüşüm sürerken yok sayılır). */
  shake() {
    this.tick?.(); // ayrıntı penceresiyle aynı süreyi göstersin (süre bittiyse şerit söner)
    const c = this.c;
    if (!c?.active || this.morphing || motionReduced()) return;
    const x0 = this.o.rect.x;
    this.scene.tweens.killTweensOf(c);
    c.setX(x0).setScale(1);
    this.scene.tweens.add({ targets: c, x: x0 + 6, duration: 45, yoyo: true, repeat: 3, onComplete: () => c.setX(x0) });
  }

  destroy() {
    this.dead = true;
    this.pending?.remove(false);
    this.timer?.remove(false);
    this.pending = this.timer = null;
    this.tick = null;
    if (this.c?.active) this.c.destroy();
    this.c = null;
  }

  private frame(g: Phaser.GameObjects.Graphics, w: number, h: number, r: number) {
    const color = this.o.color ?? 0xd8433a;
    g.clear();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, r);
    g.fillStyle(BG, 0.97);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.lineStyle(3, color, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  }

  /** Şeridi kur; `alpha` içerik saydamlığı (dönüşümde 0'dan başlar); fadeIn: yerinde solarak belirir. */
  private build(alpha: number, fadeIn = false) {
    const { rect, color = 0xd8433a, fontSize = 26 } = this.o;
    const s = this.scene;
    const g = s.add.graphics();
    this.frame(g, rect.w, rect.h, 12);
    const t = txt(s, 0, 0, this.o.label(this.o.left()), fontSize, '#ffffff', 900).setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [g, t];
    let ic: Phaser.GameObjects.Image | null = null;
    if (this.o.icon && s.textures.exists(this.o.icon)) {
      ic = s.add.image(0, 0, this.o.icon).setDisplaySize(fontSize, fontSize).setTint(color);
      parts.push(ic);
    }
    const place = () => {
      const iw = ic ? fontSize + 10 : 0;
      const x = -(t.width + iw) / 2;
      if (ic) ic.setPosition(x + fontSize / 2, 0);
      t.setPosition(x + iw + t.width / 2, 0);
    };
    place();
    const hit = s.add.zone(0, 0, rect.w, rect.h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => this.o.onTap?.());
    parts.push(hit);
    const c = s.add.container(rect.x, rect.y, parts).setDepth(this.o.depth ?? 10);
    t.setAlpha(alpha);
    ic?.setAlpha(alpha);
    this.c = c;
    this.text = t;
    // doğrudan beliriş (menüye dönüş, kart dokunularak kapatıldı); "Animasyon: az"da anında
    if (fadeIn && !motionReduced()) {
      c.setAlpha(0);
      s.tweens.add({ targets: c, alpha: 1, duration: 200 });
    }
    this.tick = () => {
      if (!t.active) return;
      const left = this.o.left();
      if (left <= 0) return this.end();
      t.setText(this.o.label(left));
      place();
    };
    this.timer = s.time.addEvent({ delay: 1000, loop: true, callback: () => this.tick?.() });
    return { c, g, t, ic };
  }

  private morph(card: Phaser.GameObjects.Container) {
    const s = this.scene;
    this.morphing = true;
    // kart yerinde (merkezine doğru) daralıp söner
    s.tweens.killTweensOf(card);
    card.setX((card.getData('x0') as number | undefined) ?? card.x); // sallanma yarıda kesildiyse yerine
    s.tweens.add({ targets: card, scaleX: 0.4, scaleY: 0.85, alpha: 0, duration: CARD_OUT_MS, ease: 'Cubic.easeIn', onComplete: () => card.destroy() });
    // şerit kendi yerinde: saydamdan, 0,92 → 1,03 → 1
    const { c } = this.build(1);
    c.setAlpha(0).setScale(0.92);
    s.tweens.add({
      targets: c,
      alpha: 1,
      scale: 1.03,
      delay: STRIP_AT,
      duration: STRIP_IN_MS,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!c.active) return void (this.morphing = false);
        s.tweens.add({ targets: c, scale: 1, duration: STRIP_SETTLE_MS, ease: 'Quad.easeInOut', onComplete: () => (this.morphing = false) });
      },
    });
  }

  private end() {
    this.timer?.remove(false);
    this.timer = null;
    this.tick = null;
    const c = this.c;
    this.c = null;
    this.dead = true;
    const done = () => {
      c?.destroy();
      this.o.onEnd?.();
    };
    if (!c?.active || motionReduced()) return done();
    c.each((o: Phaser.GameObjects.GameObject) => o.input && o.disableInteractive());
    this.scene.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: done });
  }
}
