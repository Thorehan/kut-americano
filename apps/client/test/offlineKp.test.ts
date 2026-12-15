import { beforeEach, expect, it, vi } from 'vitest';
import { generalFor, memoryAccounts, memoryGeneral, parseToken, postaDrop, postaTake, postaVersion, ownerPosta, ownerPostaOpOf, routeAccountApi, trDayNum } from '@kut/core';

// K36 internetsiz bot oyunu ödülü, istemci: birikim, gönderim, onay (sunucunun çekirdeğine karşı, bellekte).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });

let accounts = memoryAccounts();
let general = memoryGeneral();
let calls: string[] = [];
let puts: Record<string, unknown>[] = [];
let net: { down?: boolean; lose?: string; old?: boolean } = {};
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  if (net.down) throw new Error('ağ yok');
  const m = init.method!;
  calls.push(`${m} ${u.pathname}`);
  const body = init.body ? JSON.parse(init.body as string) : null;
  if (m === 'PUT') {
    puts.push(body);
    if (net.old) delete body.offlineKp;
  }
  const auth = (init.headers as Record<string, string>).authorization ?? null;
  const t = parseToken(auth);
  const op = ownerPostaOpOf(m, u.pathname);
  const v = net.old || m !== 'GET' || u.pathname !== '/v1/profile' ? null : postaVersion(u.searchParams.get('posta'));
  let r = net.old
    ? null
    : u.pathname === '/v1/posta/sil'
      ? await postaDrop(accounts.store(t!.id), t!.secret, body, { generals: async () => (await general.list()).list })
    : u.pathname === '/v1/posta/al'
      ? await postaTake(accounts.store(t!.id), t!.secret, body, { general: general.find })
      : op
        ? await ownerPosta(accounts.store(t!.id), t!.id, t!.secret, [t!.id], op, body, general)
        : null;
  if (u.pathname === '/v1/referral/ack') {
    const rec = accounts.map.get(t!.id)!;
    accounts.map.set(t!.id, { ...rec, referral: { ...rec.referral!, grants: rec.referral!.grants!.filter((x) => !body.ids.includes(x.id)) } });
    r = { status: 200, body: { ok: true } };
  }
  r ??= (await routeAccountApi(m, u.pathname, auth, v !== null ? { posta: 1 } : body, (id) => accounts.store(id))) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  if (v !== null && r.status === 200) r.body = { ...(r.body as object), ...generalFor(await general.list(), v, Date.now()) };
  if (net.lose === u.pathname) throw new Error('yanıt kayboldu');
  if (net.old && m === 'PUT') delete (r.body as Record<string, unknown>).offlineKp;
  return { status: r.status, json: async () => JSON.parse(JSON.stringify(r!.body)) };
};

async function device(store?: Map<string, string>, screen = true) {
  mem.clear();
  for (const [k, v] of store ?? []) mem.set(k, v);
  vi.resetModules();
  const A = await import('../src/account');
  const M = await import('../src/posta');
  const P = await import('../src/profile');
  const K = await import('../src/offlineKp');
  const O = await import('../src/net/online');
  if (screen) M.enablePosta();
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toMatch(/synced|offline/));
  if (A.syncState() === 'synced') await A.refreshAccount();
  return { A, M, P, K, O };
}
const synced = (A: { syncState(): string }) => vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
beforeEach(() => {
  accounts = memoryAccounts();
  general = memoryGeneral();
  calls = [];
  puts = [];
  net = {};
});

type Dev = Awaited<ReturnType<typeof device>>;
/** Bağlantıyı keser / getirir ve kaynağın bunu görmesini bekler. */
async function link(d: Dev, up: boolean) {
  net.down = !up;
  d.O.isOffline();
  d.O.reportNet(up);
  await vi.waitFor(() => expect(d.O.isOffline()).toBe(!up), { timeout: 6000 });
}
const boxKp = (d: Dev) => d.M.postaList().filter((x) => x.kind === 'internetsiz').map((x) => x.kp);
const day = () => trDayNum(Date.now());

it('bağlıyken tutar aynen döner, kayıt ve ek alan yok', async () => {
  const d = await device();
  expect(d.K.botKp(50)).toEqual({ now: 50, later: 0 });
  expect(d.K.pendingOfflineKp()).toBe(0);
  expect(mem.has('kut-offline-kp')).toBe(false);
  d.P.saveProfile();
  await d.A.refreshAccount();
  await synced(d.A);
  expect(puts.length).toBeGreaterThan(0);
  expect(puts.every((b) => !('offlineKp' in b))).toBe(true);
});

it('kopukken birikir, bağlanınca kutuya bir kez düşer; AL ile KP gelir; yanıt kaybı iki kez yazmaz', async () => {
  const d = await device();
  const kp0 = d.P.profile().kp;
  await link(d, false);
  expect(d.K.botKp(50)).toEqual({ now: 0, later: 50 });
  expect(d.K.botKp(300)).toEqual({ now: 0, later: 250 }); // günlük sınır
  expect(d.K.botKp(25)).toEqual({ now: 0, later: 0 });
  expect(d.K.pendingOfflineKp()).toBe(300);
  expect(d.P.profile().kp).toBe(kp0);

  await link(d, true);
  net.lose = '/v1/profile'; // sunucu işledi, yanıt gelmedi
  d.P.saveProfile();
  await vi.waitFor(() => expect(puts.some((b) => 'offlineKp' in b)).toBe(true), { timeout: 8000 });
  expect(d.K.pendingOfflineKp()).toBe(300);
  net.lose = undefined;
  await d.A.refreshAccount();
  await vi.waitFor(() => expect(d.K.pendingOfflineKp()).toBe(0), { timeout: 8000 });
  await d.A.refreshAccount();
  await vi.waitFor(() => expect(boxKp(d)).toEqual([300]));
  const row = d.M.postaList().find((x) => x.kind === 'internetsiz')!;
  expect(await d.M.takeMail(row.id)).toMatchObject({ ok: true, kp: 300 });
  expect(d.P.profile().kp).toBe(kp0 + 300);
  d.P.saveProfile();
  await d.A.refreshAccount();
  await synced(d.A);
  expect(boxKp(d)).toEqual([300]);
  expect(d.P.profile().kp).toBe(kp0 + 300);
});

it('eski sunucu: kayıt cihazda kalır, sürekli istek yok; sunucu yenilenince kutuya düşer', async () => {
  const d = await device();
  await link(d, false);
  d.K.botKp(80);
  net.old = true;
  await link(d, true);
  await d.A.refreshAccount();
  await synced(d.A);
  expect(d.K.pendingOfflineKp()).toBe(80);
  const n = puts.length;
  await new Promise((r) => setTimeout(r, 4000));
  expect(puts.length).toBe(n);
  net.old = false;
  await d.A.refreshAccount();
  await vi.waitFor(() => expect(boxKp(d)).toEqual([80]), { timeout: 8000 });
  expect(d.K.pendingOfflineKp()).toBe(0);
});

it('iki cihaz: araya yazma (409) ödülü düşürmez, gün toplamları toplanmaz', async () => {
  const a = await device();
  a.P.saveProfile();
  await a.A.refreshAccount();
  await synced(a.A);
  const start = new Map(mem);
  const id = a.A.accountId()!;
  await link(a, false);
  a.K.botKp(100);
  // öbür cihaz bulutta ileri gider ve aynı gün 60 yazmıştır
  const rec = accounts.map.get(id)!;
  accounts.map.set(id, { ...rec, rev: rec.rev + 1, offline: [{ d: day(), kp: 60 }] });
  await link(a, true);
  a.P.saveProfile();
  await vi.waitFor(() => expect(boxKp(a)).toEqual([40]), { timeout: 15_000 });
  expect(a.K.pendingOfflineKp()).toBe(0);

  const b = await device(start);
  await vi.waitFor(() => expect(boxKp(b)).toEqual([40]));
  await link(b, false);
  expect(b.K.botKp(90).later).toBe(90);
  await link(b, true);
  await b.A.refreshAccount();
  await vi.waitFor(() => expect(b.K.pendingOfflineKp()).toBe(0), { timeout: 8000 });
  expect(accounts.map.get(id)!.offline).toEqual([{ d: day(), kp: 100 }]);
});

it('onay: biten gün silinir, gönderim sürerken kazanç eklendiyse silinmez; başka hesaba geçmez', async () => {
  const d = await device();
  await link(d, false);
  const y = Date.now() - 86_400_000;
  d.K.botKp(100, y);
  const sent = d.K.offlineDays();
  d.K.botKp(20, y);
  const ok = (kp: number) => ({ days: [{ d: day() - 1, kp }], done: [day() - 1], added: kp });
  expect(d.K.applyOfflineReply(ok(100), sent)).toBe(true);
  expect(d.K.pendingOfflineKp()).toBe(20);
  d.K.applyOfflineReply(ok(120), d.K.offlineDays());
  expect(d.K.offlineDays()).toBeUndefined();

  d.K.botKp(70);
  d.K.bindOfflineKp(() => 'baska');
  expect(d.K.pendingOfflineKp()).toBe(0);
  expect(d.K.offlineDays()).toBeUndefined();
});
