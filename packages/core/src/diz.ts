import { asKut, asSeri } from './melds';
import { Requirement } from './contracts';
import { arrangeMelds } from './solver';
import { Tile, compareByColor, compareByValue, tilePenalty } from './tiles';

/** Istaka dizme grubu: taşlar soldan sağa; `null` grubun içinde boş bırakılan yuva (5 · _ · 7'de eksik 6'nın yeri). */
export type RackGroup = (Tile | null)[];

/** Istaka dizme odağı: Seri diz, Küt diz, Çift diz (yalnız Çift Eli'nde). */
export type DizBy = 'seri' | 'kut' | 'cift';

/**
 * Istaka dizme (Seri diz / Küt diz / Çift diz) için gruplar, soldan sağa. Gruplar arasına ekran boşluk koyar (yer
 * varsa); grup içindeki `null` her zaman boş yuva olarak kalır.
 *
 * Seri diz: seriler, kütler (perler bugünkü gibi: arrangeMelds, kural odağı `reqs`), sonra seriye yakınlar (aynı renk
 * ardışık ikili 8·9; bir boşluklu 5·_·7, eksik sayının yerinde boş yuva), sonra küte yakınlar (aynı sayı farklı renk
 * ikili), sonra kalan tekler renk renk (renk içinde sayıya göre), okeyler en sonda.
 * Küt diz: ayna hâli: kütler, seriler, küte yakın ikililer, seriye yakınlar, tekler sayıya göre, okeyler sonda.
 * Çift diz: aynı renk + aynı sayı çiftler (her çift bir grup); okey bir tekin eşi olur (en yüksek sayılı tekin;
 * tek yoksa iki okey birbirinin eşi); eşi olmayan tekler en sonda tek grup, renge sonra sayıya göre sıralı.
 * Okey seri/küt dizmede kullanılmaz (bugünkü gibi). Taşlardan hiçbiri düşmez, hiçbiri iki kez gelmez.
 */
export function dizGroups(tiles: readonly Tile[], by: DizBy, reqs?: readonly Requirement[]): RackGroup[] {
  if (by === 'cift') return ciftGroups(tiles);
  const melds = arrangeMelds(tiles, by, undefined, reqs);
  const isBy = (m: Tile[]) => (by === 'seri' ? !!asSeri(m) : !!asKut(m));
  const sorted = (m: Tile[]) => [...m].sort(by === 'seri' ? compareByColor : compareByValue);
  const out: RackGroup[] = [...melds.filter(isBy), ...melds.filter((m) => !isBy(m))].map(sorted);
  const used = new Set(melds.flat().map((t) => t.id));
  let rest = tiles.filter((t) => !used.has(t.id) && !t.joker);
  const jokers = tiles.filter((t) => !used.has(t.id) && t.joker);
  const take = (gs: RackGroup[]) => {
    const ids = new Set(gs.flat().flatMap((t) => (t ? [t.id] : [])));
    rest = rest.filter((t) => !ids.has(t.id));
    out.push(...gs);
  };
  if (by === 'seri') {
    take(nearSeri(rest));
    take(nearKut(rest));
    const colors = new Map<string, Tile[]>();
    for (const t of [...rest].sort(compareByColor)) (colors.get(t.color!) ?? colors.set(t.color!, []).get(t.color!)!).push(t);
    out.push(...colors.values());
  } else {
    take(nearKut(rest));
    take(nearSeri(rest));
    if (rest.length) out.push([...rest].sort(compareByValue));
  }
  if (jokers.length) out.push(jokers);
  return out;
}

/** Aynı renk ardışık ikililer, sonra kalanlardan bir boşluklu üçlüler (a, null, a+2). Renge, sonra sayıya göre. */
function nearSeri(pool: readonly Tile[]): RackGroup[] {
  const free = [...pool].sort(compareByColor);
  const used = new Set<number>();
  const pairs: RackGroup[] = [];
  const find = (t: Tile, d: number) => free.find((o) => !used.has(o.id) && o !== t && o.color === t.color && o.value === t.value + d);
  for (const d of [1, 2]) {
    for (const t of free) {
      if (used.has(t.id)) continue;
      const o = find(t, d);
      if (!o) continue;
      used.add(t.id);
      used.add(o.id);
      pairs.push(d === 1 ? [t, o] : [t, null, o]);
    }
  }
  return pairs.sort((a, b) => compareByColor(a[0]!, b[0]!));
}

/** Aynı sayıdan farklı renk ikililer (küte bir taş eksik). Sayıya, sonra renge göre. */
function nearKut(pool: readonly Tile[]): RackGroup[] {
  const free = [...pool].sort(compareByValue);
  const used = new Set<number>();
  const pairs: RackGroup[] = [];
  for (const t of free) {
    if (used.has(t.id)) continue;
    const o = free.find((x) => !used.has(x.id) && x !== t && x.value === t.value && x.color !== t.color);
    if (!o) continue;
    used.add(t.id);
    used.add(o.id);
    pairs.push([t, o]);
  }
  return pairs;
}

/** Çift Eli dizilimi: çiftler (renge, sayıya göre), okeyli çiftler, sonda eşi olmayan tekler. */
function ciftGroups(tiles: readonly Tile[]): RackGroup[] {
  const reals = tiles.filter((t) => !t.joker).sort(compareByColor);
  const jokers = tiles.filter((t) => t.joker);
  const pairs: Tile[][] = [];
  const singles: Tile[] = [];
  for (let i = 0; i < reals.length; i++) {
    const a = reals[i];
    const b = reals[i + 1];
    if (b && b.color === a.color && b.value === a.value) {
      pairs.push([a, b]);
      i++;
    } else singles.push(a);
  }
  // okey bir tekin eşi: cezası en yüksek tek (aynı cezada renk sırasında sonraki)
  const jokerPairs: Tile[][] = [];
  while (jokers.length && singles.length) {
    let k = 0;
    singles.forEach((t, i) => tilePenalty(t) >= tilePenalty(singles[k]) && (k = i));
    jokerPairs.push([singles.splice(k, 1)[0], jokers.shift()!]);
  }
  while (jokers.length >= 2) jokerPairs.push(jokers.splice(0, 2));
  const all = [...pairs, ...jokerPairs.sort((a, b) => compareByColor(a[0], b[0]))];
  const out: RackGroup[] = all;
  const tail = [...singles, ...jokers];
  if (tail.length) out.push(tail);
  return out;
}
