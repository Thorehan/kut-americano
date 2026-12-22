import { CONTRACTS, FULL_ORDER, asCift, asKut, asSeri, canOpenContract } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { howToExample, howToExampleText } from '../src/ui/howToExamples';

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

  it('renk körü için kısa yazı', () => {
    expect(howToExampleText(howToExample("3'lü Küt"))).toBe('kırmızı, sarı, mavi 7');
    expect(howToExampleText(howToExample("3'lü Seri"))).toBe('mavi 4–6');
    expect(howToExampleText(howToExample('Çift Eli'))).toBe('2× kırmızı 3 · 2× sarı 8 · 2× mavi 11 · 2× siyah 1 · 2× kırmızı 13');
  });
});
