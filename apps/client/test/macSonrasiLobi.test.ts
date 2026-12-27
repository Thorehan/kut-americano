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
