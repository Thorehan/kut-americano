import { beforeEach, expect, it, vi } from 'vitest';
import { PARCA_ESYA, type ParcaAyar, memoryAccounts, parcaAyarOf, parcaOpOf, parcaRequest, parseToken, routeAccountApi, secretMatches } from '@kut/core';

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
/** Kutu açma sunucuda işlenir ama yanıtı kaybolur. */
let yanitKaybi = false;
let videoKaybi = false;
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  if (init.method === 'GET' && u.pathname === '/v1/profile') okunan.push(u.search);
  const auth = (init.headers as Record<string, string>).authorization ?? null;
  const body = init.body ? JSON.parse(init.body as string) : u.searchParams.has('posta') ? { posta: 1, ...(u.searchParams.get('parca') === '1' ? { parca: 1 } : {}) } : null;
  // parça uçları ayrı yoldan gider (server.ts ve Worker'daki gibi)
  const op = ayar ? parcaOpOf(init.method!, u.pathname) : null;
  const tok = parseToken(auth);
  const parca = op && tok ? await parcaRequest(accounts.store(tok.id), tok.secret, op, body, ayar, secretMatches) : null;
  const r = parca ?? (await routeAccountApi(init.method!, u.pathname, auth, body, (id) => accounts.store(id), Date.now(), undefined, ayar)) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  if (yanitKaybi && u.pathname === '/v1/parca/ac') throw new Error('yanıt kayboldu');
  if (videoKaybi && u.pathname === '/v1/parca/video') throw new Error('yanıt kayboldu');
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
  yanitKaybi = false;
  videoKaybi = false;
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
  expect(d.M.parcaView()).toMatchObject({ al: null, oran: { acik: { seyrek: 2, nadir: 1, efsane: 1 } } });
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

// Bütün parçalı eşyalar sahiplikte: açılan her kutu KP verir.
async function kpKutusu() {
  const d = await open();
  d.P.profile().kp = 1000;
  d.P.profile().ownedThemes.push(...Object.keys(PARCA_ESYA));
  d.P.saveProfile();
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp: 1000 }), WAIT);
  accounts.map.set(d.id, { ...d.rec(), parca: { kutu: [{ id: 'o:1', k: 'oyun', at: 1 }] } });
  await d.A.refreshAccount();
  expect(d.M.parcaView()?.kutular).toHaveLength(1);
  return d;
}

it('açılan kutunun KP\'si bir kez eklenir: yanıttaki sonuç, görünümdeki fiş ve sonraki okumalar birlikte', async () => {
  const d = await kpKutusu();
  const r = await d.M.kutuAcIstegi('o:1');
  if (!r.ok || r.sonuc.tur !== 'biten') throw new Error('KP bekleniyordu');
  const kp = 1000 + r.sonuc.kp;
  expect(r.sonuc.kp).toBeGreaterThan(0);
  expect(d.P.profile().kp).toBe(kp);
  await d.A.refreshAccount();
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp }), WAIT);
  await d.M.kutuAcIstegi('o:1'); // yinelenen istek aynı sonucu döner
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(kp);
  expect(d.rec().parca?.fis ?? []).toEqual([]);
});

it('kutunun yanıtı kaybolursa KP sonraki okumada, buluttan gelen yeni profilin üstüne bir kez eklenir', async () => {
  const d = await kpKutusu();
  yanitKaybi = true;
  expect(await d.M.kutuAcIstegi('o:1')).toMatchObject({ ok: false });
  expect(d.P.profile().kp).toBe(1000);
  const [fis] = d.rec().parca!.fis!;
  // başka cihaz bu arada profili yazdı
  const rec = d.rec();
  accounts.map.set(d.id, { ...rec, rev: rec.rev + 1, profile: { ...(rec.profile as object), kp: 1200 } });
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(1200 + fis.kp);
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(1200 + fis.kp);
});

it('günün videoları sunucuda sayılır; yanıtı kaybolan son video ikinci kutu açtırmaz', async () => {
  ayar = parcaAyarOf({ PARCA: '1', PARCA_AYAR: JSON.stringify({ ...JSON.parse(PARCA_AYAR), video: { sayi: 3, ara: 0 } }) }, false);
  const d = await open();
  await d.A.refreshAccount();
  const kutular = () => d.M.parcaView()!.kutular.filter((k) => k.k === 'video');
  expect(await d.M.videoIzlendi()).toEqual({ ok: true });
  expect(await d.M.videoIzlendi()).toEqual({ ok: true });
  expect(d.M.videoGunu()).toEqual({ say: 2, gerek: 3, kutu: false });
  videoKaybi = true;
  expect(await d.M.videoIzlendi()).toMatchObject({ ok: false, neden: 'baglanti' });
  videoKaybi = false;
  await d.A.refreshAccount();
  await vi.waitFor(() => expect(d.M.videoBekliyor()).toBe(false), WAIT);
  expect(d.M.videoGunu()).toEqual({ say: 3, gerek: 3, kutu: true });
  expect(kutular()).toHaveLength(1);
  expect(await d.M.videoIzlendi()).toEqual({ ok: true });
  expect(kutular()).toHaveLength(1);
});

it('cihazdaki kayıt silinince parça görünümü de gider', async () => {
  const d = await open();
  await d.A.refreshAccount();
  expect(d.M.parcaView()).not.toBeNull();
  d.A.forgetDevice();
  expect(d.M.parcaView()).toBeNull();
});
