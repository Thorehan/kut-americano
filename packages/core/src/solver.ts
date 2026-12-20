import { COLORS, JOKER_PENALTY, MAX_VALUE, Tile, compareByColor, tilePenalty } from './tiles';
import { MAX_SERI_LAY, asKut, asSeri } from './melds';
import { Requirement } from './contracts';

/** Eldeki taşlardan per arayan yardımcılar (botlar ve ipuçları için). */

export function combos<T>(arr: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (k > arr.length) return [];
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push(acc.slice());
      return;
    }
    for (let i = start; i <= arr.length - (k - acc.length); i++) {
      acc.push(arr[i]);
      rec(i + 1, acc);
      acc.pop();
    }
  };
  rec(0, []);
  return out;
}

export function without(pool: readonly Tile[], used: readonly Tile[]): Tile[] {
  const ids = new Set(used.map((t) => t.id));
  return pool.filter((t) => !ids.has(t.id));
}

/** Tam `size` taşlık küt adayları; az okey kullananlar önce. */
export function kutCandidates(pool: readonly Tile[], size: number, maxJokers = Infinity): Tile[][] {
  const jokers = pool.filter((t) => t.joker);
  const byValue = new Map<number, Map<string, Tile>>();
  for (const t of pool) {
    if (t.joker) continue;
    let m = byValue.get(t.value);
    if (!m) byValue.set(t.value, (m = new Map()));
    if (!m.has(t.color!)) m.set(t.color!, t);
  }
  const out: Tile[][] = [];
  const jmax = Math.min(jokers.length, maxJokers, size - 1);
  for (let j = 0; j <= jmax; j++) {
    for (const m of byValue.values()) {
      const reals = [...m.values()];
      const need = size - j;
      if (need < 1 || reals.length < need) continue;
      for (const c of combos(reals, need)) out.push([...c, ...jokers.slice(0, j)]);
    }
  }
  return out;
}

/** Tam `size` taşlık seri adayları; az okey kullananlar önce. */
export function seriCandidates(pool: readonly Tile[], size: number, maxJokers = Infinity): Tile[][] {
  const jokers = pool.filter((t) => t.joker);
  const limit = Math.min(jokers.length, maxJokers);
  const byColor = new Map<string, Map<number, Tile>>();
  for (const t of pool) {
    if (t.joker) continue;
    let m = byColor.get(t.color!);
    if (!m) byColor.set(t.color!, (m = new Map()));
    if (!m.has(t.value)) m.set(t.value, t);
  }
  const found: { tiles: Tile[]; used: number }[] = [];
  for (const color of COLORS) {
    const m = byColor.get(color);
    if (!m) continue;
    for (let start = 1; start + size - 1 <= MAX_VALUE; start++) {
      const reals: Tile[] = [];
      let used = 0;
      for (let v = start; v < start + size; v++) {
        const t = m.get(v);
        if (t) reals.push(t);
        else used++;
      }
      if (used > limit || used >= size) continue;
      found.push({ tiles: [...reals, ...jokers.slice(0, used)], used });
    }
  }
  found.sort((a, b) => a.used - b.used);
  return found.map((f) => f.tiles);
}

/**
 * Çift adayları (§82: özel elde çift isteği): aynı renk + aynı sayı iki taş; sonra taş + okey; en son okey + okey.
 * Az okey kullananlar önce. Aynı renk-sayının kopyaları birbirinin yerine geçtiği için her taş için tek aday.
 */
export function ciftCandidates(pool: readonly Tile[], maxJokers = Infinity): Tile[][] {
  const jokers = pool.filter((t) => t.joker);
  const groups = new Map<string, Tile[]>();
  for (const t of pool) {
    if (t.joker) continue;
    const key = `${t.color}-${t.value}`;
    const g = groups.get(key);
    if (g) g.push(t);
    else groups.set(key, [t]);
  }
  const out: Tile[][] = [];
  for (const g of groups.values()) if (g.length >= 2) out.push([g[0], g[1]]);
  if (jokers.length >= 1 && maxJokers >= 1) for (const g of groups.values()) out.push([g[0], jokers[0]]);
  if (jokers.length >= 2 && maxJokers >= 2) out.push([jokers[0], jokers[1]]);
  return out;
}

export function requirementCandidates(pool: readonly Tile[], req: Requirement, maxJokers = Infinity): Tile[][] {
  return req.kind === 'kut' ? kutCandidates(pool, req.size, maxJokers) : req.kind === 'seri' ? seriCandidates(pool, req.size, maxJokers) : ciftCandidates(pool, maxJokers);
}

/** Bu taşlardan en çok kaç çift çıkar (okeyler tek taşları tamamlar, artan okeyler kendi aralarında çift olur). */
export function maxPairs(pool: readonly Tile[]): number {
  const count = new Map<string, number>();
  let jokers = 0;
  for (const t of pool) {
    if (t.joker) jokers++;
    else count.set(`${t.color}-${t.value}`, (count.get(`${t.color}-${t.value}`) ?? 0) + 1);
  }
  let pairs = 0;
  let singles = 0;
  for (const n of count.values()) {
    pairs += Math.floor(n / 2);
    singles += n % 2;
  }
  const withJoker = Math.min(singles, jokers);
  return pairs + withJoker + Math.floor((jokers - withJoker) / 2);
}

/**
 * Kural bu elle açılabilir mi (yalnız varlık; en hızlı yol). Küt/seri istekleri (büyük olan önce) aranır;
 * çift istekleri en sonda sayıyla denetlenir (kalan taşlardan çıkan en çok çift sayısı yetiyor mu).
 */
export function canOpenContract(hand: readonly Tile[], reqs: readonly Requirement[]): boolean {
  if (reqs.length === 0) return false;
  const pairsNeeded = reqs.filter((r) => r.kind === 'cift').length;
  const melds = reqs.filter((r) => r.kind !== 'cift').sort((a, b) => b.size - a.size);
  if (hand.length < reqs.reduce((n, r) => n + r.size, 0)) return false;
  const rec = (i: number, pool: Tile[]): boolean => {
    if (i === melds.length) return pairsNeeded === 0 || maxPairs(pool) >= pairsNeeded;
    for (const cand of requirementCandidates(pool, melds[i])) if (rec(i + 1, without(pool, cand))) return true;
    return false;
  };
  return rec(0, hand.slice());
}

/**
 * Kuralı açan seçenekler, iyiden kötüye (İstişare §26 D3): önce az okey, sonra elde kalanlardan
 * sonra en çok ceza puanı yere inebilen, sonra en iyi yarım perleri bırakan. Aynı renk-sayı
 * kopyalarının yer değiştirmesi ayrı seçenek sayılmaz.
 */
export function findContractOptions(hand: readonly Tile[], reqs: readonly Requirement[], max = 24): Tile[][][] {
  if (reqs.length === 0) return [];
  const sols: Tile[][][] = [];
  const seen = new Set<string>();
  // küt/seri istekleri önce, çiftler sonda (çiftler küt/seriye gidecek taşları tüketmesin); sonuç istek sırasıyla döner
  const order = reqs.map((_, i) => i).sort((a, b) => Number(reqs[a].kind === 'cift') - Number(reqs[b].kind === 'cift'));
  // çift sırası: aynı çiftlerin yer değiştirmesi ayrı dal olmasın diye adaylar artan sırayla seçilir
  const pairRank = (c: Tile[]) => {
    const real = c.find((t) => !t.joker);
    return c.filter((t) => t.joker).length * 1000 + (real ? COLORS.indexOf(real.color!) * 20 + real.value : 0);
  };
  const acc: Tile[][] = reqs.map(() => []);
  const rec = (k: number, pool: Tile[], minRank: number) => {
    if (sols.length >= max) return;
    if (k === order.length) {
      const key = acc.map(meldSig).sort().join('|');
      if (!seen.has(key)) {
        seen.add(key);
        sols.push(acc.map((m) => m.slice()));
      }
      return;
    }
    const ri = order[k];
    const cift = reqs[ri].kind === 'cift';
    for (const cand of requirementCandidates(pool, reqs[ri])) {
      const rank = cift ? pairRank(cand) : -1;
      if (cift && rank < minRank) continue;
      acc[ri] = cand;
      rec(k + 1, without(pool, cand), cift ? rank : minRank);
      acc[ri] = [];
      if (sols.length >= max) return;
    }
  };
  rec(0, hand.slice(), -1);
  if (sols.length <= 1) return sols;
  const scored = sols.map((melds) => {
    const used = melds.flat();
    const rest = without(hand, used);
    const plan = findMeldPlans(rest, 0, 1, 6000)?.[0];
    return {
      melds,
      jokers: used.filter((t) => t.joker).length,
      restPoints: plan ? plan.points : 0,
      halves: plan ? plan.halves : halfMeldScore(rest),
    };
  });
  scored.sort((a, b) => a.jokers - b.jokers || b.restPoints - a.restPoints || b.halves - a.halves);
  return scored.map((x) => x.melds);
}

/** Elin kuralı açıp açamayacağını bulur; açabiliyorsa en iyi seçeneğin perlerini döndürür. */
export function findContractMelds(hand: readonly Tile[], reqs: readonly Requirement[]): Tile[][] | null {
  return findContractOptions(hand, reqs)[0] ?? null;
}

function bestMeld(pool: readonly Tile[], maxJokers: number): Tile[] | null {
  let best: Tile[] | null = null;
  let bestJokers = Infinity;
  const consider = (c: Tile[] | undefined) => {
    if (!c) return;
    const j = c.filter((t) => t.joker).length;
    if (j < bestJokers || (j === bestJokers && c.length > (best?.length ?? 0))) {
      best = c;
      bestJokers = j;
    }
  };
  for (let size = MAX_SERI_LAY; size >= 3; size--) consider(seriCandidates(pool, size, maxJokers)[0]);
  consider(kutCandidates(pool, 4, maxJokers)[0]);
  consider(kutCandidates(pool, 3, maxJokers)[0]);
  return best;
}

/**
 * Elden dizilebilecek perler (İstişare §26 D1–D2): en iyi bölünüş. Arama çok uzarsa (çok nadir)
 * eski açgözlü yönteme düşer. Okey en fazla `maxJokers` kadar kullanılır.
 */
export function findGreedyMelds(hand: readonly Tile[], maxJokers = 0): Tile[][] {
  const plans = findMeldPlans(hand, maxJokers, 1);
  return plans ? plans[0].melds : greedyMelds(hand, maxJokers);
}

/** Açgözlü per bulma (yedek): her adımda en uzun per; önce okeysiz, sonra (izin varsa) okeyli. */
export function greedyMelds(hand: readonly Tile[], maxJokers = 0): Tile[][] {
  let pool = hand.slice();
  const out: Tile[][] = [];
  for (const jokersAllowed of maxJokers > 0 ? [0, maxJokers] : [0]) {
    for (;;) {
      const m = bestMeld(pool, jokersAllowed);
      if (!m) break;
      out.push(m);
      pool = without(pool, m);
    }
  }
  return out;
}

/** Bir bölünüş: dizilen perler, elde kalanlar ve sıralama ölçütleri. */
export interface MeldPlan {
  melds: Tile[][];
  leftovers: Tile[];
  /** Yere inen ceza puanı (okey hariç gerçek taşlar). */
  points: number;
  /** Harcanan okey sayısı. */
  jokers: number;
  /** Elde kalanların yarım per değeri (aynı renk 1–2 aralıklı ya da aynı sayı farklı renk ikilileri). */
  halves: number;
}

const tilePoints = (t: Tile) => (t.joker ? 0 : tilePenalty(t));
const meldSig = (m: readonly Tile[]) =>
  m
    .map((t) => (t.joker ? 'J' : `${t.color}${t.value}`))
    .sort()
    .join(',');

/** Elde kalan taşların "yarım per" sayısı (seri adayı: aynı renk, 1–2 aralık · küt adayı: aynı sayı, farklı renk). */
export function halfMeldScore(rest: readonly Tile[]): number {
  const r = rest.filter((t) => !t.joker);
  let n = 0;
  for (let i = 0; i < r.length; i++)
    for (let j = i + 1; j < r.length; j++) {
      const a = r[i];
      const b = r[j];
      if (a.color === b.color && a.value !== b.value && Math.abs(a.value - b.value) <= 2) n++;
      else if (a.value === b.value && a.color !== b.color) n++;
    }
  return n;
}

/** a, b'den iyi mi: önce yere inen puan, sonra az okey, sonra elde kalan yarım perler. */
function betterPlan(a: MeldPlan, b: MeldPlan): boolean {
  if (a.points !== b.points) return a.points > b.points;
  if (a.jokers !== b.jokers) return a.jokers < b.jokers;
  return a.halves > b.halves;
}

/**
 * En iyi bölünüşler (İstişare §26 D2): elin tüm küt/seri bölünüşlerini dal-sınır ile arar ve
 * `keep` tanesini iyiden kötüye döndürür (aynı perlerden oluşan bölünüşler tek sayılır).
 * Arama `limit` düğümü aşarsa null (çağıran açgözlü yönteme düşer).
 * `only` verilirse yalnız o tür perler aranır (ıstaka dizme önceliği, N27).
 */
export function findMeldPlans(hand: readonly Tile[], maxJokers = 0, keep = 1, limit = 25000, only?: 'seri' | 'kut'): MeldPlan[] | null {
  const candidatesContaining = only
    ? (t: Tile, pool: readonly Tile[]) => candidatesOf(t, pool).filter((c) => (only === 'seri' ? !!asSeri(c) : !!asKut(c)))
    : candidatesOf;
  const sorted = hand.slice().sort(compareByColor);
  // hiçbir pere giremeyen taşlar baştan elde kalır (arama küçülür)
  const jokerPool = sorted.filter((t) => t.joker).slice(0, Math.max(0, maxJokers));
  const dead: Tile[] = [];
  const live: Tile[] = [];
  for (const t of sorted) {
    if (t.joker) continue;
    const pool = [...sorted.filter((x) => !x.joker), ...jokerPool];
    (candidatesContaining(t, pool).length ? live : dead).push(t);
  }
  const unusedJokers = sorted.filter((t) => t.joker).slice(jokerPool.length);
  const plans: MeldPlan[] = [];
  const seen = new Set<string>();
  let nodes = 0;
  let aborted = false;
  const melds: Tile[][] = [];
  const left: Tile[] = [];
  const rec = (pool: Tile[], laid: number, jokersUsed: number, remaining: number) => {
    if (aborted) return;
    if (++nodes > limit) {
      aborted = true;
      return;
    }
    // sınır: kalan taşların hepsi inse bile en kötü saklanan planı geçemiyorsa dur
    if (plans.length >= keep && laid + remaining < plans[plans.length - 1].points) return;
    const first = pool.find((t) => !t.joker);
    if (!first) {
      const leftovers = [...left, ...dead, ...pool, ...unusedJokers];
      const plan: MeldPlan = { melds: melds.map((m) => m.slice()), leftovers, points: laid, jokers: jokersUsed, halves: halfMeldScore(leftovers) };
      const key = plan.melds.map(meldSig).sort().join('|');
      if (seen.has(key)) return;
      seen.add(key);
      let i = plans.length;
      while (i > 0 && betterPlan(plan, plans[i - 1])) i--;
      if (i < keep) {
        plans.splice(i, 0, plan);
        if (plans.length > keep) plans.pop();
      }
      return;
    }
    for (const cand of candidatesContaining(first, pool)) {
      const j = cand.reduce((n, t) => n + (t.joker ? 1 : 0), 0);
      if (jokersUsed + j > maxJokers) continue;
      const p = cand.reduce((n, t) => n + tilePoints(t), 0);
      melds.push(cand);
      rec(without(pool, cand), laid + p, jokersUsed + j, remaining - p);
      melds.pop();
      if (aborted) return;
    }
    left.push(first);
    rec(
      pool.filter((t) => t !== first),
      laid,
      jokersUsed,
      remaining - tilePoints(first),
    );
    left.pop();
  };
  const pool = [...live, ...jokerPool];
  rec(
    pool,
    0,
    0,
    live.reduce((n, t) => n + tilePoints(t), 0),
  );
  if (aborted) return null;
  return plans.length ? plans : [{ melds: [], leftovers: sorted, points: 0, jokers: 0, halves: halfMeldScore(sorted) }];
}

/**
 * Istaka dizme (Seri diz / Küt diz) için perler (N27). Önce seçilen türün en iyi perleri, kalan taşlardan
 * en iyi bölünüş; bu, en iyi bölünüş (§26 D5) kadar taşı pere koyuyorsa o seçilir. Ör. seri dizerken
 * mavi-sarı-kırmızı 13 ile sarı 11-12 varsa sarı 11-12-13 serisi (13'lü küt yerine). Okey kullanılmaz.
 *
 * `reqs` (elin kuralı; el açılana kadar verilir): kuralın seçilen türden istediği boydaki perler elde varsa önce
 * onlar kurulur, dizilimin başına gelir ve başka perler için bozulmaz; kalan taşlar yukarıdaki gibi dizilir. Kural o
 * türü istemiyorsa ya da elde yoksa sonuç `reqs` verilmemiş gibidir.
 */
export function arrangeMelds(tiles: readonly Tile[], by: 'seri' | 'kut', limit = 8000, reqs?: readonly Requirement[]): Tile[][] {
  const focus = reqs?.some((r) => r.kind === by) ? focusMelds(tiles, by, reqs, limit) : null;
  if (focus) return focus;
  const best = findMeldPlans(tiles, 0, 1, limit)?.[0]?.melds ?? [];
  const first = findMeldPlans(tiles, 0, 1, limit, by)?.[0]?.melds ?? [];
  const used = new Set(first.flat().map((t) => t.id));
  const second = findMeldPlans(tiles.filter((t) => !used.has(t.id)), 0, 1, limit)?.[0]?.melds ?? [];
  const pref = [...first, ...second];
  const count = (m: Tile[][]) => m.reduce((n, g) => n + g.length, 0);
  return count(pref) >= count(best) ? pref : best;
}

/** Kuralın istediği peri karşılayan okeysiz adaylar (uzun seri / küt istenen boyu içerir; uzun olan bölünmez). */
function reqCandidates(pool: readonly Tile[], r: Requirement): Tile[][] {
  const out: Tile[][] = [];
  for (let n = Math.max(r.size, r.kind === 'kut' ? 4 : MAX_SERI_LAY); n >= r.size; n--) out.push(...(r.kind === 'kut' ? kutCandidates(pool, n, 0) : seriCandidates(pool, n, 0)));
  return out;
}

/** İsteklerin en çoğunu karşılayan seçimler (en çok `keep` farklı seçim; arama sınırlıdır). */
function reqPicks(tiles: readonly Tile[], reqs: readonly Requirement[], keep: number): Tile[][][] {
  let best = 1;
  let picks: Tile[][][] = [];
  const seen = new Set<string>();
  let nodes = 0;
  const rec = (pool: readonly Tile[], i: number, got: Tile[][]) => {
    if (got.length + reqs.length - i < best || ++nodes > 2000) return;
    if (i === reqs.length) {
      if (got.length > best) picks = [];
      best = got.length;
      const key = got.map(meldSig).sort().join('|');
      if (picks.length < keep && !seen.has(key)) {
        seen.add(key);
        picks.push(got);
      }
      return;
    }
    for (const c of reqCandidates(pool, reqs[i])) rec(without(pool, c), i + 1, [...got, c]);
    rec(pool, i + 1, got);
  };
  rec(tiles, 0, []);
  return picks;
}

/**
 * Elin kuralına odaklı dizme: kuralın `by` türünden istediği perler + kalanların olağan dizilimi. Birden çok seçim
 * varsa kuralın öbür türdeki isteğine taş bırakan, sonra en çok taşı pere koyan seçilir. Elde hiçbiri yoksa null.
 */
function focusMelds(tiles: readonly Tile[], by: 'seri' | 'kut', reqs: readonly Requirement[], limit: number): Tile[][] | null {
  const bySize = (a: Requirement, b: Requirement) => b.size - a.size;
  const mine = reqs.filter((r) => r.kind === by).sort(bySize);
  const others = reqs.filter((r) => r.kind !== by && r.kind !== 'cift').sort(bySize);
  const picks = reqPicks(tiles, mine, 60).map((melds) => {
    const used = melds.flat();
    const rest = without(tiles, used);
    return { melds, rest, other: others.length ? (reqPicks(rest, others, 1)[0]?.length ?? 0) : 0 };
  });
  const top = Math.max(...picks.map((x) => x.other));
  let best: { melds: Tile[][]; n: number; points: number } | null = null;
  for (const x of picks.filter((y) => y.other === top).slice(0, 12)) {
    const melds = [...x.melds, ...arrangeMelds(x.rest, by, limit)];
    const laid = melds.flat();
    const points = laid.reduce((n, t) => n + tilePoints(t), 0);
    if (!best || laid.length > best.n || (laid.length === best.n && points > best.points)) best = { melds, n: laid.length, points };
  }
  return best?.melds ?? null;
}

export interface Partition {
  melds: Tile[][];
  leftovers: Tile[];
}

/** `t` taşını içeren tüm küt/seri adayları. */
function candidatesOf(t: Tile, pool: readonly Tile[]): Tile[][] {
  const jokers = pool.filter((x) => x.joker);
  const out: { tiles: Tile[]; used: number }[] = [];

  const others = new Map<string, Tile>();
  for (const x of pool) {
    if (x.joker || x === t || x.value !== t.value || x.color === t.color) continue;
    if (!others.has(x.color!)) others.set(x.color!, x);
  }
  const otherList = [...others.values()];
  for (const size of [4, 3]) {
    for (let j = 0; j <= Math.min(jokers.length, size - 1); j++) {
      const need = size - 1 - j;
      if (need > otherList.length) continue;
      for (const c of combos(otherList, need)) out.push({ tiles: [t, ...c, ...jokers.slice(0, j)], used: j });
    }
  }

  const sameColor = new Map<number, Tile>();
  for (const x of pool) {
    if (x.joker || x === t || x.color !== t.color || x.value === t.value) continue;
    if (!sameColor.has(x.value)) sameColor.set(x.value, x);
  }
  for (let len = MAX_SERI_LAY; len >= 3; len--) {
    for (let start = Math.max(1, t.value - len + 1); start <= Math.min(t.value, MAX_VALUE - len + 1); start++) {
      const tiles = [t];
      let used = 0;
      for (let v = start; v < start + len; v++) {
        if (v === t.value) continue;
        const x = sameColor.get(v);
        if (x) tiles.push(x);
        else used++;
      }
      if (used <= jokers.length && used < len) out.push({ tiles: [...tiles, ...jokers.slice(0, used)], used });
    }
  }
  out.sort((a, b) => a.used - b.used || b.tiles.length - a.tiles.length);
  return out.map((o) => o.tiles);
}

/**
 * Elin tamamını küt/seri perlerine böler; en fazla `leftoverBudget` taş dışarıda kalabilir.
 * Elden bitme kontrolü için.
 */
export function findFullPartition(hand: readonly Tile[], leftoverBudget = 1): Partition | null {
  let nodes = 0;
  const LIMIT = 40000;
  const rec = (pool: Tile[], budget: number): Partition | null => {
    if (++nodes > LIMIT) return null;
    if (pool.length === 0) return { melds: [], leftovers: [] };
    const first = pool.find((t) => !t.joker);
    if (!first) return pool.length <= budget ? { melds: [], leftovers: pool.slice() } : null;
    for (const cand of candidatesOf(first, pool)) {
      const r = rec(without(pool, cand), budget);
      if (r) {
        r.melds.unshift(cand);
        return r;
      }
    }
    if (budget > 0) {
      const r = rec(
        pool.filter((t) => t !== first),
        budget - 1,
      );
      if (r) {
        r.leftovers.push(first);
        return r;
      }
    }
    return null;
  };
  return rec(hand.slice().sort(compareByColor), leftoverBudget);
}

/** Çift Eli Öner aramasının düğüm bütçesi (§67); aşılırsa eski (çift öncelikli) dizilişe düşülür. */
export const CIFT_ELI_SEARCH_LIMIT = 20000;

/**
 * Çift Eli'nde açtıktan sonra dizilebilecekler (Öner, §67): çift / seri / küt bölünüşlerinden elde
 * kalan ceza puanı (`tilePenalty`, okey 25) en az olanı. Eşitlikte daha çok taş indiren; yine eşitse
 * bugünkü çift öncelikli diziliş (`legacyCiftEliMelds`). Elde atacak en az 1 taş kalır (bitiş ortaya
 * vurarak olur). `useJokers` kapalıyken okey elde tutulur (okeyle bitiş ×2 için; G9 kararı); açıkken
 * (§59 Ç1, Öner'in ikinci seçeneği) okey çifte, seriye ya da küte girebilir, aynı ölçüyle.
 * Arama `limit` düğümü aşarsa bugünkü dizilişe düşer.
 */
export function findCiftEliMelds(hand: readonly Tile[], useJokers = false, limit = CIFT_ELI_SEARCH_LIMIT): Tile[][] {
  const legacy = legacyCiftEliMelds(hand, useJokers);
  const best = bestCiftEliPlan(hand, useJokers, limit);
  if (!best) return legacy;
  const laid = legacy.reduce((n, m) => n + m.length, 0);
  const used = new Set(legacy.flat());
  const points = hand.reduce((n, t) => n + (used.has(t) ? 0 : tilePenalty(t)), 0);
  if (hand.length - laid >= 1 && points === best.points && laid === best.laid) return legacy;
  return best.melds;
}

interface CiftEliPlan {
  melds: Tile[][];
  /** Elde kalan ceza puanı. */
  points: number;
  /** İnen taş sayısı. */
  laid: number;
  pairs: number;
}

/**
 * Çift Eli bölünüş araması (§67): her adımda ilk gerçek taş için çift (eşi ya da okeyle), onu
 * içeren her küt/seri (seri en fazla `MAX_SERI_LAY`) ve "elde kalsın" dalları denenir; artan
 * okeyler kendi aralarında çift olabilir. Elde kalan puan en iyi planı aşınca dal kesilir.
 * Bütçe aşılırsa null.
 */
function bestCiftEliPlan(hand: readonly Tile[], useJokers: boolean, limit: number): CiftEliPlan | null {
  const sorted = hand.slice().sort(compareByColor);
  const kept = useJokers ? [] : sorted.filter((t) => t.joker);
  const start = useJokers ? sorted : sorted.filter((t) => !t.joker);
  let best: CiftEliPlan | null = null;
  let nodes = 0;
  let aborted = false;
  const melds: Tile[][] = [];
  const finish = (points: number, left: number, laid: number, pairs: number, extra: Tile[][]) => {
    if (left < 1) return; // atacak taş kalmalı
    if (best && (points > best.points || (points === best.points && (laid < best.laid || (laid === best.laid && pairs <= best.pairs))))) return;
    best = { melds: [...melds.map((m) => m.slice()), ...extra], points, laid, pairs };
  };
  const rec = (pool: Tile[], points: number, left: number, laid: number, pairs: number) => {
    if (aborted) return;
    if (++nodes > limit) {
      aborted = true;
      return;
    }
    if (best && points > best.points) return;
    const first = pool.find((t) => !t.joker);
    if (!first) {
      // yalnız okeyler kaldı: kendi aralarında çift olabilir ya da elde kalır
      for (let jp = Math.floor(pool.length / 2); jp >= 0; jp--) {
        const rest = pool.length - 2 * jp;
        const extra = Array.from({ length: jp }, (_, i) => [pool[2 * i], pool[2 * i + 1]]);
        finish(points + rest * JOKER_PENALTY, left + rest, laid + 2 * jp, pairs + jp, extra);
      }
      return;
    }
    const rest = pool.filter((t) => t !== first);
    const tryMeld = (m: Tile[], isPair: boolean) => {
      melds.push(m);
      rec(without(pool, m), points, left, laid + m.length, pairs + (isPair ? 1 : 0));
      melds.pop();
    };
    const twin = rest.find((x) => !x.joker && x.color === first.color && x.value === first.value);
    if (twin) tryMeld([first, twin], true);
    if (aborted) return;
    const joker = rest.find((x) => x.joker);
    if (joker) tryMeld([first, joker], true);
    for (const cand of candidatesOf(first, pool)) {
      if (aborted) return;
      tryMeld(cand, false);
    }
    if (aborted) return;
    rec(rest, points + tilePenalty(first), left + 1, laid, pairs);
  };
  rec(
    start,
    kept.reduce((n, t) => n + tilePenalty(t), 0),
    kept.length,
    0,
    0,
  );
  return aborted ? null : best ?? { melds: [], points: 0, laid: 0, pairs: 0 };
}

/**
 * Bugünkü (§67 öncesi) diziliş: gerçek taşlardan çiftler, kalanlardan küt/seri. `useJokers` açıkken
 * okey önce küt/seriye girer; artarsa en yüksek cezalı tek taşla çift olur. §67'de eşitlik bozucu
 * ve arama bütçesi aşılınca yedek.
 */
function legacyCiftEliMelds(hand: readonly Tile[], useJokers = false): Tile[][] {
  const real = hand.filter((t) => !t.joker);
  const jokers = hand.filter((t) => t.joker);
  const out = [...findPairs(real).melds];
  const rest = real.filter((t) => !out.some((m) => m.includes(t)));
  if (!useJokers || !jokers.length) return [...out, ...findGreedyMelds(rest, 0)];
  const melds = findGreedyMelds([...rest, ...jokers], jokers.length);
  out.push(...melds);
  const used = new Set(melds.flat());
  const leftJokers = jokers.filter((t) => !used.has(t));
  const singles = rest.filter((t) => !used.has(t)).sort((a, b) => tilePenalty(b) - tilePenalty(a));
  while (leftJokers.length && singles.length) out.push([singles.shift()!, leftJokers.shift()!]);
  return out;
}

/** Çift eli: eli çiftlere böler (en fazla 1 taş dışarıda, en az `minPairs` çift). */
/** Elden çıkarılabilecek bütün çiftler (okeyler tek taşları tamamlar); artık taş sınırı yok. */
export function findPairs(hand: readonly Tile[]): Partition {
  return findPairPartition(hand, 0, Infinity)!;
}

export function findPairPartition(hand: readonly Tile[], minPairs = 7, maxLeftovers = 1): Partition | null {
  const groups = new Map<string, Tile[]>();
  const jokers: Tile[] = [];
  for (const t of hand) {
    if (t.joker) {
      jokers.push(t);
      continue;
    }
    const key = `${t.color}-${t.value}`;
    const g = groups.get(key);
    if (g) g.push(t);
    else groups.set(key, [t]);
  }
  const melds: Tile[][] = [];
  const singles: Tile[] = [];
  for (const g of groups.values()) {
    while (g.length >= 2) melds.push([g.pop()!, g.pop()!]);
    if (g.length) singles.push(g[0]);
  }
  while (singles.length && jokers.length) melds.push([singles.pop()!, jokers.pop()!]);
  while (jokers.length >= 2) melds.push([jokers.pop()!, jokers.pop()!]);
  const leftovers = [...singles, ...jokers];
  if (leftovers.length > maxLeftovers || melds.length < minPairs) return null;
  return { melds, leftovers };
}
