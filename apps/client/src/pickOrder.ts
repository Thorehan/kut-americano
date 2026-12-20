import { asCift, asKut, asSeri, colorIndex, uniqueMeldSplit, type Tile } from '@kut/core';

/**
 * Tek tek seçilen taşların birlikte taşınırken alacağı sıra (kullanıcı: "1 3 2 4 seçtim, 1 2 3 4 yapsın";
 * kütte kırmızı, sarı, mavi, siyah).
 * - Geçerli per: sırayı çekirdek verir (okey serideki boşlukta, artanı konduğu yanda: okey 9 10 = 8-9-10; kütte sonda). Tek ve kesin biçimde birden çok
 *   pere bölünüyorsa per per.
 * - Yarım per (2 taş bile): aynı renk küçükten büyüğe, aynı sayı renk sırasıyla; okey en dar boşluğa, boşluk
 *   yoksa konduğu yanda (solda başa, sağda sona).
 * - Çiftler yan yana.
 * - Hiçbiri değilse verilen sıra (ıstakadaki soldan sağa sıra) korunur.
 *
 * Saf işlev; yalnız sıra değişir, taş eklenmez/çıkmaz. pairs: Çift Eli'nde açılmamış el; 'karma'
 * (§82): çift de isteyen özel el, çiftler küt ve serilerle birlikte aranır (uniqueMeldSplit ile aynı).
 */
export function pickOrder(tiles: readonly Tile[], pairs: boolean | 'karma' = false): Tile[] {
  const reals = tiles.filter((t) => !t.joker);
  const jokers = tiles.filter((t) => t.joker);
  if (tiles.length < 2 || !reals.length) return [...tiles];
  const oneColor = reals.every((t) => t.color === reals[0].color);

  const mixed = pairs === 'karma';
  if (pairs === true) {
    const two = asCift(tiles)?.tiles ?? uniqueMeldSplit(tiles, true)?.flat();
    if (two) return two;
  }
  const meld = asSeri(tiles, true) ?? asKut(tiles);
  if (meld) return meld.tiles;
  const split = uniqueMeldSplit(tiles, mixed && 'karma');
  if (split) {
    const low = (g: Tile[]) => Math.min(...g.filter((t) => !t.joker).map((t) => t.value));
    return (oneColor ? [...split].sort((a, b) => low(a) - low(b)) : split).flat();
  }
  if (reals.length > 1 && reals.every((t) => t.value === reals[0].value)) return [...[...reals].sort((a, b) => colorIndex(a.color) - colorIndex(b.color)), ...jokers];
  if (oneColor) return fillGaps([...reals].sort((a, b) => a.value - b.value), jokers, tiles.findIndex((t) => !t.joker), [...tiles].reverse().findIndex((t) => !t.joker));

  // çiftler: eş taş, ilk kopyasının yanına gelir (çift istemeyen elde yalnız hepsi çiftse)
  const twins = new Map<string, Tile[]>();
  for (const t of reals) twins.set(`${t.color}${t.value}`, [...(twins.get(`${t.color}${t.value}`) ?? []), t]);
  const groups = [...twins.values()];
  if (pairs === true || (mixed && groups.some((g) => g.length === 2)) || (!jokers.length && groups.every((g) => g.length === 2))) return [...groups.flat(), ...jokers];
  return [...tiles];
}

/**
 * Aynı renkten artan taşların arasına okeyler: en dar boşluktan başlayarak, her eksik sayıya bir okey. Artan okey konduğu
 * yanda kalır (çekirdekteki asSeri `placed` ile aynı hesap). before / behind: gerçek taşların solunda / sağında duran okeyler.
 */
function fillGaps(sorted: Tile[], jokers: readonly Tile[], before: number, behind: number): Tile[] {
  const left = [...jokers];
  const gaps = sorted
    .slice(1)
    .map((t, i) => ({ i, miss: t.value - sorted[i].value - 1 }))
    .filter((g) => g.miss > 0)
    .sort((a, b) => a.miss - b.miss || a.i - b.i);
  const after = new Map<number, Tile[]>();
  for (const g of gaps) after.set(g.i, left.splice(0, g.miss));
  const used = jokers.length - left.length;
  const end = behind + Math.max(0, jokers.length - before - behind - used);
  const start = left.splice(0, Math.max(0, left.length - end));
  return [...start, ...sorted.flatMap((t, i) => [t, ...(after.get(i) ?? [])]), ...left];
}
