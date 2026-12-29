import { beforeEach, expect, it, vi } from 'vitest';
import { PARCA_ESYA, REDEEM_CODES, type ParcaAyar, memoryAccounts, memoryGeneral, parcaAyarOf, parcaOpOf, parcaRequest, parseToken, postaTake, routeAccountApi, secretMatches, sha256Hex, trDayNum } from '@kut/core';

// Yanıtın gövdesi yolda kesilirse istek "olmuş ama boş" sayılmaz; sunucunun işlediği iş yinelenince iki kez yazılmaz.
// Sunucunun kullandığı çekirdeğe karşı, bellekte.

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });
const WAIT = { timeout: 15_000 };

// Deneme değerleri: gerçek sunucu ayarı değildir.
const ayar: ParcaAyar | null = parcaAyarOf({ PARCA: '1', PARCA_KUTU: '1', PARCA_AYAR: JSON.stringify({ dagilim: { seyrek: 60, nadir: 30, efsane: 10 }, tekrar: 10, kp: { seyrek: 50, nadir: 200, efsane: 500 }, acik: { seyrek: 2, nadir: 1, efsane: 1 }, sira: [40, 30, 20, 10], gunluk: 2, bekleyen: 4, gunAra: 6, fiyat: 800, hafta: 3 }) }, false);
let accounts = memoryAccounts();
const general = memoryGeneral();
/** Gövdesi yarıda kesilecek istekler (sunucu işi yapar). */
let kes: string[] = [];
/** Sunucuya sorulmadan bu yanıt döner. */
let sahte: Response | null = null;
let istek: string[] = [];
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  const m = init.method!;
  const yol = `${m} ${u.pathname}`;
  istek.push(yol);
  if (sahte) return sahte.clone();
  const auth = (init.headers as Record<string, string>).authorization ?? null;
  const t = parseToken(auth);
  const body = init.body ? JSON.parse(init.body as string) : u.searchParams.has('posta') ? { posta: 1, parca: 1 } : null;
  const op = parcaOpOf(m, u.pathname);
  const r = (op && t
    ? await parcaRequest(accounts.store(t.id), t.secret, op, body, ayar, secretMatches)
    : u.pathname === '/v1/posta/al'
      ? await postaTake(accounts.store(t!.id), t!.secret, body, { general: general.find })
      : await routeAccountApi(m, u.pathname, auth, body, (id) => accounts.store(id), Date.now(), undefined, ayar)) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  const metin = JSON.stringify(r.body);
  return new Response(kes.includes(yol) ? metin.slice(0, -1) : metin, { status: r.status });
};
const say = (yol: string) => istek.filter((x) => x === yol).length;

async function open(bekle = /synced/) {
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  const M = await import('../src/parca');
  const Q = await import('../src/posta');
  Q.enablePosta();
  const H = await import('../src/net/hediye');
  M.bindParca({ id: A.accountId, api: A.accountApi, flush: async () => undefined, ode: H.payGift, dereceler: {} });
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toMatch(bekle), WAIT);
  return { A, P, M, Q, rec: () => accounts.map.get(A.accountId()!)! };
}

beforeEach(() => {
  mem.clear();
  accounts = memoryAccounts();
  kes = [];
  sahte = null;
  istek = [];
});

it('okunamayan başarı, 401 ve 409 "ulaşılamadı"dır ve kendiliğinden yinelenmez; öbür hatalar durumuyla kalır', async () => {
  const { A } = await open();
  for (const [status, govde] of [[200, '{"kp":1'], [200, ''], [200, 'null'], [200, '<html>'], [201, '{'], [401, '{'], [409, '']] as const) {
    sahte = new Response(govde, { status });
    istek = [];
    expect(await A.accountApi('POST', '/v1/posta/al', { id: 'x' })).toBeNull();
    expect(istek).toEqual(['POST /v1/posta/al']);
  }
  for (const status of [400, 403, 404, 410, 429, 503]) {
    sahte = new Response('<html>', { status });
    expect(await A.accountApi('GET', '/v1/pass')).toEqual({ status, body: {} });
  }
  // sonucu durum kodundan belli işlemler bugünkü gibi "oldu" sayılır
  sahte = new Response('{"o', { status: 200 });
  expect(await A.accountApi('POST', '/v1/name', { name: 'x' })).toEqual({ status: 200, body: {} });
  expect(await A.changePassword('a', 'b')).toEqual({ ok: true });
  expect(await A.signInWith('google', { token: 't', nonce: 'n' })).toMatchObject({ ok: false, status: 0 });
  expect(await A.redeemCode('X')).toMatchObject({ ok: false });
  sahte = new Response('{"re', { status: 401 });
  await A.refreshAccount();
  expect([A.sessionDropped(), A.syncState()]).toEqual([false, 'offline']);
  sahte = null;
  await A.refreshAccount();
  expect(A.syncState()).toBe('synced');
});

it('hesap açma yanıtı kesilirse bozuk hesap yazılmaz, sonra tek hesapla sürer', async () => {
  kes = ['POST /v1/account'];
  const { A } = await open(/offline/);
  expect([A.accountId(), mem.has('kut-account')]).toEqual([null, false]);
  kes = [];
  await A.refreshAccount();
  expect(A.accountId()).toMatch(/^k[a-z2-9]{19}$/);
  expect(JSON.parse(mem.get('kut-account')!).id).toBe(A.accountId());
});

it('profil yazması kesilirse: KP ve internetsiz ödül bir kez işlenir, sürüm numarası bozulmaz', async () => {
  const d = await open();
  const id = d.A.accountId()!;
  mem.set('kut-offline-kp', JSON.stringify({ id, days: [{ d: trDayNum(Date.now()), kp: 40, w: 0 }] }));
  kes = ['PUT /v1/profile'];
  d.P.profile().kp = 1234;
  d.P.saveProfile();
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp: 1234 }), WAIT);
  await vi.waitFor(() => expect(d.A.syncState()).toBe('offline'), WAIT);
  const odul = () => (d.rec().mail?.items ?? []).filter((x) => x.id.startsWith('i:')).map((x) => x.kp);
  expect(odul()).toEqual([40]);
  kes = [];
  await d.A.refreshAccount();
  await vi.waitFor(() => expect(d.A.syncState()).toBe('synced'), WAIT);
  expect([d.P.profile().kp, (d.rec().profile as { kp: number }).kp]).toEqual([1234, 1234]);
  expect(odul()).toEqual([40]);
  expect(JSON.parse(mem.get('kut-account')!).rev).toBe(d.rec().rev);
});

it('posta ödülü: kesilen AL yinelenince KP bir kez eklenir', async () => {
  const d = await open();
  d.P.profile().kp = 1000;
  d.P.saveProfile();
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp: 1000 }), WAIT);
  accounts.map.set(d.A.accountId()!, { ...d.rec(), referral: { online: 0, ...d.rec().referral, grants: [{ id: 'g1', kp: 200, text: 'Ödül', at: Date.now() }] } });
  await d.A.refreshAccount();
  kes = ['POST /v1/posta/al'];
  expect(await d.Q.takeMail('g1')).toMatchObject({ ok: false });
  expect(d.P.profile().kp).toBe(1000);
  kes = [];
  await d.Q.takeMail('g1');
  await d.Q.takeMail('g1');
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(1200);
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp: 1200 }), WAIT);
});

it('parça kutusu: kesilen satın alma ve açma yinelenince tek kutu, tek ödeme, tek KP', async () => {
  const d = await open();
  d.P.profile().kp = 5000;
  d.P.saveProfile();
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp: 5000 }), WAIT);
  await d.A.refreshAccount();
  kes = ['POST /v1/parca/al'];
  expect(await d.M.kutuAl('dokunus-0001')).toMatchObject({ ok: false, neden: 'baglanti' });
  kes = [];
  const al = await d.M.kutuAl('dokunus-0001');
  if (!al.ok) throw new Error(al.neden);
  expect(d.rec().parca!.kutu).toHaveLength(1);
  expect(d.P.profile().kp).toBe(4200);
  // bütün parçalı eşyalar sahiplikte: açılan kutu KP verir
  d.P.profile().ownedThemes.push(...Object.keys(PARCA_ESYA));
  d.P.saveProfile();
  await vi.waitFor(() => expect(d.rec().profile).toMatchObject({ kp: 4200, ownedThemes: expect.arrayContaining(Object.keys(PARCA_ESYA)) }), WAIT);
  kes = ['POST /v1/parca/ac'];
  expect(await d.M.kutuAcIstegi(al.kutu)).toMatchObject({ ok: false });
  const kp = 4200 + d.rec().parca!.fis![0].kp;
  kes = [];
  await d.M.kutuAcIstegi(al.kutu);
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(kp);
});

it('hediye kodu: kesilen yanıttan sonra yeniden denenince "zaten kullanılmış" gelir', async () => {
  REDEEM_CODES.push({ hash: await sha256Hex('DENEMEKODU1'), reward: { label: 'Deneme', kp: 100 } });
  try {
    const { A } = await open();
    kes = ['POST /v1/redeem'];
    expect(await A.redeemCode('DENEMEKODU1')).toMatchObject({ ok: false });
    expect(say('POST /v1/redeem')).toBe(1);
    kes = [];
    expect(await A.redeemCode('DENEMEKODU1')).toMatchObject({ ok: true, already: true });
  } finally {
    REDEEM_CODES.pop();
  }
});
