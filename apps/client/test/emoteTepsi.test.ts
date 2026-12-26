import { describe, expect, it } from 'vitest';
import { sekmeDokun } from '../src/ui/sekmeDokun';

/** Görünen düğmenin kenarından yukarı ve aşağı taşma. */
const tasma = (d: { h: number; dy: number }, h: number) => [d.h / 2 - d.dy - h / 2, d.h / 2 + d.dy - h / 2];

describe('ifade tepsisi sekmeleri', () => {
  it('dokunma alanı 46 yerine 74: yukarı tepsinin kenarına, aşağı yarım aralığa kadar', () => {
    const d = sekmeDokun(150, 46, 8, 24);
    expect(d).toEqual({ w: 158, h: 74, dy: -10 });
    expect(tasma(d, 46)).toEqual([24, 4]);
  });
  it('favori satırı açıkken favorilerin üstüne taşmaz', () => {
    expect(tasma(sekmeDokun(150, 46, 8, 4), 46)).toEqual([4, 4]);
  });
});
