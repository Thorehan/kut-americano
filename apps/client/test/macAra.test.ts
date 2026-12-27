import { CONTRACTS, FULL_ORDER, TABLES, type MatchPref } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { howToExample } from '../src/ui/howToExamples';
import { siraGoster, siraKarti, siraKonum, siraOlcu, siraSavrul, turElleri, turKarti, type Sira } from '../src/view/macAra';

const sira = (n: number): Sira => ({ x: 42, gor: 1196, n, w: 258, ara: 20, pay: 28 });

describe('tür kartı', () => {
  it('el sayısı odanın açıldığı ayardan gelir', () => {
    expect((['short', 'full', 'elden', 'cift'] as MatchPref[]).map((p) => turElleri(p).length)).toEqual([5, FULL_ORDER.length, 4, 4]);
  });
  it('kısa maçın bütün elleri taşla, tam maçın kalanı sayıyla', () => {
    const k = turKarti('short');
    expect([k.tek, k.kalan, k.satirlar.flat().length]).toEqual([null, 0, 5]);
    const t = turKarti('full');
    expect(t.satirlar.flat()).toHaveLength(4);
    expect(t.satirlar[1]).toEqual(['Çift Eli']);
    expect([t.kalan, t.son]).toEqual([11, 'Elden Bitme']);
    // yazıyla kalanlarla birlikte bütün eller sayılmış, taşla gösterilenlerin hepsi türde var
    const adlar = turElleri('full').map((n) => CONTRACTS[n].name);
    expect(t.satirlar.flat().every((e) => adlar.includes(e))).toBe(true);
  });
  it('tek kurallı türler', () => {
    expect([turKarti('elden').tek, turKarti('cift').tek]).toEqual(['Elden Bitme', 'Çift Eli']);
  });
  it('taşla gösterilen her elin örneği var', () => {
    for (const p of ['short', 'full', 'elden', 'cift'] as MatchPref[]) {
      const k = turKarti(p);
      for (const ad of k.tek ? [k.tek] : k.satirlar.flat()) expect(howToExample(ad).length, ad).toBeGreaterThan(0);
    }
  });
});

describe('masa sırası', () => {
  it('bugünkü masalar sığar: ortalanır, kaymaz', () => {
    const s = sira(TABLES.length);
    const o = siraOlcu(s);
    expect(o.enCok).toBe(0);
    expect(o.ilk - s.x).toBeCloseTo(s.x + s.gor - (o.ilk + s.n * 278 - 20));
    expect(siraKonum(s, 500)).toBe(0);
    expect(siraGoster(s, 0, s.n - 1)).toBe(0);
  });
  it('masa artınca kayar ve iki uçta durur', () => {
    const s = sira(6);
    const { enCok, ilk } = siraOlcu(s);
    expect(enCok).toBe(6 * 278 - 20 + 56 - 1196);
    expect([siraKonum(s, -40), siraKonum(s, 9999)]).toEqual([0, enCok]);
    // sona kaydırılınca son kartın sağında baştaki kadar boşluk kalır
    expect(s.x + s.gor - (ilk + 5 * 278 + 258 - enCok)).toBe(ilk - s.x);
  });
  it('dokunulan kart kaydırmaya göre bulunur; aralık ve dışarısı kart değildir', () => {
    const s = sira(6);
    const { ilk } = siraOlcu(s);
    expect(siraKarti(s, 0, ilk + 5)).toBe(0);
    expect(siraKarti(s, 0, ilk + 258 + 10)).toBe(-1);
    expect(siraKarti(s, 278, ilk + 5)).toBe(1);
    expect(siraKarti(s, 278, s.x - 5)).toBe(-1);
    expect(siraKarti(s, 0, ilk - 10)).toBe(-1);
    expect(siraKarti(sira(2), 0, 1200)).toBe(-1);
  });
  it('seçili masa bütün görünür açılır, görünüyorsa sıra oynamaz', () => {
    const s = sira(7);
    const { ilk } = siraOlcu(s);
    for (let i = 0; i < s.n; i++) {
      const k = siraGoster(s, 0, i);
      const sol = ilk + i * 278 - k;
      expect(sol).toBeGreaterThanOrEqual(s.x + s.pay);
      expect(sol + 258).toBeLessThanOrEqual(s.x + s.gor - s.pay);
    }
    expect(siraGoster(s, 0, 1)).toBe(0);
  });
  it('savurma hızla uzar, sınırı aşmaz', () => {
    const s = sira(6);
    expect(siraSavrul(s, 100, 0)).toBe(100);
    expect(siraSavrul(s, 100, 1)).toBeGreaterThan(200);
    expect(siraSavrul(s, 100, 50)).toBe(siraOlcu(s).enCok);
  });
});
