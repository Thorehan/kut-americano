import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CAP_TASI } from '@kut/core';
import { type RunningServer, startServer } from '../../server/src/server';

// Misafir hesabının oyunun yeni adresine taşınması, istemci bağları: gerçek yerel sunucuya karşı (bellekte).

const mem = new Map<string, string>();
const ses = new Map<string, string>();
/** Bu depo yazılanı saklamaz (gizli sekme). */
let depoYok = false;
const depo = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void (depoYok || m.set(k, String(v))), removeItem: (k: string) => void m.delete(k) });
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = depo(mem);
g.sessionStorage = depo(ses);
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });
const WAIT = { timeout: 15_000 };

// Deneme değerleri: gerçek sunucu ayarı değildir.
const PARCA_AYAR = JSON.stringify({ dagilim: { seyrek: 60, nadir: 30, efsane: 10 }, tekrar: 10, kp: { seyrek: 50, nadir: 200, efsane: 500 }, acik: { seyrek: 2, nadir: 1, efsane: 1 }, sira: [40, 30, 20, 10], gunluk: 2, bekleyen: 4, gunAra: 6, fiyat: 800, hafta: 1, video: { sayi: 3, ara: 0 } });

let srv: RunningServer;
let istek: { yol: string; url: string; govde: string }[] = [];
/** Bu yola giden istek: 'gitmez' sunucuya ulaşmaz, 'yanitsiz' sunucuda işlenir ama yanıtı kaybolur. */
let kesik: Record<string, 'gitmez' | 'yanitsiz'> = {};
const realFetch = fetch;
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  const yol = `${init.method} ${u.pathname}`;
  istek.push({ yol, url, govde: String(init.body ?? '') });
  if (kesik[yol] === 'gitmez') throw new Error('ağ yok');
  const r = await realFetch(`http://localhost:${srv.port}${u.pathname}${u.search}`, init);
  if (kesik[yol]) throw new Error('yanıt kayboldu');
  return r;
};
const yollar = () => istek.map((i) => i.yol);
const ac = async (acik = true) => void (srv = await startServer({ port: 0, ...(acik ? { adresTasima: true } : {}), parca: { PARCA: '1', PARCA_AYAR } }));

/** Bir adresin sayfası: kendi deposuyla. `once`: initAccount'tan önce. */
async function sayfa(d: Map<string, string> = new Map(), once?: (A: typeof import('../src/account')) => void) {
  mem.clear();
  for (const [k, v] of d) mem.set(k, v);
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  const M = await import('../src/parca');
  M.bindParca({ id: A.accountId, api: A.accountApi, flush: async () => undefined, ode: () => undefined, dereceler: {} });
  once?.(A);
  A.initAccount();
  if (!once) await vi.waitFor(() => expect(A.syncState()).toMatch(/synced|offline/), WAIT);
  return { A, P, M };
}

/** Eski sayfada ilerlemesi olan misafir ve aldığı kod. */
async function eski() {
  const d = await sayfa();
  const id = d.A.accountId()!;
  d.P.profile().xp = 700;
  d.P.saveProfile();
  const r = await d.A.tasiBasla();
  if (!r.ok) throw new Error(r.message);
  return { id, code: r.code, depo: new Map(mem) };
}

beforeEach(() => {
  ses.clear();
  istek = [];
  kesik = {};
  depoYok = false;
});
afterEach(() => srv.close());

it('sunucu duyurmuyorsa: açılışta ek istek ve ek kayıt yok, taşıma başlamaz', async () => {
  await ac(false);
  const { A } = await sayfa();
  expect(yollar()).toEqual(['POST /v1/account', 'PUT /v1/profile']);
  expect(Object.keys(JSON.parse(mem.get('kut-account')!)).sort()).toEqual(['dirty', 'id', 'rev', 'token']);
  expect([...mem.keys()].filter((k) => k.startsWith('kut-tasi'))).toEqual([]);
  expect(ses.size).toBe(0);
  expect([A.tasiBekliyor(), A.tasiYarim(), A.tasindiMi()]).toEqual([false, false, false]);
  expect(await A.surumYetenek()).not.toContain(CAP_TASI);
  expect(await A.tasiBasla()).toMatchObject({ ok: false, status: 404, reason: 'kapali' });
  expect(yollar().some((y) => y.includes('/v1/tasi/'))).toBe(false);
});

it('duyurulsa da pencereler çağırmadan açılış aynıdır', async () => {
  await ac();
  await sayfa();
  expect(yollar()).toEqual(['POST /v1/account', 'PUT /v1/profile']);
  expect([...mem.keys()].filter((k) => k.startsWith('kut-tasi'))).toEqual([]);
});

it('hesap yeni sayfaya geçer; eski sayfa taşındığını bilir, düşmüş sayılmaz, yeni hesap açmaz', async () => {
  await ac();
  const e = await eski();
  istek = [];
  let { A, P } = await sayfa(new Map(), (a) => {
    a.hesapBeklesin(new Promise(() => {}));
    a.tasiKodu(e.code);
  });
  expect(await A.surumYetenek()).toContain(CAP_TASI);
  expect([A.tasiBekliyor(), A.tasiYarim()]).toEqual([true, false]);
  expect(await A.tasiBilgi()).toEqual({ ok: true, name: expect.any(String), level: P.levelOf(700), kp: expect.any(Number), badges: expect.any(Number) });
  expect(await A.tasiBitir()).toEqual({ ok: true });
  expect([A.accountId(), P.profile().xp, A.tasiBekliyor(), A.authStatus()]).toEqual([e.id, 700, false, 'off']);
  expect(yollar()).not.toContain('POST /v1/account');
  // hesabın anahtarı hiçbir adreste yok; eski anahtar bu sayfaya hiç gelmedi
  const yeni = JSON.parse(mem.get('kut-account')!).token as string;
  const eskiAnahtar = JSON.parse(e.depo.get('kut-account')!).token as string;
  expect(yeni).not.toBe(eskiAnahtar);
  for (const t of [yeni, eskiAnahtar]) expect(istek.some((i) => i.url.includes(t.split('.')[1]))).toBe(false);
  expect([...mem.values(), ...ses.values()].some((v) => v.includes(eskiAnahtar.split('.')[1]))).toBe(false);
  const yeniDepo = new Map(mem);
  ({ A, P } = await sayfa(yeniDepo));
  expect([A.accountId(), P.profile().xp, A.syncState()]).toEqual([e.id, 700, 'synced']);

  istek = [];
  let haber = 0;
  ({ A, P } = await sayfa(e.depo, (a) => void a.onAuthState(() => haber++)));
  await vi.waitFor(() => expect(A.tasindiMi()).toBe(true), WAIT);
  expect([A.sessionDropped(), A.accountId(), P.profile().xp, haber > 0]).toEqual([false, e.id, 700, true]);
  P.profile().xp = 710;
  P.saveProfile();
  await A.refreshAccount();
  expect(await A.tasiBasla()).toMatchObject({ ok: false, reason: 'tasindi' });
  expect(yollar()).not.toContain('POST /v1/account');
  const sonra = new Map(mem);
  ({ A, P } = await sayfa(sonra));
  expect([A.tasindiMi(), A.sessionDropped(), P.profile().xp]).toEqual([true, false, 710]);
});

it('yanıtı kaybolan bitiş yarım kalır; arada misafir hesap açılsa da aynı anahtarla sürer, o misafir yedekte kalır', async () => {
  await ac();
  const e = await eski();
  let { A, P } = await sayfa(new Map(), (a) => {
    a.hesapBeklesin(new Promise(() => {}));
    a.tasiKodu(e.code);
  });
  kesik = { 'POST /v1/tasi/bitir': 'yanitsiz' };
  expect(await A.tasiBitir()).toMatchObject({ ok: false, status: 0 });
  expect([A.accountId(), A.tasiBekliyor(), A.tasiYarim()]).toEqual([null, true, true]);
  const anahtar = JSON.parse(mem.get('kut-tasi')!).anahtar as string;

  // sekme kapandı (oturum deposu boş), oyuncu "şimdi değil" dedi: misafir hesap açıldı
  ses.clear();
  kesik = {};
  ({ A, P } = await sayfa(new Map(mem)));
  const misafir = A.accountId()!;
  expect([misafir === e.id, A.tasiBekliyor(), A.tasiYarim()]).toEqual([false, true, true]);
  expect(await A.tasiBilgi()).toMatchObject({ ok: true, level: P.levelOf(700) });
  expect(await A.tasiBitir()).toEqual({ ok: true });
  expect([A.accountId(), P.profile().xp, A.tasiYarim()]).toEqual([e.id, 700, false]);
  expect(JSON.parse(mem.get('kut-account')!).token).toBe(`${e.id}.${anahtar}`);
  expect(mem.get('kut-account-eski')).toContain(misafir);
});

it('bitiş tamam ama profil inmedi: yeniden denenir, hesap değişmiş görünmez', async () => {
  await ac();
  const e = await eski();
  const { A, P } = await sayfa();
  const misafir = A.accountId();
  A.tasiKodu(e.code);
  kesik = { 'GET /v1/profile': 'gitmez' };
  expect(await A.tasiBitir()).toMatchObject({ ok: false, status: 0 });
  expect([A.accountId(), A.tasiYarim(), JSON.parse(mem.get('kut-account')!).id]).toEqual([misafir, true, misafir]);
  kesik = {};
  expect(await A.tasiBitir()).toEqual({ ok: true });
  expect([A.accountId(), P.profile().xp]).toEqual([e.id, 700]);
});

it('depo yazmıyorsa sunucuya gidilmez, eski sayfada hesap çalışmayı sürdürür', async () => {
  await ac();
  const e = await eski();
  let { A } = await sayfa(new Map(), (a) => {
    a.hesapBeklesin(new Promise(() => {}));
    a.tasiKodu(e.code);
  });
  depoYok = true;
  istek = [];
  expect(await A.tasiBitir()).toMatchObject({ ok: false, reason: 'depo' });
  expect(istek).toEqual([]);
  depoYok = false;
  ({ A } = await sayfa(e.depo));
  expect([A.tasindiMi(), A.syncState(), A.accountId()]).toEqual([false, 'synced', e.id]);
});

it('geçersiz ve bozuk kod: hesap değişmez, kod unutulur', async () => {
  await ac();
  const { A } = await sayfa();
  const id = A.accountId();
  A.tasiKodu('bozuk');
  expect(A.tasiBekliyor()).toBe(false);
  expect(await A.tasiBitir()).toMatchObject({ ok: false, reason: 'bitti' });
  const kod = `${id}.${'A'.repeat(40)}`;
  A.tasiKodu(kod);
  expect(await A.tasiBilgi()).toMatchObject({ ok: false, status: 410, reason: 'bitti' });
  expect(A.tasiBekliyor()).toBe(false);
  A.tasiKodu(kod);
  expect(await A.tasiBitir()).toMatchObject({ ok: false, status: 410, reason: 'bitti' });
  expect([A.tasiBekliyor(), A.accountId(), JSON.parse(mem.get('kut-account')!).id]).toEqual([false, id, id]);
  A.tasiKodu(kod);
  A.tasiVazgec();
  expect([A.tasiBekliyor(), ses.size]).toEqual([false, 0]);
});

it('kod ancak son ilerleme ve bekleyen video sunucuya ulaşınca alınır', async () => {
  await ac();
  const { A, P, M } = await sayfa();
  P.profile().xp = 700;
  P.saveProfile();
  kesik = { 'PUT /v1/profile': 'gitmez' };
  expect(await A.tasiBasla()).toMatchObject({ ok: false, reason: 'gonderilemedi' });
  kesik = { 'POST /v1/parca/video': 'gitmez' };
  await M.videoIzlendi();
  expect(M.videoBekliyor()).toBe(true);
  expect(await A.tasiBasla()).toMatchObject({ ok: false, reason: 'gonderilemedi' });
  expect(yollar()).not.toContain('POST /v1/tasi/bas');
  kesik = {};
  expect(await A.tasiBasla()).toMatchObject({ ok: true, validMs: expect.any(Number) });
  expect([M.videoBekliyor(), M.videoGunu()?.say]).toEqual([false, 1]);
});

it('hesapBeklesin: söz bitmeden hesap açılmaz, bitince (reddedilse de) açılır; hesap varken beklenmez', async () => {
  await ac();
  let birak = () => {};
  const { A } = await sayfa(new Map(), (a) => a.hesapBeklesin(new Promise((_, ret) => (birak = () => ret(new Error('x'))))));
  await A.surumYetenek();
  expect([A.accountId(), yollar()]).toEqual([null, ['GET /v1/surum']]);
  birak();
  await vi.waitFor(() => expect(A.syncState()).toBe('synced'), WAIT);
  const { A: B } = await sayfa(new Map(mem), (a) => a.hesapBeklesin(new Promise(() => {})));
  await vi.waitFor(() => expect(B.syncState()).toBe('synced'), WAIT);
  expect(B.accountId()).toBe(A.accountId());
});
