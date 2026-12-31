import { ROOM_SUMMARY_TTL_MS } from '@kut/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Süren online oyunun kalıcı kaydı: sekme kapansa da durur, menüyü kendiliğinden başlatmaz, yanlış yerde silinmez. */
class Soket {
  static OPEN = 1;
  static hepsi: Soket[] = [];
  readyState = 0;
  giden: Record<string, unknown>[] = [];
  onopen?: (() => void) | null;
  onmessage?: ((e: { data: string }) => void) | null;
  onclose?: ((e: { code: number; reason: string }) => void) | null;
  constructor(readonly url: string) {
    Soket.hepsi.push(this);
  }
  send(s: string) {
    this.giden.push(JSON.parse(s));
  }
  close() {
    this.readyState = 3;
  }
  ac() {
    this.readyState = 1;
    this.onopen!();
  }
  al(m: object) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
  kapan(reason = '') {
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason });
  }
}
const son = () => Soket.hepsi[Soket.hepsi.length - 1];
const depo = (kap: Record<string, string>) => ({ getItem: (k: string) => kap[k] ?? null, setItem: (k: string, v: string) => void (kap[k] = v), removeItem: (k: string) => void delete kap[k] });
let kalici: Record<string, string>;
let olay: Record<string, (e?: unknown) => void>;

/** Yeni sekme: geçici depo boş, kalıcı depo ortak. */
async function sekme() {
  vi.resetModules();
  olay = {};
  vi.stubGlobal('window', { addEventListener: (ad: string, fn: () => void) => void (olay[ad] = fn) });
  vi.stubGlobal('sessionStorage', depo({}));
  const { connection } = await import('../src/net/connection');
  return { c: connection, k: await import('../src/net/surenOyun'), kapat: olay.pagehide };
}
type Sekme = Awaited<ReturnType<typeof sekme>>;
const gir = (s: Sekme, code = 'ABCD', token = 'j1', ticket?: string) => {
  s.c.openRoom(code);
  s.c.send({ t: 'join', code, name: 'Ali', ...(ticket ? { ticket } : {}) } as never);
  if (son().readyState !== 1) son().ac();
  son().al({ t: 'joined', code, token, seat: 0 });
};
const durum = (x: object = {}) => ({ t: 'state', events: [], online: [], view: { phase: 'draw', mode: 'solo', length: 'short', masa: { seviye: 'caylak' }, firstRound: 0, lastRound: 4, roundIndex: 0, ...x } });

beforeEach(() => {
  kalici = {};
  Soket.hepsi = [];
  vi.useFakeTimers();
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('localStorage', depo(kalici));
  vi.stubGlobal('WebSocket', Soket);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('süren oyunun kaydı', () => {
  it('sekme kapanınca kalır; yeni sekme kendiliğinden dönmez, istenince eski koltuğa döner', async () => {
    const a = await sekme();
    gir(a, 'ABCD', 'j1', 'bilet');
    son().al(durum({ roundIndex: 2 }));
    a.kapat();
    const b = await sekme();
    expect(b.c.session).toBeNull();
    expect(b.k.surenKayit()).toEqual({ code: 'ABCD', token: 'j1', mac: true, uzunluk: 'short', masa: 'caylak', el: 3, toplam: 5 });
    expect(b.k.surenBaskaSekmede()).toBe(false);
    expect(b.c.surenDon()).toBe(true);
    expect(b.c.session).toEqual({ code: 'ABCD', token: 'j1', mac: true });
    b.c.openRoom('ABCD');
    son().ac();
    expect(son().giden[0]).toMatchObject({ t: 'rejoin', code: 'ABCD', token: 'j1' });
    expect(son().url).not.toContain('j1');
  });

  it('oyun bitince, çıkınca, maç bozulunca ve dönülemeyince silinir; bağlantı kapanınca kalır', async () => {
    const bitir: ((s: Sekme) => void)[] = [
      () => son().al(durum({ phase: 'gameOver' })),
      () => son().al({ t: 'left' }),
      () => son().al({ t: 'cancelled', message: '' }),
      (s) => s.c.leave(),
      (s) => {
        son().kapan();
        vi.advanceTimersByTime(1000);
        son().ac();
        son().al({ t: 'error', message: 'Oda bulunamadı', fatal: true });
        expect(s.c.session).toBeNull();
      },
    ];
    for (const f of bitir) {
      const s = await sekme();
      gir(s);
      son().al(durum());
      f(s);
      expect(s.k.surenKayit()).toBeNull();
      s.c.close();
    }
    const s = await sekme();
    gir(s);
    s.c.close();
    expect(s.k.surenKayit()?.code).toBe('ABCD');
  });

  it('başka odaya girilemezse eski kayıt durur, girilince yerine yenisi geçer', async () => {
    const a = await sekme();
    gir(a);
    a.kapat();
    const b = await sekme();
    b.c.openRoom('WXYZ');
    b.c.send({ t: 'join', code: 'WXYZ', name: 'Ali' } as never);
    son().ac();
    son().al({ t: 'error', message: 'Oda dolu.', fatal: true });
    expect(b.k.surenKayit()?.code).toBe('ABCD');
    b.c.close();
    gir(b, 'WXYZ', 'j2');
    expect(b.k.surenKayit()).toEqual({ code: 'WXYZ', token: 'j2' });
  });

  it('iki sekme: koltuğu alan sekmenin kaydı, öbürü ayrılınca silinmez', async () => {
    const a = await sekme();
    gir(a);
    const aSoket = son();
    const b = await sekme();
    expect(b.k.surenBaskaSekmede()).toBe(true);
    b.c.surenDon();
    b.c.openRoom('ABCD');
    son().ac();
    son().al({ t: 'joined', code: 'ABCD', token: 'j1', seat: 0 });
    aSoket.kapan('replaced');
    expect(a.c.tasindi).toBe(true);
    expect(a.k.surenBaskaSekmede()).toBe(true);
    expect(b.k.surenBaskaSekmede()).toBe(false);
    vi.stubGlobal('sessionStorage', depo({ 'kut-session': JSON.stringify({ code: 'ABCD', token: 'j1' }) }));
    a.c.leave();
    expect(b.k.surenKayit()?.token).toBe('j1');
  });

  it('süresi geçen ve başka hesabın kaydı görünmez; oyun sürdükçe süre tazelenir', async () => {
    const s = await sekme();
    let h = 'h1';
    s.k.bindSurenHesap(() => h);
    gir(s);
    vi.advanceTimersByTime(ROOM_SUMMARY_TTL_MS + 60_000);
    expect(s.k.surenKayit()?.token).toBe('j1');
    h = 'h2';
    expect(s.k.surenKayit()).toBeNull();
    h = 'h1';
    s.c.close();
    vi.advanceTimersByTime(ROOM_SUMMARY_TTL_MS + 60_000);
    expect(s.k.surenKayit()).toBeNull();
  });

  it('değişince ve başka sekme değiştirince haber verir; her durumda yazmaz', async () => {
    const s = await sekme();
    const fn = vi.fn();
    gir(s);
    son().al(durum());
    s.k.onSuren(fn);
    son().al(durum());
    expect(fn).not.toHaveBeenCalled();
    son().al(durum({ roundIndex: 1 }));
    expect(fn).toHaveBeenCalledTimes(1);
    olay.storage({ key: 'kut-suren' });
    olay.storage({ key: 'baska' });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('oyun sürüyor mu', () => {
  const hazirla = async () => {
    const a = await sekme();
    gir(a);
    a.kapat();
    const b = await sekme();
    const y = b.c.surenSor();
    son().ac();
    expect(son().giden).toEqual([{ t: 'oyunSor', code: 'ABCD', token: 'j1' }]);
    expect(son().url).not.toContain('j1');
    expect(b.c.status).toBe('idle'); // oyun bağlantısına dokunmaz
    return { b, y };
  };

  it('sürüyorsa kayıt tazelenir', async () => {
    const { b, y } = await hazirla();
    son().al({ t: 'oyunDurumu', durum: 'suruyor', bagli: false, el: 4, toplam: 5, uzunluk: 'short', esli: false, masa: 'usta' });
    expect(await y).toMatchObject({ durum: 'suruyor', el: 4 });
    expect(b.k.surenKayit()).toEqual({ code: 'ABCD', token: 'j1', uzunluk: 'short', masa: 'usta', el: 4, toplam: 5 });
  });

  it('bitmiş ya da yoksa kayıt silinir', async () => {
    for (const durum of ['bitti', 'yok']) {
      const { b, y } = await hazirla();
      son().al({ t: 'oyunDurumu', durum });
      expect(await y).toEqual({ durum });
      expect(b.k.surenKayit()).toBeNull();
    }
  });

  it('yanıt gelmezse ya da bağlantı kapanırsa kayıt durur', async () => {
    for (const f of [() => void vi.advanceTimersByTime(10_000), () => son().kapan()]) {
      const { b, y } = await hazirla();
      f();
      expect(await y).toEqual({ durum: 'ulasilamadi' });
      expect(b.k.surenKayit()?.token).toBe('j1');
    }
  });

  it('kayıt yoksa sunucuya sormaz', async () => {
    const s = await sekme();
    expect(await s.c.surenSor()).toEqual({ durum: 'yok' });
    expect(Soket.hepsi).toHaveLength(0);
  });
});
