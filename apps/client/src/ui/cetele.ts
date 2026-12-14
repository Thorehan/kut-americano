import Phaser from 'phaser';
import { FONT } from '../layout';

/**
 * K21 (N29) C "kahvehane çetelesi": puan tablosunun kâğıt üslubu. Yalnız puan tablosunda kullanılır
 * (kullanıcı: el sonu, oyun sonu ve sıralama ekranları bugünkü oyun dilinde kalır).
 * El yazısı (Caveat) yalnız başlık ve süslerde; rakamlar, adlar ve kural adları Nunito.
 */
export const HAND_FONT = `Caveat, ${FONT}`;
const HAND_PROBE = '700 40px Caveat';
/** Caveat harfleri (U, m, l) kendi genişliğinden sağa taşar; Phaser yazı tuvali kesmesin diye sağ pay. */
export const HAND_PAD = 12;

/** Caveat açılışta yüklenmez; ilk istekte (ya da boşta) bir kez yüklenir. */
let handLoad: Promise<unknown> | null = null;
export function handFontReady(): boolean {
  return typeof document === 'undefined' || !document.fonts || document.fonts.check(HAND_PROBE);
}
export function loadHandFont(): Promise<unknown> {
  if (!handLoad) handLoad = document.fonts?.load(HAND_PROBE).catch(() => undefined) ?? Promise.resolve();
  return handLoad;
}

export const CETELE = {
  paper: 0xf0e2c2,
  fibre: 0xe2cfa5,
  pencil: 0x8b7355,
  stain: 0x9c6b3c,
  ink: '#2b2118',
  inkN: 0x2b2118,
  ink2: '#6e5d49',
  red: '#b3261e',
  redN: 0xb3261e,
  good: '#2f6b2a',
  team: ['#1f5596', '#a3441a'],
} as const;

/** Elle çizilmiş havası için tekrarlanabilir titreme: aynı tablo her açılışta aynı çizilir. */
export function wobble(seed = 7): (a: number) => number {
  let w = seed;
  return (a) => {
    w = (w * 9301 + 49297) % 233280;
    return (w / 233280 - 0.5) * a;
  };
}

/** Kurşun kalem / mürekkep çizgisi: 40 px'de bir hafif titrer. */
export function handLine(g: Phaser.GameObjects.Graphics, jit: (a: number) => number, x1: number, y1: number, x2: number, y2: number, w: number, color: number, alpha: number, j = 1.2) {
  g.lineStyle(w, color, alpha);
  g.beginPath();
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 40));
  g.moveTo(x1, y1 + jit(j));
  for (let i = 1; i <= n; i++) g.lineTo(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n + jit(j));
  g.strokePath();
}

/** Kraft kâğıt: gölge, kâğıt, lif izleri, köşede çay bardağı izi. */
export function paper(g: Phaser.GameObjects.Graphics, jit: (a: number) => number, x: number, y: number, w: number, h: number) {
  g.fillStyle(0x000000, 0.25);
  g.fillRoundedRect(x + 6, y + 8, w, h, 4);
  g.fillStyle(CETELE.paper, 1);
  g.fillRoundedRect(x, y, w, h, 4);
  g.fillStyle(CETELE.fibre, 0.5);
  for (let i = 0; i < 70; i++) g.fillRect(x + 10 + Math.abs(jit(1)) * (w - 40), y + 10 + Math.abs(jit(1)) * (h - 20), 14 + jit(10), 1.2);
  g.lineStyle(5, CETELE.stain, 0.18);
  g.strokeCircle(x + 86, y + h - 40, 30);
  g.lineStyle(2, CETELE.stain, 0.14);
  g.strokeCircle(x + 90, y + h - 37, 26);
}

/** Çetele çentikleri: biten her el bir çizik, beşte bir kırmızı çapraz. Kapladığı genişliği döndürür. */
export function tally(g: Phaser.GameObjects.Graphics, jit: (a: number) => number, x: number, y: number, n: number): number {
  for (let i = 0; i < n; i++) {
    const gx = x + Math.floor(i / 5) * 46;
    const k = i % 5;
    if (k < 4) handLine(g, jit, gx + k * 8, y - 13, gx + k * 8 + 1, y + 13, 2.6, CETELE.inkN, 0.85, 0.6);
    else handLine(g, jit, gx - 5, y + 9, gx + 30, y - 9, 2.6, CETELE.redN, 0.85, 0.4);
  }
  if (!n) return 0;
  const k = (n - 1) % 5;
  return Math.floor((n - 1) / 5) * 46 + (k === 4 ? 30 : k * 8 + 1);
}

/**
 * Kırmızı kalem halkası (K21 düzeltmesi): elin kazananının puanı elle yuvarlak içine alınır. Tek çizgi;
 * kalem başta ve sonda hafif (ince), ortada bastırılmış (kalın); uçlar tam kapanmaz ya da biraz üst üste
 * biner. 4 biçim (başlangıç açısı, eğim, açık/üst üste, dalga) satıra göre sabittir: tablo her açılışta
 * aynı çizilir. Çizgi kalınlığı değiştiği için yol değil şerit (dolgu) olarak çizilir.
 */
const OVALS = [
  { start: 2.5, sweep: 6.62, tilt: -0.05, amp: 0.05, phase: 0.4 }, // üstte biraz üst üste biner
  { start: 3.6, sweep: 6.1, tilt: 0.04, amp: 0.06, phase: 1.9 }, // solda küçük açıklık
  { start: 1.9, sweep: 6.5, tilt: -0.02, amp: 0.045, phase: 3.1 }, // hafif taşma
  { start: 4.4, sweep: 6.16, tilt: 0.06, amp: 0.055, phase: 5.0 }, // sağ altta açıklık
] as const;

export function penOval(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, variant: number, width = 2.4) {
  const v = OVALS[((variant % OVALS.length) + OVALS.length) % OVALS.length];
  const n = 72;
  const outer: Phaser.Math.Vector2[] = [];
  const inner: Phaser.Math.Vector2[] = [];
  const ct = Math.cos(v.tilt);
  const st = Math.sin(v.tilt);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = v.start + v.sweep * u;
    // kalem elde döner: yarıçap yavaşça dalgalanır, son çeyrekte biraz içeri kaçar (kapanmayan uç)
    const k = 1 + v.amp * Math.sin(2 * a + v.phase) - (u > 0.8 ? (u - 0.8) * 0.12 : 0);
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * ry * k;
    // basınç: uçlarda ince, ortada kalın
    const w = width * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.6) * 0.5;
    const nx = Math.cos(a) * ry;
    const ny = Math.sin(a) * rx;
    const nl = Math.hypot(nx, ny) || 1;
    const px = x + (nx / nl) * w;
    const py = y + (ny / nl) * w;
    const qx = x - (nx / nl) * w;
    const qy = y - (ny / nl) * w;
    outer.push(new Phaser.Math.Vector2(cx + px * ct - py * st, cy + px * st + py * ct));
    inner.push(new Phaser.Math.Vector2(cx + qx * ct - qy * st, cy + qx * st + qy * ct));
  }
  g.fillStyle(CETELE.redN, 0.85);
  g.fillPoints([...outer, ...inner.reverse()], true);
}

/** Süren el (ceza): kurşun kalem tarama, satırın içinde kalır. */
export function hatch(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) {
  g.lineStyle(1.2, CETELE.pencil, 0.35);
  for (let i = 0; i < w + h; i += 9) {
    g.beginPath();
    g.moveTo(x + Math.max(0, i - h), y + h - Math.max(0, h - i));
    g.lineTo(x + Math.min(i, w), y + h - Math.min(i, h));
    g.strokePath();
  }
}

/** Yazının taban çizgisi (dünya değil, kabın içindeki y): Phaser yazıyı tuvalinde padding.top + ascent'e çizer. */
export function baseOf(t: Phaser.GameObjects.Text): number {
  const m = (t.style as unknown as { metrics: { ascent: number } }).metrics; // Phaser'ın ölçtüğü, yazıyı çizdiği değer (türlerde yok)
  return t.y - t.height * t.originY + (t.padding.top ?? 0) + m.ascent;
}

/** Ortak taban ilkesi: aynı satırdaki kardeş yazı, ölçü yazısının (satırın rakamı) taban çizgisine oturur. */
export function onBase(t: Phaser.GameObjects.Text, ref: Phaser.GameObjects.Text): Phaser.GameObjects.Text {
  t.y += baseOf(ref) - baseOf(t);
  return t;
}
