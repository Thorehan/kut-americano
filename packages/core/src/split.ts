import { MAX_SERI_LAY, asCift, asKut, asSeri } from './melds';
import { Tile } from './tiles';

/**
 * Akıllı toplu serme (İstişare §15 B1): birlikte bırakılan taşları geçerli perlere böler.
 *
 * Kural: bölme TEK ve KESİN olmalı — her taş tam bir pere düşer, artık taş kalmaz ve
 * başka geçerli bir bölünme yoktur. Aynı renk-sayıdaki iki kopya birbirinin yerine geçtiği
 * için onların yer değiştirmesi "başka bölünme" sayılmaz; okeyin farklı perlere gidebilmesi
 * ise sayılır (oyun tahmin etmez). Belirsizse ya da bölünme yoksa null döner.
 *
 * @param pairs Çift eli: perler yerine çiftler (2'li) aranır. 'karma' (§82, çift isteyen özel el):
 *   çift, küt ve seri birlikte aranır. (6–7'li seri burada aranmaz: 3+3 / 3+4 bölünüşüyle her zaman
 *   belirsizdir; özel el açılışındaki uzun seriyi oyuncu ya da Öner tek grup olarak verir.)
 */
export function uniqueMeldSplit(tiles: readonly Tile[], pairs: boolean | 'karma' = false): Tile[][] | null {
  const mixed = pairs === 'karma';
  if (mixed) pairs = false;
  if (tiles.length < (pairs || mixed ? 4 : 6)) return null;
  const meld = (g: Tile[]) => !!((g.length <= MAX_SERI_LAY && asSeri(g)) || asKut(g));
  const valid = (g: Tile[]) => (pairs ? !!asCift(g) : mixed && g.length === 2 ? !!asCift(g) : meld(g));
  const sig = (g: Tile[]) =>
    g
      .map((t) => (t.joker ? 'J' : `${t.color}${t.value}`))
      .sort()
      .join(',');
  const found = new Map<string, Tile[][]>();
  let budget = 40_000; // aşırı kombinasyonda vazgeç (belirsiz say)

  // Okey olmayanlar önde: her adımda ilk taşı içeren grupları dener.
  const ordered = [...tiles].sort((a, b) => Number(a.joker) - Number(b.joker));

  const rec = (rest: Tile[], acc: Tile[][]): boolean => {
    if (found.size > 1 || budget <= 0) return false;
    if (!rest.length) {
      const key = acc.map(sig).sort().join(' | ');
      if (!found.has(key)) found.set(key, acc.map((g) => [...g]));
      return true;
    }
    const [first, ...others] = rest;
    // ilk taşla aynı perde olabilecek adaylar
    const cands = others.filter((t) => t.joker || first.joker || t.color === first.color || t.value === first.value);
    const minSize = pairs || mixed ? 2 : 3;
    const maxSize = pairs ? 2 : Math.min(13, cands.length + 1);
    const pick: Tile[] = [first];
    const choose = (start: number) => {
      if (found.size > 1 || budget <= 0) return;
      if (pick.length >= minSize) {
        budget--;
        if (valid(pick)) {
          const used = new Set(pick.map((t) => t.id));
          rec(
            rest.filter((t) => !used.has(t.id)),
            [...acc, [...pick]],
          );
        }
      }
      if (pick.length >= maxSize) return;
      for (let i = start; i < cands.length; i++) {
        pick.push(cands[i]);
        choose(i + 1);
        pick.pop();
      }
    };
    choose(0);
    return false;
  };

  rec(ordered, []);
  if (budget <= 0 || found.size !== 1) return null;
  const only = [...found.values()][0];
  return only.length >= 2 ? only.map((g) => (pairs || g.length === 2 ? g : ((asSeri(g) ?? asKut(g))!.tiles as Tile[]))) : null;
}
