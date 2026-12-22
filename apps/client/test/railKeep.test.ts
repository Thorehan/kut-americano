import { describe, expect, it } from 'vitest';
import { createTileSet, dizGroups, type Tile } from '@kut/core';
import { keepRail, manualRack, railAfterMove, railLocked, railRestore, railSave } from '../src/view/railKeep';

// 2 sıra × 3 sütun + 3 yuvalık ek bölme
const rail = (i: number) => i >= 6 && i < 9;
const S = (...x: number[]) => new Set(x);

describe('dizme ek bölmeye dokunmaz', () => {
  it('bölmeye konan taşlar yuvasında kalır, alttakiler yeni dizilimini alır', () => {
    const now = [1, null, 2, 3, null, null, null, 8, 9];
    expect(keepRail(now, [3, 2, 1, null, null, null, null, null, null], S(8, 9), rail)).toEqual([3, 2, 1, null, null, null, null, 8, 9]);
  });

  it('alta sığmayan taş bölmenin boş yuvasına, o da doluysa sona gider; hiçbir taş kaybolmaz', () => {
    const now = [1, 2, 3, 4, 5, 6, null, 8, 9];
    expect(keepRail(now, [1, 2, 3, 4, 5, 6, 7, 10, null], S(8, 9), rail)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('sığmayan taş önce bölmedeki son taşın ardına gelir, perin arasına girmez', () => {
    const now = [1, 2, 3, 4, 5, 6, null, 8, null];
    expect(keepRail(now, [1, 2, 3, 4, 5, 6, 7, null, null], S(8), rail)).toEqual([1, 2, 3, 4, 5, 6, null, 8, 7]);
  });

  it('oyunun kendi taşırdığı (kilitsiz) taş dizince aşağı iner', () => {
    const now = [1, 2, null, 4, 5, 6, 8, 7, null];
    expect(keepRail(now, [1, 2, 4, 5, 6, 7, null, null, null], S(8), rail)).toEqual([1, 2, 4, 5, 6, 7, 8, null, null]);
  });

  it('gerçek dizme (seri, küt) art arda 60 rastgele elde: ek bölme önce ve sonra birebir aynı', () => {
    const isRail = (i: number) => i >= 30 && i < 45;
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 60; k++) {
      const deck = createTileSet(4);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const hand = deck.slice(0, 14 + Math.floor(rnd() * 24));
      const n = [1, 4, 15][k % 3] <= hand.length ? [1, 4, 15][k % 3] : 1;
      let slots: (number | null)[] = new Array(45).fill(null);
      const at = Array.from({ length: 15 }, (_, i) => 30 + i).sort(() => rnd() - 0.5);
      const locked = new Set<number>();
      hand.slice(0, n).forEach((t, i) => {
        slots[at[i]] = t.id;
        locked.add(t.id);
      });
      let q = 0;
      for (const t of hand.slice(n)) {
        while (slots[q] !== null) q++;
        slots[q] = t.id;
      }
      const want = slots.slice(30).map((x) => (x !== null && locked.has(x) ? x : null));
      for (const by of ['seri', 'kut', 'seri', 'seri'] as const) {
        const packed: (number | null)[] = new Array(45).fill(null);
        dizGroups(hand.filter((t) => !locked.has(t.id)), by)
          .flat()
          .filter((t): t is Tile => !!t)
          .forEach((t, i) => (packed[i] = t.id));
        slots = keepRail(slots, packed, locked, isRail);
        expect(slots.slice(30, 45).map((x) => (x !== null && locked.has(x) ? x : null))).toEqual(want);
        expect(slots.filter((x) => x !== null).sort()).toEqual(hand.map((t) => t.id).sort());
      }
    }
  });
});

describe('hangi taş kilitli', () => {
  it('bölmeye elle taş girince oradaki bütün taşlar kilitlenir', () => {
    expect(railAfterMove([1, 2, 3, null, null, null, 7, null, null], [1, null, 3, null, null, null, 7, 2, null], S(), rail)).toEqual(S(7, 2));
  });
  it('yalnız alttaki sıralar değişince kilit değişmez', () => {
    expect(railAfterMove([1, 2, null, null, null, null, 7, 8, null], [2, 1, null, null, null, null, 7, 8, null], S(8), rail)).toEqual(S(8));
  });
  it('aşağı çekilen ya da elden çıkan taşın kilidi kalkar', () => {
    expect(railAfterMove([1, null, null, null, null, null, 7, 8, null], [1, 7, null, null, null, null, null, 8, null], S(7, 8), rail)).toEqual(S(8));
    expect(railLocked([1, 7, null, null, null, null, null, null, null], S(7, 8), rail)).toEqual(S());
  });
});

describe('Kendi dizilimim ve geri dönüş', () => {
  it('iki sıra saklanan düzene döner, ek bölme olduğu gibi kalır', () => {
    const now = [3, 2, 1, null, null, null, null, 8, 9];
    expect(manualRack([1, null, 2, 3, null, 5, 8, null, null], now, S(8, 9), rail, S(1, 2, 3, 8, 9))).toEqual([1, null, 2, 3, null, null, null, 8, 9]);
  });

  const at = { online: false, round: 3 };
  const hand = [1, 2, 3, 4, 8, 9];
  const kayit = JSON.parse(JSON.stringify(railSave([1, 2, 3, 4, null, null, null, 8, 9], S(8, 9), rail, hand, at)));
  it('aynı ele dönünce taşlar aynı yuvada; elden çıkan taş gelmez', () => {
    expect(railRestore(kayit, hand, at, rail)).toEqual([[7, 8], [8, 9]]);
    expect(railRestore(kayit, [1, 2, 3, 9], at, rail)).toEqual([[8, 9]]);
  });
  it('başka elin, başka oyunun ya da bozuk kayıt kullanılmaz; bölme boşsa kayıt yok', () => {
    expect(railRestore(kayit, hand, { online: true, round: 3 }, rail)).toEqual([]);
    expect(railRestore(kayit, hand, { online: false, round: 4 }, rail)).toEqual([]);
    expect(railRestore(kayit, [8, 20, 21, 22, 23, 24], at, rail)).toEqual([]);
    for (const bozuk of [null, 5, {}, { ...kayit, tiles: [[1, 8], [7, 77], 'x', [8, 9], [8, 8]] }]) expect(railRestore(bozuk, hand, at, rail).filter(([, id]) => id !== 9)).toEqual([]);
    expect(railSave([1, 2, null, null, null, null, null, null, null], S(), rail, hand, at)).toBeNull();
  });
});
