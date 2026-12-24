import { afterEach, expect, it } from 'vitest';
import { SURELI_ESYA } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

// Uçtan uca: ayar yokken profil yanıtında alan yok; varken okuma ve yazma yanıtında satıştakiler gelir.
let srv: RunningServer | null = null;
afterEach(async () => {
  await srv?.close();
  srv = null;
});

async function yanitlar(sureliSatis?: string) {
  srv = await startServer({ port: 0, sureliSatis });
  const call = async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(`http://localhost:${srv!.port}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return (await r.json()) as Record<string, unknown> & { sureli?: { id: string }[] };
  };
  const token = (await call('POST', '/v1/account')).token as string;
  return [await call('PUT', '/v1/profile', token, { profile: { name: 'Ada' }, baseRev: 0 }), await call('GET', '/v1/profile', token), await call('GET', '/v1/profile?posta=1', token)];
}

it('ayar yok: alan yok', async () => {
  for (const b of await yanitlar()) expect(b).not.toHaveProperty('sureli');
  expect(await (await fetch(`http://localhost:${srv!.port}/v1/surum`)).text()).not.toContain('sureli');
});

it('ayar var: yalnız şu an satışta olan gelir', async () => {
  const [a, b] = SURELI_ESYA;
  const liste = await yanitlar(JSON.stringify([{ id: a, bas: '2020-01-01', son: '2099-12-31' }, { id: b, bas: '2020-01-01', son: '2020-01-31' }]));
  const { protokol } = (await (await fetch(`http://localhost:${srv!.port}/v1/surum`)).json()) as { protokol: string[] };
  expect(protokol).toContain('sureliSatis:2');
  for (const y of liste) expect(y.sureli?.map((x) => x.id)).toEqual([a]);
});
