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

// ------------------------------------------------------------ Google (sahte anahtar setiyle)

const AUD = '111-web.apps.googleusercontent.com';
/** Google açık sunucu; dönen işlev düğmenin vereceği belgeyi üretir. */
async function google(keepOnly: boolean) {
  const k = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const { n, e } = await crypto.subtle.exportKey('jwk', k.publicKey);
  srv = await startServer({ port: 0, login: { pepper: 't', iterations: 1000, keepOnly, google: { clientIds: [AUD], keys: async () => ({ keys: [{ kid: 'y', kty: 'RSA', n, e }], maxAgeMs: 60_000 }) } } });
  const b64 = (x: string | ArrayBuffer) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  return async (A: typeof import('../src/account'), sub = '1') => {
    const r = await A.googleStart();
    if (!r.ok) throw new Error(r.message);
    expect([r.clientId, r.validMs]).toEqual([AUD, 600_000]);
    const s = Math.floor(Date.now() / 1000);
    const body = `${b64(JSON.stringify({ alg: 'RS256', kid: 'y' }))}.${b64(JSON.stringify({ iss: 'https://accounts.google.com', aud: AUD, sub, nonce: r.nonce, iat: s, exp: s + 3600 }))}`;
    return { nonce: r.nonce, token: `${body}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k.privateKey, new TextEncoder().encode(body)))}` };
  };
}

it('Google kapalı: düğme yok, uç yok', async () => {
  await start(true);
  const { A } = await device();
  expect([A.googleOpen(), A.googleLinked()]).toEqual([false, false]);
  expect(await A.googleStart()).toMatchObject({ ok: false, status: 404 });
});

it('ilerlemeni koru: bağla → ikinci cihazda gir → çıkış → Google ile dön → silme', async () => {
  const proof = await google(true);
  let { A, C, P } = await device();
  const id = A.accountId();
  expect([A.googleOpen(), A.googleLinked(), A.authStatus(), A.canPlayOnline()]).toEqual([true, false, 'off', true]);
  let told = 0;
  A.onAuthState(() => void told++);
  P.profile().xp = 700;
  P.saveProfile();
  // bağlı hesap yok: hiçbir şey değişmez, aynı belge bağlamaya yarar
  const p = await proof(A);
  expect(await A.signInGoogle(p)).toMatchObject({ ok: false, status: 404, reason: 'yok' });
  expect([A.accountId(), P.profile().xp]).toEqual([id, 700]);
  expect(await A.linkGoogle(p)).toEqual({ ok: true, saved: true });
  expect([A.accountId(), A.googleLinked(), A.authStatus(), A.canPlayOnline()]).toEqual([id, true, 'off', true]);
  expect(told).toBeGreaterThan(0);
  // yalnız korumada odaya giriş iletisi bugünkü gibi
  expect(C.withAccount({ t: 'create' })).toEqual({ t: 'create' });
  expect(await A.linkGoogle(await proof(A, '2'))).toMatchObject({ ok: false, status: 409, reason: 'dolu' });
  expect(await A.unlinkGoogle('x')).toMatchObject({ ok: false, reason: 'tekYol' });
  const first = new Map(mem);

  // ikinci cihaz: başka hesaba bağlı → aynı belgeyle o hesaba girilir, misafir yedeklenir
  ({ A, C, P } = await device());
  const guest = A.accountId();
  const q = await proof(A);
  expect(await A.linkGoogle(q)).toMatchObject({ ok: false, status: 409, reason: 'baska' });
  expect([A.accountId(), A.googleLinked()]).toEqual([guest, false]);
  expect(await A.signInGoogle(q, 'İkinci')).toEqual({ ok: true });
  expect([A.accountId(), P.profile().xp, A.googleLinked(), A.authStatus()]).toEqual([id, 700, true, 'off']);
  expect(mem.get('kut-account-eski')).toContain(guest);
  expect(C.withAccount({ t: 'create' })).toEqual({ t: 'create' });
  expect(await A.signInGoogle(q)).toMatchObject({ ok: false, status: 400, reason: 'belge' });
  expect(await A.signOut(true)).toEqual({ ok: true });
  expect([A.accountId(), A.googleLinked()]).toEqual([null, false]);

  // ilk cihaz: oturumu kapanmış; Google düğmesi yine görünür, cihazda biriken ilerleme korunur
  ({ A, P } = await device(first));
  expect([A.authStatus(), A.googleOpen(), A.googleLinked()]).toEqual(['signedOut', true, true]);
  P.profile().xp = 750;
  P.saveProfile();
  expect(await A.signInGoogle(await proof(A))).toEqual({ ok: true });
  expect([A.accountId(), P.profile().xp, A.authStatus()]).toEqual([id, 750, 'off']);
  expect(await A.deleteAccountWith()).toEqual({ ok: true });
  expect(A.googleLinked()).toBe(false);
});

it('tam giriş sistemiyle: Google bağlı hesap kayıtlı sayılır; parolalı hesapta bağlama ve kaldırma parola ister', async () => {
  const proof = await google(false);
  let { A } = await device();
  expect([A.authStatus(), A.googleOpen()]).toEqual(['guest', true]);
  expect(await A.linkGoogle(await proof(A))).toMatchObject({ ok: true });
  expect([A.authStatus(), A.canPlayOnline(), A.nickRight()]).toEqual(['registered', true, 'needed']);
  ({ A } = await device());
  expect(await A.signInGoogle(await proof(A))).toEqual({ ok: true });
  expect(A.authStatus()).toBe('registered');

  ({ A } = await device());
  await A.completeAccount('Kerem_07', 'k@example.com', 'gizli-parola-1');
  expect(await A.confirmCode(await code())).toEqual({ ok: true });
  const p = await proof(A, '2');
  expect(await A.linkGoogle(p)).toMatchObject({ ok: false, status: 403 });
  expect(await A.linkGoogle(p, 'gizli-parola-1')).toMatchObject({ ok: true });
  expect(A.googleLinked()).toBe(true);
  expect(await A.unlinkGoogle('gizli-parola-1')).toEqual({ ok: true });
  expect([A.googleLinked(), A.authStatus()]).toEqual([false, 'registered']);
});
