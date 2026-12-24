import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Android geri tuşu sahnede: Arkadaşlar penceresi, altındakilerden ve sahneden çıkmaktan önce kapanır (gerçek `onBack`). */
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});

type Sahne = { onBack: () => boolean; children: { list: object[] }; friendsWin: object | null } & Record<string, unknown>;
const pencere = () => {
  const p = { acik: true, c: {}, close: () => {}, geri: () => p.acik && ((p.acik = false), true) };
  return p;
};
let s: Sahne;
const kur = (S: unknown) => {
  s = new (S as new () => Sahne)();
  s.children = { list: [] };
};
beforeEach(() => {
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
/** Usta balonu: pencerenin üstünde durur. */
const balon = () => {
  const b = { active: true, getData: (k: string) => (k === 'ustaKapat' ? () => void (b.active = false) : undefined) };
  return b;
};

describe('menü', () => {
  beforeEach(async () => kur((await import('../src/scenes/MenuScene')).MenuScene));

  it('pencere açıkken onu kapatır; pencere yokken eskisi gibi (uygulama arka plana)', () => {
    const p = (s.friendsWin = pencere());
    expect(s.onBack()).toBe(true);
    expect(p.acik).toBe(false);
    expect(s.onBack()).toBe(false);
    s.friendsWin = null;
    expect(s.onBack()).toBe(false);
  });

  it('üstündeki balon ve bilgi penceresi önce kapanır', () => {
    const p = (s.friendsWin = pencere());
    const b = balon();
    s.children.list.push(b);
    s.onBack();
    expect([b.active, p.acik]).toEqual([false, true]);
    const bilgi = vi.fn();
    Object.assign(s, { prefInfo: { active: true }, prefInfoClose: bilgi });
    s.onBack();
    expect([bilgi.mock.calls.length, p.acik]).toEqual([1, true]);
    s.onBack();
    expect(p.acik).toBe(false);
  });
});

describe('bekleme odası', () => {
  it('pencere açıkken odadan çıkılmaz; kapandıktan sonraki basış eskisi gibi menüye döner', async () => {
    kur((await import('../src/scenes/LobbyScene')).LobbyScene);
    const cik = vi.fn();
    s.backToMenu = cik;
    const p = (s.friendsWin = pencere());
    expect(s.onBack()).toBe(true);
    expect([p.acik, cik.mock.calls.length]).toEqual([false, 0]);
    expect(s.onBack()).toBe(true);
    expect(cik).toHaveBeenCalledTimes(1);
  });
});
