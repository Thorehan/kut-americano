import { describe, expect, it } from 'vitest';
import { sayiLerden, sayiLi } from '../src';

describe('sayıya gelen ekler', () => {
  it('-li: ünlü uyumu 1–13', () => {
    expect(Array.from({ length: 13 }, (_, i) => sayiLi(i + 1))).toEqual(["1'li", "2'li", "3'lü", "4'lü", "5'li", "6'lı", "7'li", "8'li", "9'lu", "10'lu", "11'li", "12'li", "13'lü"]);
  });

  it('-lerden: ünlü uyumu 1–13', () => {
    const lar = [6, 9, 10];
    for (let n = 1; n <= 13; n++) expect(sayiLerden(n)).toBe(`${n}'${lar.includes(n) ? 'lardan' : 'lerden'}`);
  });
});
