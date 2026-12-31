import { KAPANIS_TASINDI } from '@kut/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Aynı koltuk iki sekmede: koltuğu kaptıran sekme kendiliğinden geri almaz; sıradan kopmada eskisi gibi döner. */
class SahteSoket {
  static OPEN = 1;
  static hepsi: SahteSoket[] = [];
  readyState = 0;
  giden: Record<string, unknown>[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: ((e: { code: number; reason: string }) => void) | null;
  constructor() {
    SahteSoket.hepsi.push(this);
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
  kapan(reason: string) {
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason });
  }
}
const son = () => SahteSoket.hepsi[SahteSoket.hepsi.length - 1];
const sayi = () => SahteSoket.hepsi.length;
let kap: Record<string, string>;

/** Odada oturan bağlantı. */
async function odada() {
  vi.resetModules();
  const c = (await import('../src/net/connection')).connection;
  c.openRoom('ABCD');
  c.send({ t: 'join', code: 'ABCD', name: 'Ali' } as never);
  son().ac();
  son().al({ t: 'joined', code: 'ABCD', token: 'j1', seat: 0 });
  return c;
}

beforeEach(() => {
  kap = {};
  SahteSoket.hepsi = [];
  vi.useFakeTimers();
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => kap[k] ?? null, setItem: (k: string, v: string) => void (kap[k] = v), removeItem: (k: string) => void delete kap[k] });
  vi.stubGlobal('WebSocket', SahteSoket);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('koltuk başka bağlantıya geçti', () => {
  it('eski bağlantı ne beklerken, ne öne gelince, ne de ileti gönderirken geri bağlanır', async () => {
    const c = await odada();
    const olay = vi.fn(() => expect(c.status).toBe('closed'));
    c.onTasindi(olay);
    son().kapan(KAPANIS_TASINDI);
    c.resumeCheck();
    c.send({ t: 'act', action: { type: 'drawDeck' } });
    c.connect();
    vi.advanceTimersByTime(120_000);
    expect(sayi()).toBe(1);
    expect(c.tasindi).toBe(true);
    expect(olay).toHaveBeenCalledTimes(1);
    expect(c.session).toEqual({ code: 'ABCD', token: 'j1' });
  });

  it('oyuncu isterse koltuğu geri alır; arada verilen hamle sonradan gitmez', async () => {
    const c = await odada();
    son().kapan(KAPANIS_TASINDI);
    c.send({ t: 'act', action: { type: 'drawDeck' } });
    expect(c.geriAl()).toBe(true);
    expect(c.tasindi).toBe(false);
    son().ac();
    expect(sayi()).toBe(2);
    expect(son().giden.map((m) => m.t)).toEqual(['rejoin']);
    // geri aldıktan sonra sıradan kopma yine kendiliğinden döner
    son().al({ t: 'joined', code: 'ABCD', token: 'j1', seat: 0 });
    son().kapan('');
    vi.advanceTimersByTime(1000);
    expect(sayi()).toBe(3);
  });

  it('sıradan kopma eskisi gibi: kendiliğinden bağlanır ve koltuğa döner', async () => {
    const c = await odada();
    const olay = vi.fn();
    c.onTasindi(olay);
    for (const neden of ['', 'bye']) {
      const n = sayi();
      son().kapan(neden);
      expect(c.geriAl()).toBe(false);
      vi.advanceTimersByTime(1000);
      expect(sayi()).toBe(n + 1);
      son().ac();
      expect(son().giden[0]).toEqual(expect.objectContaining({ t: 'rejoin', code: 'ABCD', token: 'j1' }));
    }
    expect(olay).not.toHaveBeenCalled();
  });

  it('taşınan sekmeden yeni oda açılabilir; odadan çıkmak durumu temizler', async () => {
    const c = await odada();
    son().kapan(KAPANIS_TASINDI);
    c.openNew();
    expect(sayi()).toBe(2);
    son().ac();
    expect(son().giden).toEqual([]); // eski koltuk istenmez
    son().kapan(KAPANIS_TASINDI);
    c.leave();
    vi.advanceTimersByTime(1000);
    expect(c.tasindi).toBe(false);
    expect(c.geriAl()).toBe(false);
  });
});
