import { describe, expect, it } from 'vitest';
import { dkSn } from '../src/sureYazi';

describe('ceza süresi yazısı', () => {
  it('tam dakikaya yuvarlanınca "60 sn" ya da "0 sn" yazmaz', () => {
    expect(dkSn(299_400)).toBe('5 dk');
    expect(dkSn(300_000)).toBe('5 dk');
    expect(dkSn(59_001)).toBe('1 dk');
  });
  it('öbür süreler bugünkü gibi', () => {
    expect(dkSn(299_000)).toBe('4 dk 59 sn');
    expect(dkSn(245_000)).toBe('4 dk 5 sn');
    expect(dkSn(59_000)).toBe('59 sn');
    expect(dkSn(1)).toBe('1 sn');
  });
  it('hiçbir sürede 60 sn yazmaz', () => {
    for (let ms = 1; ms <= 1_900_000; ms += 137) expect(dkSn(ms)).not.toMatch(/\b(60|0) sn/);
  });
});
