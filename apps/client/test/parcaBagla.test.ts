import { beforeEach, expect, it, vi } from 'vitest';
import { type ParcaAyar, memoryAccounts, parcaAyarOf, parseToken, routeAccountApi } from '@kut/core';

// Parça kutuları hesaba bağlı: görünüm profil yanıtından gelir, dönüşen parçaların KP'si bir kez eklenir (çekirdeğe karşı, bellekte).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });
const WAIT = { timeout: 15_000 };

// Deneme değerleri: gerçek sunucu ayarı değildir.
const PARCA_AYAR = JSON.stringify({ dagilim: { seyrek: 60, nadir: 30, efsane: 10 }, tekrar: 10, kp: { seyrek: 50, nadir: 200, efsane: 500 }, acik: { seyrek: 2, nadir: 1, efsane: 1 }, sira: [40, 30, 20, 10], gunluk: 2, bekleyen: 4, gunAra: 6, fiyat: 800, hafta: 1 });
let accounts = memoryAccounts();
let ayar: ParcaAyar | null = null;
let okunan: string[] = [];
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  if (init.method === 'GET' && u.pathname === '/v1/profile') okunan.push(u.search);
  const auth = (init.headers as Record<string, string>).authorization ?? null;
  const body = init.body ? JSON.parse(init.body as string) : u.searchParams.has('posta') ? { posta: 1, ...(u.searchParams.get('parca') === '1' ? { parca: 1 } : {}) } : null;
  const r = (await routeAccountApi(init.method!, u.pathname, auth, body, (id) => accounts.store(id), Date.now(), undefined, ayar)) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  return { status: r.status, json: async () => JSON.parse(JSON.stringify(r.body)) };
};

async function open() {
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  const M = await import('../src/parca');
  M.bindParca({ id: A.accountId, api: A.accountApi, flush: async () => undefined, ode: () => undefined, dereceler: {} });
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toMatch(/synced|offline/), WAIT);
  const id = parseToken(`Bearer ${JSON.parse(mem.get('kut-account')!).token}`)!.id;
  return { A, P, M, id, rec: () => accounts.map.get(id)! };
}

beforeEach(() => {
  mem.clear();
  accounts = memoryAccounts();
  okunan = [];
  ayar = parcaAyarOf({ PARCA: '1', PARCA_AYAR }, false);
});

it('sunucuda kapalıyken istemcide iz yok', async () => {
  ayar = null;
  const d = await open();
  await d.A.refreshAccount();
  expect(d.M.parcaAcik()).toBe(false);
  expect(d.rec()).not.toHaveProperty('parca');
});

it('açıkken görünüm gelir; satış alanı yoksa satış yok; özellik kapanınca iz kalkar', async () => {
  const d = await open();
  await d.A.refreshAccount();
  expect(okunan.at(-1)).toMatch(/[?&]posta=\d+&parca=1$/);
  expect(d.M.parcaAcik()).toBe(true);
  expect(d.M.parcaView()).toMatchObject({ al: null, oran: { sinir: { seyrek: 2, nadir: 1, efsane: 1 } } });
  ayar = null;
  await d.A.refreshAccount();
  expect(d.M.parcaAcik()).toBe(false);
});

it('satın alınan eşyanın parçaları KP olur: bir kez eklenir, sunucuda kapanır', async () => {
  const d = await open();
  accounts.map.set(d.id, { ...d.rec(), parca: { n: { 'tile-buz': 7 } } });
  d.P.profile().kp = 1000;
  d.P.profile().ownedThemes.push('tile-buz');
  d.P.saveProfile();
  await vi.waitFor(() => expect(d.rec().parca).toMatchObject({ fis: [], donusen: [{ esya: 'tile-buz', adet: 3, kp: 150 }] }), WAIT);
  expect(d.P.profile().kp).toBe(1150);
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(1150);
  expect(d.rec().profile).toMatchObject({ kp: 1150 });
});

it('cihazdaki kayıt silinince parça görünümü de gider', async () => {
  const d = await open();
  await d.A.refreshAccount();
  expect(d.M.parcaView()).not.toBeNull();
  d.A.forgetDevice();
  expect(d.M.parcaView()).toBeNull();
});
