import { CIFT_OPEN_PAIRS, findCiftEliMelds, findContractOptions, findGreedyMelds, findMeldPlans, findPairs, type Contract, type Tile } from '@kut/core';
import { splitLongRuns } from './birakma';
import { ciftHand } from './layRules';

/**
 * Öner'in seçenekleri, iyiden kötüye (tekrar basınca sıradaki). Elin TAMAMINA bakar: ek bölmedeki taşlar da yere
 * inebilir, kilit yalnız kendiliğinden dizmeye karşıdır (view/railKeep). Elden Bitme burada değil: yere per dizilmez.
 *
 * openedNow: kural bu sırada açıldı; yeni per sonraki sırada iner.
 */
export function onerPlans(hand: readonly Tile[], c: Contract, opened: boolean, openedNow: boolean): Tile[][][] {
  const h = [...hand];
  const jokers = h.filter((t) => t.joker).length;
  const hasJoker = (m: Tile[][]) => m.some((g) => g.some((t) => t.joker));
  if (c.mode === 'eldenBitme' || openedNow) return [];
  if (!opened) {
    if (c.mode === 'ciftEli') {
      // tam 5 çift (gerçek çiftler önce)
      const pairs = findPairs(h).melds.sort((a, b) => Number(a.some((t) => t.joker)) - Number(b.some((t) => t.joker)));
      return pairs.length >= CIFT_OPEN_PAIRS ? [pairs.slice(0, CIFT_OPEN_PAIRS)] : [];
    }
    // N20: el açılmadıysa okeysiz açılış varken okeyli seçenek hiç önerilmez (tekrar basınca da)
    const all = findContractOptions(h, c.reqs);
    const clean = all.filter((o) => !hasJoker(o));
    return (clean.length ? clean : all).slice(0, 3);
  }
  if (ciftHand(c)) {
    // §59 Ç1: ilk basış okeyi elde tutar; tekrar basınca okeyi kullanan diziliş
    const use = findCiftEliMelds(h, true);
    return [findCiftEliMelds(h), ...(hasJoker(use) ? [use] : [])].filter((m) => m.length);
  }
  const plans = findMeldPlans(h, jokers, 3);
  if (!plans) {
    const g = findGreedyMelds(h, jokers);
    return g.length ? splitLongRuns([g], h) : [];
  }
  return splitLongRuns(plans.map((p) => p.melds).filter((m) => m.length), h);
}
