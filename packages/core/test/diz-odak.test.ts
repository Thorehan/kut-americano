import { describe, expect, it } from 'vitest';
import { CONTRACTS, type Requirement, type Tile, arrangeMelds, asKut, asSeri, createTileSet, findMeldPlans, kutCandidates, mulberry32, seriCandidates, shuffle, without } from '../src';
import { j, tiles } from './helpers';

// Küt diz / Seri diz elin kuralına odaklanır: kuralın istediği boydaki per varsa önce o kurulur ve bozulmaz.

const sig = (m: readonly Tile[]) => m.map((t) => `${t.color === 'black' ? 'k' : t.color?.[0]}${t.value}`).sort().join(' ');
const reqs = (name: string): Requirement[] => CONTRACTS.find((c) => c.name === name)!.reqs;
const K4S3 = reqs("4'lü Küt + 3'lü Seri");
const S4K3 = reqs("4'lü Seri + 3'lü Küt");
const sets = (m: Tile[][]) => m.map((x) => x.map((t) => t.id));

describe('kural 4\'lü istiyorsa', () => {
  // altı tane 5: bugünkü dizme daha çok taş koymak için iki 3'lü küt kurar
  const kutHand = () => tiles('r5 r5 y5 b5 k5 k5 k2 r12 y9');

  it("Küt diz: 4'lü küt kurulur, başta durur; kuralsız çağrıda bozuluyordu", () => {
    const h = kutHand();
    expect(arrangeMelds(h, 'kut').some((m) => m.length === 4 && asKut(m))).toBe(false);
    const got = arrangeMelds(h, 'kut', undefined, K4S3);
    expect(got.map(sig)).toEqual(['b5 k5 r5 y5']);
    // seriler de 4'lü kütü bozamaz
    const h2 = tiles('r8 y8 b8 k8 r6 r7');
    expect(arrangeMelds(h2, 'kut').map(sig).sort()).toEqual(['b8 k8 y8', 'r6 r7 r8']);
    expect(arrangeMelds(h2, 'kut', undefined, K4S3).map(sig)).toEqual(['b8 k8 r8 y8']);
  });

  it("Seri diz: 4'lü seri kurulur, başta durur; kuralsız çağrıda bozuluyordu", () => {
    const h = tiles('b4 b5 b6 b7 r4 y4 r5 k5 y6 k6 r12');
    expect(arrangeMelds(h, 'seri').some((m) => m.length >= 4 && asSeri(m))).toBe(false);
    const got = arrangeMelds(h, 'seri', undefined, S4K3);
    expect(got.map(sig)).toEqual(['b4 b5 b6 b7']);
  });

  it("iki 4'lü isteyen kural: ikisi de varsa ikisi de kurulur; biri varsa o kurulur", () => {
    const two = arrangeMelds(tiles('r7 y7 b7 k7 r8 y8 b8 k8 r9 y9 b9'), 'kut', undefined, reqs("İki 4'lü Küt"));
    expect(two.slice(0, 2).map(sig).sort()).toEqual(['b7 k7 r7 y7', 'b8 k8 r8 y8']);
    const one = arrangeMelds(kutHand(), 'kut', undefined, reqs("İki 4'lü Küt"));
    expect(sig(one[0])).toBe('b5 k5 r5 y5');
  });

  it("iki 4'lü küt adayından, kuralın serisine taş bırakan seçilir", () => {
    // 13'lüler daha çok puan; ama tek seri kırmızı 11-12-13
    const got = arrangeMelds(tiles('r13 y13 b13 k13 r11 r12 r2 y2 b2 k2'), 'kut', undefined, K4S3);
    expect(sig(got[0])).toBe('b2 k2 r2 y2');
    expect(got.map(sig)).toContain('r11 r12 r13');
  });

  it('istenenden uzun seri bölünmez', () => {
    const got = arrangeMelds(tiles('b4 b5 b6 b7 b8 k1 r10'), 'seri', undefined, K4S3);
    expect(got.map(sig)).toEqual(['b4 b5 b6 b7 b8']);
  });

  it('okey kullanılmaz: okeyle tamamlanan küt sayılmaz', () => {
    const h = [...tiles('r7 y7 b7 r8 b8 k3'), j()];
    const got = arrangeMelds(h, 'kut', undefined, K4S3);
    expect(got.flat().some((t) => t.joker)).toBe(false);
    expect(sets(got)).toEqual(sets(arrangeMelds(h, 'kut')));
  });
});

it('kural o türü istemiyorsa, istek yoksa ya da elde yoksa sonuç bugünküyle birebir aynı', () => {
  const rnd = mulberry32(5);
  for (let i = 0; i < 150; i++) {
    const h = shuffle(createTileSet(), rnd).slice(0, 15);
    expect(sets(arrangeMelds(h, 'seri', undefined, reqs("İki 4'lü Küt")))).toEqual(sets(arrangeMelds(h, 'seri')));
    expect(sets(arrangeMelds(h, 'kut', undefined, reqs("5'li Seri")))).toEqual(sets(arrangeMelds(h, 'kut')));
    for (const by of ['seri', 'kut'] as const) {
      const now = sets(arrangeMelds(h, by));
      for (const r of [undefined, [], reqs('Elden Bitme'), reqs('Çift Eli'), [{ kind: 'cift', size: 2 }] as Requirement[]]) expect(sets(arrangeMelds(h, by, undefined, r))).toEqual(now);
      if (by === 'kut' && !kutCandidates(h, 4, 0).length) expect(sets(arrangeMelds(h, by, undefined, K4S3))).toEqual(now);
    }
  }
});

it('rastgele eller, bütün kurallar: istenen per varsa kurulur, taş kaybolmaz, perler geçerli', () => {
  const rnd = mulberry32(44);
  const normal = CONTRACTS.filter((c) => c.reqs.length);
  let built = 0;
  for (let i = 0; i < 400; i++) {
    const h = shuffle(createTileSet(), rnd).slice(0, 14 + (i % 8));
    const c = normal[i % normal.length];
    for (const by of ['seri', 'kut'] as const) {
      const got = arrangeMelds(h, by, undefined, c.reqs);
      const ids = got.flat().map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => h.some((t) => t.id === id && !t.joker))).toBe(true);
      for (const m of got) expect(!!(by === 'kut' ? asKut(m) || asSeri(m) : asSeri(m) || asKut(m))).toBe(true);
      const want = c.reqs.filter((r) => r.kind === by);
      const can = (pool: readonly Tile[], r: Requirement) => (by === 'kut' ? kutCandidates : seriCandidates)(pool, r.size, 0);
      if (!want.length || !want.some((r) => can(h, r).length)) continue;
      built++;
      const fits = (m: Tile[], r: Requirement) => m.length >= r.size && !!(by === 'kut' ? asKut(m) : asSeri(m));
      expect(want.some((r) => fits(got[0], r))).toBe(true);
      // iki istek de aynı anda karşılanabiliyorsa ikisi de kurulur
      if (want.length === 2 && can(h, want[0]).some((a) => can(without(h, a), want[1]).length)) expect(want.every((r, k) => fits(got[k], r))).toBe(true);
    }
  }
  expect(built).toBeGreaterThan(100);
});

it('kuralsız sonuç değişmedi: en iyi bölünüşten az taş koymaz', () => {
  const rnd = mulberry32(27);
  for (let i = 0; i < 60; i++) {
    const h = shuffle(createTileSet(), rnd).slice(0, 14).filter((t) => !t.joker);
    expect(arrangeMelds(h, 'kut').flat().length).toBeGreaterThanOrEqual((findMeldPlans(h, 0, 1, 8000)?.[0]?.melds ?? []).flat().length);
  }
});
