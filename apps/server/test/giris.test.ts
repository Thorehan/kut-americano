import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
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
    expect((await call('GET', '/v1/surum')).body.protokol).toEqual(['ozelEl', 'durdur', 'okeyPosta', 'hediye', 'istekCanli', 'masaKilidi']);
    const t = (await call('POST', '/v1/account')).body.token as string;
    const prof = (await call('GET', '/v1/profile', undefined, t)).body;
    expect(Object.keys(prof).sort()).toEqual(['counts', 'masa', 'pass', 'profile', 'rev', 'tester', 'updatedAt']);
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
