import { describe, expect, it } from 'vitest';
import { ISTEK_MS, IstekSirasi, type Istek } from '../src/view/istekKarti';

const ist = (ref: string, at: number): Istek => ({ ref, at, card: null }) as Istek;

describe('arkadaşlık isteği kartı', () => {
  it('istek bir kez çıkar, 10 sn sonra kapanır, yenilenen listede yeniden çıkmaz', () => {
    const s = new IstekSirasi();
    expect(s.guncelle([ist('a', 5)], false)).toEqual(['a|5']);
    expect(s.aktif?.ref).toBe('a');
    s.ilerle(ISTEK_MS - 1);
    expect(s.aktif?.ref).toBe('a');
    s.ilerle(1);
    expect(s.aktif).toBeNull();
    expect(s.guncelle([ist('a', 5)], false)).toBeNull();
    expect(s.aktif).toBeNull();
  });
  it('birlikte gelenlerden yalnız en yenisi; kart dururken gelen sıraya girer', () => {
    const s = new IstekSirasi();
    s.guncelle([ist('a', 5), ist('b', 9), ist('c', 7)], false);
    expect(s.aktif?.ref).toBe('b');
    s.guncelle([ist('a', 5), ist('b', 9), ist('c', 7), ist('d', 12)], false);
    expect(s.aktif?.ref).toBe('b');
    s.kapat();
    expect(s.aktif?.ref).toBe('d');
    expect(s.kalan).toBe(ISTEK_MS);
    s.kapat();
    expect(s.aktif).toBeNull();
  });
  it('maç sürerken gelen istek maçtan sonra da çıkmaz', () => {
    const s = new IstekSirasi();
    expect(s.guncelle([ist('a', 5)], true)).toEqual(['a|5']);
    expect(s.aktif).toBeNull();
    s.guncelle([ist('a', 5)], false);
    expect(s.aktif).toBeNull();
  });
  it('geri çekilen ya da pencereden yanıtlanan isteğin kartı kapanır; yeniden gönderilirse çıkar', () => {
    const s = new IstekSirasi();
    s.guncelle([ist('a', 5)], false);
    expect(s.guncelle([], false)).toEqual([]);
    expect(s.aktif).toBeNull();
    s.guncelle([ist('a', 20)], false);
    expect(s.aktif?.at).toBe(20);
  });
  it('önceki açılışta görülen istek yeniden çıkmaz', () => {
    const s = new IstekSirasi(new Set(['a|5']));
    expect(s.guncelle([ist('a', 5)], false)).toBeNull();
    expect(s.aktif).toBeNull();
  });
});
