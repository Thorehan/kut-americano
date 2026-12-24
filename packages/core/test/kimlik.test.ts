import { beforeAll, describe, expect, it } from 'vitest';
import {
  ApiResult,
  AuthEnv,
  AuthPublicEnv,
  KeyCache,
  KeyReply,
  NONCE_MS,
  ProviderConfig,
  accountRequest,
  authCleanup,
  dropExtMail,
  mailKey,
  AUTH_LIMITS,
  authExtAttach,
  authMoveEnd,
  authMoveInfo,
  authExtLogin,
  authForgot,
  authLogin,
  authOpOf,
  authPublic,
  authRequest,
  authReset,
  authTryKind,
  authUserFor,
  createAccount,
  deleteAllowed,
  clientIdsOf,
  webClientIds,
  identify,
  isRegistered,
  memoryAccounts,
  memoryAuthIndex,
  newAccountCredentials,
  newNonce,
  nonceUntil,
  secretMatches,
} from '../src';

/** Kimlik sağlayıcıyla giriş (Google), sahte anahtar setiyle. */

const WEB = '111-web.apps.googleusercontent.com';
const IOS = '111-ios.apps.googleusercontent.com';
const PEPPER = 'test-biberi';
type Pair = Awaited<ReturnType<typeof makePair>>;
const b64url = (x: Uint8Array | string) => Buffer.from(x as Uint8Array).toString('base64url');

async function makePair(kid: string) {
  const k = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as { privateKey: Parameters<typeof crypto.subtle.sign>[1]; publicKey: Parameters<typeof crypto.subtle.exportKey>[1] };
  const jwk = (await crypto.subtle.exportKey('jwk', k.publicKey)) as { n: string; e: string; kty: string };
  return { kid, priv: k.privateKey, jwk: { kid, kty: 'RSA', alg: 'RS256', use: 'sig', n: jwk.n, e: jwk.e } };
}
async function sign(p: Pair, claims: object, head: object = {}) {
  const body = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: p.kid, ...head }))}.${b64url(JSON.stringify(claims))}`;
  return `${body}.${b64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', p.priv, new TextEncoder().encode(body))))}`;
}
let A: Pair;
let B: Pair;
beforeAll(async () => {
  [A, B] = await Promise.all([makePair('a'), makePair('b')]);
});

function world() {
  let T = 1_800_000_000_000;
  const accounts = memoryAccounts();
  const idx = memoryAuthIndex(() => T);
  let loads = 0;
  const src = { reply: async (): Promise<KeyReply> => ({ keys: [A.jwk], maxAgeMs: 3_600_000 }) };
  const cfg: ProviderConfig = { pepper: PEPPER, on: { google: { clientIds: [WEB, IOS], keys: new KeyCache(() => (loads++, src.reply())) }, apple: { clientIds: ['com.kuralokey.web', 'com.kuralokey.app'], keys: new KeyCache(() => src.reply()) } } };
  const env: AuthEnv = { pepper: PEPPER, iterations: 1000, users: idx.users, mails: idx.mails, exts: idx.exts, send: idx.send };
  const auth = (rec: Parameters<typeof secretMatches>[0], s: string) => secretMatches(rec, s, T);
  const pub: AuthPublicEnv = {
    pepper: PEPPER,
    iterations: 1000,
    users: idx.users,
    mails: idx.mails,
    create: async () => {
      const { id, secret } = newAccountCredentials();
      await createAccount(accounts.store(id), id, secret, T);
      return { id, token: `${id}.${secret}` };
    },
    account: (id) => ({
      protect: (token, b) => authRequest(accounts.store(id), id, token.split('.')[1], 'protect', b, env, auth, T),
      discard: async () => {
        const rec = await accounts.store(id).load();
        if (rec) await authCleanup(rec, id, env);
        await accounts.store(id).wipe();
      },
      login: (u, b) => authLogin(accounts.store(id), id, u, b, env, T),
      forgot: (u) => authForgot(accounts.store(id), id, u, env, T),
      reset: (u, b) => authReset(accounts.store(id), id, u, b, env, T),
      userFor: (e) => authUserFor(accounts.store(id), e),
    }),
    send: idx.send,
    ext: {
      ...idx.exts,
      clientIds: webClientIds(cfg),
      validMs: NONCE_MS,
      nonce: () => newNonce(PEPPER, T),
      identify: (b) => identify(b, cfg, T),
      login: (id, who, b) => authExtLogin(accounts.store(id), id, who, b, T),
      attach: (id, who) => authExtAttach(accounts.store(id), who, T),
      moveInfo: (id, s) => authMoveInfo(accounts.store(id), s, T),
      moveEnd: (id, s, who, b) => authMoveEnd(accounts.store(id), id, s, who, b, env, T),
    },
  };
  /** Google'ın verdiği belge + nonce (istek gövdesi). */
  async function proof(sub = 'g1', over: object = {}, o: { pair?: Pair; head?: object; nonce?: string } = {}) {
    const nonce = o.nonce ?? (await newNonce(PEPPER, T));
    const s = Math.floor(T / 1000);
    const token = await sign(o.pair ?? A, { iss: 'https://accounts.google.com', aud: WEB, azp: WEB, sub, nonce, iat: s, exp: s + 3600, email: `${sub}@gmail.com`, email_verified: true, ...over }, o.head);
    return { provider: 'google', token, nonce };
  }
  type G = { id: string; secret: string };
  async function guest(): Promise<G> {
    const { id, secret } = newAccountCredentials();
    await createAccount(accounts.store(id), id, secret, T);
    return { id, secret };
  }
  const op = (g: G, o: Parameters<typeof authRequest>[3], body: unknown = {}) => authRequest(accounts.store(g.id), g.id, g.secret, o, body, env, auth, T);
  async function link(g: G, p: object, password?: string): Promise<ApiResult> {
    const who = await identify(p, cfg, T);
    return 'status' in who ? who : authRequest(accounts.store(g.id), g.id, g.secret, 'link', { password }, env, auth, T, who);
  }
  const lastCode = () => /(\d{6})/.exec(idx.outbox.at(-1)?.subject ?? '')?.[1] ?? '';
  async function protect(g: G, user = 'kerem_07', email = 'kerem@example.com') {
    expect((await op(g, 'protect', { username: user, email, password: PW })).status).toBe(200);
    expect((await op(g, 'verify', { code: lastCode() })).status).toBe(200);
  }
  const signIn = (b: object) => authPublic('external', b, pub);
  const tok = (r: ApiResult): G => {
    const [id, secret] = (r.body as { token: string }).token.split('.');
    return { id, secret };
  };
  return { accounts, idx, cfg, env, pub, src, proof, guest, op, link, protect, signIn, tok, loads: () => loads, tick: (ms: number) => void (T += ms), now: () => T, rec: (id: string) => accounts.store(id).load() };
}
const PW = 'gizli-parola-1';

describe('Google kimlik belgesi', () => {
  it('geçerli belge: her izinli istemci, iki veren yazımı', async () => {
    const w = world();
    for (const over of [{}, { aud: IOS }, { iss: 'accounts.google.com' }]) expect(await identify(await w.proof('g1', over), w.cfg, w.now())).toMatchObject({ p: 'google', sub: 'g1', email: 'g1@gmail.com' });
    expect(w.loads()).toBe(1);
  });

  it('imza, veren, hedef, süre, nonce, algoritma tutmazsa geçmez', async () => {
    const w = world();
    const s = w.now() / 1000;
    const ok = await w.proof();
    const [h, p, sig] = ok.token.split('.');
    const other = JSON.parse(Buffer.from(p, 'base64url').toString());
    const bad: object[] = [
      await w.proof('g1', { iss: 'https://baska.example' }),
      await w.proof('g1', { aud: '222-x.apps.googleusercontent.com' }),
      await w.proof('g1', { aud: [WEB] }),
      await w.proof('g1', { exp: s - 120 }),
      await w.proof('g1', { exp: undefined }),
      await w.proof('g1', { iat: s + 600 }),
      await w.proof('g1', { nonce: 'baska' }),
      await w.proof('g1', { nonce: undefined }),
      await w.proof('g1', { sub: undefined }),
      await w.proof('g1', { sub: '' }),
      await w.proof('g1', {}, { pair: { ...B, kid: 'a' } }),
      await w.proof('g1', {}, { pair: B }),
      await w.proof('g1', {}, { head: { alg: 'none' } }),
      await w.proof('g1', {}, { head: { alg: 'HS256' } }),
      await w.proof('g1', {}, { nonce: 'uydurma' }),
      { ...ok, token: `${h}.${b64url(JSON.stringify({ ...other, sub: 'g2' }))}.${sig}` },
      { ...ok, token: `${h}.${p}.` },
      { ...ok, token: 'a.b.c' },
      { ...ok, token: 'x'.repeat(9000) },
      { ...ok, token: 5 },
      { ...ok, nonce: undefined },
    ];
    for (const [i, b] of bad.entries()) expect([i, await identify(b, w.cfg, w.now())]).toEqual([i, { status: 400, body: { error: expect.any(String), reason: 'belge' } }]);
    for (const b of [null, {}, { ...ok, provider: 'apple' }, { ...ok, provider: 'facebook' }]) expect(await identify(b, w.cfg, w.now())).toMatchObject({ status: 400 });
    expect(await identify(ok, w.cfg, w.now())).toMatchObject({ sub: 'g1' });
  });

  it('nonce: yalnız bu sunucunun verdiği, süresi içinde', async () => {
    const n = await newNonce(PEPPER, 1000);
    expect(await nonceUntil(PEPPER, n, 1000)).toBe(1000 + NONCE_MS);
    expect(await nonceUntil(PEPPER, n, 1000 + NONCE_MS)).toBeNull();
    expect(await nonceUntil('baska', n, 1000)).toBeNull();
    expect(await nonceUntil(PEPPER, n.slice(0, -1) + (n.endsWith('0') ? '1' : '0'), 1000)).toBeNull();
    expect(await newNonce(PEPPER, 1000)).not.toBe(n);
  });

  it('e-posta yalnız Google kesin biliyorsa alınır', async () => {
    const w = world();
    const mail = async (over: object) => (await identify(await w.proof('g1', over), w.cfg, w.now()) as { email?: string }).email;
    expect(await mail({ email: 'Ali@Gmail.com' })).toBe('ali@gmail.com');
    expect(await mail({ email: 'ali@okul.edu.tr', hd: 'okul.edu.tr' })).toBe('ali@okul.edu.tr');
    expect(await mail({ email: 'ali@example.com' })).toBeUndefined();
    expect(await mail({ email_verified: false })).toBeUndefined();
    expect(await mail({ email: undefined })).toBeUndefined();
  });

  it('anahtarlar bildirilen süre bellekte; yeni anahtar tanınır; ulaşılamazsa 503', async () => {
    const w = world();
    await identify(await w.proof(), w.cfg, w.now());
    // döndürülmüş anahtar: hemen sorulmaz, bir dakika sonra sorulur ve tanınır
    w.src.reply = async () => ({ keys: [B.jwk], maxAgeMs: 3_600_000 });
    for (let i = 0; i < 3; i++) expect(await identify(await w.proof('g1', {}, { pair: B }), w.cfg, w.now())).toMatchObject({ status: 400 });
    expect(w.loads()).toBe(1);
    w.tick(61_000);
    expect(await identify(await w.proof('g1', {}, { pair: B }), w.cfg, w.now())).toMatchObject({ sub: 'g1' });
    expect(w.loads()).toBe(2);
    w.tick(3_600_000);
    w.src.reply = async () => Promise.reject(new Error('ağ yok'));
    expect(await identify(await w.proof('g1', {}, { pair: B }), w.cfg, w.now())).toMatchObject({ status: 503 });
  });

  it('istemci kimlikleri ve yollar: tanımlı değilse uçlar yok', () => {
    expect(clientIdsOf('google', undefined)).toEqual([]);
    expect(clientIdsOf('google', ` ${WEB}, bozuk ,${IOS},`)).toEqual([WEB, IOS]);
    for (const o of ['nonce', 'external', 'link', 'unlink', 'move', 'moveinfo', 'moveend']) {
      expect(authOpOf('POST', `/v1/auth/${o}`)).toBeNull();
      expect(authOpOf('POST', `/v1/auth/${o}`, true)).toBe(o);
      expect(authOpOf('GET', `/v1/auth/${o}`, true)).toBeNull();
    }
    const kinds = (...ops: string[]) => ops.map((o) => authTryKind(o as 'me'));
    expect(kinds('external', 'link', 'moveinfo', 'moveend')).toEqual(['ext', 'ext', 'ext', 'ext']);
    expect(kinds('login', 'reset')).toEqual(['login', 'login']);
    expect(kinds('register', 'forgot', 'remind', 'protect')).toEqual(['send', 'send', 'send', 'send']);
    expect(kinds('nonce', 'unlink', 'move', 'me')).toEqual([null, null, null, null]);
  });
});

describe('Google ile giriş', () => {
  it('bağlı hesap yoksa önce sorulur, istenince açılır; sonra aynı hesaba girilir', async () => {
    const w = world();
    expect((await authPublic('nonce', { provider: 'google' }, w.pub)).body).toMatchObject({ clientId: WEB, validMs: NONCE_MS, nonce: expect.any(String) });
    const p = await w.proof();
    const none = await w.signIn(p);
    expect(none).toMatchObject({ status: 404, body: { reason: 'yok' } });
    expect(none.body).not.toHaveProperty('mail');
    expect(w.idx.exts.map.size).toBe(0);
    const made = await w.signIn({ ...p, create: true }); // aynı belge
    expect(made).toMatchObject({ status: 201, body: { created: true } });
    const g = w.tok(made);
    expect((await w.op(g, 'me')).body).toMatchObject({ registered: true, providers: ['google'], nick: 'needed' });
    expect(JSON.stringify([await w.rec(g.id), [...w.idx.mails.map]])).not.toMatch(/gmail|email/); // adres hiçbir yere yazılmaz
    expect(w.idx.mails.map.size).toBe(0);
    const again = await w.signIn({ ...(await w.proof()), label: 'Tablet', create: true });
    expect(again.status).toBe(200);
    expect(w.tok(again).id).toBe(g.id);
    expect((await w.op(w.tok(again), 'me')).body).toMatchObject({ thisDevice: 'Tablet', sessions: 2 });
    expect(JSON.stringify([...w.idx.exts.map])).not.toContain('g1');
  });

  it('belge bir kez kullanılır', async () => {
    const w = world();
    const p = await w.proof();
    const g = w.tok(await w.signIn({ ...p, create: true }));
    for (const b of [p, { ...p, create: true }]) expect(await w.signIn(b)).toMatchObject({ status: 400, body: { reason: 'belge' } });
    expect((await w.rec(g.id))!.auth!.sessions).toHaveLength(0);
    const q = await w.proof('g2');
    expect((await w.link(await w.guest(), q)).status).toBe(200);
    expect(await w.signIn(q)).toMatchObject({ status: 400 });
  });

  it('aynı anda iki ilk giriş tek hesap bırakır', async () => {
    const w = world();
    const rs = await Promise.all([w.signIn({ ...(await w.proof()), create: true }), w.signIn({ ...(await w.proof()), create: true })]);
    const ids = rs.map((r) => w.tok(r).id);
    expect(ids[0]).toBe(ids[1]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 201]);
    expect([...w.idx.exts.map.values()]).toEqual([ids[0]]);
    expect(w.idx.mails.map.size).toBe(0);
  });

  it('parolasız hesapta çıkış çalışır; giriş adı ve parola sonradan eklenir', async () => {
    const w = world();
    const g = w.tok(await w.signIn({ ...(await w.proof()), create: true }));
    expect(await w.op(g, 'password', { old: 'x', password: PW })).toMatchObject({ status: 409 });
    await w.protect(g);
    expect((await w.op(g, 'me')).body).toMatchObject({ username: 'kerem_07', email: 'k••••@example.com', providers: ['google'] });
    expect(w.idx.mails.map.size).toBe(1); // yalnız kendi yazdığı adres
    const h = w.tok(await w.signIn({ ...(await w.proof('g2')), create: true }));
    expect((await w.op(h, 'logout')).status).toBe(200);
    expect((await w.op(h, 'me')).body).toMatchObject({ reason: 'signedOut' });
  });

  it('aynı adresli parolalı hesap kendiliğinden birleşmez, yalnız haber verilir', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g, 'kerem_07', 'g1@gmail.com');
    expect(await w.signIn(await w.proof())).toMatchObject({ status: 404, body: { reason: 'yok', mail: true } });
    const made = w.tok(await w.signIn({ ...(await w.proof()), create: true }));
    expect(made.id).not.toBe(g.id);
    expect([...w.idx.mails.map.values()]).toEqual([[g.id]]);
  });

  it('aynı adres üç hesapta kullanılmışken giriş yine olur', async () => {
    const w = world();
    for (let i = 0; i < 3; i++) await w.protect(await w.guest(), `kerem_${i}`, 'g1@gmail.com').then(() => w.tick(3_600_000));
    const g = w.tok(await w.signIn({ ...(await w.proof()), create: true }));
    expect((await w.op(g, 'me')).body).not.toHaveProperty('email');
  });
});

describe('Google bağlama ve kaldırma', () => {
  it('misafir hesaba bağlanır: kimlik ve anahtar aynı kalır, başka cihazdan girilir', async () => {
    const w = world();
    const g = await w.guest();
    expect(await w.link(g, await w.proof())).toEqual({ status: 200, body: { ok: true, providers: ['google'] } });
    expect(await w.link(g, await w.proof())).toMatchObject({ status: 200 }); // yinelenirse sorun yok
    expect((await w.rec(g.id))!.auth!.ids).toHaveLength(1);
    expect((await w.op(g, 'me')).body).toMatchObject({ registered: true });
    expect(w.tok(await w.signIn(await w.proof())).id).toBe(g.id);
  });

  it('başka hesaba bağlı kimlik ve ikinci Google kimliği reddedilir, hiçbir şey değişmez', async () => {
    const w = world();
    const [a, b] = [await w.guest(), await w.guest()];
    await w.link(a, await w.proof('g1'));
    const before = JSON.stringify(await w.rec(b.id));
    expect(await w.link(b, await w.proof('g1'))).toMatchObject({ status: 409, body: { reason: 'baska' } });
    expect(JSON.stringify(await w.rec(b.id))).toBe(before);
    expect(await w.link(a, await w.proof('g2'))).toMatchObject({ status: 409, body: { reason: 'dolu' } });
    // aynı anda iki hesaba: yalnız biri alır
    const rs = await Promise.all([w.link(b, await w.proof('g3')), w.link(await w.guest(), await w.proof('g3'))]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(w.idx.mails.map.size).toBe(0);
  });

  it('bağlama sürerken yazılan ilerleme ezilmez', async () => {
    const w = world();
    const g = await w.guest();
    const put = async (rev: number) => {
      const rec = (await w.rec(g.id))!;
      await w.accounts.store(g.id).save({ ...rec, rev });
    };
    const { lookup, claim } = w.env.exts!;
    w.env.exts!.lookup = async (k) => (await put(7), lookup(k));
    w.env.exts!.claim = async (k, id) => (await put(8), claim(k, id));
    expect((await w.link(g, await w.proof())).status).toBe(200);
    expect(await w.rec(g.id)).toMatchObject({ rev: 8, auth: { ids: [{ sub: 'g1' }] } });
    // geri alınan bağlama da ezmez
    const h = await w.guest();
    w.env.exts!.lookup = async () => null;
    w.env.exts!.claim = async (k, id) => {
      const rec = (await w.rec(h.id))!;
      await w.accounts.store(h.id).save({ ...rec, rev: 9 });
      return claim(k, id);
    };
    expect(await w.link(h, await w.proof())).toMatchObject({ status: 409, body: { reason: 'baska' } });
    const rec = (await w.rec(h.id))!;
    expect([rec.rev, isRegistered(rec), rec.auth?.email]).toEqual([9, false, undefined]);
    expect(w.idx.mails.map.size).toBe(0);
  });

  it('parolalı hesapta bağlama ve kaldırma parola ister; tek giriş yolu kaldırılamaz', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const p = await w.proof();
    expect(await w.link(g, p)).toMatchObject({ status: 403, body: { field: 'password' } });
    expect((await w.link(g, p, PW)).status).toBe(200); // yanlış parola belgeyi harcamaz
    expect(w.idx.outbox.at(-1)).toMatchObject({ to: 'kerem@example.com', subject: 'Hesabına Google bağlandı' });
    expect(await w.op(g, 'unlink', { provider: 'google' })).toMatchObject({ status: 403 });
    expect(await w.op(g, 'unlink', { provider: 'apple', password: PW })).toMatchObject({ status: 404 });
    expect(await w.op(g, 'unlink', { provider: 'google', password: PW })).toEqual({ status: 200, body: { ok: true, providers: [] } });
    expect(w.idx.exts.map.size).toBe(0);
    expect(await w.signIn(await w.proof())).toMatchObject({ status: 404 });
    expect(isRegistered(await w.rec(g.id))).toBe(true);
    const only = await w.guest();
    await w.link(only, await w.proof('g9'));
    expect(await w.op(only, 'unlink', { provider: 'google', password: PW })).toMatchObject({ status: 409, body: { reason: 'tekYol' } });
    expect(await w.op({ id: g.id, secret: 'x'.repeat(40) }, 'unlink', { provider: 'google' })).toMatchObject({ status: 401 });
  });

  describe('eski sürümün yazdığı sağlayıcı adresi', () => {
    /** Önceki sürümün bıraktığı kayıt: Google bağlı, adres hem kayıtta hem dizinde. */
    async function eski(w: ReturnType<typeof world>) {
      const g = await w.guest();
      await w.link(g, await w.proof());
      const rec = (await w.rec(g.id))!;
      await w.accounts.store(g.id).save({ ...rec, rev: 4, auth: { ...rec.auth!, email: 'g1@gmail.com', emailAt: 5 } });
      await w.idx.mails.add(await mailKey(PEPPER, 'g1@gmail.com'), g.id, 3);
      return g;
    }
    const sil = (w: ReturnType<typeof world>, g: { id: string }) => dropExtMail(w.accounts.store(g.id), g.id, w.env, w.now());

    it('kayıttan ve dizinden silinir; başka hiçbir alan değişmez, giriş sürer', async () => {
      const w = world();
      const g = await eski(w);
      const { email: _, emailAt: __, ...auth } = (await w.rec(g.id))!.auth!;
      const once = { ...(await w.rec(g.id))!, auth };
      expect(await sil(w, g)).toBe(true);
      expect(await w.rec(g.id)).toEqual(once);
      expect(w.idx.mails.map.size).toBe(0);
      expect(await sil(w, g)).toBe(false); // ikinci kez yazmaz
      expect(w.tok(await w.signIn(await w.proof())).id).toBe(g.id);
    });

    it('oyuncunun kendi doğruladığı adrese ve misafire dokunmaz', async () => {
      const w = world();
      const [g, m] = [await w.guest(), await w.guest()];
      await w.protect(g);
      await w.link(g, await w.proof(), PW);
      for (const x of [g, m]) {
        const once = JSON.stringify(await w.rec(x.id));
        expect(await sil(w, x)).toBe(false);
        expect(JSON.stringify(await w.rec(x.id))).toBe(once);
      }
      expect([...w.idx.mails.map.values()]).toEqual([[g.id]]);
    });

    it('dizin yanıt vermezse kayıt durur, sonraki okuma tamamlar; araya giren ilerleme ezilmez', async () => {
      const w = world();
      const g = await eski(w);
      const { remove } = w.env.mails;
      w.env.mails.remove = async () => Promise.reject(new Error('kopuk'));
      await expect(sil(w, g)).rejects.toThrow();
      expect((await w.rec(g.id))!.auth!.email).toBe('g1@gmail.com');
      w.env.mails.remove = async (k, id) => {
        await w.accounts.store(g.id).save({ ...(await w.rec(g.id))!, rev: 9 });
        return remove(k, id);
      };
      expect(await sil(w, g)).toBe(true);
      expect((await w.rec(g.id))!.rev).toBe(9);
    });

    it('silinirken oyuncu aynı adresi kendisi doğrularsa adres ve dizin satırı kalır', async () => {
      const w = world();
      const g = await eski(w);
      const { remove } = w.env.mails;
      w.env.mails.remove = async (k, id) => {
        w.env.mails.remove = remove;
        await w.protect(g, 'kerem_07', 'g1@gmail.com');
        return remove(k, id);
      };
      expect(await sil(w, g)).toBe(false);
      expect((await w.rec(g.id))!.auth).toMatchObject({ user: 'kerem_07', email: 'g1@gmail.com' });
      expect([...w.idx.mails.map.values()]).toEqual([[g.id]]);
    });
  });

  it('hesap silinince dizinler boşalır; aynı Google ile yeni hesap açılabilir', async () => {
    const w = world();
    const g = w.tok(await w.signIn({ ...(await w.proof()), create: true }));
    expect(await deleteAllowed(await w.rec(g.id), null, w.env, w.now())).toBeNull();
    const r = await accountRequest(w.accounts.store(g.id), 'delete', g.secret, null, w.now(), (rec) => authCleanup(rec, g.id, w.env));
    expect(r.status).toBe(200);
    expect([w.idx.exts.map.size, w.idx.mails.map.size, await w.rec(g.id)]).toEqual([0, 0, null]);
    const n = w.tok(await w.signIn({ ...(await w.proof()), create: true }));
    expect(n.id).not.toBe(g.id);
    // dizinde kalmış eski satır girişi engellemez
    await w.accounts.store(n.id).wipe();
    expect((await w.signIn({ ...(await w.proof()), create: true })).status).toBe(201);
  });
});

describe('Apple ile giriş', () => {
  const AP = { iss: 'https://appleid.apple.com', aud: 'com.kuralokey.web', email: undefined, email_verified: undefined };
  const apple = async (w: ReturnType<typeof world>, sub = '001.a.1', over: object = {}) => ({ ...(await w.proof(sub, { ...AP, ...over })), provider: 'apple' });

  it('belge: web ve uygulama kimliği geçer; Google belgesi ya da başka veren geçmez', async () => {
    const w = world();
    for (const aud of ['com.kuralokey.web', 'com.kuralokey.app']) expect(await identify(await apple(w, 'x', { aud }), w.cfg, w.now())).toMatchObject({ p: 'apple', sub: 'x' });
    for (const over of [{ aud: WEB }, { aud: 'com.baska.app' }, { iss: 'https://accounts.google.com' }, { nonce: undefined }])
      expect(await identify(await apple(w, 'x', over), w.cfg, w.now())).toMatchObject({ status: 400, body: { reason: 'belge', error: expect.stringContaining('Apple') } });
    expect(await identify({ ...(await apple(w)), provider: 'google' }, w.cfg, w.now())).toMatchObject({ status: 400 });
    expect(clientIdsOf('apple', 'com.kuralokey.web, bozuk ,com.kuralokey.app')).toEqual(['com.kuralokey.web', 'com.kuralokey.app']);
    // yalnız biri açıksa öbürü desteklenmez
    expect(await identify(await apple(w), { ...w.cfg, on: { google: w.cfg.on.google } }, w.now())).toMatchObject({ status: 400 });
  });

  it('e-posta: yalnız Apple’ın kendi adresleri; gizlenmiş adres ve başka alan adları kayda geçmez', async () => {
    const w = world();
    const mail = async (over: object) => ((await identify(await apple(w, 'x', over), w.cfg, w.now())) as { email?: string }).email;
    expect(await mail({ email: 'Ali@icloud.com', email_verified: 'true' })).toBe('ali@icloud.com');
    expect(await mail({ email: 'ali@me.com', email_verified: true, is_private_email: 'false' })).toBe('ali@me.com');
    expect(await mail({ email: 'ab1@privaterelay.appleid.com', email_verified: 'true', is_private_email: 'true' })).toBeUndefined();
    expect(await mail({ email: 'ab1@icloud.com', email_verified: true, is_private_email: true })).toBeUndefined();
    expect(await mail({ email: 'ali@gmail.com', email_verified: true })).toBeUndefined();
    expect(await mail({ email: 'ali@icloud.com' })).toBeUndefined();
  });

  it('aynı üç kural: sorulur, bağlanır, başka hesaba bağlı olan reddedilir; aynı sub iki sağlayıcıda ayrıdır', async () => {
    const w = world();
    expect((await authPublic('nonce', { provider: 'apple' }, w.pub)).body).toMatchObject({ clientId: 'com.kuralokey.web' });
    const [a, b] = [await w.guest(), await w.guest()];
    const p = await apple(w, 's');
    expect(await w.signIn(p)).toMatchObject({ status: 404, body: { reason: 'yok', error: expect.stringContaining('Apple') } });
    expect(await w.link(a, p)).toEqual({ status: 200, body: { ok: true, providers: ['apple'] } });
    expect(await w.link(b, await apple(w, 's'))).toMatchObject({ status: 409, body: { reason: 'baska' } });
    expect((await w.link(b, await w.proof('s'))).status).toBe(200);
    expect(w.tok(await w.signIn(await apple(w, 's'))).id).toBe(a.id);
    expect(w.tok(await w.signIn(await w.proof('s'))).id).toBe(b.id);
  });

  it('parolasız hesapta iki bağlantıdan biri kaldırılır, sonuncusu kalır; silince ikisi de gider', async () => {
    const w = world();
    const g = await w.guest();
    await w.link(g, await w.proof('s'));
    expect((await w.link(g, await apple(w, 's'))).body).toEqual({ ok: true, providers: ['google', 'apple'] });
    expect((await w.op(g, 'unlink', { provider: 'google' })).body).toEqual({ ok: true, providers: ['apple'] });
    expect(await w.op(g, 'unlink', { provider: 'google' })).toMatchObject({ status: 404 });
    expect(await w.op(g, 'unlink', { provider: 'apple' })).toMatchObject({ status: 409, body: { reason: 'tekYol' } });
    // "önce onu kaldır" yalnız kaldırılabiliyorsa söylenir
    const other = await apple(w, 'baska');
    expect(await w.link(g, other)).toMatchObject({ status: 409, body: { reason: 'dolu', error: expect.not.stringContaining('kaldır') } });
    await w.link(g, await w.proof('s'));
    expect(await w.link(g, other)).toMatchObject({ status: 409, body: { reason: 'dolu', error: expect.stringContaining('önce onu kaldır') } });
    await accountRequest(w.accounts.store(g.id), 'delete', g.secret, null, w.now(), (rec) => authCleanup(rec, g.id, w.env));
    expect(w.idx.exts.map.size).toBe(0);
  });
});

describe('misafir hesabını başka tarayıcıda sürdürme', () => {
  const GONE = { status: 410, body: { reason: 'bitti' } };
  async function start() {
    const w = world();
    const g = await w.guest();
    const move = async (x = g) => ((await w.op(x, 'move')).body as { code: string }).code;
    const info = (code: unknown) => authPublic('moveinfo', { code }, w.pub);
    const end = async (code: unknown, sub = 'g1', over: object = {}) => authPublic('moveend', { code, ...(await w.proof(sub)), ...over }, w.pub);
    return { ...w, g, move, info, end };
  }

  it('kod + Google: aynı hesap ve ilerleme, yeni oturum; eski anahtar kapanır, kod ikinci kez geçmez', async () => {
    const w = await start();
    await w.accounts.store(w.g.id).save({ ...(await w.rec(w.g.id))!, profile: { kp: 77 }, card: { name: 'Kerem', level: 6, badges: 3, games: 9, wins: 2 } });
    const code = await w.move();
    expect(await w.info(code)).toEqual({ status: 200, body: { name: 'Kerem', level: 6, kp: 77, badges: 3 } });
    const r = await w.end(code);
    expect(r.status).toBe(200);
    const yeni = w.tok(r);
    expect(yeni.id).toBe(w.g.id);
    expect(await w.rec(w.g.id)).toMatchObject({ profile: { kp: 77 }, auth: { ids: [{ p: 'google', sub: 'g1' }] } });
    expect((await w.op(yeni, 'me')).body).toMatchObject({ registered: true, sessions: 1 });
    expect(await w.op(w.g, 'me')).toMatchObject({ status: 401, body: { reason: 'signedOut' } });
    expect(await w.info(code)).toMatchObject(GONE);
    expect(await w.end(code)).toMatchObject(GONE);
    expect(w.tok(await w.signIn(await w.proof())).id).toBe(w.g.id); // sonra olağan Google girişi
  });

  it('kod tek başına hesabı açmaz: kimlik belgesi şart, kod oturum anahtarı değildir', async () => {
    const w = await start();
    const code = await w.move();
    const [id, secret] = code.split('.');
    expect(await w.op({ id, secret }, 'me')).toMatchObject({ status: 401 });
    expect(await authPublic('moveend', { code, provider: 'google' }, w.pub)).toMatchObject({ status: 400 });
    expect(await w.end(code, 'g1', { token: 'a.b.c' })).toMatchObject({ status: 400 });
    expect((await w.op(w.g, 'me')).status).toBe(200);
    expect((await w.end(code)).status).toBe(200); // başarısız denemeler kodu harcamadı
  });

  it('süresi geçen, yenisi alınan ya da bozuk kod geçmez', async () => {
    const w = await start();
    const eski = await w.move();
    const code = await w.move();
    expect(await w.info(eski)).toMatchObject(GONE);
    expect((await w.info(code)).status).toBe(200);
    for (const x of [undefined, 'x', `${w.g.id}.${'a'.repeat(40)}`, `k${'z'.repeat(19)}.${'a'.repeat(40)}`]) expect(await w.info(x)).toMatchObject(GONE);
    w.tick(AUTH_LIMITS.moveMs + 1);
    expect(await w.info(code)).toMatchObject(GONE);
    expect(await w.end(code)).toMatchObject(GONE);
  });

  it('yalnız kayıtsız hesap: kayıtlı hesap kod alamaz, kod alındıktan sonra kaydolan hesapta kod geçmez', async () => {
    const w = await start();
    const code = await w.move();
    expect((await w.link(w.g, await w.proof('g2'))).status).toBe(200);
    expect(await w.end(code)).toMatchObject(GONE);
    expect(await w.op(w.g, 'move')).toMatchObject({ status: 409, body: { reason: 'kayitli' } });
    expect((await w.op(w.g, 'me')).status).toBe(200);
  });

  it('kimlik başka hesaba bağlıysa reddedilir, kod durur ve başka kimlikle sürer', async () => {
    const w = await start();
    await w.link(await w.guest(), await w.proof('dolu'));
    const code = await w.move();
    expect(await w.end(code, 'dolu')).toMatchObject({ status: 409, body: { reason: 'baska' } });
    expect((await w.op(w.g, 'me')).body).toMatchObject({ registered: false });
    expect((await w.end(code, 'bos')).status).toBe(200);
  });

  it('aynı anda iki deneme: yalnız biri geçer', async () => {
    const w = await start();
    const code = await w.move();
    const rs = await Promise.all([w.end(code, 'a1'), w.end(code, 'a2')]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 410]);
    expect((await w.rec(w.g.id))!.auth!.ids).toHaveLength(1);
  });
});
