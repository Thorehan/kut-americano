import { describe, expect, it } from 'vitest';
import { uniqueMeldSplit } from '../src';
import { tiles } from './helpers';

const show = (gs: ReturnType<typeof uniqueMeldSplit>) =>
  gs?.map((g) => g.map((t) => (t.joker ? 'J' : `${({ red: 'r', yellow: 'y', blue: 'b', black: 'k' } as Record<string, string>)[t.color!]}${t.value}`)).join(' ')).sort() ?? null;

describe('akıllı toplu serme (B1)', () => {
  it('iki ayrı 4lü küt tek ve kesin bölünür', () => {
    expect(show(uniqueMeldSplit(tiles('r7 y7 b7 k7 r9 y9 b9 k9')))).toEqual(['r7 y7 b7 k7', 'r9 y9 b9 k9'].sort());
  });
  it('küt + seri tek ve kesin bölünür', () => {
    expect(show(uniqueMeldSplit(tiles('r5 y5 b5 k1 k2 k3')))).not.toBeNull();
  });
  it('birden çok bölünme varsa tahmin etmez', () => {
    // r3 hem 3'lü küte hem seriye gidebilir: r3 y3 b3 + r4 r5 r6 ya da y3 b3 ... (geçersiz) → tek; ama r3 r4 r5 r6 + y3 b3 k3 farklı
    expect(uniqueMeldSplit(tiles('r3 y3 b3 k3 r4 r5 r6'))).toBeNull();
  });
  it('okey birden çok pere gidebiliyorsa belirsizdir', () => {
    expect(uniqueMeldSplit(tiles('r7 y7 b7 J b1 b2 b3'))).toBeNull();
  });
  it('artık taş kalırsa bölmez', () => {
    expect(uniqueMeldSplit(tiles('r7 y7 b7 k1 k2 k3 r12'))).toBeNull();
  });
  it('6lı seri tek per olamaz (en fazla 5): tek ve kesin şekilde 3lü + 3lü bölünür', () => {
    expect(show(uniqueMeldSplit(tiles('r1 r2 r3 r4 r5 r6')))).toEqual(['r1 r2 r3', 'r4 r5 r6']);
  });
  it('7li seri birden çok şekilde bölünebilir (4+3, 3+4): tahmin etmez', () => {
    expect(uniqueMeldSplit(tiles('r1 r2 r3 r4 r5 r6 r7'))).toBeNull();
  });
  it('çift elinde çiftlere böler', () => {
    expect(show(uniqueMeldSplit(tiles('r5 r5 b9 b9'), true))).toEqual(['b9 b9', 'r5 r5']);
  });
});
