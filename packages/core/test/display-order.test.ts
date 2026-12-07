import { describe, expect, it } from 'vitest';
import { Tile, displayOrder, findContractOptions, findFullPartition, seriCandidates } from '../src';
import { tiles } from './helpers';

/** "r5 J r7" gibi kısa ad (okey: J) */
const names = (ts: readonly Tile[]) => ts.map((t) => (t.joker ? 'J' : `${t.color![0]}${t.value}`)).join(' ');
const shown = (spec: string, cift = false) => names(displayOrder(tiles(spec), cift));

describe('§51 gösterim sırası: okey yerine geçtiği taşın sırasında', () => {
  it('5 · okey · 7: okey boşluğa (bulucular okeyi sona koysa da)', () => {
    expect(shown('r5 r7 J')).toBe('r5 J r7');
    expect(shown('J r7 r5')).toBe('r5 J r7');
  });

  it('5 · 6 + okey: boşluk yoksa üst uca', () => {
    expect(shown('J r5 r6')).toBe('r5 r6 J');
  });

  it('12 · 13 + okey: üst uç yoksa alt uca', () => {
    expect(shown('r12 r13 J')).toBe('J r12 r13');
    expect(shown('r13 J J')).toBe('J J r13');
  });

  it('iki okey: ikisi de aynı kuralla', () => {
    expect(shown('r5 r8 J J')).toBe('r5 J J r8');
    expect(shown('r5 r7 J J')).toBe('r5 J r7 J');
    expect(shown('J J r5')).toBe('r5 J J');
    expect(shown('b4 J b6 J b8')).toBe('b4 J b6 J b8');
  });

  it("1'li uç: başa sarma yok", () => {
    expect(shown('r1 r2 J')).toBe('r1 r2 J');
    expect(shown('J r3 r1')).toBe('r1 J r3');
    expect(shown('r1 J J')).toBe('r1 J J');
  });

  it('küt ve çiftte okey sonda', () => {
    expect(shown('J r7 y7')).toBe('r7 y7 J');
    expect(shown('J r7 y7 b7')).toBe('r7 y7 b7 J');
    expect(shown('J r7', true)).toBe('r7 J');
  });

  it('per olmayan grup olduğu gibi kalır', () => {
    expect(shown('r5 J')).toBe('r5 J');
    expect(shown('r7 J r5 b2')).toBe('r7 J r5 b2');
  });

  it('yalnız sıra değişir: aynı taşlar', () => {
    const g = tiles('r9 J r11 r10 J');
    const d = displayOrder(g);
    expect(d.map((t) => t.id).sort()).toEqual(g.map((t) => t.id).sort());
    expect(names(d)).toBe('r9 r10 r11 J J');
  });
});

describe('§51 kök sebep: bulucular okeyi perin sonuna ekler', () => {
  it('seri adayı 5 · 7 · okey gelir, gösterimde 5 · okey · 7 olur', () => {
    const c = seriCandidates(tiles('r5 r7 J'), 3).find((x) => x.length === 3)!;
    expect(names(c)).toBe('r5 r7 J');
    expect(names(displayOrder(c))).toBe('r5 J r7');
  });

  it('kural önerisi (3lü seri) ve elden bitme bölünüşü de düzelir', () => {
    const hand = tiles('r5 r7 J k2 k3 k4 b9');
    const opt = findContractOptions(hand, [{ kind: 'seri', size: 3 }])[0];
    const withJoker = opt.find((m) => m.some((t) => t.joker));
    if (withJoker) expect(names(displayOrder(withJoker))).toBe('r5 J r7');
    const p = findFullPartition(tiles('r5 r7 J k2 k3 k4'), 1)!;
    const m = p.melds.find((x) => x.some((t) => t.joker))!;
    expect(names(displayOrder(m))).toBe('r5 J r7');
  });
});
