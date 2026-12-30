import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CAP_GIFT, CAP_GIFT_PREF, type Client, Room, type ServerMsg } from '@kut/core';

// Yavaş ağ: sürüm sorgusu hiç yanıtlanmasa da "Hediyeleri kapat" tercihi masaya girişle birlikte gider.
vi.mock('../src/account', () => ({ refreshAccount: async () => {}, syncState: () => 'synced', accountApi: () => new Promise(() => {}) }));
vi.mock('../src/posta', () => ({ flushProfile: async () => {} }));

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
const KATIL = { t: 'join', code: 'ABCD', name: 'Ali', ticket: 'b1' } as const;
let P: typeof import('../src/profile');
let H: typeof import('../src/net/hediye');
let N: typeof import('../src/net/connection');
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  const kap: Record<string, string> = {};
  const depo = { getItem: (k: string) => kap[k] ?? null, setItem: (k: string, v: string) => void (kap[k] = v), removeItem: (k: string) => void delete kap[k] };
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('localStorage', depo);
  vi.stubGlobal('sessionStorage', depo);
  vi.stubGlobal('WebSocket', SahteSoket);
  P = await import('../src/profile');
  N = await import('../src/net/connection');
  H = await import('../src/net/hediye');
  N.enableClientCap(CAP_GIFT);
  H.initGifts();
  void H.giftsSupported(); // yanıt gelmez
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const gir = () => {
  N.connection.openRoom('ABCD');
  N.connection.send(KATIL);
  SahteSoket.son.onopen!();
};
const tercihler = () => SahteSoket.son.giden.filter((m) => m.t === 'giftPref').map((m) => m.off);

it('tercih giriş iletisindedir; bilmeyen sunucu için girişten hemen sonra ayrıca gider', () => {
  P.profile().giftsOff = true;
  gir();
  const katil = SahteSoket.son.giden.find((m) => m.t === 'join')!;
  expect(katil.caps).toEqual([CAP_GIFT, CAP_GIFT_PREF.kapali]);
  expect(N.clientCaps()).toEqual([CAP_GIFT]);
  SahteSoket.son.al({ t: 'joined', code: 'ABCD', token: 'j1', seat: 0 });
  expect(tercihler()).toEqual([true]);
  // sorgu yanıtlanmadan masada açılırsa sıradaki durumla bir kez bildirilir
  P.profile().giftsOff = undefined;
  SahteSoket.son.al({ t: 'state' });
  SahteSoket.son.al({ t: 'state' });
  expect(tercihler()).toEqual([true, false]);
});

it('bu giriş iletisiyle sunucu hediyeyi hiç teslim etmez', () => {
  P.profile().giftsOff = true;
  gir();
  const katil = SahteSoket.son.giden.find((m) => m.t === 'join') as unknown as { name: string; caps: string[]; ticket: string };
  const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };
  const room = new Room('ABCD', 'solo', 'classic', T);
  const bedel = vi.fn(async () => 'ok' as const);
  room.onGiftCharge = bedel;
  const bilet = room.prepareMatch([{ name: 'Ayşe' }, { name: 'Ali' }] as never, 'short', 20_000);
  const alan: ServerMsg[][] = [[], []];
  const c: Client[] = alan.map((a) => ({ send: (m) => void a.push(m), close: () => {} }));
  room.join(c[0], 'Ayşe', { caps: [CAP_GIFT, CAP_GIFT_PREF.acik] }, bilet[0]);
  room.join(c[1], katil.name, katil, bilet[1]);
  if (!room.game) vi.advanceTimersByTime(20_001);
  expect(room.game).toBeTruthy();
  room.handle(c[0], { t: 'gift', to: 1, id: 'cay' });
  expect(alan[0].find((m) => m.t === 'giftNo')).toMatchObject({ reason: 'kapali' });
  expect(bedel).not.toHaveBeenCalled();
  expect(alan[1].some((m) => m.t === 'gift')).toBe(false);
  room.dispose();
});
