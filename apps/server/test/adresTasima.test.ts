import { afterEach, expect, it } from 'vitest';
import { RunningServer, startServer } from '../src/server';

let srv: RunningServer | null = null;
afterEach(async () => {
  await srv?.close();
  srv = null;
});
const YENI = 'Y'.repeat(40);
async function ac(adresTasima?: boolean) {
  srv = await startServer({ port: 0, adresTasima });
  const call = async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(`http://localhost:${srv!.port}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
  return { call, t: (await call('POST', '/v1/account')).body.token as string };
}

it('ayar yok: uçlar 404, sürümde iz yok', async () => {
  const { call, t } = await ac();
  for (const op of ['bas', 'bilgi', 'bitir']) expect((await call('POST', `/v1/tasi/${op}`, t, { code: t, anahtar: YENI })).status).toBe(404);
  expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('adresTasima');
  expect((await call('GET', '/v1/profile', t)).status).toBe(200);
});

it('ayar açık: giriş sistemi kapalıyken de misafir hesap baştan sona taşınır', async () => {
  const { call, t } = await ac(true);
  expect((await call('GET', '/v1/surum')).body.protokol).toContain('adresTasima');
  await call('PUT', '/v1/profile', t, { profile: { xp: 5 }, baseRev: 0 });
  expect((await call('POST', '/v1/tasi/bas', undefined, {})).status).toBe(401);
  const { code } = (await call('POST', '/v1/tasi/bas', t, {})).body;
  expect((await call('POST', '/v1/tasi/bilgi', undefined, { code })).status).toBe(200);
  expect(await call('POST', '/v1/tasi/bilgi', undefined, { code: 'x' })).toMatchObject({ status: 410, body: { reason: 'bitti' } });
  const { id } = (await call('POST', '/v1/tasi/bitir', undefined, { code, anahtar: YENI })).body;
  expect((await call('GET', '/v1/profile', `${id}.${YENI}`)).body.profile).toEqual({ xp: 5 });
  expect(await call('GET', '/v1/profile', t)).toMatchObject({ status: 401, body: { reason: 'tasindi' } });
});

it('kod alma oturum başına sınırlı', async () => {
  const { call, t } = await ac(true);
  const s: number[] = [];
  while (s.length < 50 && s.at(-1) !== 429) s.push((await call('POST', '/v1/tasi/bas', t, {})).status);
  expect(s.at(-1)).toBe(429);
  const b = (await call('POST', '/v1/account')).body.token as string;
  expect((await call('POST', '/v1/tasi/bas', b, {})).status).toBe(200);
});
