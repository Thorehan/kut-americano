import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Biten oyundan "Lobiye Dön": Maç Ara odasında kalınmaz (boş ekranda takılıyordu), arkadaş odasında kalınır (gerçek `onMsg`). */
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});

type Sahne = { onMsg: (m: object) => void; leaving: boolean; lobby: object | null } & Record<string, unknown>;
let s: Sahne;
let cik: ReturnType<typeof vi.fn>;
let gecikmeli: (() => void)[];

beforeEach(async () => {
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  const { connection } = await import('../src/net/connection');
  cik = vi.spyOn(connection, 'leave').mockImplementation(() => {}) as unknown as typeof cik;
  s = new ((await import('../src/scenes/LobbyScene')).LobbyScene as unknown as new () => Sahne)();
  gecikmeli = [];
  Object.assign(s, {
    time: { delayedCall: (_: number, f: () => void) => gecikmeli.push(f) },
    showBusy: vi.fn(),
    hideBusy: vi.fn(),
    showHome: vi.fn(() => (s.lobby = null)),
    showRoom: vi.fn(),
    setStatus: vi.fn(),
    goTable: vi.fn(),
    pointerDown: () => false,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const lobi = (match?: boolean) => ({ t: 'lobby', lobby: { code: 'ABCD', match, started: false, yourSeat: 0, seats: [] } });
const son = { t: 'state', view: { phase: 'gameOver' } };

describe('oyun bitince lobiye dönüş', () => {
  it('Maç Ara: odadan çıkılır, oda kur / katıl ekranı açılır', () => {
    s.onMsg(lobi(true));
    s.onMsg(son);
    expect(cik).toHaveBeenCalledOnce();
    expect(s.showHome).toHaveBeenCalledOnce();
    expect(s.setStatus).toHaveBeenLastCalledWith('');
    // çıkarken gelen iletiler ekranı değiştirmez; sonra yeniden dinlenir
    s.onMsg(lobi(true));
    s.onMsg({ t: 'left' });
    expect(s.showBusy).toHaveBeenCalledOnce();
    expect(s.showHome).toHaveBeenCalledOnce();
    gecikmeli.forEach((f) => f());
    s.onMsg(lobi());
    expect(s.showRoom).toHaveBeenCalledOnce();
  });

  it('arkadaş odası: bugünkü gibi odada kalınır', () => {
    s.onMsg(lobi());
    s.onMsg(son);
    expect(cik).not.toHaveBeenCalled();
    expect(s.showHome).not.toHaveBeenCalled();
    expect(s.showRoom).toHaveBeenCalledOnce();
  });

  it('süren maça dönüş: masaya gidilir', () => {
    s.onMsg(lobi(true));
    s.onMsg({ t: 'state', view: { phase: 'action' } });
    expect(cik).not.toHaveBeenCalled();
    expect(s.goTable).toHaveBeenCalledOnce();
  });
});

describe('Maç Ara odasına girilemedi', () => {
  const GEC = 'Maça yetişemedin, yeniden ara.';
  const hata = (message: string, reason?: string) => ({ t: 'error', message, fatal: true, reason });
  let kapat: ReturnType<typeof vi.fn>;
  let menu: ReturnType<typeof vi.fn>;
  let not: ReturnType<typeof vi.fn>;
  let uyari: ReturnType<typeof vi.fn>;
  beforeEach(async () => {
    const { connection } = await import('../src/net/connection');
    kapat = vi.spyOn(connection, 'close').mockImplementation(() => {}) as unknown as typeof kapat;
    uyari = vi.spyOn(await import('../src/ui/notice'), 'showNotice').mockImplementation(() => {}) as unknown as typeof uyari;
    vi.spyOn((await import('../src/sfx')).sfx, 'error').mockImplementation(() => {});
    menu = vi.fn();
    not = vi.fn();
    Object.assign(s, { scene: { start: menu }, registry: { set: not } });
  });

  it('geç kalan: ana menüye dönülür, yazı menüye taşınır', () => {
    s.macGirisi = true;
    s.onMsg(hata(GEC));
    expect(kapat).toHaveBeenCalledOnce();
    expect(not).toHaveBeenCalledWith('macNotu', GEC);
    expect(menu).toHaveBeenCalledWith('menu');
    expect(s.showHome).not.toHaveBeenCalled();
    expect(uyari).not.toHaveBeenCalled(); // kart iki ekranda birden çıkmaz
  });

  it('masada beklerken bağlantı koptu, oda kapandı: boş ekranda kalınmaz, ana menüye dönülür', () => {
    const YOK = 'Oda bulunamadı ya da süresi doldu.';
    for (const giris of [true, false]) {
      s.leaving = false;
      s.macGirisi = giris; // false: sayfa yenilenip aynı maça dönülmüş
      s.onMsg(lobi(true));
      s.onMsg(hata(YOK));
    }
    expect(not.mock.calls).toEqual([['macNotu', YOK], ['macNotu', YOK]]);
    expect(menu).toHaveBeenCalledTimes(2);
  });

  it('arkadaş odasındayken gelen hata: bugünkü gibi yalnız uyarı', () => {
    s.onMsg(lobi());
    s.onMsg(hata('Oda bulunamadı ya da süresi doldu.'));
    expect(uyari).toHaveBeenCalledOnce();
    expect(menu).not.toHaveBeenCalled();
  });

  it('kodla ya da davetle girilen oda: bugünkü gibi oda kur / katıl ekranında kalınır', () => {
    s.onMsg(hata('Böyle bir oda yok. Kodu kontrol et.'));
    expect(uyari).toHaveBeenCalledOnce();
    expect(s.showHome).toHaveBeenCalledOnce();
    expect(menu).not.toHaveBeenCalled();
  });

  it('"hesabını tamamla" yolu aynı', async () => {
    vi.spyOn(await import('../src/ui/login'), 'accountAsked').mockResolvedValue(false as never);
    s.macGirisi = true;
    Object.assign(s, { sys: { isActive: () => false } });
    s.onMsg(hata('Hesabını tamamla', 'kayit'));
    expect(s.showHome).toHaveBeenCalledOnce();
    expect(menu).not.toHaveBeenCalled();
  });
});
