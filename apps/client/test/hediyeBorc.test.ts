import { beforeEach, expect, it, vi } from 'vitest';
import { giftCharge, memoryAccounts, parseToken, routeAccountApi } from '@kut/core';

// Kopan bağlantıda ödenmeyen hediye: borç sonraki profil okumasında bir kez düşer (sunucunun çekirdeğine karşı, bellekte).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });
const WAIT = { timeout: 15_000 };

let accounts = memoryAccounts();
/** Bu kadar profil yazması sunucuda işlenir ama yanıtı kaybolur. */
let loseAck = 0;
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  const auth = (init.headers as Record<string, string>).authorization ?? null;
  const r = (await routeAccountApi(init.method!, u.pathname, auth, init.body ? JSON.parse(init.body as string) : null, (id) => accounts.store(id))) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  if (init.method === 'PUT' && loseAck > 0) {
    loseAck--;
    throw new Error('yanıt kayboldu');
  }
  return { status: r.status, json: async () => JSON.parse(JSON.stringify(r.body)) };
};

async function open() {
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  const H = await import('../src/net/hediye');
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toMatch(/synced|offline/), WAIT);
  const id = parseToken(`Bearer ${JSON.parse(mem.get('kut-account')!).token}`)!.id;
  return { A, P, H, id, rec: () => accounts.map.get(id)! };
}
type Dev = Awaited<ReturnType<typeof open>>;
async function saveKp(d: Dev, kp: number) {
  d.P.profile().kp = kp;
  d.P.saveProfile();
  await (await import('../src/posta')).flushProfile();
  expect(d.rec().profile).toMatchObject({ kp });
}
const charge = (d: Dev, key: string, kp: number) => giftCharge(accounts.store(d.id), key, kp, Date.now());

beforeEach(() => {
  mem.clear();
  accounts = memoryAccounts();
  loseAck = 0;
});

it('giftPaid ulaşmadı: sonraki girişte borç düşer, sunucuda kapanır; yine girince bir daha düşmez', async () => {
  let d = await open();
  await saveKp(d, 1000);
  expect(await charge(d, 'h1', 150)).toBe('ok');
  expect(d.P.profile().kp).toBe(1000);

  d = await open();
  await vi.waitFor(() => expect(d.rec().giftDebits).toBeUndefined(), WAIT);
  expect(d.P.profile().kp).toBe(850);
  expect(d.rec().profile).toMatchObject({ kp: 850, giftsDone: ['h1'] });

  d = await open();
  await d.A.refreshAccount();
  expect(d.P.profile().kp).toBe(850);
});

it('giftPaid ile düşülen borç, profil yazılmadan yeniden okununca ikinci kez düşmez', async () => {
  const d = await open();
  await saveKp(d, 1000);
  await charge(d, 'h1', 150);
  expect(d.H.payGift(150, 'h1')).toBe(true);
  await d.A.refreshAccount(); // borç sunucuda hâlâ açıkken okunur
  expect(d.P.profile().kp).toBe(850);
  await vi.waitFor(() => expect(d.rec().giftDebits).toBeUndefined(), WAIT);
  expect(d.rec().profile).toMatchObject({ kp: 850 });
});

it('yazma yanıtı kaybolursa ya da başka cihaz daha yeni yazmışsa da borç bir kez düşer', async () => {
  let d = await open();
  await saveKp(d, 1000);
  await charge(d, 'h1', 150);
  loseAck = 1;
  await d.A.refreshAccount();
  d = await open();
  await vi.waitFor(() => expect(d.A.syncState()).toBe('synced'), WAIT);
  expect(d.P.profile().kp).toBe(850);

  // ödeme cihazda işlendi, ama başka cihaz araya girip profili yazdı (409): buluttaki alınır, borç ona işlenir
  await charge(d, 'h2', 50);
  accounts.map.set(d.id, { ...d.rec(), rev: d.rec().rev + 1, profile: { ...(d.rec().profile as object), kp: 700 } });
  d.H.payGift(50, 'h2');
  await (await import('../src/posta')).flushProfile();
  await vi.waitFor(() => expect(d.rec().giftDebits).toBeUndefined(), WAIT);
  expect(d.P.profile().kp).toBe(650);
  expect(d.rec().profile).toMatchObject({ kp: 650 });
});

it('KP eksiye inmez; bozuk ya da eksik alan yok sayılır', async () => {
  const d = await open();
  d.P.profile().kp = 100;
  for (const raw of [undefined, null, 'x', [null, {}, { key: 'a' }, { key: 5, kp: 5 }, { key: 'b', kp: NaN }]]) d.H.payGiftDebits(raw);
  expect(d.P.profile().kp).toBe(100);
  expect(d.P.profile().giftsDone).toBeUndefined();
  d.H.payGiftDebits([{ key: 'a', kp: 4000 }]);
  expect(d.P.profile().kp).toBe(0);
});

it('50’den çok açık borç: sığmayan sonraki okumaya kalır, hiçbiri iki kez düşmez', async () => {
  const d = await open();
  d.P.profile().kp = 1000;
  d.P.profile().giftsDone = ['k0', ...Array.from({ length: 49 }, (_, i) => `eski${i}`)]; // k0 ödendi, sunucuda açık
  let debts = Array.from({ length: 70 }, (_, i) => ({ key: `k${i}`, kp: 1 }));
  d.H.payGiftDebits(debts);
  expect(d.P.profile().kp).toBe(951);
  d.H.payGiftDebits(debts); // profil henüz yazılmadı
  expect(d.P.profile().kp).toBe(951);
  debts = debts.filter((x) => !d.P.profile().giftsDone!.includes(x.key)); // sunucu yazılan anahtarları kapattı
  expect(debts).toHaveLength(20);
  d.H.payGiftDebits(debts);
  expect(d.P.profile().kp).toBe(931);
});
