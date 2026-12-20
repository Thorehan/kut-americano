import { CONTRACTS, asSeri, displayOrder, type Tile } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { pickOrder } from '../src/pickOrder';
import { stagePairs } from '../src/view/layRules';

// "r5" kırmızı 5 · y sarı · b mavi · k siyah · J okey
const COLOR = { r: 'red', y: 'yellow', b: 'blue', k: 'black' } as const;
const tiles = (s: string): Tile[] =>
  s.split(' ').map((x, id) => (x === 'J' ? { id, color: null, value: 0, joker: true } : { id, color: COLOR[x[0] as 'r'], value: Number(x.slice(1)), joker: false }) as Tile);
const show = (l: Tile[]) => l.map((t) => (t.joker ? 'J' : (t.color === 'black' ? 'k' : t.color![0]) + t.value)).join(' ');
const sira = (s: string, pairs: boolean | 'karma' = false) => show(pickOrder(tiles(s), pairs));

describe('seçilen taşların sırası', () => {
  it('seri küçükten büyüğe (1-3-2-4 → 1-2-3-4)', () => {
    expect(sira('r1 r3 r2 r4')).toBe('r1 r2 r3 r4');
    expect(sira('b7 b4 b6 b5 b3 b2 b1')).toBe('b1 b2 b3 b4 b5 b6 b7');
  });

  it('küt kırmızı, sarı, mavi, siyah', () => {
    expect(sira('k8 b8 r8 y8')).toBe('r8 y8 b8 k8');
    expect(sira('k8 J r8')).toBe('r8 k8 J');
  });

  it('yarım perler de sıralanır', () => {
    expect(sira('r9 r8')).toBe('r8 r9');
    expect(sira('k3 y3')).toBe('y3 k3');
    expect(sira('r9 r2 r5')).toBe('r2 r5 r9');
    expect(sira('J r4')).toBe('J r4');
    expect(sira('r4 J')).toBe('r4 J');
    expect(sira('J r9 r4 J')).toBe('r4 J J r9');
    expect(sira('J r9 r7 J')).toBe('r7 J r9 J'); // boşluğu soldaki doldurur, sağdaki sonda kalır (çekirdekle aynı)
  });

  it('okey serideki boşluğa; boşluk yoksa konduğu yanda', () => {
    expect(sira('J r7 r5')).toBe('r5 J r7');
    expect(sira('J r6 r5')).toBe('J r5 r6');
    expect(sira('r6 r5 J')).toBe('r5 r6 J');
    expect(sira('J r9 r10')).toBe('J r9 r10');
    expect(sira('J J r9 r10')).toBe('J J r9 r10');
    expect(sira('J r9 r10 J')).toBe('J r9 r10 J');
    expect(sira('J r1 r2')).toBe('r1 r2 J'); // solda yer yok
    expect(sira('r13 r12 J')).toBe('J r12 r13'); // sağda yer yok
    expect(sira('r9 J r3 r1')).toBe('r1 J r3 r9'); // geçersiz: en dar boşluk
  });

  it("13'ten 1'e geçilmez: 12-13-1 → 1-12-13", () => {
    expect(sira('r12 r13 r1')).toBe('r1 r12 r13');
  });

  it('iki per: per per, her biri kendi sırasında', () => {
    expect(sira('k8 r3 b8 r1 r8 r2')).toBe('r8 b8 k8 r1 r2 r3');
    expect(sira('r9 r7 r8 r3 r1 r2')).toBe('r1 r2 r3 r7 r8 r9');
  });

  it('karışık seçimde sıra korunur', () => {
    expect(sira('r5 b2 k9')).toBe('r5 b2 k9');
    expect(sira('b2 J r5 r4')).toBe('b2 J r5 r4');
  });

  it('çiftler yan yana', () => {
    expect(sira('r5 b9 r5 b9')).toBe('r5 r5 b9 b9');
    expect(sira('r5 b9 r5 b9', true)).toBe('r5 r5 b9 b9');
    expect(sira('r5 b9 k2 r5', true)).toBe('r5 r5 b9 k2');
    expect(sira('J r5', true)).toBe('r5 J');
  });

  it('çift isteyen özel el (karma): çift, küt ve seri birlikte, her biri kendi sırasında', () => {
    expect(sira('r3 b9 r1 b9 r2', 'karma')).toBe('r1 r2 r3 b9 b9');
    expect(sira('k8 r5 b8 r5 r8', 'karma')).toBe('r8 b8 k8 r5 r5');
    expect(sira('r5 b9 J r5', 'karma')).toBe('r5 r5 b9 J');
    expect(sira('r9 r3 r9 r1 r2', 'karma')).toBe('r1 r2 r3 r9 r9');
    // çiftsiz seçimler öteki ellerle aynı
    for (const s of ['r1 r3 r2 r4', 'k8 b8 r8 y8', 'r9 r8', 'J r7 r5', 'r5 b2 k9', 'b2 J r5 r4']) expect(sira(s, 'karma')).toBe(sira(s));
    // bölünemeyen seçimde eş taşlar yine yan yana
    expect(sira('r5 b9 k2 r5', 'karma')).toBe('r5 r5 b9 k2');
  });

  it('el türüne göre: Çift Eli yalnız açılmadan önce çift, çift isteyen özel el hep karma', () => {
    const cift = CONTRACTS.find((c) => c.mode === 'ciftEli')!;
    expect(stagePairs(cift, false)).toBe(true);
    expect(stagePairs(cift, true)).toBe(false);
    const ozel = { ...CONTRACTS[0], reqs: [{ kind: 'cift', size: 2, count: 2 }] } as typeof cift;
    expect(stagePairs(ozel, false)).toBe('karma');
    expect(stagePairs(ozel, true)).toBe('karma');
    expect(stagePairs(CONTRACTS[0], false)).toBe(false);
  });

  it("ekranda görünen yere inenle aynı; Öner'in sırası okeyi eskisi gibi sona koyar", () => {
    for (const s of ['J r9 r10', 'r9 r10 J', 'J J r9 r10', 'J r9 r10 J', 'J r1 r2', 'r5 J r7', 'J r5 r7', 'J J r12', 'J r5 r7 J', 'r12 r13 J']) {
      const secim = pickOrder(tiles(s));
      expect(show(asSeri(secim, true)!.tiles)).toBe(show(displayOrder(tiles(s), false, true)));
      const oner = displayOrder(tiles(s)); // TableScene: Öner ve otomatik bölme bu sırayla hazırlar
      expect(asSeri(oner, true)).toEqual(asSeri(tiles(s)));
    }
  });

  it('taş kaybolmaz, girdi değişmez; sıralı seçim aynı kalır', () => {
    for (const mod of [false, true, 'karma'] as const) for (const s of ['k8 r3 b8 r1 r8 r2', 'J J r5', 'r5 b2 k9 J', 'J J', 'r5', 'r5 b9 r5 k1 k2 k3']) {
      const t = tiles(s);
      const o = pickOrder(t, mod);
      expect(show(t)).toBe(s);
      expect(o.map((x) => x.id).sort()).toEqual(t.map((x) => x.id).sort());
      expect(pickOrder(o, mod)).toEqual(o);
    }
  });
});
