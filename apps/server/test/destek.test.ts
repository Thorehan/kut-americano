import { afterEach, expect, it } from 'vitest';
import { RunningServer, startServer } from '../src/server';

// Uçtan uca: kapalıyken yollar yok; açıkken gönder → kutuda gör → hesap silinince kaybolur.
let srv: RunningServer | null = null;
afterEach(async () => {
  await srv?.close();
  srv = null;
});

const owners: string[] = [];
async function open(o: { destek?: boolean; bildir?: boolean; hazirMesaj?: boolean }) {
  srv = await startServer({ port: 0, ownerIds: owners, ...o });
  const base = `http://localhost:${srv.port}`;
  return async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
}
const MSG = { tur: 'oneri', text: 'Merhaba', key: 'anahtar-1' };

it('ayar yokken uçlar 404 ve yetenek duyurulmaz', async () => {
  const call = await open({});
  const t = (await call('POST', '/v1/account')).body.token as string;
  for (const [m, p, b] of [['POST', '/v1/destek', MSG], ['POST', '/v1/bildir', { ref: 'x', neden: 'ad' }], ['GET', '/v1/owner/kutu', undefined], ['POST', '/v1/owner/kutu/durum', { ref: 'x' }], ['GET', '/v1/mesaj', undefined], ['POST', '/v1/mesaj', { ref: 'x' }]] as const)
    expect((await call(m, p, t, b)).status).toBe(404);
  const caps = (await call('GET', '/v1/surum')).body.protokol as string[];
  expect(caps).not.toContain('destek');
  expect(caps).not.toContain('bildir');
  expect(caps).not.toContain('hazirmesaj');
});

it('hazır mesaj açık: uç yanıt verir, tanınmayan arkadaşa gitmez', async () => {
  const call = await open({ hazirMesaj: true });
  expect((await call('GET', '/v1/surum')).body.protokol).toContain('hazirmesaj');
  const t = (await call('POST', '/v1/account')).body.token as string;
  expect((await call('GET', '/v1/mesaj')).status).toBe(401);
  expect(await call('GET', '/v1/mesaj', t)).toEqual({ status: 200, body: { kapali: false, list: [], yeni: {} } });
  expect((await call('POST', '/v1/mesaj', t, { ref: 'yok', m: 'mac', key: 'anahtar-1' })).status).toBe(404);
});

it('yalnız mesaj formu açık: bildirme kapalı kalır; mesaj kutuya düşer, hesap silinince gider', async () => {
  const call = await open({ destek: true });
  const caps = (await call('GET', '/v1/surum')).body.protokol as string[];
  expect(caps).toContain('destek');
  expect(caps).not.toContain('bildir');
  const token = async (games: number) => {
    const t = (await call('POST', '/v1/account')).body.token as string;
    await call('PUT', '/v1/profile', t, { profile: { name: 'Deneme' }, baseRev: 0, card: { name: 'Deneme', level: 1, badges: 0, games, wins: 0 } });
    return t;
  };
  const u = await token(1);
  const o = await token(1);
  owners.push(o.split('.')[0]);
  expect((await call('POST', '/v1/bildir', u, { ref: 'x', neden: 'ad' })).status).toBe(404);
  expect((await call('POST', '/v1/destek', undefined, MSG)).status).toBe(401);
  expect((await call('POST', '/v1/destek', await token(0), MSG)).status).toBe(403);
  expect((await call('POST', '/v1/destek', u, MSG)).status).toBe(201);
  expect((await call('GET', '/v1/owner/kutu', u)).status).toBe(403);
  const l = (await call('GET', '/v1/owner/kutu?tur=mesaj', o)).body as { list: { ref: string; text: string }[] };
  expect(l.list.map((x) => x.text)).toEqual(['Merhaba']);
  expect(await call('POST', '/v1/owner/kutu/durum', o, { ref: l.list[0].ref, durum: 'kapali' })).toMatchObject({ status: 200, body: { is: { durum: 'kapali' } } });
  expect((await call('DELETE', '/v1/account', u)).status).toBe(200);
  expect((await call('GET', '/v1/owner/kutu?durum=kapali', o)).body.list).toEqual([]);
});
