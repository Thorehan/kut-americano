import { CONTRACTS, FULL_ORDER, RANDOM_WEIGHTS } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { kaydirma, kuralSayfalari } from '../src/view/kurallar';

describe('Nasıl Oynanır satırları', () => {
  it('dört sekme; her satırın başlığı ve yazısı var, madde imi kalmamış', () => {
    const s = kuralSayfalari();
    expect(s.map((p) => p.length)).toEqual([6, FULL_ORDER.length, 9, 7]);
    for (const { bas, govde } of s.flat()) {
      expect(bas.trim()).not.toBe('');
      expect(govde.trim()).not.toBe('');
      expect(bas + govde).not.toMatch(/•|…|\n/);
      expect(govde.startsWith(`${bas}:`)).toBe(false); // başlık yazıda yinelenmez
    }
  });

  it('eller tam oyun sırasıyla, oranlar çekirdekteki sayılarla', () => {
    const s = kuralSayfalari();
    expect(s[1].map((r) => r.govde)).toEqual(FULL_ORDER.map((i) => CONTRACTS[i].description));
    expect(s[1][0].bas).toBe(`1.  ${CONTRACTS[FULL_ORDER[0]].name}`);
    const oran = s[3].at(-1)!.govde;
    for (const i of FULL_ORDER) expect(oran).toContain(`${CONTRACTS[i].name}\u00a0%${RANDOM_WEIGHTS[i]}`);
  });
});

describe('Kurallar kaydırması', () => {
  it('sığan sayfa kaymaz', () => {
    expect(kaydirma(412, 400, 50)).toEqual({ enCok: 0, konum: 0, cubuk: 412, cubukY: 0 });
  });

  it('uçlarda durur; sonda çubuk da en altta ve son satır görünür alanda', () => {
    expect(kaydirma(412, 1000, -30).konum).toBe(0);
    const son = kaydirma(412, 1000, 9999);
    expect(son.konum).toBe(588);
    expect(son.cubukY + son.cubuk).toBeCloseTo(412);
  });

  it('çok uzun listede çubuk tutulacak boyda kalır', () => {
    expect(kaydirma(412, 9000, 0).cubuk).toBe(44);
  });
});
