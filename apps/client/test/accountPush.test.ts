import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Bulut yedeği: yükleme sürerken yapılan değişiklik "gönderildi" sayılmaz; tek yükleme, fazladan yazma yok.

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };

interface Put {
  body: { profile: { xp: number }; baseRev: number };
  reply(status: number, body?: object): void;
  fail(): void;
}
let puts: Put[] = [];
let cloud = { rev: 3, profile: { xp: 1 } };
g.fetch = (_url: string, init: { method: string; body?: string }) =>
  new Promise((res, rej) => {
    const reply = (status: number, body: object = {}) => res({ status, json: async () => body });
    if (init.method === 'GET') reply(200, { ...cloud, tester: false });
    else puts.push({ body: JSON.parse(init.body!), reply, fail: () => rej(new Error('ağ yok')) });
  });

async function open() {
  mem.set('kut-account', JSON.stringify({ id: 'ka', token: 'ka.x', rev: 3, dirty: false }));
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  P.profile().xp = 1;
  A.initAccount();
  await vi.advanceTimersByTimeAsync(10);
  expect([A.syncState(), puts.length]).toEqual(['synced', 0]);
  const edit = (xp: number) => {
    P.profile().xp = xp;
    P.saveProfile();
  };
  return { A, P, edit };
}
const go = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const dirty = () => (JSON.parse(mem.get('kut-account')!) as { dirty: boolean }).dirty;

beforeEach(() => {
  vi.useFakeTimers();
  mem.clear();
  puts = [];
  cloud = { rev: 3, profile: { xp: 1 } };
});
afterEach(() => void vi.useRealTimers());

it('yükleme sırasında değişiklik: olağan gecikmeyle bir kez daha gönderilir', async () => {
  const { A, edit } = await open();
  edit(10);
  await go(4000);
  expect(puts).toHaveLength(1);
  edit(20);
  puts[0].reply(200, { rev: 4 });
  await go(10);
  expect([A.syncState(), dirty()]).toEqual(['pending', true]);
  await go(4000);
  expect(puts).toHaveLength(2);
  expect(puts[1].body).toMatchObject({ profile: { xp: 20 }, baseRev: 4 });
  puts[1].reply(200, { rev: 5 });
  await go(300_000);
  expect([A.syncState(), dirty(), puts.length]).toEqual(['synced', false, 2]);
});

it('yavaş yükleme: ikincisi üstüne binmez, biri bitince yeni sürümle gider', async () => {
  const { A, edit } = await open();
  edit(10);
  await go(4000);
  edit(20);
  await go(6000); // olağan gecikme doldu, ilk yükleme hâlâ sürüyor
  expect(puts).toHaveLength(1);
  puts[0].reply(200, { rev: 4 });
  await go(10);
  expect(puts).toHaveLength(2);
  expect(puts[1].body).toMatchObject({ profile: { xp: 20 }, baseRev: 4 });
  puts[1].reply(200, { rev: 5 });
  await go(300_000);
  expect([A.syncState(), puts.length]).toEqual(['synced', 2]);
});

it('değişiklik yoksa (içerik aynı kaydedildi) fazladan yazma yok', async () => {
  const { A, P, edit } = await open();
  edit(10);
  await go(4000);
  P.saveProfile();
  puts[0].reply(200, { rev: 4 });
  await go(300_000);
  expect([A.syncState(), dirty(), puts.length]).toEqual(['synced', false, 1]);
});

it('çevrimdışı: 30 sn sonra en son hâl gönderilir', async () => {
  const { A, edit } = await open();
  edit(10);
  await go(4000);
  edit(20);
  await go(5000);
  puts[0].fail();
  await go(10);
  expect([A.syncState(), dirty(), puts.length]).toEqual(['offline', true, 1]);
  await go(29_000);
  expect(puts).toHaveLength(1);
  await go(1500);
  expect(puts).toHaveLength(2);
  expect(puts[1].body).toMatchObject({ profile: { xp: 20 }, baseRev: 3 });
});

it('sunucu hatası (500): yükleme sırasındaki değişiklik unutulmaz', async () => {
  const { A, edit } = await open();
  edit(10);
  await go(4000);
  edit(20);
  await go(5000);
  puts[0].reply(500);
  await go(10);
  expect([A.syncState(), dirty(), puts.length]).toEqual(['offline', true, 1]);
  await go(31_000);
  expect(puts).toHaveLength(2);
  expect(puts[1].body.profile.xp).toBe(20);
});

it('409: eskisi gibi buluttaki alınır, yeniden yazılmaz', async () => {
  const { A, P, edit } = await open();
  edit(10);
  await go(4000);
  edit(20);
  puts[0].reply(409, { rev: 9, profile: { xp: 500 } });
  await go(300_000);
  expect([A.syncState(), dirty(), P.profile().xp, puts.length]).toEqual(['synced', false, 500, 1]);
  edit(600);
  await go(4000);
  expect(puts[1].body).toMatchObject({ profile: { xp: 600 }, baseRev: 9 });
});
