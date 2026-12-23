import { CONTRACTS, FULL_ORDER, asCift, asKut, asSeri, canOpenContract } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { howToExample } from '../src/ui/howToExamples';

describe('Nasıl Oynanır taş örnekleri', () => {
  it('her kuralın örneği var ve kuralı açar', () => {
    for (const i of FULL_ORDER) {
      const c = CONTRACTS[i];
      const pers = howToExample(c.name);
      expect(pers.length, c.name).toBeGreaterThan(0);
      for (const p of pers) expect(c.mode === 'ciftEli' ? !!asCift(p) : !!(asKut(p) || asSeri(p)), c.name).toBe(true);
      if (c.mode === 'eldenBitme') expect(pers.flat().length, c.name).toBe(14);
      else if (c.mode === 'ciftEli') expect(pers.length, c.name).toBe(5);
      else expect(canOpenContract(pers.flat(), c.reqs), c.name).toBe(true);
    }
  });
});
