import { CONTRACTS, FULL_ORDER, asCift, asKut, asSeri, canOpenContract } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { howToExample, ornekSayisi } from '../src/ui/howToExamples';

describe('Nasıl Oynanır taş örnekleri', () => {
  it('her kuralın en az üç örneği var, hepsi kuralı açar ve birbirinden farklıdır', () => {
    for (const i of FULL_ORDER) {
      const c = CONTRACTS[i];
      const n = ornekSayisi(c.name);
      expect(n, c.name).toBeGreaterThanOrEqual(3);
      const gorulen = new Set<string>();
      for (let no = 0; no < n; no++) {
        const pers = howToExample(c.name, no);
        const ad = `${c.name} · ${no + 1}`;
        expect(pers.length, ad).toBeGreaterThan(0);
        for (const p of pers) expect(c.mode === 'ciftEli' ? !!asCift(p) : !!(asKut(p) || asSeri(p)), ad).toBe(true);
        if (c.mode === 'eldenBitme') expect(pers.flat().length, ad).toBe(14);
        else if (c.mode === 'ciftEli') expect(pers.length, ad).toBe(5);
        else expect(canOpenContract(pers.flat(), c.reqs), ad).toBe(true);
        // aynı taştan en çok iki tane vardır
        const say = new Map<string, number>();
        for (const t of pers.flat()) say.set(`${t.color}${t.value}`, (say.get(`${t.color}${t.value}`) ?? 0) + 1);
        expect(Math.max(...say.values()), ad).toBeLessThanOrEqual(2);
        gorulen.add(pers.map((p) => p.map((t) => `${t.color}${t.value}`).join(' ')).join('|'));
      }
      expect(gorulen.size, c.name).toBe(n);
      expect(howToExample(c.name, n), c.name).toEqual(howToExample(c.name)); // sondan sonra başa döner
    }
  });
});
