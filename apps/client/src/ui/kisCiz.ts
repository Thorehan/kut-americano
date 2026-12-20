import Phaser from 'phaser';
import { RENDER_SCALE } from '../layout';
import { INK as K, type PathRow, paintRows, pathTexture } from './yolCiz';

/**
 * K13: Küt Pass kış tepkileri (kardan adam, kar tanesi). Taşçık ifadelerle aynı dil (kalın çizgi, parlak göz,
 * pembe yanak), hareketsiz tek görüntü. Kimlikler çekirdekteki gibi: eski istemci emojiyi gösterir.
 */
export const WINTER_NAME: Record<string, string> = { kardan: 'Kardan adam', kartanesi: 'Kar tanesi' };
/** Dar yerlerde (ifade tepsisi hücresi) kısa ad. */
export const WINTER_SHORT: Record<string, string> = { kardan: 'Kardan', kartanesi: 'Kar tanesi' };

const BOX = { w: 120, h: 130 };
/** Kar tanesinin altı kolu. */
const ARMS =
  'M60 64L60 12M49 17L60 25L71 17M60 64L105.03 38M95.2 30.97L93.77 44.5L106.2 50.03M60 64L105.03 90M106.2 77.97L93.77 83.5L95.2 97.03M60 64L60 116M71 111L60 103L49 111M60 64L14.97 90M24.8 97.03L26.23 83.5L13.8 77.97M60 64L14.97 38M13.8 50.03L26.23 44.5L24.8 30.97';
// prettier-ignore
const ROWS: Record<string, PathRow[]> = {
  kardan: [
    ['M26 122a34 5 0 1 0 68 0a34 5 0 1 0 -68 0z', '#000', '', 0, 0.18],
    ['M30 88 Q16 84 12 70', '', K, 5],
    ['M90 88 Q104 80 108 64', '', K, 5],
    ['M5 68a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z', '#fff4dc', K, 4],
    ['M101 62a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z', '#fff4dc', K, 4],
    ['M32 93a28 28 0 1 0 56 0a28 28 0 1 0 -56 0z', '#fffdf6', K, 4],
    ['M36 101 q5 16 24 17 q19 -1 24 -17 q-8 9 -24 9 q-16 0 -24 -9z', '#cfe3ee'],
    ['M33 50a27 27 0 1 0 54 0a27 27 0 1 0 -54 0z', '#fffdf6', K, 4],
    ['M36.5 58 q6 16 23.5 16.5 q17.5 -.5 23.5 -16.5 q-8 8 -23.5 8 q-15.5 0 -23.5 -8z', '#cfe3ee'],
    ['M37 70 q23 15 46 0 l3 9 q-26 17 -52 0z', '#e8483c', K, 4],
    ['M72 80 l13 3 l-3 22 l-14 -3z', '#e8483c', K, 4],
    ['M70.5 92 l13 3', '', '#ffc845', 4],
    ['M46 79 l2 7 M60 81 v6', '', '#ffc845', 3.6],
    ['M49 99a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z', K],
    ['M49 110a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z', K],
    ['M44.4 47a4.6 5.8 0 1 0 9.2 0a4.6 5.8 0 1 0 -9.2 0z', K],
    ['M48.8 45a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z', '#fff'],
    ['M66.4 47a4.6 5.8 0 1 0 9.2 0a4.6 5.8 0 1 0 -9.2 0z', K],
    ['M70.8 45a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z', '#fff'],
    ['M36.6 57a5.4 3.4 0 1 0 10.8 0a5.4 3.4 0 1 0 -10.8 0z', '#ff8f8f', '', 0, 0.7],
    ['M72.6 57a5.4 3.4 0 1 0 10.8 0a5.4 3.4 0 1 0 -10.8 0z', '#ff8f8f', '', 0, 0.7],
    ['M53 61 q7 6 14 0', '', K, 3.4],
    ['M58 51 l17 5 l-17 3.5 q-3 -4 0 -8.5z', '#ff8a3c', K, 3],
    ['M42 27 l3 -21 q15 -5 30 0 l3 21z', '#1f7f5c', K, 4, 1, [-8, 60, 26]],
    ['M42.6 22 h34.8 l.6 6 h-36z', '#ffc845', '', 0, 1, [-8, 60, 26]],
    ['M36 26h48a4 4 0 0 1 4 4v0a4 4 0 0 1 -4 4h-48a4 4 0 0 1 -4 -4v0a4 4 0 0 1 4 -4z', '#1f7f5c', K, 4, 1, [-8, 60, 26]],
  ],
  kartanesi: [
    ['M34 124a26 4.5 0 1 0 52 0a26 4.5 0 1 0 -52 0z', '#000', '', 0, 0.18],
    [ARMS, '', K, 17],
    [ARMS, '', '#9fdcff', 9.5],
    [ARMS, '', '#e9f8ff', 3.4],
    ['M90 64L75 90L45 90L30 64L45 38L75 38z', '#e6f6ff', K, 4.4],
    ['M36 76 L46.5 87 H73.5 L84 76 Q60 86 36 76z', '#b5e0f7'],
    ['M47 42.5 h17', '', '#fff', 4.5],
    ['M44.4 60a4.6 5.8 0 1 0 9.2 0a4.6 5.8 0 1 0 -9.2 0z', K],
    ['M48.8 58a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z', '#fff'],
    ['M66.4 60a4.6 5.8 0 1 0 9.2 0a4.6 5.8 0 1 0 -9.2 0z', K],
    ['M70.8 58a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z', '#fff'],
    ['M36.1 69.5a5.4 3.4 0 1 0 10.8 0a5.4 3.4 0 1 0 -10.8 0z', '#ff8f8f', '', 0, 0.7],
    ['M73.1 69.5a5.4 3.4 0 1 0 10.8 0a5.4 3.4 0 1 0 -10.8 0z', '#ff8f8f', '', 0, 0.7],
    ['M50 69 h20 q-1.5 11 -10 11 q-8.5 0 -10 -11z', '#7c1f22', K, 3.4],
    ['M54 77 q6 -4 12 0 q-2.5 3 -6 3 q-3.5 0 -6 -3z', '#ff8f8f'],
  ],
};

export function isWinter(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(ROWS, id);
}

/** Çizimi (x, y) ortalı koyar, yüksekliği h; tanınmayan tepkide null. */
export function winterImage(scene: Phaser.Scene, id: string, x: number, y: number, h: number): Phaser.GameObjects.Image | null {
  if (!isWinter(id)) return null;
  const H = Math.max(1, Math.round(h * RENDER_SCALE));
  const k = H / BOX.h;
  const key = pathTexture(scene, `kis-${id}-${H}`, Math.ceil(BOX.w * k), H, (c) => {
    c.scale(k, k);
    paintRows(c, ROWS[id]);
  });
  return scene.add.image(x, y, key).setScale(1 / RENDER_SCALE);
}
