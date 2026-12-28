import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Oturumdaki "Maç Ara odası" işareti: beklerken sayfayı yenileyip odaya dönemeyen oyuncu ana menüye gider. */
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});

class SahteSoket {
  static OPEN = 1;
  static son: SahteSoket;
  readyState = 1;
  giden: Record<string, unknown>[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: () => void;
  constructor() {
    SahteSoket.son = this;
  }
  send(s: string) {
    this.giden.push(JSON.parse(s));
  }
  close() {}
  al(m: object) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}

let kap: Record<string, string>;
const depo = { getItem: (k: string) => kap[k] ?? null, setItem: (k: string, v: string) => void (kap[k] = v), removeItem: (k: string) => void delete kap[k] };
const yukle = async () => {
  vi.resetModules();
  return (await import('../src/net/connection')).connection;
};
const oturum = () => JSON.parse(kap['kut-session'] ?? 'null');
type Baglanti = Awaited<ReturnType<typeof yukle>>;
/** Odaya gir (bilet varsa Maç Ara), sunucu kabul etsin. */
const gir = (c: Baglanti, ticket?: string) => {
  c.openRoom('ABCD');
  c.send({ t: 'join', code: 'ABCD', name: 'Ali', ...(ticket ? { ticket } : {}) } as never);
  SahteSoket.son.onopen!();
  SahteSoket.son.al({ t: 'joined', code: 'ABCD', token: 'j1', seat: 0 });
};

beforeEach(() => {
  kap = {};
  vi.useFakeTimers();
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('sessionStorage', depo);
  vi.stubGlobal('WebSocket', SahteSoket);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('oturumdaki Maç Ara işareti', () => {
  it('biletle girilince yazılır, her yenilemede korunur, sunucuya gitmez', async () => {
    gir(await yukle(), 'bilet');
    expect(oturum()).toEqual({ code: 'ABCD', token: 'j1', mac: true });
    for (let i = 0; i < 2; i++) {
      const c = await yukle(); // sayfa yenilendi
      c.openRoom('ABCD');
      SahteSoket.son.onopen!();
      expect(SahteSoket.son.giden[0]).toEqual(expect.objectContaining({ t: 'rejoin', code: 'ABCD', token: 'j1' }));
      expect(SahteSoket.son.giden[0]).not.toHaveProperty('mac');
      SahteSoket.son.al({ t: 'joined', code: 'ABCD', token: 'j1', seat: 0 });
      expect(oturum().mac).toBe(true);
    }
  });

  it('kodla girilen ya da kurulan odada yoktur', async () => {
    const c = await yukle();
    gir(c);
    expect(oturum()).toEqual({ code: 'ABCD', token: 'j1' });
    c.send({ t: 'create', name: 'Ali' } as never);
    SahteSoket.son.al({ t: 'joined', code: 'EFGH', token: 'j2', seat: 0 });
    expect(oturum()).toEqual({ code: 'EFGH', token: 'j2' });
  });

  it('maçtan sonra kurulan arkadaş odasına taşınmaz', async () => {
    const c = await yukle();
    gir(c, 'bilet');
    c.send({ t: 'create', name: 'Ali' } as never);
    SahteSoket.son.al({ t: 'joined', code: 'EFGH', token: 'j2', seat: 0 });
    expect(oturum()).toEqual({ code: 'EFGH', token: 'j2' });
  });

  it('odaya dönülemezse oturum silinir', async () => {
    gir(await yukle(), 'bilet');
    SahteSoket.son.al({ t: 'error', message: 'Oda bulunamadı ya da süresi doldu.', fatal: true });
    expect(oturum()).toBeNull();
  });
});
