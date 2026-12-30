import { beforeEach, expect, it, vi } from 'vitest';
import { ONLINE_XP, masaView, onlineGameXp, onlineLevelOf, onlineXpForLevel } from '@kut/core';

// Masa kilidinin istemci yanı: sunucudaki XP formülü profildekiyle aynı; sayılar saklanır; Maç Ara anahtarı taşır.

const mem = new Map<string, string>();
const sent: Record<string, unknown>[] = [];
let sock: Sock;
class Sock {
  static OPEN = 1;
  readyState = 1;
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (e: { data: string }) => void;
  constructor() {
    sock = this;
  }
  send(m: string) {
    sent.push(JSON.parse(m));
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}
Object.assign(globalThis, {
  WebSocket: Sock,
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) },
  document: { addEventListener: () => {}, visibilityState: 'visible' },
  location: { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' },
});

let cloud: Record<string, unknown> = {};
Object.assign(globalThis, { fetch: async () => ({ status: 200, json: async () => ({ rev: 1, profile: { xp: 1 }, tester: false, ...cloud }) }) });

async function open() {
  mem.set('kut-account', JSON.stringify({ id: 'ka', token: 'ka.x', rev: 1, dirty: false }));
  vi.resetModules();
  const A = await import('../src/account');
  const { MatchQueue } = await import('../src/net/matchmaking');
  A.initAccount();
  await vi.advanceTimersByTimeAsync(10);
  return { A, q: new MatchQueue() };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllTimers();
  mem.clear();
  sent.length = 0;
  cloud = {};
});

it('sunucunun XP ve seviye hesabı profildekiyle aynı', async () => {
  const P = await import('../src/profile');
  expect([...ONLINE_XP.place]).toEqual(P.PLACE_XP);
  expect([ONLINE_XP.handWon, ONLINE_XP.handLost]).toEqual([P.ROUND_WIN_XP, P.ROUND_LOSS_XP]);
  for (let n = 1; n <= 60; n++) {
    expect(onlineXpForLevel(n)).toBe(P.xpForLevel(n));
    expect(onlineLevelOf(P.xpForLevel(n) + 7)).toBe(P.levelOf(P.xpForLevel(n) + 7));
  }
  const h = [0, 0, 1, 2, null].map((winner) => ({ winner, finishType: winner === null ? null : ('normal' as const) }));
  expect(onlineGameXp({ hands: 5, won: 2, place: 3, okeyXp: 0 })).toBe(P.gameReward(h, 2).xp);
});

it('profil yanıtındaki sayılar okunur, saklanır; eski sunucuda masa kilitli gösterilmez', async () => {
  const v = masaView({ xp: 1000, tables: { caylak: { games: 9, wins: 2 } } });
  cloud = { masa: v };
  const { A } = await open();
  expect(A.onlineProgress()).toEqual(v);
  expect(A.tableLockOf('caylak')).toEqual({ open: true });
  expect(A.tableLockOf('esnaf')).toEqual({ open: false, level: { need: 5, have: 5 }, wins: { table: 'caylak', need: 3, have: 2 } });
  let n = 0;
  const off = A.onOnlineProgress(() => n++);
  A.applyMasa(v);
  A.applyMasa(masaView({ xp: 1000, tables: { caylak: { games: 10, wins: 3 } } }));
  off();
  expect(n).toBe(1);
  expect(A.tableLockOf('esnaf').open).toBe(true);
  cloud = {};
  const eski = await open();
  mem.set('kut-masa', JSON.stringify({ id: 'baska', v }));
  expect(eski.A.onlineProgress()).toBeNull(); // başka hesabın sayısı okunmaz
  expect(eski.A.tableLockOf('aga')).toEqual({ open: true });
});

it('Maç Ara: misafir her masada anahtarını taşır', async () => {
  const { q } = await open();
  q.join({ name: 'A' }, 'short', 'caylak');
  sock.onopen!();
  expect(sent.pop()).toEqual({ t: 'queue', name: 'A', pref: 'short', table: 'caylak', acc: 'ka.x' });
  q.stop();
  q.join({ name: 'A' }, 'short', 'esnaf');
  sock.onopen!();
  expect(sent.pop()).toMatchObject({ table: 'esnaf', acc: 'ka.x' });
  q.stop();
});

it('kilitli yanıt: arama biter, ekrana olay gider, sayılar güncellenir', async () => {
  const { A, q } = await open();
  const got: unknown[] = [];
  q.on((e) => got.push(e));
  q.join({ name: 'A' }, 'short', 'esnaf');
  sock.onopen!();
  const masa = masaView({ xp: 300, tables: { caylak: { games: 4, wins: 1 } } });
  const m = { t: 'matchFailed', requeued: false, message: 'x', reason: 'kilit', table: 'esnaf', masa };
  sock.onmessage!({ data: JSON.stringify(m) });
  expect(got).toEqual([m]);
  expect(q.active).toBe(false);
  expect(A.onlineProgress()).toEqual(masa);
});

it('misafir hakkı: profil yanıtından okunur, kayıt isteyen yanıtla güncellenir, bağlanınca kalkar', async () => {
  cloud = { login: true, misafir: { limit: 2, left: 1 } };
  const { A, q } = await open();
  expect([A.guestMatches(), A.canPlayOnline(), A.authStatus()]).toEqual([{ limit: 2, left: 1 }, true, 'guest']);
  let changed = 0;
  A.onAuthState(() => changed++);
  q.join({ name: 'A' }, 'short', 'caylak');
  sock.onopen!();
  sock.onmessage!({ data: JSON.stringify({ t: 'matchFailed', requeued: false, message: 'x', reason: 'kayit', misafir: { limit: 2, left: 0 } }) });
  expect([A.guestMatches()?.left, changed, q.active, A.canPlayOnline()]).toEqual([0, 1, false, true]);
  cloud = { loginWith: ['google'], providers: ['google'] };
  expect((await open()).A.guestMatches()).toBeNull();
});

it('sınır yoksa hak bilinmez; giriş sistemi açıkken misafir giremez', async () => {
  expect((await open()).A.guestMatches()).toBeNull();
  cloud = { login: true };
  expect((await open()).A.canPlayOnline()).toBe(false);
});

it('galibiyet serisi: sunucunun sayısı saklanır ve duyurulur; bilmeyen sunucuda null', async () => {
  cloud = { seri: { simdi: 4, en: 7 } };
  const { A } = await open();
  expect(A.galibiyetSerisi()).toEqual({ simdi: 4, en: 7 });
  const haber = vi.fn();
  A.onGalibiyetSerisi(haber);
  cloud = { seri: { simdi: 0, en: 7 } };
  await A.refreshAccount();
  expect(A.galibiyetSerisi()).toEqual({ simdi: 0, en: 7 });
  expect(haber).toHaveBeenCalledTimes(1);
  cloud = {};
  await A.refreshAccount();
  expect(A.galibiyetSerisi()).toBeNull();
});
