import { afterEach, expect, it } from 'vitest';
import { RunningServer, startServer } from '../src/server';

let srv: RunningServer | null = null;
afterEach(async () => {
  await srv?.close();
  srv = null;
});
async function ac(gizlilikKayit?: boolean) {
  srv = await startServer({ port: 0, gizlilikKayit });
  const call = async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(`http://localhost:${srv!.port}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
  return { call, t: (await call('POST', '/v1/account')).body.token as string };
}

it('ayar yok: uç 404, alan yok', async () => {
  const { call, t } = await ac();
  expect((await call('POST', '/v1/gizlilik', t, { v: 1 })).status).toBe(404);
  expect((await call('PUT', '/v1/profile', t, { profile: {}, baseRev: 0 })).body).not.toHaveProperty('gizlilik');
  expect((await call('GET', '/v1/profile', t)).body).not.toHaveProperty('gizlilik');
});

it('ayar açık: yazılır, iki yanıtta da görünür', async () => {
  const { call, t } = await ac(true);
  expect((await call('PUT', '/v1/profile', t, { profile: {}, baseRev: 0 })).body.gizlilik).toEqual({ v: 0 });
  expect((await call('POST', '/v1/gizlilik', undefined, { v: 1 })).status).toBe(401);
  expect(await call('POST', '/v1/gizlilik', t, { v: 1 })).toEqual({ status: 200, body: { gizlilik: { v: 1 } } });
  expect((await call('GET', '/v1/profile', t)).body.gizlilik).toEqual({ v: 1 });
});
