import { describe, expect, it } from 'vitest';
import { HAZIR, HAZIR_MESAJLAR, type HazirView, isHazirMesaj } from '@kut/core';
import { type Satir, acilisKisi, hizliMesajlar, ikiSatir, konusmaDiz, konusmaOf, mesajDurumu, sayiYazi, sonMesaj } from '../src/ui/arkadasMesajPlan';

const v = (list: Satir[], yeni: Record<string, number> = {}): HazirView => ({ kapali: false, list, yeni });
const s = (ref: string, m: string, at: number, ben = false): Satir => ({ ref, m, at, ...(ben ? { ben: true as const } : {}) });

describe('arkadaş mesajları: kurallar', () => {
  it('menü ve masa sayısı: kapalıyken yok; arkadaşlığı biten kişi sayılmaz', () => {
    expect(mesajDurumu(null, ['a'])).toEqual({ konusmaVar: false, yeni: 0 });
    expect(mesajDurumu(v([]), ['a'])).toEqual({ konusmaVar: false, yeni: 0 });
    const x = v([s('a', 'selam', 1), s('eski', 'mac', 2)], { a: 1, eski: 4 });
    expect(mesajDurumu(x, ['a', 'b'])).toEqual({ konusmaVar: true, yeni: 1 });
    expect(mesajDurumu(x, ['b'])).toEqual({ konusmaVar: false, yeni: 0 });
    expect([1, 9, 10, 40].map(sayiYazi)).toEqual(['1', '9', '+9', '+9']);
  });

  it('pencere en son okunmamış mesajın kişisiyle açılır; yoksa son konuşma, o da yoksa ilk arkadaş', () => {
    const l = [s('a', 'selam', 1), s('b', 'mac', 5), s('c', 'tamam', 9, true), s('eski', 'mac', 20)];
    expect(acilisKisi(v(l, { a: 1, eski: 1 }), ['c', 'b', 'a'])).toBe('a');
    expect(acilisKisi(v(l), ['b', 'c', 'a'])).toBe('c');
    expect(acilisKisi(v([]), ['b', 'a'])).toBe('b');
  });

  it('son mesaj satırı; tanınmayan mesaj atlanır', () => {
    const x = v([s('a', 'mac', 3, true), s('a', 'selam', 1), s('a', 'gelecekten', 9)]);
    expect(konusmaOf(x, 'a').map((q) => q.m)).toEqual(['selam', 'mac']);
    expect(sonMesaj(konusmaOf(x, 'a'))).toBe('Sen: Maç yapalım mı?');
    expect(sonMesaj([])).toBeNull();
  });

  it('üç hızlı mesaj her durumda listedendir ve birbirinden farklıdır', () => {
    const hepsi = [hizliMesajlar([]), ...HAZIR_MESAJLAR.flatMap((m) => [hizliMesajlar([s('a', m.id, 1)]), hizliMesajlar([s('a', m.id, 1, true)])])];
    for (const uc of hepsi) {
      expect(uc.every(isHazirMesaj)).toBe(true);
      expect(new Set(uc).size).toBe(3);
    }
    // az önce gönderdiğim mesaj hemen yeniden önerilmez
    for (const m of HAZIR_MESAJLAR) expect(hizliMesajlar([s('a', m.id, 1, true)])).not.toContain(m.id);
    expect(hizliMesajlar([s('a', 'aksam', 1)])).toEqual(['tamam', 'geliyorum', 'sonra']);
  });

  it('"Tümü" ekranına en çok on iki mesaj sığar', () => expect(HAZIR_MESAJLAR.length).toBeLessThanOrEqual(12));

  it('iki satıra dengeli bölünür, sözcük bölünmez', () => {
    expect(ikiSatir('Şimdi olmaz, sonra oynayalım')).toBe('Şimdi olmaz,\nsonra oynayalım');
    expect(ikiSatir('Tamam')).toBe('Tamam');
  });

  it('konuşma dizilişi: gün adı yalnız gün değişince, satırlar üst üste binmez', () => {
    const now = new Date(2026, 11, 24, 21).getTime();
    const l = [s('a', 'selam', now - 86_400_000), s('a', 'mac', now - 60_000), s('a', 'tamam', now, true)];
    const { satirlar, boy } = konusmaDiz(l, now);
    expect(satirlar.map((q) => ('gun' in q ? q.gun : q.x.m))).toEqual(['Dün', 'selam', 'Bugün', 'mac', 'tamam']);
    const y = satirlar.map((q) => q.y);
    expect(y).toEqual([...y].sort((a, b) => a - b));
    expect(boy).toBe(2 * 36 + 3 * 52 + 8);
    expect(konusmaDiz([], now)).toEqual({ satirlar: [], boy: 0 });
    expect(HAZIR.keepMs / 86_400_000).toBe(30); // pencerede "30 gün" yazar
  });
});
