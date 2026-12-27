import { describe, expect, it } from 'vitest';
import { BEKLE_MS, BekleyenTas } from '../src/view/bekleyenTas';

const yer = new Map([
  [7, { x: 1074, y: 416 }],
  [8, { x: 1100, y: 416 }],
]);
const el = new Set([1, 7, 8]);

describe('bırakılan taşın bekleyişi', () => {
  it('yalnız hamlesi yollanan taş, bırakıldığı yerde bekler', () => {
    const b = new BekleyenTas();
    b.beklet([7], yer, 0);
    expect(b.yer(7)).toEqual({ x: 1074, y: 416 });
    expect(b.yer(8)).toBeUndefined();
    expect(b.var([1, 8])).toBe(false);
    expect(b.var([1, 7])).toBe(true);
  });
  it('araya giren durum iletisi taşı oynatmaz, yanıt gelip elden çıkınca bekleyiş biter', () => {
    const b = new BekleyenTas();
    b.beklet([7, 8], yer, 0);
    b.guncelle(true, el, 100);
    expect(b.yer(7)).toBeDefined();
    b.guncelle(true, new Set([1, 8]), 200);
    expect(b.yer(7)).toBeUndefined();
    expect(b.yer(8)).toBeDefined();
  });
  it('sıra taş eldeyken geçerse (süre, işlek cezası) ıstakaya döner', () => {
    const b = new BekleyenTas();
    b.beklet([7], yer, 0);
    b.guncelle(false, el, 100);
    expect(b.var()).toBe(false);
  });
  it('yanıt gecikirse ıstakaya döner', () => {
    const b = new BekleyenTas();
    b.beklet([7], yer, 1000);
    b.guncelle(true, el, 1000 + BEKLE_MS - 1);
    expect(b.var()).toBe(true);
    b.guncelle(true, el, 1000 + BEKLE_MS);
    expect(b.var()).toBe(false);
  });
  it('sürüklenmeden yollanan hamlede bekletilecek yer yok', () => {
    const b = new BekleyenTas();
    b.beklet([7], new Map(), 0);
    expect(b.var()).toBe(false);
  });
});
