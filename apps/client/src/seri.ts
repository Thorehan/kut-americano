import type { PlayerState, SeriView } from '@kut/core';

/** Seri simgesi bu sayıdan başlayarak görünür. */
export const SERI_ESIK = 3;

/** Simgedeki yazı; eşiğin altında ya da sayı bilinmiyorsa null (simge yok). */
export const seriYazi = (n: number | null | undefined): string | null => (typeof n === 'number' && n >= SERI_ESIK ? (n > 99 ? '99+' : `${n}`) : null);

/**
 * Masadaki oyuncunun görünen serisi. Yalnız sunucunun yazdığı alanlar: hiçbiri yoksa null. Kendi koltuğumda (0) hesabımın
 * güncel sayısı (`ben`) önce gelir: masadaki alan oyunun başından kalma olabilir.
 */
export function masaSerisi(p: Pick<PlayerState, 'seat' | 'isBot' | 'seri' | 'enSeri'>, ben: SeriView | null): SeriView | null {
  if (p.isBot) return null;
  const v = p.seat === 0 && ben ? ben : { simdi: p.seri ?? 0, en: p.enSeri ?? 0 };
  return v.simdi || v.en ? { simdi: v.simdi, en: Math.max(v.en, v.simdi) } : null;
}

/**
 * Yan koltuk kartında adın altındaki sıra: soldan sağa seri simgesi, çift okey rozeti; ikisi birlikte ortalanır.
 * `sagSinir`: kartta küçük hediye varken ikisinin sağ kenarı bunu geçmez (sığmıyorsa birlikte sola kayarlar).
 * Dönen değerler sol kenarlar (kartın ortasına göre).
 */
export function siraYerleri(genislikler: readonly number[], ara: number, sagSinir = Infinity): number[] {
  const top = genislikler.reduce((a, b) => a + b, 0) + ara * Math.max(0, genislikler.length - 1);
  let x = Math.min(-top / 2, sagSinir - top);
  return genislikler.map((w) => {
    const sol = x;
    x += w + ara;
    return sol;
  });
}
