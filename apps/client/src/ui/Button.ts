import Phaser from 'phaser';
import { FONT, RENDER_SCALE, TEXT_RES } from '../layout';
import { haptic, sfx } from '../sfx';
import { sallanma } from './sallan';
import { EASE, HAPTIC, decorative, dur } from './tokens';

/**
 * "Çini" buton: mobil oyunlardaki gibi kalın, basılabilir görünen şeker buton — parlak yüz,
 * altta koyu "dudak" (derinlik), üstte ışık bandı, köşede küçük çini yıldızı. Yazı beyaz ve
 * koyu konturlu. Görünüm, boyut+renk+durum başına bir kez çizilip doku olarak saklanır.
 */

interface Finish {
  top: string;
  bottom: string;
  /** Alt dudak (derinlik) ve yazı konturu. */
  lip: string;
  text: string;
}

/** Eski renk kodlarını yeni malzemelere eşler (çağıran kodlar değişmeden yeni görünümü alır). */
const FINISHES: Record<number, Finish> = {
  0x2e9a5c: { top: '#5fe08a', bottom: '#21a957', lip: '#11743a', text: '#ffffff' }, // yeşil: ana eylem
  0x2f8f57: { top: '#5fe08a', bottom: '#21a957', lip: '#11743a', text: '#ffffff' },
  0x2d68b8: { top: '#5cc0ff', bottom: '#2384e0', lip: '#14589e', text: '#ffffff' }, // çini mavisi
  0xc0453a: { top: '#ff8a7a', bottom: '#e8483c', lip: '#a52a22', text: '#ffffff' }, // nar
  0x31574a: { top: '#3d8f94', bottom: '#256a70', lip: '#123f43', text: '#ffffff' }, // turkuaz cam (ikincil)
  0x8a6420: { top: '#ffd76a', bottom: '#ffa928', lip: '#bd6d06', text: '#ffffff' }, // safran
  0x5b3f8f: { top: '#c39bff', bottom: '#8a55ec', lip: '#5a2fb0', text: '#ffffff' }, // lale moru
  0x7a4bb8: { top: '#c39bff', bottom: '#8a55ec', lip: '#5a2fb0', text: '#ffffff' },
  0xf5c451: { top: '#fff1b0', bottom: '#ffc845', lip: '#c58a0c', text: '#5a3300' }, // seçili: parlak safran
  0x5f6c6d: { top: '#879495', bottom: '#5f6c6d', lip: '#343c3d', text: '#ffffff' }, // gri: kapalı satın alma (KP Al)
};

/** Butonun alt "dudağı" (basılabilirlik derinliği). */
const LIP = 5;
/** Basılıyken dudak bu kadar kalır: yüz (LIP − PRESSED_LIP) px aşağı "çöker" (§26 G1). */
const PRESSED_LIP = 2;

function hex(n: number) {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function shade(c: string, f: number): string {
  const n = parseInt(c.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function finishFor(color: number): Finish {
  return FINISHES[color] ?? { top: shade(hex(color), 1.3), bottom: hex(color), lip: shade(hex(color), 0.55), text: '#ffffff' };
}

/** Küçük 8 köşeli çini yıldızı (iki iç içe kare). */
function star8(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.62;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Ödül ve video düğmelerinin süsü (nefes efektinin yerine; ölçek hiç değişmez):
 * odul = ödül ALMA düğmeleri ve sıradaki hamlenin düğmesi (setCall): yüzün üstünden yatık ince ışık, 0,6 sn geçiş, 3,5 sn ara.
 * video = video İZLEME düğmeleri: daha geniş ve parlak ışık, 1,6 sn ara (köşe etiketi ayrıca verilir).
 */
export type ShineKind = 'odul' | 'video';
const SHINE: Record<ShineKind, { band: number; alpha: number; gap: number }> = {
  odul: { band: 26, alpha: 0.34, gap: 3500 },
  video: { band: 38, alpha: 0.52, gap: 1600 },
};
const SHINE_MS = 600;
let shineSeq = 0;

/** Butonun dokusunu (bir kez) çizer ve anahtarını döndürür. */
function buttonTexture(scene: Phaser.Scene, w: number, h: number, color: number, hover: boolean, pressed = false): string {
  const key = `btn-${w}x${h}-${color.toString(16)}-${pressed ? 'p' : hover ? 'h' : 'n'}`;
  if (scene.textures.exists(key)) return key;
  const S = RENDER_SCALE * 1.4; // keskin kenar için büyük çiz
  const pad = 8;
  const W = Math.ceil((w + pad * 2) * S);
  const H = Math.ceil((h + pad * 2) * S);
  const tex = scene.textures.createCanvas(key, W, H);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.scale(S, S);
  ctx.translate(pad, pad);
  const f = finishFor(color);
  const r = Math.min(18, h * 0.34);
  const fullLip = Math.min(LIP, h * 0.1);
  // basılıyken yüz aşağı iner, dudak incelir, gölge daralır ("çökme")
  const drop = pressed ? Math.max(0, fullLip - PRESSED_LIP) : 0;
  const fh = h - fullLip; // yüz yüksekliği (basılıyken de aynı; yalnız yeri değişir)

  // yumuşak gölge
  ctx.save();
  ctx.shadowColor = pressed ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = pressed ? 3 : 7;
  ctx.shadowOffsetY = pressed ? 1 : 3;
  rr(ctx, 0, 0, w, h, r);
  ctx.fillStyle = f.lip;
  ctx.fill();
  ctx.restore();

  // koyu dış hat + alt dudak
  rr(ctx, 0, 0, w, h, r);
  ctx.fillStyle = f.lip;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(10,20,22,0.55)';
  ctx.stroke();

  // yüz (basılıyken drop kadar aşağıda)
  ctx.translate(0, drop);
  rr(ctx, 1.5, 1.5, w - 3, fh - 1.5, Math.max(2, r - 1.5));
  const face = ctx.createLinearGradient(0, 0, 0, fh);
  face.addColorStop(0, hover ? shade(f.top, 1.07) : f.top);
  face.addColorStop(1, hover ? shade(f.bottom, 1.07) : f.bottom);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // üst ışık bandı (yumuşak, yuvarlak)
  rr(ctx, 6, 4, w - 12, fh * 0.42, Math.max(2, r - 5));
  const gloss = ctx.createLinearGradient(0, 4, 0, 4 + fh * 0.42);
  gloss.addColorStop(0, 'rgba(255,255,255,0.55)');
  gloss.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = gloss;
  ctx.fill();
  // köşede soluk çini yıldızı (imza detay)
  if (w >= 90 && h >= 40) {
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffffff';
    star8(ctx, w - fh * 0.34, fh * 0.62, fh * 0.26);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // ince iç ışık çizgisi
  rr(ctx, 3, 3, w - 6, fh - 4, Math.max(2, r - 3));
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.translate(0, -drop);
  tex.refresh();
  return key;
}

let measure: CanvasRenderingContext2D | null = null;
function measureCtx(): CanvasRenderingContext2D {
  measure ??= document.createElement('canvas').getContext('2d')!;
  return measure;
}

const inkBoxes = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
/** K26: dokunun görünen pikselleri (0–1, saydam pay hariç); bir kez ölçülür. */
function inkBox(scene: Phaser.Scene, key: string) {
  let b = inkBoxes.get(key);
  if (b) return b;
  b = { x0: 0, y0: 0, x1: 1, y1: 1 };
  try {
    const f = scene.textures.getFrame(key);
    const c = document.createElement('canvas');
    c.width = f.cutWidth;
    c.height = f.cutHeight;
    const g = c.getContext('2d')!;
    g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3] > 128) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 >= 0) b = { x0: x0 / c.width, y0: y0 / c.height, x1: (x1 + 1) / c.width, y1: (y1 + 1) / c.height };
  } catch {
    // ölçülemezse kutunun kendisi
  }
  inkBoxes.set(key, b);
  return b;
}

/** Pirinç çerçeveli, basınca çöken, devre dışıyken soluk buton. İsteğe bağlı ikon alır. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;
  private icon: Phaser.GameObjects.Image | null = null;
  private enabled = true;
  /** Sönükken basılınca ayrıca çalışır (ör. nedenini tek satırla söylemek). */
  private sonukBasis: (() => void) | null = null;
  get isEnabled() {
    return this.enabled;
  }
  private hover = false;
  /** "Animasyon: az": ışık çizgisi yerine sabit altın çerçeve. */
  private callMark: Phaser.GameObjects.Graphics | null = null;
  /** Ödül/video ışık çizgisi (yüze kırpılmış kendi dokusu) ve köşe etiketi. */
  private shine: { img: Phaser.GameObjects.Image; key: string; tween: Phaser.Tweens.Tween } | null = null;
  private shineTag: Phaser.GameObjects.Container | null = null;
  /** Basış bu butonda başladı mı (eylem parmak kalkınca). */
  private pressed = false;
  /** Kapalı düğme sallanması sürüyor. */
  private shaking = false;
  /** Yazının dinlenme konumu (basılıyken drop kadar aşağı iner). */
  private labelY = 0;
  private labelColorFixed: string | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private bw: number,
    private bh: number,
    text: string,
    private onClick: () => void,
    private color = 0x2e9a5c,
    fontSize = 18,
  ) {
    super(scene, x, y);
    this.bg = scene.add.image(0, 0, buttonTexture(scene, bw, bh, color, false));
    this.label = scene.add
      .text(0, -Math.min(LIP, bh * 0.1) / 2 - 0.5, text, {
        fontFamily: FONT,
        fontSize: `${fontSize}px`,
        fontStyle: '900',
        color: finishFor(color).text,
        align: 'center',
        resolution: TEXT_RES,
      })
      .setOrigin(0.5);
    this.styleLabel();
    this.centerLabel();
    this.label.setX(-this.labelInkDX());
    this.add([this.bg, this.label]);
    this.setSize(bw, bh);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => {
      this.hover = true;
      this.draw();
    });
    this.on('pointerout', () => {
      this.hover = false;
      const was = this.pressed;
      this.pressed = false; // parmak butondan kaydıysa basış sayılmaz
      this.draw();
      if (was) this.release();
    });
    // "Çökme" basışı (§26 G1): parmak değince yüz 3 px iner, dudak incelir, kısa tık + titreşim;
    // eylem parmak kalkınca ve yalnız basış da bu butonda başladıysa (yoksa pencere kapanıp
    // parmak kalkışı arkadaki karta/butona gidiyordu). Bırakınca yay gibi geri gelir.
    this.on('pointerdown', () => {
      if (!this.enabled) {
        sfx.error();
        haptic(HAPTIC.error);
        this.shake();
        this.sonukBasis?.();
        return;
      }
      this.pressed = true;
      this.draw();
      this.scene.tweens.killTweensOf([this.label, ...(this.icon ? [this.icon] : [])]);
      const drop = this.drop();
      this.label.setY(this.labelY + drop);
      this.icon?.setY(this.iconY + drop);
      sfx.select();
      haptic(HAPTIC.light);
    });
    this.on('pointerup', () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
      this.release();
      if (!this.enabled) return;
      this.onClick(); // ses basışta (tık) çaldı; bırakışta ikinci ses yok
    });
    this.draw();
    scene.add.existing(this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.clearShine());
  }

  /**
   * Yüzün (alt dudak hariç) butona göre yerel dikdörtgeni; basılıyken çökmüş konumu verir.
   * Üstten geçen ışık gibi süslemeler bununla maskelenir (ölçek uygulanmamış).
   */
  faceRect() {
    const lip = Math.min(LIP, this.bh * 0.1);
    const r = Math.min(18, this.bh * 0.34);
    const drop = this.pressed && this.enabled ? this.drop() : 0;
    return { x: -this.bw / 2 + 1.5, y: -this.bh / 2 + 1.5 + drop, w: this.bw - 3, h: this.bh - lip - 1.5, r: Math.max(2, r - 1.5) };
  }

  /**
   * Kapalı düğmeye basış: kısa sallanma. Sürerken yeniden başlamaz ve x'i ayrı bir sayaçtan yürür: hızlı basışlar
   * düğmeyi kaydırmaz, düğmenin kendi tween'leri öldürülse de yerine döner.
   */
  private shake() {
    const d = dur(40);
    if (this.shaking || !d) return;
    this.shaking = true;
    const place = sallanma(this);
    const st = { v: 0 };
    this.scene.tweens.add({
      targets: st,
      v: 4,
      duration: d,
      yoyo: true,
      repeat: 1,
      onUpdate: () => this.scene && place(st.v),
      onComplete: () => {
        this.shaking = false;
        if (this.scene) place(0);
      },
    });
  }

  /** Basılıyken yüzün indiği mesafe (px). */
  private drop() {
    return Math.max(0, Math.min(LIP, this.bh * 0.1) - PRESSED_LIP);
  }

  /** Bırakış: yazı ve ikon yay gibi yerine gelir (hafif geri sekme). */
  private release() {
    if (!this.scene) return;
    const targets = [this.label, ...(this.icon ? [this.icon] : [])];
    this.scene.tweens.killTweensOf(targets);
    this.scene.tweens.add({ targets: this.label, y: this.labelY, duration: dur(140), ease: EASE.spring, easeParams: [3] });
    if (this.icon) this.scene.tweens.add({ targets: this.icon, y: this.iconY, duration: dur(140), ease: EASE.spring, easeParams: [3] });
  }

  /** Kontur ya da yazı değişince: büyük harf bandı ve grup yeniden ortalanır. */
  private relayout() {
    this.centerLabel();
    if (this.icon) {
      this.label.setX(0);
      this.layoutIcon();
    } else this.label.setX(-this.labelInkDX());
  }

  /** Yüzün (alt dudak hariç, basılmamış) dikey ortası. */
  private faceCY() {
    return -Math.min(LIP, this.bh * 0.1) / 2 + 0.75;
  }

  /**
   * K26: yazının büyük harf bandı (taban çizgisi ile büyük harf üstü arası) yüzün ortasına oturur. Harfsiz
   * etiket (yalnız emoji / simge) bugünkü yerinde kalır. Yazı ya da boy değişince yeniden çağrılır.
   */
  private centerLabel() {
    const L = this.label;
    if (!/[\p{L}\d]/u.test(L.text)) {
      this.labelY = -Math.min(LIP, this.bh * 0.1) / 2 - 0.5;
    } else {
      const st = L.style as Phaser.GameObjects.TextStyle & { _font: string; metrics: { ascent: number } };
      const ctx = measureCtx();
      ctx.font = st._font;
      const cap = ctx.measureText('H').actualBoundingBoxAscent;
      const capFromY = -L.displayOriginY + (L.padding.top ?? 0) + st.strokeThickness / 2 + st.metrics.ascent - cap / 2;
      this.labelY = this.faceCY() - capFromY;
    }
    L.setY(this.labelY);
  }

  /** Yazının mürekkebinin yatay ortası, yazının x'ine göre (kontur dahil). */
  private labelInkDX(): number {
    const L = this.label;
    if (!L.text) return 0;
    const st = L.style as Phaser.GameObjects.TextStyle & { _font: string };
    const ctx = measureCtx();
    ctx.font = st._font;
    const m = ctx.measureText(L.text);
    const a = (L.padding.left ?? 0) - m.actualBoundingBoxLeft;
    const b = (L.padding.left ?? 0) + st.strokeThickness + m.actualBoundingBoxRight;
    return (a + b) / 2 - L.displayOriginX;
  }

  /** Yazı konturu ve gölgesi: koyu dudak renginde kalın kontur (mobil oyun yazısı). */
  private styleLabel() {
    const f = finishFor(this.color);
    const dark = this.labelColorFixed ? this.labelColorFixed !== '#ffffff' : f.text !== '#ffffff';
    if (dark) this.label.setStroke('#000000', 0).setShadow(0, 1, 'rgba(255,255,255,0.4)', 0);
    else this.label.setStroke(f.lip, Math.max(3, Math.round(Number.parseInt(String(this.label.style.fontSize), 10) / 5))).setShadow(0, 2, 'rgba(0,0,0,0.35)', 0, true, false);
  }

  /** Yazının soluna ikon; yazı boşsa ikon ortalanır. Doku yoksa sessizce atlanır. */
  setIcon(key: string, size = 28): this {
    if (!this.scene.textures.exists(key)) return this;
    this.icon?.destroy();
    this.icon = this.scene.add.image(0, this.labelY, key);
    this.icon.setScale(size / Math.max(this.icon.width, this.icon.height));
    // K26: ikonun görünen pikselleri (saydam pay hariç) yüzün ortasında
    const ib = inkBox(this.scene, key);
    this.iconY = this.faceCY() - ((ib.y0 + ib.y1) / 2 - 0.5) * this.icon.displayHeight;
    this.icon.setY(this.iconY);
    this.add(this.icon);
    this.iconSize = size;
    this.layoutIcon();
    return this;
  }

  private iconSize = 0;
  private iconY = 0;

  private layoutIcon() {
    if (!this.icon) return;
    const size = this.iconSize;
    const ib = inkBox(this.scene, this.icon.texture.key);
    const iw = this.icon.displayWidth;
    const iconL = (x: number) => x + (ib.x0 - 0.5) * iw;
    const iconR = (x: number) => x + (ib.x1 - 0.5) * iw;
    if (!this.label.text) {
      this.icon.setX(-(iconL(0) + iconR(0)) / 2);
      return;
    }
    const gap = 8;
    const total = size + gap + this.label.width;
    this.icon.setX(-total / 2 + size / 2);
    this.label.setX(-total / 2 + size + gap + this.label.width / 2);
    // K26: ikon + yazı grubunun görünen mürekkebi yüzün ortasında (aralıklar aynı, grup bütün kayar)
    const st = this.label.style as Phaser.GameObjects.TextStyle & { _font: string };
    const ctx = measureCtx();
    ctx.font = st._font;
    const m = ctx.measureText(this.label.text);
    const labL = this.label.x - this.label.displayOriginX + (this.label.padding.left ?? 0) - m.actualBoundingBoxLeft;
    const labR = this.label.x - this.label.displayOriginX + (this.label.padding.left ?? 0) + st.strokeThickness + m.actualBoundingBoxRight;
    const mid = (Math.min(iconL(this.icon.x), labL) + Math.max(iconR(this.icon.x), labR)) / 2;
    this.icon.x -= mid;
    this.label.x -= mid;
  }

  /**
   * Dokunma alanını görünen butondan büyük yapar (ortalı). Küçük butonlar telefonda en az 44 CSS px
   * parmak hedefi alsın diye: 812×375'te 1 CSS px ≈ 1,92 dünya px, 44 CSS px ≈ 85 dünya px.
   */
  /** Dokunma alanı (görünenden büyük olabilir); dy: alanı aşağı (+) ya da yukarı (−) kaydırır. */
  setHitSize(w: number, h: number, dy = 0, dx = 0): this {
    const hit = this.input?.hitArea as Phaser.Geom.Rectangle | undefined;
    if (hit) hit.setTo((this.bw - w) / 2 + dx, (this.bh - h) / 2 + dy, Math.max(w, 1), Math.max(h, 1));
    return this;
  }

  /** Sönükken basılınca ses, titreşim ve sallanmanın yanında yapılacak iş; görünüşü değiştirmez. */
  setSonukBasis(fn: () => void): this {
    this.sonukBasis = fn;
    return this;
  }

  setEnabled(v: boolean): this {
    if (this.enabled !== v) {
      this.enabled = v;
      this.setAlpha(v ? 1 : 0.42);
      this.draw();
      if (!v) this.setCall(false).clearShine();
    }
    return this;
  }

  setLabel(t: string): this {
    if (this.label.text !== t) {
      this.label.setText(t);
      this.centerLabel();
      if (this.icon) {
        this.label.setX(0);
        this.layoutIcon();
      } else this.label.setX(-this.labelInkDX());
    }
    return this;
  }

  setColor(c: number): this {
    if (this.color !== c) {
      this.color = c;
      if (!this.labelColorFixed) this.label.setColor(finishFor(c).text);
      this.styleLabel();
      this.relayout();
      this.draw();
    }
    return this;
  }

  /** Yazı rengini sabitle (açık zeminlerde koyu yazı için). */
  setLabelColor(css: string): this {
    this.labelColorFixed = css === '#fff6e0' ? '#ffffff' : css;
    this.label.setColor(this.labelColorFixed);
    this.styleLabel();
    this.relayout();
    return this;
  }

  /** Seçili / seçili değil görünümü (segmentli düğmeler, sekmeler). */
  setSelected(on: boolean, offColor: number): this {
    this.labelColorFixed = null;
    this.setColor(on ? 0xf5c451 : offColor);
    this.label.setColor(finishFor(on ? 0xf5c451 : offColor).text);
    this.styleLabel();
    this.relayout();
    return this;
  }

  /**
   * Sıradaki hamlenin düğmesi (Hazırım, Kuralı Aç, Bitir!): yüzünden ödül düğmelerindeki ışık çizgisi geçer; ölçek
   * hiç değişmez. "Animasyon: az" kipinde ışık yok, sabit altın çerçeve çizilir. Aynı değerle yeniden çağrılabilir
   * (süren ışık baştan başlamaz).
   */
  setCall(on: boolean): this {
    const calm = on && !decorative();
    if (calm && !this.callMark) {
      const r = Math.min(18, this.bh * 0.34) + 4;
      this.callMark = this.scene.add.graphics();
      this.callMark.lineStyle(3, 0xffe08a, 1).strokeRoundedRect(-this.bw / 2 - 4, -this.bh / 2 - 4, this.bw + 8, this.bh + 8, r);
      this.addAt(this.callMark, 0);
    } else if (!calm && this.callMark) {
      this.callMark.destroy();
      this.callMark = null;
    }
    const lit = on && !calm && this.enabled;
    if (lit !== !!this.shine) this.setShine(lit ? 'odul' : null);
    return this;
  }

  /**
   * Işık süsü: yüzün üstünden geçen yatık ışık çizgisi; tag verilirse sağ üst köşede
   * kırmızı etiket. "Animasyon: az" kipinde ışık yok, etiket kalır. Kapalı düğmede süs yok. null: kaldırır.
   */
  setShine(kind: ShineKind | null, tag = ''): this {
    this.clearShine();
    if (!kind || !this.enabled) return this;
    if (tag) this.addShineTag(tag);
    if (!decorative()) return this;
    const { band, alpha, gap } = SHINE[kind];
    const f = this.faceRect();
    const S = RENDER_SCALE * 1.4;
    const key = `btn-shine-${++shineSeq}`;
    const tex = this.scene.textures.createCanvas(key, Math.ceil(f.w * S), Math.ceil(f.h * S));
    if (!tex) return this;
    const ctx = tex.getContext();
    const k = f.h * 0.4; // yatıklık: üst kenar alt kenardan bu kadar sağda
    const from = -(band / 2 + k + 14);
    const to = f.w + band / 2 + k;
    const strip = (x: number, w: number, a: number) => {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + k, 0);
      ctx.lineTo(x + w / 2 + k, 0);
      ctx.lineTo(x + w / 2 - k, f.h);
      ctx.lineTo(x - w / 2 - k, f.h);
      ctx.closePath();
      ctx.fill();
    };
    const paint = (t: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, tex.width, tex.height);
      ctx.setTransform(S, 0, 0, S, 0, 0);
      ctx.save();
      rr(ctx, 0, 0, f.w, f.h, f.r);
      ctx.clip();
      const x = from + t * (to - from);
      strip(x, band, alpha);
      strip(x + band / 2 + 8, 8, 0.16);
      ctx.restore();
      tex.refresh();
    };
    paint(0);
    const img = this.scene.add.image(f.x, f.y, key).setOrigin(0, 0).setScale(1 / S);
    this.addAt(img, this.getIndex(this.bg) + 1);
    const st = { t: 0 };
    const tween = this.scene.tweens.add({
      targets: st,
      t: 1,
      duration: SHINE_MS,
      delay: 700,
      repeat: -1,
      repeatDelay: gap,
      ease: EASE.inOut,
      onUpdate: () => paint(st.t),
    });
    this.shine = { img, key, tween };
    return this;
  }

  /** Sağ üst köşede kırmızı etiket (ör. "2×"): sağ kenarı düğmenin içinde, yalnız üstten yarı taşar (çerçeveli şeritte köşeye binmesin). */
  private addShineTag(text: string) {
    const t = this.scene.add
      .text(0, -1.5, text, { fontFamily: FONT, fontSize: '18px', fontStyle: '900', color: '#ffffff', resolution: TEXT_RES })
      .setOrigin(0.5);
    const w = Math.max(46, Math.ceil(t.width) + 20);
    const h = 30;
    const g = this.scene.add.graphics();
    g.fillStyle(0x7a1d16, 1).fillRoundedRect(-w / 2, -h / 2 + 3, w, h, h / 2);
    g.fillStyle(0xe8483c, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(2, 0xffffff, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    this.shineTag = this.scene.add.container(this.bw / 2 - w / 2 - 2, -this.bh / 2 - 4, [g, t]);
    this.add(this.shineTag);
  }

  private clearShine(): this {
    if (this.shine) {
      this.shine.tween.remove();
      this.shine.img.destroy();
      this.scene?.textures.remove(this.shine.key);
      this.shine = null;
    }
    this.shineTag?.destroy();
    this.shineTag = null;
    return this;
  }

  private draw() {
    const key = buttonTexture(this.scene, this.bw, this.bh, this.color, this.hover && this.enabled, this.pressed && this.enabled);
    this.bg.setTexture(key);
    this.bg.setScale(1 / (RENDER_SCALE * 1.4));
    if (this.shine) this.shine.img.setY(this.faceRect().y); // basılıyken ışık da yüzle iner
  }
}
