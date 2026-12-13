import { describe, expect, it } from 'vitest';
import { arrangeMelds, asKut, asSeri, createTileSet, findMeldPlans, mulberry32, shuffle } from '../src';
import { tiles } from './helpers';

const sig = (m: { color: string | null; value: number }[]) => m.map((t) => `${t.color?.[0]}${t.value}`).sort().join(' ');

describe('N27 — Seri diz seriye, Küt diz küte öncelik verir', () => {
  it("kullanıcının örneği: mavi-sarı-kırmızı 13 ve sarı 11-12 → seri dizerken sarı 11-12-13", () => {
    const hand = tiles('b13 y13 r13 y11 y12 k2 r5 b8');
    const seri = arrangeMelds(hand, 'seri');
    expect(seri.some((m) => asSeri(m) && sig(m) === 'y11 y12 y13')).toBe(true);
    const kut = arrangeMelds(hand, 'kut');
    expect(kut.some((m) => asKut(m) && sig(m) === 'b13 r13 y13')).toBe(true);
  });
  it('seçilen tür önceliği hiçbir elde daha az taşı pere koymaz (300 rastgele el)', () => {
    const rnd = mulberry32(27);
    for (let i = 0; i < 300; i++) {
      const hand = shuffle(createTileSet(), rnd).slice(0, 14).filter((t) => !t.joker);
      const best = findMeldPlans(hand, 0, 1, 8000)?.[0]?.melds ?? [];
      const n = (m: unknown[][]) => m.reduce((a, g) => a + g.length, 0);
      for (const by of ['seri', 'kut'] as const) {
        const got = arrangeMelds(hand, by);
        expect(n(got)).toBeGreaterThanOrEqual(n(best));
        // her taş en fazla bir perde, perler geçerli
        const ids = got.flat().map((t) => t.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const m of got) expect(!!(asSeri(m) || asKut(m))).toBe(true);
      }
    }
  });
  it('only parametresi yalnız o tür peri arar', () => {
    const hand = tiles('b13 y13 r13 y11 y12');
    expect(findMeldPlans(hand, 0, 1, 8000, 'kut')![0].melds.every((m) => !!asKut(m))).toBe(true);
    expect(findMeldPlans(hand, 0, 1, 8000, 'seri')![0].melds.every((m) => !!asSeri(m))).toBe(true);
  });
});
