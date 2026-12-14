/**
 * K28 (N37) taş isteme sırası. Kullanıcı: "ilk önce hızlı bir şekilde bana üstten bir taş ile verilsin daha
 * sonra taşı ortadan çekecek kişi alsın". Önce isteyen alır (yan taş + ortadan ceza taşı, ikisi hızlı), bitince
 * sıradakinin çekişi normal hızda; ikisi üst üste binmez:
 *   0 ms     yan taş isteyene (CLAIM_FLY_MS)
 *   100 ms   ortadan ceza taşı isteyene (CLAIM_FLY_MS) → 400 ms'de ikisi de yerinde
 *   450 ms   sıradakinin çekişi (normal: 380 ms ıstakama, 320 ms rakibe)
 * Önce: ceza taşı da sıradakinin çekişi de 650 ms'de başlıyordu (benim ceza taşım 1025 ms'de iniyordu).
 * Süreler tween süresidir: "animasyonları azalt" kipinde hepsi aynı oranda kısalır, sıra değişmez.
 */
export const CLAIM_FLY_MS = 300;
export const CLAIM_EXTRA_DELAY = 100;
export const DRAW_AFTER_CLAIM_MS = 450;
/** İsteyenin iki taşının bittiği an. */
export const CLAIM_DONE_MS = CLAIM_EXTRA_DELAY + CLAIM_FLY_MS;

/**
 * Kayıtlı oyunu sürdürme: el başı kural kartı ortadayken (dönüyor / ortada) bana sorulan taş isteme kartı
 * beklemeye alınır, kart yerine inince açılır (yeni el başındaki gibi kartın üstüne hiçbir şey binmez).
 * Yerel oyunda isteme süresi kart açılınca başladığı için süre kaybı yok; çevrimiçide süre sunucuda
 * işlediği için beklenmez.
 */
export function claimPromptWaits(introPhase: 'spin' | 'center' | null, online: boolean): boolean {
  return !online && introPhase !== null;
}
