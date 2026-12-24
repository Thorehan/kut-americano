import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Yeni oyuncunun hesabı gizlilik bilgilendirmesinden sonra açılır; görülen sürüm hesaba bir kez bildirilir.

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };

let istek: string[] = [];
let ag = true;
/** Hesapta yazan sürüm; null: sunucuda özellik kapalı. */
let bulut: number | null = 0;
let govde: { v: number; once?: number }[] = [];
g.fetch = async (url: string, init: { method: string; body?: string }) => {
  if (!ag) throw new Error('ağ yok');
  const yol = new URL(url).pathname;
  istek.push(`${init.method} ${yol}`);
  const yanit = (status: number, body: object) => ({ status, json: async () => body });
  const alan = bulut === null ? {} : { gizlilik: { v: bulut } };
  if (yol === '/v1/account' && init.method === 'POST') return yanit(201, { id: 'ka', token: 'ka.x' });
  if (yol === '/v1/account') return yanit(200, { ok: true });
  if (yol === '/v1/auth/external') return yanit(200, { id: 'kb', token: 'kb.x' });
  if (yol === '/v1/gizlilik') {
    const b = JSON.parse(init.body!) as { v: number };
    govde.push(b);
    bulut = b.v;
    return yanit(200, { gizlilik: { v: bulut } });
  }
  if (yol === '/v1/profile') return yanit(200, init.method === 'PUT' ? { rev: 1, ...alan } : { rev: 1, profile: { xp: 5 }, ...alan });
  return yanit(404, {});
};
const go = (ms = 50) => vi.advanceTimersByTimeAsync(ms);

async function ac(o: { kapi?: boolean; hesap?: boolean } = {}) {
  if (o.hesap) mem.set('kut-account', JSON.stringify({ id: 'ka', token: 'ka.x', rev: 1, dirty: false }));
  vi.resetModules();
  const G = await import('../src/net/gizlilikKayit');
  const A = await import('../src/account');
  if (o.kapi !== false) G.hesapKapisi(() => !A.accountId() && G.gorulenGizlilik() < 1);
  A.initAccount();
  await go();
  return { A, G };
}
beforeEach(() => {
  vi.useFakeTimers();
  mem.clear();
  istek = [];
  govde = [];
  ag = true;
  bulut = 0;
});
afterEach(() => void vi.useRealTimers());

it('kapı kurulmadıysa hesap bugünkü gibi hemen açılır', async () => {
  bulut = null;
  const { A } = await ac({ kapi: false });
  expect(A.accountId()).toBe('ka');
  expect(istek).toEqual(['POST /v1/account', 'PUT /v1/profile']);
});

it('yeni oyuncu: düğmeden önce sunucuya hiçbir istek gitmez, sonra tek hesap açılır ve görülen sürüm yazılır', async () => {
  const { A, G } = await ac();
  const bekleyen = [A.accountApi('GET', '/v1/friends'), A.accountApi('GET', '/v1/surum')]; // açılışta soranlar da bekler
  await go(120_000);
  expect([istek, A.accountId(), mem.has('kut-account')]).toEqual([[], null, false]);
  G.gizlilikGorulduYaz(1);
  await go();
  await Promise.all(bekleyen);
  expect(A.accountId()).toBe('ka');
  expect(istek.filter((x) => x === 'POST /v1/account')).toHaveLength(1);
  expect(govde).toEqual([{ v: 1, once: expect.any(Number) }]);
  await go(120_000);
  expect(govde).toHaveLength(1);
});

it('düğmeden önce kapatıp açan yeniden bekler; bastıktan sonra açan beklemez', async () => {
  await ac();
  await ac();
  expect(istek).toEqual([]);
  mem.set('kut-gizlilik', '1');
  const { A } = await ac();
  expect(A.accountId()).toBe('ka');
});

it('internetsiz ilk açılış: düğme çalışır, bağlantı gelince hesap açılır ve ilk görülme anı gider', async () => {
  ag = false;
  const { A, G } = await ac();
  G.gizlilikGorulduYaz(1);
  await go(30_000);
  expect(A.accountId()).toBeNull();
  ag = true;
  await go(40_000);
  expect(A.accountId()).toBe('ka');
  expect(govde).toHaveLength(1);
  expect(govde[0].once).toBeGreaterThanOrEqual(30_000);
});

it('var olan hesap hiç beklemez; basınca bildirilir', async () => {
  const { A, G } = await ac({ hesap: true });
  expect(istek).toEqual(['GET /v1/profile']);
  expect(A.syncState()).toBe('synced');
  G.gizlilikGorulduYaz(1);
  await go();
  expect(govde).toHaveLength(1);
});

it('başka cihazda görülmüşse bu cihaz da öğrenir, yeniden bildirmez', async () => {
  bulut = 1;
  const { G } = await ac({ hesap: true });
  expect([G.gorulenGizlilik(), mem.get('kut-gizlilik'), govde.length]).toEqual([1, '1', 0]);
});

it('sunucuda özellik kapalıysa istek gitmez; sonra açılınca bildirilir', async () => {
  bulut = null;
  const { G } = await ac({ hesap: true });
  G.gizlilikGorulduYaz(1);
  await go();
  expect(istek).toEqual(['GET /v1/profile']);
  bulut = 0;
  await ac({ hesap: true });
  expect(govde).toHaveLength(1);
});

it('başka hesaba girişte görüldü bilgisi kalır ve o hesaba yazılır; hesap silinince unutulur', async () => {
  const { A, G } = await ac({ hesap: true });
  G.gizlilikGorulduYaz(1);
  await go();
  bulut = 0;
  const r = A.signInWith('google', { token: 't', nonce: 'n' });
  await go();
  expect((await r).ok).toBe(true);
  expect([A.accountId(), mem.get('kut-gizlilik'), govde.length]).toEqual(['kb', '1', 2]);
  const s = A.deleteAccount();
  await go();
  expect(await s).toBe(true);
  expect([G.gorulenGizlilik(), mem.has('kut-gizlilik'), mem.has('kut-gizlilik-an')]).toEqual([0, false, false]);
});
