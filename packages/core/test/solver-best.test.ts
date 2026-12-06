import { describe, expect, it } from 'vitest';
import { Requirement, createTileSet, findContractMelds, findContractOptions, findGreedyMelds, findMeldPlans, greedyMelds, mulberry32, shuffle } from '../src';

const kut = (size: number): Requirement => ({ kind: 'kut', size });
const seri = (size: number): Requirement => ({ kind: 'seri', size });
import { tiles } from './helpers';

const sig = (melds: { color: string | null; value: number; joker: boolean }[][]) =>
  melds
    .map((m) =>
      m
        .map((t) => (t.joker ? 'J' : `${t.color![0]}${t.value}`))
        .sort()
        .join(' '),
    )
    .sort();

describe('en iyi bölünüş çözücüsü (§26 D1–D5)', () => {
  it('kabul: siyah 7-8-9 + üç 5 + üç 6 (biri siyah) → 7-8-9 + 5-5-5 + 6-6-6 (9 taş iner)', () => {
    const hand = tiles('k5 k6 k7 k8 k9 r5 y5 r6 y6');
    // eski açgözlü yöntem 5'li seriyi alıp kütleri bozar
    expect(greedyMelds(hand, 0).flat()).toHaveLength(5);
    const best = findGreedyMelds(hand, 0);
    expect(best.flat()).toHaveLength(9);
    expect(sig(best)).toEqual(sig([tiles('k7 k8 k9'), tiles('k5 r5 y5'), tiles('k6 r6 y6')]));
  });

  it('eşit puanda az okey harcanır', () => {
    const hand = tiles('r1 r2 r3 J b9');
    const p = findMeldPlans(hand, 1, 1)![0];
    expect(p.jokers).toBe(0);
    expect(p.melds.flat()).toHaveLength(3);
  });

  it('okey daha çok puan indiriyorsa kullanılır (izin verildiyse)', () => {
    const hand = tiles('r1 r2 r3 b10 b11 J');
    expect(findMeldPlans(hand, 0, 1)![0].points).toBe(6);
    expect(findMeldPlans(hand, 1, 1)![0].points).toBe(26);
  });

  it('alternatifler: Öner tekrar basınca sıradaki bölünüş (farklı perler)', () => {
    const hand = tiles('k5 k6 k7 k8 k9 r5 y5 r6 y6');
    const plans = findMeldPlans(hand, 0, 3)!;
    expect(plans.length).toBeGreaterThan(1);
    expect(sig(plans[0].melds)).not.toEqual(sig(plans[1].melds));
    expect(plans[0].points).toBeGreaterThanOrEqual(plans[1].points);
  });

  it('kuralı açarken elde kalanı en iyi bırakan seçilir (D3)', () => {
    // 3'lü küt: 5-5-5 ya da 6-6-6 açılabilir; 5'ler açılınca kalan siyah 6-7-8 seri olur
    const hand = tiles('r5 y5 b5 r6 y6 b6 k6 k7 k8 b1 y11');
    const open = findContractMelds(hand, [kut(3)])!;
    expect(open.flat().every((t) => t.value === 5)).toBe(true);
    expect(findContractOptions(hand, [kut(3)]).length).toBeGreaterThan(1);
    expect(findContractMelds(tiles('r1 r2 r3 b7'), [seri(3)])!.flat()).toHaveLength(3);
  });

  it('hız: 400 rastgele elde (15–22 taş, 0–2 okey) en yavaş eller de sınır içinde (5 ölçümün en iyisi) ve açgözlüden kötü değil', () => {
    const rnd = mulberry32(77);
    const runs: { hand: ReturnType<typeof createTileSet>; jokers: number; ms: number }[] = [];
    for (let i = 0; i < 400; i++) {
      const set = shuffle(createTileSet(2), rnd);
      const hand = set.slice(0, 15 + (i % 8));
      const jokers = i % 3;
      const t0 = performance.now();
      const plan = findMeldPlans(hand, jokers, 1);
      runs.push({ hand, jokers, ms: performance.now() - t0 });
      const g = greedyMelds(hand, jokers);
      const gp = g.flat().reduce((n, t) => n + (t.joker ? 0 : Math.min(t.value, 10)), 0);
      // (eski açgözlü yöntem okey sınırını aşabildiği için yalnız eldeki okey sınır içindeyken karşılaştırılır)
      if (plan && hand.filter((t) => t.joker).length <= jokers) expect(plan[0].points).toBeGreaterThanOrEqual(gp);
    }
    // Süre makinenin yüküne duyarlı: tek ölçüm bir GC / zamanlayıcı duraklamasıyla şişebilir. En yavaş
    // 5 el 5'er kez yeniden ölçülür ve her elin en iyi süresi alınır (yük süreyi yalnız uzatır, kısaltmaz).
    // Çözücü gerçekten yavaşlarsa en iyi süre de yükselir ve test yine düşer.
    const slowest = [...runs].sort((a, b) => b.ms - a.ms).slice(0, 5);
    const best = slowest.map((r) => {
      let min = Infinity;
      for (let k = 0; k < 5; k++) {
        const t0 = performance.now();
        findMeldPlans(r.hand, r.jokers, 1);
        min = Math.min(min, performance.now() - t0);
      }
      return min;
    });
    expect(Math.max(...best)).toBeLessThan(250);
  });
});
