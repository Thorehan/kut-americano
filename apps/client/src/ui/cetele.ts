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

/** Elin kazananı: kırmızı kalemle kutu. */
export function winnerBox(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number) {
  g.lineStyle(2.2, CETELE.redN, 0.85);
  g.strokeRoundedRect(cx - w / 2 + 10, cy - h / 2 + 3, w - 20, h - 6, 4);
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
