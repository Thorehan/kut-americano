import { MAX_SERI_LAY, addPosition, asSeri, withTile, type Meld, type Tile } from '@kut/core';

/** Masaya bırakılan taşların niyeti ve Öner'in seçenekleri: TableScene'in çizimsiz, denenebilir kararları. */

/**
 * Birlikte sürüklenen taşlar yerdeki bir perin üstüne bırakıldı. Ne yapılır:
 * - `per`: yeni per olarak hazırlanır (taşlar kendi başına geçerli ve yer kendi alanın; ör. okey-okey-4)
 * - `sor`: taşlar kendi başına geçerli ama per başkasının alanında: "Yeni per aç / Pere işle"
 * - `isle`: pere işlenir (ya da neden işlenemediği söylenir)
 * - `dolu`: bu sırada dizilen 5'li seri; taş elde kalır, neden söylenir
 */
export type MeldDrop = 'per' | 'sor' | 'isle' | 'dolu';

export function meldDropIntent(o: { valid: boolean; mine: boolean; fits: number; full: boolean; canAdd: boolean }): MeldDrop {
  if (o.valid && o.mine) return 'per';
  if (o.full) return 'dolu';
  if (!o.fits) return o.mine ? 'per' : 'isle'; // uymayan taş kendi alanında yeni per hazırlığına gider (bugünkü gibi)
  return o.valid && o.canAdd ? 'sor' : 'isle';
}

/** Taşlardan biri bu seriye uyuyor ama seri bu sırada dizildi ve 5 taşa ulaştı (§21): o sırada uzatılamaz. */
export function blockedByFresh(m: Meld, fresh: boolean, tiles: readonly Tile[]): boolean {
  return fresh && m.kind === 'seri' && m.tiles.length >= MAX_SERI_LAY && tiles.some((t) => addPosition(m, t) !== null);
}

const sig = (melds: readonly (readonly Tile[])[]) =>
  melds
    .map((m) => m.map((t) => (t.joker ? 'J' : `${t.color}${t.value}`)).sort().join(','))
    .sort()
    .join('|');

/**
 * Öner: 4–5'li seri dizilip devamı elde kalıyorsa ve hepsi iki pere sığıyorsa ikiye bölünür (ör. 4-5-6-7-8 ve
 * elde 9 → 4-5-6 + 7-8-9): o sırada dizilen seri 5 taşı geçemez, kalan taş boşuna elde kalırdı.
 * Elde bitiş için en az bir taş kalmalı; kalmıyorsa seçenek olduğu gibi durur. Aynı dizilişe dönüşen
 * seçenekler bir kez sayılır, sıra korunur.
 */
export function splitLongRuns(options: readonly Tile[][][], hand: readonly Tile[]): Tile[][][] {
  const out: Tile[][][] = [];
  const seen = new Set<string>();
  for (const option of options) {
    const used = new Set(option.flat().map((t) => t.id));
    const melds: Tile[][] = [];
    for (const m of option) {
      const left = hand.filter((t) => !used.has(t.id));
      const run = m.length > 3 ? longRun(m, left) : null;
      if (!run) {
        melds.push(m);
        continue;
      }
      run.forEach((t) => used.add(t.id));
      melds.push(run.slice(0, 3), run.slice(3));
    }
    const key = sig(melds);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(melds);
  }
  return out;
}

/** Seri + elde kalan gerçek taşlar → iki geçerli pere (3 + en çok 5) ayrılan sıralı taşlar; elde en az bir taş kalır. */
function longRun(m: readonly Tile[], left: readonly Tile[]): Tile[] | null {
  let seri = asSeri(m);
  if (!seri) return null;
  const pool = left.filter((t) => !t.joker);
  for (let room = left.length - 1; room > 0 && seri.tiles.length < 3 + MAX_SERI_LAY; room--) {
    const i = pool.findIndex((t) => withTile(seri!, t));
    if (i < 0) break;
    seri = withTile(seri, pool.splice(i, 1)[0])!;
  }
  const run = seri.tiles;
  return run.length >= 6 && asSeri(run.slice(0, 3)) && asSeri(run.slice(3)) ? run : null;
}
