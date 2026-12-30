import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { AUTH_LIMITS } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

/** Giriş sistemi uçları (yerel sunucu). Worker aynı çekirdeği kullanır: apps/worker/test-local-giris.mjs. */

let srv: RunningServer;
afterEach(() => srv.close());

type Res = { status: number; body: Record<string, unknown> };
async function open(login: boolean) {
  srv = await startServer({ port: 0, ...(login ? { login: { pepper: 'test', iterations: 1000 } } : {}) });
  const call = async (method: string, path: string, body?: unknown, token?: string): Promise<Res> => {
    const r = await fetch(`http://localhost:${srv.port}${path}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
  const code = async () => {
    const m = (await call('GET', '/v1/dev/outbox')).body.mails as { subject: string }[];
    return /(\d{6})/.exec(m[m.length - 1].subject)![1];
  };
  return { call, code };
}
const REG = { username: 'Kerem_07', email: 'kerem@example.com', password: 'gizli-parola-1' };

describe('giriş bayrağı KAPALI (varsayılan)', () => {
  it('yollar yok, yanıtlar ve hesap davranışı bugünkü gibi', async () => {
    const { call } = await open(false);
    const nf = { status: 404, body: { error: 'Bulunamadı.' } };
    for (const op of ['register', 'login', 'forgot', 'reset', 'remind', 'protect', 'verify', 'resend', 'email', 'password', 'logout']) expect(await call('POST', `/v1/auth/${op}`, REG)).toEqual(nf);
    for (const p of ['/v1/auth/me', '/v1/auth/nick', '/v1/auth/check?username=x', '/v1/dev/outbox']) expect(await call('GET', p)).toEqual(nf);
    expect((await call('GET', '/v1/surum')).body.protokol).toEqual(['ozelEl', 'durdur', 'okeyPosta', 'hediye', 'istekCanli', 'masaKilidi', 'ekMasa']);
    const t = (await call('POST', '/v1/account')).body.token as string;
    const prof = (await call('GET', '/v1/profile', undefined, t)).body;
    expect(Object.keys(prof).sort()).toEqual(['counts', 'masa', 'pass', 'profile', 'rev', 'seri', 'tester', 'updatedAt']);
    expect(await call('GET', '/v1/profile', undefined, t.slice(0, -1) + (t.endsWith('a') ? 'b' : 'a'))).toEqual({ status: 401, body: { error: 'Hesap bulunamadı.' } });
    // kayıtsız hesap çevrimiçi girer (bugünkü gibi)
    expect((await ws('/ws?new=1', [{ t: 'create', name: 'A', mode: 'solo', ruleOrder: 'classic' }]))[0]).toMatchObject({ t: 'joined' });
    expect((await ws('/mm', [{ t: 'queue', name: 'A' }]))[0]).toMatchObject({ t: 'queued' });
    expect(await call('DELETE', '/v1/account', undefined, t)).toEqual({ status: 200, body: { ok: true } });
  });
});

describe('giriş bayrağı AÇIK', () => {
  it('kayıt → kod → ilk ad → başka cihazda giriş → çıkış → silme', async () => {
    const { call, code } = await open(true);
    expect((await call('GET', '/v1/surum')).body.protokol).toContain('giris');
    const r = await call('POST', '/v1/auth/register', REG);
    expect(r.status).toBe(201);
    const t = r.body.token as string;
    expect((await call('POST', '/v1/auth/verify', { code: await code() }, t)).body).toMatchObject({ ok: true, username: 'kerem_07' });
    const nick = (await call('GET', '/v1/auth/nick', undefined, t)).body;
    expect(nick).toMatchObject({ right: 'needed', name: expect.stringMatching(/^kutoyuncu\d{4}$/) });
    expect((await call('GET', `/v1/name/check?gift=1&name=${nick.name}`, undefined, t)).body.ok).toBe(true);
    expect((await call('POST', '/v1/name', { name: nick.name, gift: true }, t)).status).toBe(200);
    expect((await call('GET', '/v1/profile', undefined, t)).body).toMatchObject({ registered: true, nick: 'gift', name: nick.name });
    const t2 = (await call('POST', '/v1/auth/login', { username: 'kerem_07', password: REG.password, label: 'Test' })).body.token as string;
    expect((await call('GET', '/v1/auth/me', undefined, t2)).body).toMatchObject({ sessions: 2, thisDevice: 'Test' });
    expect((await call('POST', '/v1/auth/logout', {}, t2)).status).toBe(200);
    expect((await call('GET', '/v1/profile', undefined, t2)).body.reason).toBe('signedOut');
    expect((await call('DELETE', '/v1/account', undefined, t)).status).toBe(403);
    expect((await call('DELETE', '/v1/account', { password: REG.password }, t)).status).toBe(200);
    // dizinler boşaldı: aynı ad ve adres yeniden kullanılabilir
    expect((await call('POST', '/v1/auth/register', REG)).status).toBe(201);
  });

  it('eski misafir yerinde yükselir: kimlik ve profil aynı; misafir silme parolasız kalır', async () => {
    const { call, code } = await open(true);
    const a = (await call('POST', '/v1/account')).body as { id: string; token: string };
    await call('PUT', '/v1/profile', { profile: { xp: 900 }, baseRev: 0 }, a.token);
    expect((await call('POST', '/v1/auth/protect', REG, a.token)).status).toBe(200);
    expect((await call('POST', '/v1/auth/verify', { code: await code() }, a.token)).status).toBe(200);
    expect((await call('POST', '/v1/auth/login', REG)).body.id).toBe(a.id);
    expect((await call('GET', '/v1/profile', undefined, a.token)).body).toMatchObject({ profile: { xp: 900 }, rev: 1, registered: true });
    const g = (await call('POST', '/v1/account')).body.token as string;
    expect((await call('DELETE', '/v1/account', undefined, g)).status).toBe(200);
  });

  it('IP sınırı: dakikada 10 giriş denemesi', async () => {
    const { call } = await open(true);
    for (let i = 0; i < 10; i++) expect((await call('POST', '/v1/auth/login', { username: `yok_${i}`, password: 'yanlis-parola' })).status).toBe(401);
    expect((await call('POST', '/v1/auth/login', { username: 'yok_x', password: 'yanlis-parola' })).status).toBe(429);
  });

  it('çevrimiçi kapısı: kayıtsız giremez, kayıtlı oda kurar / sıraya girer, anahtar yankılanmaz', async () => {
    const { call, code } = await open(true);
    const g = (await call('POST', '/v1/account')).body.token as string;
    const t = (await call('POST', '/v1/auth/register', REG)).body.token as string;
    const create = { t: 'create', name: 'A', mode: 'solo', ruleOrder: 'classic' };
    for (const acc of [undefined, g, t, 'bozuk']) expect(await ws('/ws?new=1', [{ ...create, acc }])).toMatchObject([{ t: 'error', reason: 'kayit', fatal: true }]);
    await call('POST', '/v1/auth/verify', { code: await code() }, t);
    const seen = await ws('/ws?new=1', [{ ...create, acc: t }, { t: 'ping' }]);
    // sıra korunur: odaya giriş denetimi bitmeden gelen ileti öne geçmez
    expect(seen[0]).toMatchObject({ t: 'joined' });
    expect(seen.at(-1)).toEqual({ t: 'pong' });
    expect(JSON.stringify(seen)).not.toContain(t);
    expect(await ws('/mm', [{ t: 'queue', name: 'A' }])).toMatchObject([{ t: 'matchFailed', reason: 'kayit' }]);
    expect((await ws('/mm', [{ t: 'queue', name: 'A', acc: t }]))[0]).toMatchObject({ t: 'queued' });
  });
});

/** Bağlan, iletileri gönder, kısa süre gelenleri topla. */
async function ws(path: string, msgs: object[]): Promise<Record<string, unknown>[]> {
  const s = new WebSocket(`ws://localhost:${srv.port}${path}`);
  const got: Record<string, unknown>[] = [];
  s.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((r) => s.on('open', r));
  for (const m of msgs) s.send(JSON.stringify(m));
  await new Promise((r) => setTimeout(r, 400));
  s.close();
  return got;
}

describe('Google ile giriş', () => {
  const OPS = ['nonce', 'external', 'link', 'unlink'];
  it('istemci kimliği yokken uçlar yok; giriş sistemi eskisi gibi', async () => {
    for (const login of [false, true]) {
      const { call } = await open(login);
      for (const op of OPS) expect(await call('POST', `/v1/auth/${op}`, { provider: 'google' })).toEqual({ status: 404, body: { error: 'Bulunamadı.' } });
      expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('googleGiris');
      const t = (await call('POST', '/v1/account')).body.token as string;
      expect((await call('GET', '/v1/profile', undefined, t)).body).not.toHaveProperty('loginWith');
      if (!login) await srv.close();
    }
  });

  it.each([false, true])('bağla → başka cihazda gir → çevrimiçi → sil (yalnız koruma: %s)', async (keepOnly) => {
    const aud = '111-web.apps.googleusercontent.com';
    const k = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as { privateKey: Parameters<typeof crypto.subtle.sign>[1]; publicKey: Parameters<typeof crypto.subtle.exportKey>[1] };
    const { n, e } = (await crypto.subtle.exportKey('jwk', k.publicKey)) as { n: string; e: string };
    srv = await startServer({ port: 0, login: { pepper: 'test', iterations: 1000, keepOnly, providers: { google: { clientIds: [aud], keys: async () => ({ keys: [{ kid: 'y', kty: 'RSA', n, e }], maxAgeMs: 60_000 }) } } } });
    const call = async (method: string, path: string, body?: unknown, token?: string): Promise<Res> => {
      const r = await fetch(`http://localhost:${srv.port}${path}`, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
      return { status: r.status, body: (await r.json()) as Record<string, unknown> };
    };
    const b64 = (x: string | Uint8Array) => Buffer.from(x as Uint8Array).toString('base64url');
    const proof = async () => {
      const nonce = (await call('POST', '/v1/auth/nonce', { provider: 'google' })).body.nonce;
      const s = Math.floor(Date.now() / 1000);
      const body = `${b64(JSON.stringify({ alg: 'RS256', kid: 'y' }))}.${b64(JSON.stringify({ iss: 'https://accounts.google.com', aud, sub: '42', nonce, iat: s, exp: s + 3600 }))}`;
      return { provider: 'google', nonce, token: `${body}.${b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k.privateKey, Buffer.from(body))))}` };
    };
    const caps = (await call('GET', '/v1/surum')).body.protokol as string[];
    expect([caps.includes('googleGiris'), caps.includes('giris')]).toEqual([true, !keepOnly]);
    if (keepOnly) {
      // parolalı / e-postalı yollar yok; kayıtsız oyuncu çevrimiçi oynar
      const nf = { status: 404, body: { error: 'Bulunamadı.' } };
      for (const op of ['register', 'login', 'forgot', 'reset', 'remind', 'protect', 'verify', 'resend', 'email', 'password']) expect(await call('POST', `/v1/auth/${op}`, REG)).toEqual(nf);
      for (const p of ['/v1/auth/nick', '/v1/auth/check?username=x', '/v1/dev/outbox']) expect(await call('GET', p)).toEqual(nf);
      expect((await ws('/ws?new=1', [{ t: 'create', name: 'A', mode: 'solo', ruleOrder: 'classic' }]))[0]).toMatchObject({ t: 'joined' });
      expect((await ws('/mm', [{ t: 'queue', name: 'A' }]))[0]).toMatchObject({ t: 'queued' });
    }
    const g = (await call('POST', '/v1/account')).body as { id: string; token: string };
    const prof = (await call('GET', '/v1/profile', undefined, g.token)).body;
    expect([prof.loginWith, prof.login]).toEqual([['google'], keepOnly ? undefined : true]);
    expect((await call('POST', '/v1/auth/link', await proof(), g.token)).body).toEqual({ ok: true, providers: ['google'] });
    const r = await call('POST', '/v1/auth/external', await proof());
    expect(r).toMatchObject({ status: 200, body: { id: g.id } });
    expect((await ws('/mm', [{ t: 'queue', name: 'A', acc: r.body.token as string }]))[0]).toMatchObject({ t: 'queued' });
    expect((await call('GET', '/v1/auth/me', undefined, g.token)).body).toMatchObject({ registered: true, providers: ['google'] });
    expect((await call('POST', '/v1/auth/logout', {}, r.body.token as string)).status).toBe(200);
    expect((await call('GET', '/v1/profile', undefined, r.body.token as string)).body).toMatchObject({ reason: 'signedOut' });
    expect((await call('DELETE', '/v1/account', undefined, g.token)).status).toBe(200);
    expect(await call('POST', '/v1/auth/external', await proof())).toMatchObject({ status: 404, body: { reason: 'yok' } });

    // deneme sayaçları ayrı: aynı ağdaki sağlayıcı / taşıma istekleri parolalı girişi durdurmaz, dolan parola sayacı da onları
    const { login, ext } = AUTH_LIMITS.ip;
    expect(ext.max).toBeGreaterThan(login.max);
    const info = async () => (await call('POST', '/v1/auth/moveinfo', { code: 'x' })).status;
    for (let i = 0; i <= login.max; i++) expect(await info()).toBe(410);
    if (!keepOnly) {
      const pw = async () => (await call('POST', '/v1/auth/login', { username: 'yok_boyle', password: 'yanlis-parola' })).status;
      expect(await pw()).not.toBe(429);
      for (let i = 1; i < login.max; i++) await pw();
      expect(await pw()).toBe(429);
      expect(await info()).toBe(410);
    }
    // bağlantı alma oturum başına: biri sınırı doldurunca aynı ağdaki öbür oyuncu etkilenmez
    const [a, b] = await Promise.all([1, 2].map(async () => (await call('POST', '/v1/account')).body.token as string));
    const move = async (t: string) => (await call('POST', '/v1/auth/move', {}, t)).status;
    // geçersiz anahtarla gelen istekler hesabın hakkını harcamaz
    for (let i = 0; i <= AUTH_LIMITS.movesPerMinute; i++) await move(`${a.split('.')[0]}.${'z'.repeat(40)}`);
    for (let i = 0; i < AUTH_LIMITS.movesPerMinute; i++) expect(await move(a)).toBe(200);
    expect([await move(a), await move(b)]).toEqual([429, 200]);
  });
});
