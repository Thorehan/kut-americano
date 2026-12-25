import { beforeEach, describe, expect, it, vi } from 'vitest';

const p = vi.hoisted(() => ({ stats: { gamesPlayed: 0 }, badges: [] as string[], tutorialLong: 0, experience: undefined as string | undefined }));
vi.mock('../src/profile', () => ({ profile: () => p }));

const kutu = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => kutu.get(k) ?? null,
  setItem: (k: string, v: string) => void kutu.set(k, v),
  removeItem: (k: string) => void kutu.delete(k),
});

import { davetleGeldi, ipucuAcik, ipucuBastan, ipucuGor, ipucuGoruldu, karsilamaBekliyor, karsilamaBitti, odaIpucu, setIpucuAcik } from '../src/ustaIpucu';

beforeEach(() => {
  kutu.clear();
  Object.assign(p, { stats: { gamesPlayed: 0 }, badges: [], tutorialLong: 0, experience: undefined });
});

describe("Usta'nın ipuçları", () => {
  it('görülen ipucu bir daha çıkmaz; kapatmak görülenleri silmez, "Yeniden göster" siler ve açar', () => {
    expect(ipucuAcik()).toBe(true);
    ipucuGor('menu');
    ipucuGor('menu');
    setIpucuAcik(false);
    expect([ipucuAcik(), ipucuGoruldu('menu'), ipucuGoruldu('posta')]).toEqual([false, true, false]);
    ipucuBastan();
    expect([ipucuAcik(), ipucuGoruldu('menu')]).toEqual([true, false]);
  });

  it('odaya kodla giren "Masan kuruldu" görmez; oda balonunu gören ikinci kez uyarılmaz', () => {
    expect([odaIpucu(true), odaIpucu(false)]).toEqual(['oda', 'odaKatil']);
    ipucuGor('odaKatil');
    expect(ipucuGoruldu(odaIpucu(false))).toBe(true);
    expect(ipucuGoruldu(odaIpucu(true))).toBe(false); // sonra kendi odasını kurarsa
    ipucuGor('oda');
    expect(ipucuGoruldu(odaIpucu(false))).toBe(true);
  });

  it('bozuk kayıt açılışı bozmaz', () => {
    kutu.set('kut-usta', '{bozuk');
    expect(ipucuGoruldu('menu')).toBe(false);
    kutu.set('kut-usta', 'null');
    expect([ipucuAcik(), ipucuGoruldu('menu')]).toEqual([true, false]);
    kutu.set('kut-usta', '{"gor":5}');
    ipucuGor('bot');
    expect(ipucuGoruldu('bot')).toBe(true);
  });
});

describe('karşılama', () => {
  it('yalnız hiç oynamamış oyuncuya, bir kez', () => {
    expect(karsilamaBekliyor()).toBe(true);
    karsilamaBitti();
    expect(karsilamaBekliyor()).toBe(false);
  });

  it('eski oyuncuya, öğreticiyi bitirene ve deneyimini seçene çıkmaz', () => {
    p.stats.gamesPlayed = 3;
    expect(karsilamaBekliyor()).toBe(false);
    p.stats.gamesPlayed = 0;
    kutu.set('kut-tutorial-done', '1');
    expect(karsilamaBekliyor()).toBe(false);
    kutu.clear();
    p.experience = 'okey';
    expect(karsilamaBekliyor()).toBe(false);
  });

  it('davetle gelen yeni oyuncu masada oynasa da menüye ilk dönüşte görür; eski hesapla giren görmez', () => {
    davetleGeldi();
    p.stats.gamesPlayed = 1;
    expect(karsilamaBekliyor()).toBe(true);
    p.stats.gamesPlayed = 80;
    expect(karsilamaBekliyor()).toBe(false);
  });

  it('eski oyuncu davetle gelirse karşılama kurulmaz', () => {
    p.stats.gamesPlayed = 5;
    davetleGeldi();
    expect(karsilamaBekliyor()).toBe(false);
  });
});
