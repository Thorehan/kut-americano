import { describe, expect, it } from 'vitest';
import { MAX_FAVS, toggleFav, visibleFavs } from '../src/ui/favori';

const usable = new Set(['a', 'b', 'c', 'd', 'e', 'f']);

describe('favori ifadeler', () => {
  it('ekleme sırası korunur, ikinci dokunuş çıkarır', () => {
    let l = toggleFav(undefined, 'b', usable).list;
    l = toggleFav(l, 'a', usable).list;
    expect(l).toEqual(['b', 'a']);
    expect(toggleFav(l, 'b', usable)).toEqual({ list: ['a'], full: false });
  });

  it('beşi doluyken altıncı girmez, liste değişmez', () => {
    const l = ['a', 'b', 'c', 'd', 'e'];
    expect(l).toHaveLength(MAX_FAVS);
    expect(toggleFav(l, 'f', usable)).toEqual({ list: l, full: true });
    expect(toggleFav(l, 'c', usable)).toEqual({ list: ['a', 'b', 'd', 'e'], full: false });
  });

  it('bilinmeyen ya da sahip olunmayan kimlik görünmez, listede kalır, sahiplik dönünce geri gelir', () => {
    const l = ['a', 'kardan', 'b'];
    expect(visibleFavs(l, usable)).toEqual(['a', 'b']);
    const l2 = toggleFav(l, 'c', usable).list;
    expect(l2).toEqual(['a', 'kardan', 'b', 'c']);
    expect(visibleFavs(l2, new Set([...usable, 'kardan']))).toEqual(['a', 'kardan', 'b', 'c']);
  });

  it('liste doluyken yeni favori önce görünmeyenin yerini alır; sınır hiç aşılmaz', () => {
    expect(toggleFav(['x', 'a', 'b', 'y', 'c'], 'd', usable)).toEqual({ list: ['a', 'b', 'y', 'c', 'd'], full: false });
  });

  it('kullanılamayan kimlik eklenmez; bozuk kayıt ve tekrar zararsız', () => {
    expect(toggleFav(['a'], 'yok', usable)).toEqual({ list: ['a'], full: false });
    for (const bad of [null, 'a', 7, {}]) expect(visibleFavs(bad, usable)).toEqual([]);
    expect(visibleFavs(['a', 'a', 3, null, 'b'], usable)).toEqual(['a', 'b']);
  });
});
