import { beforeEach, describe, expect, it } from 'vitest';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const P = await import('../src/profile');
const M = await import('../src/parca');
const B = await import('../src/balon');
const K = await import('../src/kutuHal');

const [A, C] = P.THEMES.filter((t) => t.kind === 'rack' && t.price > 0).map((t) => t.id);
const TAM = [1, 2, 3, 4, 5, 6, 7];
const kutular = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `k${i}`, k: 'oyun' }));
const gor = (o: Record<string, unknown> = {}) => M.applyParca({ sahip: {}, acik: [], kutular: [], biten: [], gunAcik: false, gunAcilir: 0, ...o });
const durum = (ad: string) => K.kaynaklar().find((x) => x.ad.includes(ad))!;

beforeEach(() => {
  mem.clear();
  P.resetProfile();
  M.bindParca({ id: () => 'h1', api: async () => null, flush: async () => undefined, ode: () => undefined, dereceler: {} });
  M.forgetParca();
});

describe('ana menüdeki parça kutusu kartı', () => {
  it('mekanik kapalıyken kart yok', () => {
    M.applyParca(undefined);
    expect(K.kartHal()).toBeNull();
  });

  it('bekleyen kutu: altın çerçeve ve sayı', () => {
    gor({ kutular: kutular(1), video: { say: 2, gerek: 5, kutu: false } });
    expect(K.kartHal()).toEqual({ yazi: 'Kutun var · Aç', vurgu: true, rozet: 1 });
    gor({ kutular: kutular(3), sahip: { [A]: TAM } });
    expect(K.kartHal()).toEqual({ yazi: '3 kutun var · Aç', vurgu: true, rozet: 3 });
  });

  it('kutu yok, yedi parça tamam: Birleştir', () => {
    gor({ sahip: { [A]: TAM }, video: { say: 5, gerek: 5, kutu: true } });
    expect(K.kartHal()).toMatchObject({ yazi: 'Birleştir', vurgu: true });
  });

  it('yapılacak iş yoksa bugünkü durum', () => {
    gor({ video: { say: 2, gerek: 5, kutu: false } });
    expect(K.kartHal()).toMatchObject({ yazi: 'Bugün 2/5 video', vurgu: false });
    gor({ video: { say: 5, gerek: 5, kutu: true } });
    expect(K.kartHal()).toMatchObject({ yazi: 'Bugünkü kutun alındı', vurgu: false });
    gor({ sahip: { [A]: [1], [C]: [2, 3] } });
    expect(K.kartHal()!.yazi).toBe('2 eşya topluyorsun');
    gor();
    expect(K.kartHal()!.yazi).toBe('Topla, birleştir');
  });

  it('kutu sayısı Mağaza simgesinde değil kartta', () => {
    P.THEMES.forEach((t) => B.sawBalon(t.kind));
    gor({ kutular: kutular(2) });
    expect(B.balon('magaza')).toBe(0);
    expect(K.kartHal()!.rozet).toBe(2);
  });

  it('ilk kez görülünce nokta, pencere açılınca söner', () => {
    gor();
    expect(K.kartHal()!.rozet).toBe('nokta');
    B.sawBalon('parca');
    expect(K.kartHal()!.rozet).toBe(0);
  });
});

describe('kutunun geldiği yerler', () => {
  it('kapalı kaynakta "Şu an yok"', () => {
    gor({ gunAcilir: Date.now() + 30 * 86_400_000 });
    expect(K.kaynaklar().map((x) => x.durum)).toEqual(['Şu an yok', 'Şu an yok', 'Kutu çıkabilir', 'Şu an yok']);
  });

  it('video ve KP hakkı sunucudan gelir', () => {
    gor({ video: { say: 5, gerek: 5, kutu: true }, al: { fiyat: 10, kalan: 2 } });
    expect(durum('videoları')).toMatchObject({ durum: 'Bugünkü kutun alındı', tamam: true });
    expect(durum(P.KP).durum).toBe('Bu hafta 2 hak');
    gor({ al: { fiyat: 10, kalan: 0, neden: 'hafta' } });
    expect(durum(P.KP).durum).toBe('Pazartesi yenilenir');
    gor({ al: { fiyat: 10, kalan: 1, neden: 'bitti' } });
    expect(durum(P.KP).durum).toBe('Yeni eşyalar gelince');
  });

  it('giriş günü: ödül alınmadan da alındıktan sonra da aynı gün, 7. günden sonra başa döner', () => {
    gor();
    expect(durum('giriş').durum).toBe('Bugün 1. gün');
    P.claimDaily();
    expect(durum('giriş').durum).toBe('Bugün 1. gün');
    P.profile().daily.streak = 7;
    expect(durum('giriş').durum).toBe('Bugün 7. gün');
    P.profile().daily.streak = 8;
    expect(durum('giriş').durum).toBe('Bugün 1. gün');
  });
});
