/**
 * Ortadaki deste hesabı (§71, Phaser'sız; birim testli).
 *
 * Dağıtmadan sonra 49 taşın 9'u ortada, 40'ı köşelerde 8 beşli bekler. Ortada REFILL_AT ya da daha az
 * taş kalınca sıradaki beşli ortaya girer. Ortadaki yığın gerçek sayıyı gösterir: her taş bir katman.
 */

/** Ortadaki yığın bu sayının altına inince bekleyen beşli alttan girer. */
export const REFILL_AT = 2;

/** Bekleyen beşli sayısı: deste `r` taşken (49 → 8, ortada 9; ortada ≤2 kalınca biri girer). */
export function waitingCount(r: number): number {
  return Math.min(8, Math.max(0, Math.floor((r - (REFILL_AT + 1)) / 5)));
}

/** Ortadaki yığındaki taş sayısı: kalan toplamdan köşedeki beşliler düşülür (49 → 9, 43 → 3, 42 → 7, 0 → 0). */
export function centerCount(r: number): number {
  return Math.max(0, r) - 5 * waitingCount(r);
}
