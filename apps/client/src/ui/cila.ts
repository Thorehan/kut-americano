import type Phaser from 'phaser';
import { GAME_H, GAME_W } from '../layout';

/**
 * "Hafif cila" görünüm dili: arayüz kabuğunun ortak malzemesi tek yerde. Hiçbir şeyin yerini ya da boyunu
 * değiştirmez, hiçbir şeyin çevresine çizgi eklemez (düğmeler ve kenarlar olduğu gibi kalır); yalnız şunlar:
 *
 *  - iç gölge: yüzeyin (pencere, şerit, kutu) alt kenarında hafif koyuluk; üstteki ışık bandının karşılığı;
 *  - simge yuvası: yuvarlağın içinde ince koyu halka + dışında ince açık halka;
 *  - masa ışığı: menü zemininin ortasında çok hafif sıcak ışık, köşelerde biraz daha koyu kenar;
 *  - bildirim noktası: tek boy (yalnız nokta / sayılı), tek renk, üstünde küçük ışık.
 *
 * Çizim yükü: pişirilen paneller dokuya bir kez çizilir (kare başına ek iş yok). Canlı Graphics'e eklenenler
 * birkaç durağan komuttur; hiçbir şey her karede yeniden hesaplanmaz, hiçbir şey hareket etmez.
 *
 * Kapsam: `panel()` bu dosyaya bağlıdır, yani bütün pencereler kendiliğinden gelir. Masa ve izleme sahneleri
 * şimdilik dışarıda (`DISARIDA`): oradaki kabuk ayrı adımda açılacak. Eşya çizimlerine (taş, ıstaka, masa
 * örtüsü, çerçeve, ifade) dokunmaz.
 */
export const CILA = {
  /** Simge yuvasının dış halkası. */
  halka: 0xe0bb62,
  halkaAlfa: 0.72,
  /** İç gölge: yüzeyin alt kenarındaki koyuluk. */
  icGolge: 0.11,
  /** Bildirim noktası: yalnız nokta / sayılı yuvarlak yarıçapı, koyu halka kalınlığı, renk. */
  nokta: { r: 8, sayi: 13, halka: 2, renk: 0xe8483c },
  /** Masa ışığı: ortadaki sıcak ışığın ve köşe karartmasının gücü. */
  isik: { orta: 0.085, kose: 0.2 },
} as const;

/** Cilanın henüz açılmadığı sahneler. */
const DISARIDA = new Set<string>(['table', 'spectate']);

export function cilaVar(scene: Phaser.Scene | null | undefined): boolean {
  // deneme ortamındaki sahte sahnelerde `sys` olmayabilir
  const key = scene?.sys?.settings?.key;
  return !!key && !DISARIDA.has(key);
}

/** Doku anahtarı eki: cilalı ve cilasız çizim aynı önbelleğe düşmesin. */
export const cilaEk = (scene: Phaser.Scene | null | undefined): string => (cilaVar(scene) ? '-c' : '');

type G = Phaser.GameObjects.Graphics;

/** İç gölge: yüzeyin (x, y, w, h; köşe r) alt kenarında aşağı doğru koyulaşan hafif geçiş (dört ince kademe). */
export function cilaIcGolge(g: G, x: number, y: number, w: number, h: number, r: number, alpha: number = CILA.icGolge) {
  const b = Math.max(8, Math.min(h * 0.3, 36));
  const adim = 4;
  g.fillStyle(0x000000, alpha / adim);
  for (let i = 0; i < adim; i++) {
    const bh = (b * (adim - i)) / adim;
    const rr = Math.max(1, Math.min(r, bh));
    g.fillRoundedRect(x, y + h - bh, w, bh, { tl: 0, tr: 0, bl: rr, br: rr });
  }
}

/** `panel()` çiziminin üstüne cila: zeminin altına iç gölge. `rr`: panelin köşe yarıçapı. */
export function cilaPanel(g: G, x: number, y: number, w: number, h: number, rr: number) {
  cilaIcGolge(g, x + 4, y + 4, w - 8, h - 8, Math.max(2, rr - 4));
}

/** Simge yuvası: (cx, cy) ortalı, r yarıçaplı dolu yuvarlağın içine koyu halka, dışına ince açık halka. */
export function cilaYuva(g: G, cx: number, cy: number, r: number) {
  g.lineStyle(Math.max(2, r * 0.07), 0x000000, 0.16);
  g.strokeCircle(cx, cy, r - Math.max(1, r * 0.035));
  g.lineStyle(1.5, CILA.halka, CILA.halkaAlfa);
  g.strokeCircle(cx, cy, r + 0.75);
}

/**
 * Masa ışığı (menü zemini dokusuna bir kez boyanır): ortada çok hafif sıcak ışık, köşelerde biraz daha koyu.
 * Zeminle birlikte tek doku; sahneye yeni nesne eklemez.
 */
export function masaIsigi(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const cx = GAME_W / 2;
  const cy = GAME_H * 0.53;
  ctx.save();
  // yatay oval: ışık masanın üstüne yayılmış gibi
  ctx.translate(cx, cy);
  ctx.scale(1, 0.62);
  const isik = ctx.createRadialGradient(0, 0, 20, 0, 0, GAME_W * 0.46);
  isik.addColorStop(0, `rgba(255,236,190,${CILA.isik.orta})`);
  isik.addColorStop(0.55, `rgba(255,236,190,${CILA.isik.orta * 0.4})`);
  isik.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = isik;
  ctx.fillRect(x - cx, (y - cy) / 0.62, w, h / 0.62);
  ctx.restore();
  const kose = ctx.createRadialGradient(cx, GAME_H / 2, GAME_H * 0.62, cx, GAME_H / 2, GAME_W * 0.8);
  kose.addColorStop(0, 'rgba(0,0,0,0)');
  kose.addColorStop(1, `rgba(0,0,0,${CILA.isik.kose})`);
  ctx.fillStyle = kose;
  ctx.fillRect(x, y, w, h);
}
