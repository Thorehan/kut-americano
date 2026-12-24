import { afterEach, expect, it } from 'vitest';
import { RunningServer, startServer } from '../src/server';

// Uçtan uca: ayar yokken yol ve alan yok; test kipinde yalnız test oyuncusu görür.
let srv: RunningServer | null = null;
afterEach(async () => {
  await srv?.close();
  srv = null;
});

// Deneme değerleri: gerçek sunucu ayarı değildir.
const PARCA_AYAR = JSON.stringify({ dagilim: { seyrek: 60, nadir: 30, efsane: 10 }, tekrar: 10, kp: { seyrek: 50, nadir: 200, efsane: 500 }, acik: { seyrek: 2, nadir: 1, efsane: 1 }, sira: [40, 30, 20, 10], gunluk: 2, bekleyen: 4, gunAra: 6, fiyat: 800, hafta: 1 });
const KOD = 'deneme-kodu-yalniz-bu-test-icin-1234';

async function open(parca?: { PARCA?: string; PARCA_KUTU?: string; PARCA_AYAR?: string }) {
  srv = await startServer({ port: 0, parca, test: { code: KOD, pass: `${KOD}-sifre` } });
  const base = `http://localhost:${srv.port}`;
  return async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
}

it.each([['ayar yok', undefined], ['değerler yok', { PARCA: '1' }], ['değerler bozuk', { PARCA: '1', PARCA_AYAR: '{}' }]])('kapalı (%s): uçlar 404, alan ve duyuru yok', async (_, parca) => {
  const call = await open(parca);
  const t = (await call('POST', '/v1/account')).body.token as string;
  for (const op of ['ac', 'birlestir', 'gun', 'al', 'video', 'goruldu', 'test']) expect((await call('POST', `/v1/parca/${op}`, t, {})).status).toBe(404);
  expect((await call('GET', '/v1/profile?posta=0&parca=1', t)).body).not.toHaveProperty('parca');
  expect((await call('PUT', '/v1/profile', t, { profile: { name: 'Deneme' }, baseRev: 0 })).body).not.toHaveProperty('parca');
  expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('parca');
});

it('açık: görünüm okuma ve yazma yanıtında, uçlar jeton ister', async () => {
  const call = await open({ PARCA: '1', PARCA_AYAR });
  expect((await call('GET', '/v1/surum')).body.protokol).toContain('parca');
  expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('parcaKutu');
  const t = (await call('POST', '/v1/account')).body.token as string;
  expect((await call('GET', '/v1/profile', t)).body.parca).toMatchObject({ kutular: [], gunAcik: false });
  const put = (await call('PUT', '/v1/profile', t, { profile: { name: 'Deneme' }, baseRev: 0 })).body.parca;
  expect(put).toMatchObject({ kutular: [] });
  expect(put).not.toHaveProperty('al'); // satış kapalı
  expect((await call('POST', '/v1/parca/gun', undefined, {})).status).toBe(401);
  expect((await call('POST', '/v1/parca/gun', t, {})).status).toBe(409);
  expect((await call('POST', '/v1/parca/test', t, { op: 'ver' })).status).toBe(403);
});

it('test kipi: test oyuncusu kutu ekler ve açar, öbür hesap hiçbir şey görmez', async () => {
  const call = await open({ PARCA: 'test', PARCA_AYAR });
  expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('parca');
  const t = (await call('POST', '/v1/account')).body.token as string;
  expect((await call('GET', '/v1/profile', t)).body).not.toHaveProperty('parca');
  expect((await call('POST', '/v1/parca/test', t, { op: 'ver' })).status).toBe(404);
  expect((await call('POST', '/v1/redeem', t, { code: KOD })).status).toBe(200);
  const id = (await call('POST', '/v1/parca/test', t, { op: 'ver', derece: 'nadir', sonuc: 'parca' })).body.kutu;
  expect((await call('POST', '/v1/parca/ac', t, { id })).body.sonuc).toMatchObject({ tur: 'parca', derece: 'nadir' });
});
