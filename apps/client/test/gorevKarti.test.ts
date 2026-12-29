import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/ui/text', () => ({ txt: () => ({}) }));

import { GOREV_KARTI } from '../src/ui/gorevKarti';
import { GOREV_EN_AZ_MS, GOREV_SIRA_MS, GOREV_SON_MS, GorevSirasi } from '../src/view/gorevSirasi';

describe('"Görev tamamlandı" kartlarının sırası', () => {
  it('pencere açılmadan görünmez, pencereyle birlikte çıkar ve süresi dolunca söner', () => {
    const s = new GorevSirasi<string>();
    s.ekle(['a']);
    expect(s.bak(0, false)).toBeNull();
    expect(s.bak(500, true)).toBe('a');
    expect(s.bak(500 + GOREV_SON_MS - 1, true)).toBe('a');
    expect(s.bak(500 + GOREV_SON_MS, true)).toBeNull();
    expect(s.kalan(500 + GOREV_SON_MS)).toEqual([]);
  });

  it('art arda görevler tamamlanma sırasıyla, birer birer; bekleyen varken kısa, sonuncusu uzun', () => {
    const s = new GorevSirasi<string>();
    s.ekle(['a', 'b', 'c']);
    const gor: [string | null, number][] = [];
    for (let an = 0; an <= 9000; an += 100) {
      const t = s.bak(an, true);
      if (!gor.length || gor[gor.length - 1][0] !== t) gor.push([t, an]);
    }
    expect(gor).toEqual([['a', 0], ['b', GOREV_SIRA_MS], ['c', GOREV_SIRA_MS * 2], [null, GOREV_SIRA_MS * 2 + GOREV_SON_MS]]);
  });

  it('oyun sonunda sonradan gelen görev, görünenin arkasına girer; aynı görev iki kez çıkmaz', () => {
    const s = new GorevSirasi<string>();
    s.ekle(['a']);
    s.bak(0, true);
    s.ekle(['a', 'b', 'b']);
    expect(s.bak(GOREV_SIRA_MS - 1, true)).toBe('a');
    expect(s.bak(GOREV_SIRA_MS, true)).toBe('b');
    expect(s.kalan(GOREV_SIRA_MS + GOREV_EN_AZ_MS)).toEqual([]);
  });

  it('pencere erken kapanırsa kart kalkar; okunmayan sıranın başına döner, sonraki pencerede çıkar', () => {
    const s = new GorevSirasi<string>();
    s.ekle(['a', 'b']);
    s.bak(0, true);
    expect(s.kalan(GOREV_EN_AZ_MS - 1)).toEqual(['a', 'b']);
    expect(s.bak(GOREV_EN_AZ_MS - 1, false)).toBeNull();
    expect(s.kalan(5000)).toEqual(['a', 'b']);
    expect(s.bak(60000, true)).toBe('a');
  });

  it('okunacak kadar görünen kart pencere kapanınca yinelenmez, bekleyen kalır', () => {
    const s = new GorevSirasi<string>();
    s.ekle(['a', 'b']);
    s.bak(0, true);
    expect(s.bak(GOREV_EN_AZ_MS, false)).toBeNull();
    expect(s.kalan(GOREV_EN_AZ_MS)).toEqual(['b']);
  });
});

describe('kartın yeri', () => {
  it('ekranın içinde; sonuç penceresine (190) ve kural kartına (alt kenar 42) değmez', () => {
    expect(GOREV_KARTI.x).toBeGreaterThanOrEqual(8);
    expect(GOREV_KARTI.x + GOREV_KARTI.w).toBeLessThanOrEqual(190 - 4);
    expect(GOREV_KARTI.y - 13).toBeGreaterThanOrEqual(42 + 4);
  });
});
