/**
 * İfade tepsisinin sekme sırası: dokunma alanı görünen düğmeden büyüktür. Aşağı ve yanlara yarım aralık, yukarı
 * `ust` birim (tepsinin kenarına kadar; favori satırı açıkken favorilere taşmasın diye yarım aralık).
 * Dönen değer `Button.setHitSize` içindir.
 */
export function sekmeDokun(w: number, h: number, ara: number, ust: number): { w: number; h: number; dy: number } {
  return { w: w + ara, h: h + ust + ara / 2, dy: (ara / 2 - ust) / 2 };
}
