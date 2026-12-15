import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type RunningServer, startServer } from '../../server/src/server';

// Giriş sistemi, istemci oturumu: gerçek yerel sunucuya karşı (bellekte; e-posta sahte kutuda).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 30_000 });

let srv: RunningServer;
let paths: string[] = [];
const realFetch = fetch;
g.fetch = (url: string, init: RequestInit) => {
  const u = new URL(url);
  paths.push(`${init.method} ${u.pathname}`);
  return realFetch(`http://localhost:${srv.port}${u.pathname}${u.search}`, init);
};
const start = async (login: boolean) => void (srv = await startServer({ port: 0, ...(login ? { login: { pepper: 't', iterations: 1000 } } : {}) }));
const code = async () => {
  const m = ((await (await realFetch(`http://localhost:${srv.port}/v1/dev/outbox`)).json()) as { mails: { subject: string }[] }).mails;
  return /(\d{6})/.exec(m[m.length - 1].subject)![1];
};
/** Yeni cihaz (boş depo) ya da aynı cihazda yeniden açılış. */
async function device(store?: Map<string, string>) {
  mem.clear();
  for (const [k, v] of store ?? []) mem.set(k, v);
  vi.resetModules();
  const A = await import('../src/account');
  const C = await import('../src/net/connection');
  const N = await import('../src/net/names');
  const P = await import('../src/profile');
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toMatch(/synced|signedOut/), { timeout: 8000 });
  return { A, C, N, P };
}
beforeEach(() => void (paths = []));
afterEach(() => srv.close());

it('giriş sistemi kapalı: durum off, ek istek yok, odaya giriş iletisine alan eklenmez', async () => {
  await start(false);
  const { A, C } = await device();
  expect(A.authStatus()).toBe('off');
  expect(A.canPlayOnline()).toBe(true);
  expect(paths).toEqual(['POST /v1/account', 'PUT /v1/profile']);
  const m = { t: 'create' };
  expect(C.withAccount(m)).toBe(m);
  expect(Object.keys(JSON.parse(mem.get('kut-account')!)).sort()).toEqual(['dirty', 'id', 'rev', 'token']);
  expect(await A.deleteAccount()).toBe(true);
});

it('tamamla → ad hakkı → ikinci cihaz → hepsinden çıkış → yeniden giriş → silme', async () => {
  await start(true);
  let { A, C, N, P } = await device();
  expect(A.authStatus()).toBe('guest');
  expect(A.canPlayOnline()).toBe(false);
  const id = A.accountId();
  P.profile().xp = 700;
  P.saveProfile();
  expect(await A.completeAccount('Kerem_07', 'k@example.com', 'gizli-parola-1')).toMatchObject({ ok: true });
  expect(await A.confirmCode('000000')).toMatchObject({ ok: false });
  expect(await A.confirmCode(await code())).toEqual({ ok: true });
  expect([A.authStatus(), A.loginName(), A.accountId(), A.nickRight()]).toEqual(['registered', 'kerem_07', id, 'needed']);
  expect(C.withAccount({ t: 'create' })).toEqual({ t: 'create', acc: A.accountToken() });
  const nick = (await A.suggestedNick())!;
  expect(await N.claimName(nick, false, true)).toEqual({ ok: true, name: nick });
  expect(A.nickRight()).toBe('gift');
  expect((await N.claimName('Deneme Adı', false, true)).ok).toBe(true);
  expect(A.nickRight()).toBeNull();
  await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
  const first = new Map(mem);

  ({ A, P } = await device());
  const guest = A.accountId();
  expect(await A.signIn('kerem_07', 'yanlis-parola')).toMatchObject({ ok: false, status: 401 });
  expect(A.accountId()).toBe(guest);
  expect(await A.signIn('kerem_07', 'gizli-parola-1', 'İkinci')).toEqual({ ok: true });
  expect([A.accountId(), P.profile().xp, P.profile().name, A.authStatus()]).toEqual([id, 700, 'Deneme Adı', 'registered']);
  expect(mem.get('kut-account-eski')).toContain(guest);
  expect(await A.signOut(true)).toEqual({ ok: true });
  expect(A.accountId()).toBeNull();
  expect(P.profile().xp).not.toBe(700);

  // ilk cihaz: yeni hesap açılmaz, ilerleme durur, giriş istenir
  paths = [];
  ({ A, P } = await device(first));
  expect([A.authStatus(), A.syncState(), A.canPlayOnline(), A.sessionDropped()]).toEqual(['signedOut', 'signedOut', false, false]);
  expect(paths).not.toContain('POST /v1/account');
  P.profile().xp = 750; // çıkışken botlarla oynadı
  P.saveProfile();
  expect(await A.signIn('kerem_07', 'gizli-parola-1')).toEqual({ ok: true });
  expect(P.profile().xp).toBe(750);
  expect(await A.deleteAccountWith()).toMatchObject({ ok: false, status: 403 });
  expect(await A.deleteAccountWith('gizli-parola-1')).toEqual({ ok: true });
});
