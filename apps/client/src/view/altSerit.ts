/**
 * Ana menünün alt şeridi: yan kartlarla aynı genişlikte (48–1232), alçak; yazı simgenin yanında. Üstünde (yan
 * kartların altına) 65, altında 61 birim boşluk kalır. Öğelerin arası eşittir: yazı boyları farklı olduğu için
 * eşit sütun, boşlukları dengesiz gösterirdi.
 */
export const SERIT = { x: 48, y: 585, w: 1184, h: 74, r: 28, pay: 28, dugmeW: 56, dugmeH: 50, simge: 28, yazi: 20, ara: 10, dokunH: 92 } as const;

export interface SeritOge {
  /** Düğmenin ortası ve yazının sol kenarı. */
  dugme: number;
  yazi: number;
  /** Dokunma alanı (simge + yazı + iki yandaki boşluğun yarısı). */
  sol: number;
  sag: number;
}

export const SERIT_ORTA = SERIT.y + SERIT.h / 2;

/** `yazilar`: öğelerin yazı genişlikleri, soldan sağa. */
export function seritYerlesim(yazilar: readonly number[]): SeritOge[] {
  const { x, w, pay, dugmeW, ara } = SERIT;
  const boy = yazilar.map((t) => dugmeW + ara + t);
  const bos = (w - 2 * pay - boy.reduce((a, b) => a + b, 0)) / Math.max(1, boy.length - 1);
  let u = x + pay;
  return boy.map((b) => {
    const o = { dugme: u + dugmeW / 2, yazi: u + dugmeW + ara, sol: u - bos / 2, sag: u + b + bos / 2 };
    u += b + bos;
    return o;
  });
}
