import { describe, expect, it } from 'vitest';
import { CONTRACTS, RackGroup, Tile, dizGroups } from '../src';
import { tiles } from './helpers';

// Seri diz / Küt diz daha akıllı; Çift Eli'nde Çift diz. Gruplar metinle: "r5 _ r7" (boş yuva), okey "J".
const L: Record<string, string> = { red: 'r', yellow: 'y', blue: 'b', black: 'k' };
const txt = (gs: RackGroup[]) => gs.map((g) => g.map((t) => (t === null ? '_' : t.joker ? 'J' : `${L[t.color!]}${t.value}`)).join(' ')).join(' | ');
const ids = (gs: RackGroup[]) => gs.flat().flatMap((t) => (t ? [t.id] : []));

/** Her taş bir kez gelir, hiçbiri düşmez. */
function whole(hand: Tile[], gs: RackGroup[]) {
  expect([...ids(gs)].sort((a, b) => a - b)).toEqual(hand.map((t) => t.id).sort((a, b) => a - b));
}

// tam seri r1-r3 · yakın seriler b8·b9, y5·_·y7 · küt k10 r10 y10 · küte yakın b4 k4 · tekler · okey
const MIX = 'r1 r2 r3 b8 b9 y5 y7 k10 r10 y10 b4 k4 y12 k1 J';

describe('Seri diz', () => {
  it('karışık el: seri, küt, yakın seriler (boş yuvalı), küte yakın, tekler, okey', () => {
    const h = tiles(MIX);
    const g = dizGroups(h, 'seri');
    whole(h, g);
    expect(txt(g)).toBe('r1 r2 r3 | r10 y10 k10 | y5 _ y7 | b8 b9 | b4 k4 | y12 | k1 | J');
  });

  it('yakın seri önce ardışık ikiliyi kurar, artan taş boşluklu üçlüye girer', () => {
    const h = tiles('r4 r5 r7 b2 b4 b6');
    expect(txt(dizGroups(h, 'seri'))).toBe('r4 r5 | b2 _ b4 | r7 | b6');
  });

  it("13'ten 1'e geçilmez: tekler renk renk tek grupta", () => {
    expect(txt(dizGroups(tiles('r13 r1 b12'), 'seri'))).toBe('r1 r13 | b12');
  });

  it('aynı taşın ikinci kopyası ayrı ikiliye girer', () => {
    const h = tiles('r5 r5 r6 r6');
    const g = dizGroups(h, 'seri');
    whole(h, g);
    expect(txt(g)).toBe('r5 r6 | r5 r6');
  });
});

describe('Küt diz (ayna)', () => {
  it('karışık el: küt, seri, küte yakın ikililer, seriye yakınlar, tekler sayıya göre, okey', () => {
    const h = tiles(MIX);
    const g = dizGroups(h, 'kut');
    whole(h, g);
    expect(txt(g)).toBe('r10 y10 k10 | r1 r2 r3 | b4 k4 | y5 _ y7 | b8 b9 | k1 y12 | J');
  });

  it('küte yakın, seriye yakından önce gelir (aynı taş iki yere girmez)', () => {
    const h = tiles('r5 b5 r6');
    expect(txt(dizGroups(h, 'kut'))).toBe('r5 b5 | r6');
    expect(txt(dizGroups(h, 'seri'))).toBe('r5 r6 | b5');
  });
});

describe('Çift diz (Çift Eli)', () => {
  it('çiftler, okey en yüksek tekin eşi, eşi olmayan tekler sonda sıralı', () => {
    const h = tiles('r5 r5 b9 k2 k2 y11 J b3 y11 r13');
    const g = dizGroups(h, 'cift');
    whole(h, g);
    expect(txt(g)).toBe('r5 r5 | y11 y11 | k2 k2 | r13 J | b3 b9');
  });

  it('tek yoksa iki okey birbirinin eşi; üç kopyanın biri tek kalır', () => {
    expect(txt(dizGroups(tiles('r1 r1 J J'), 'cift'))).toBe('r1 r1 | J J');
    expect(txt(dizGroups(tiles('b7 b7 b7'), 'cift'))).toBe('b7 b7 | b7');
  });
});

describe('büyük eller', () => {
  // gerçek setten karışık 22 ve 26 taş: hepsi bir kez gelir; boş yuva yalnız iki taşın arasında
  const deck = 'r1 r2 r3 r4 r6 r8 r9 b1 b1 b5 b7 b10 b11 b12 y3 y3 y4 y9 k9 k9 k13 J r12 y13 k5 k6'.split(' ');
  for (const n of [22, 26])
    for (const by of ['seri', 'kut', 'cift'] as const)
      it(`${n} taş · ${by}`, () => {
        const h = tiles(deck.slice(0, n).join(' '));
        const g = dizGroups(h, by);
        whole(h, g);
        for (const gr of g) gr.forEach((t, i) => t === null && expect(gr[i - 1] && gr[i + 1]).toBeTruthy());
        // iki sıra 30 yuva: taşlar + grup içi boş yuvalar sığar (ekran gerekirse gruplar arası boşluğu azaltır)
        expect(g.reduce((a, gr) => a + gr.length, 0)).toBeLessThanOrEqual(n + g.length);
      });

  it('kuralın istediği per önce (el açılmadan kural odağı bugünkü gibi)', () => {
    const c = CONTRACTS.find((x) => x.reqs.some((r) => r.kind === 'kut' && r.size === 4))!;
    const h = tiles('r7 b7 y7 k7 r8 r9 b1 b2');
    expect(txt(dizGroups(h, 'kut', c.reqs)).startsWith('r7 b7 y7 k7') || txt(dizGroups(h, 'kut', c.reqs)).startsWith('r7 y7 b7 k7')).toBe(true);
  });
});
