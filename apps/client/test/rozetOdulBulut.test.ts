import { expect, it, vi } from 'vitest';
import { memoryAccounts, routeAccountApi } from '@kut/core';

// Rozet ödülü iki cihazda: bekleyen ödül buluttan gelir, iki cihazda alınsa da KP bir kez eklenir, kaybolmaz.
// Bulut gerçek hesap işleyicisi (bellekte depo); her cihazın kendi yerel deposu var.

const cihaz = { A: new Map<string, string>(), B: new Map<string, string>() };
let cur = cihaz.A;
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => cur.get(k) ?? null, setItem: (k: string, v: string) => void cur.set(k, String(v)), removeItem: (k: string) => void cur.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 30_000 });
const accounts = memoryAccounts();
let down = false;
/** Bulutun "başka cihaz daha yeni yazmış" (409) yanıtı sayısı. */
let put409 = 0;
g.fetch = async (url: string, init: RequestInit) => {
  if (down) throw new Error('ağ yok');
  const u = new URL(url);
  const r = await routeAccountApi(init.method!, u.pathname, (init.headers as Record<string, string>).authorization ?? null, init.body ? JSON.parse(init.body as string) : null, (id) => accounts.store(id));
  if (r?.status === 409) put409++;
  return { status: r?.status ?? 404, json: async () => JSON.parse(JSON.stringify(r?.body ?? {})) };
};

/** Cihazda uygulamayı açar (modüller baştan) ve ilk eşitlemeyi bekler. */
async function ac(ad: 'A' | 'B') {
  cur = cihaz[ad];
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  const M = await import('../src/posta');
  A.initAccount();
  if (!down) await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
  return { A, P, M };
}
/** Bu cihazdaki değişikliği hemen buluta yazar (yazma 409 alırsa buluttaki alınır). */
const yaz = async ({ A, M }: { A: typeof import('../src/account'); M: typeof import('../src/posta') }) => {
  await M.flushProfile();
  await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
};
const bulut = () => {
  const [rec] = [...accounts.map.values()];
  return rec.profile as { kp: number; badgesDue?: string[]; badges: string[] };
};

it('A kazanır, B alır, A sonra açınca ödül bir daha alınamaz', async () => {
  let d = await ac('A');
  let { P } = d;
  const kp0 = P.profile().kp;
  P.award('closer_1'); // +100, bekler
  P.saveProfile();
  await yaz(d);
  expect(bulut().badgesDue).toEqual(['closer_1']);
  // B: aynı hesapla yeni cihaz (hesap anahtarı kopyalanır, profil buluttan gelir)
  cihaz.B.set('kut-account', JSON.stringify({ ...JSON.parse(cihaz.A.get('kut-account')!), rev: 0, dirty: false }));
  d = await ac('B');
  ({ P } = d);
  expect([P.profile().kp, P.badgesDue()]).toEqual([kp0, ['closer_1']]);
  expect(P.claimBadges(['closer_1'])?.kp).toBe(100);
  await yaz(d);
  expect([bulut().kp, bulut().badgesDue]).toEqual([kp0 + 100, []]);
  // A eski yerel kaydıyla açılır: buluttaki daha yeni, alınır
  d = await ac('A');
  ({ P } = d);
  expect([P.profile().kp, P.badgesDue(), P.claimBadges(['closer_1'])]).toEqual([kp0 + 100, [], null]);
});

it('iki cihaz aynı ödülü aynı anda alırsa KP bir kez eklenir', async () => {
  let d = await ac('A');
  let { P } = d;
  const kp0 = P.profile().kp;
  P.award('champion_1'); // +300
  P.saveProfile();
  await yaz(d);
  d = await ac('B');
  ({ P } = d);
  expect(P.badgesDue()).toContain('champion_1');
  // A internetsizken alır (yerelde +300, yazılamadı)
  down = true;
  const a = await ac('A');
  expect(a.P.claimBadges(['champion_1'])?.kp).toBe(300);
  a.P.saveProfile();
  await a.M.flushProfile();
  down = false;
  // B çevrimiçi alır ve yazar
  d = await ac('B');
  ({ P } = d);
  expect(P.claimBadges(['champion_1'])?.kp).toBe(300);
  await yaz(d);
  expect(bulut().kp).toBe(kp0 + 300);
  // A aynı oturumda internete döner: yazması eski sürüme dayanır → 409 → buluttaki alınır, ikinci +300 yok
  cur = cihaz.A;
  const putlar = put409;
  await yaz(a);
  expect(put409).toBe(putlar + 1);
  expect([a.P.profile().kp, bulut().kp, a.P.badgesDue()]).toEqual([kp0 + 300, kp0 + 300, []]);
});

it('öteki cihazın yazması bekleyen ödülü silmez', async () => {
  let d = await ac('A');
  let { P } = d;
  const kp0 = P.profile().kp;
  d = await ac('B');
  ({ P } = d); // B güncel
  // B internetsizken başka bir şey değiştirir (eski sürüme dayalı yazma bekler)
  down = true;
  const b = await ac('B');
  b.P.profile().avatar = 'x';
  b.P.saveProfile();
  await b.M.flushProfile();
  down = false;
  // A ödül kazanır ve yazar
  d = await ac('A');
  ({ P } = d);
  P.award('veteran_1'); // +300
  P.saveProfile();
  await yaz(d);
  // B aynı oturumda döner: yazması 409 alır → buluttaki alınır; bekleyen ödül orada, bir kez alınır
  cur = cihaz.B;
  const putlar = put409;
  await yaz(b);
  expect(put409).toBe(putlar + 1);
  expect(b.P.badgesDue()).toContain('veteran_1');
  expect(b.P.claimBadges(['veteran_1'])?.kp).toBe(300);
  await yaz(b);
  expect([bulut().kp, bulut().badgesDue?.includes('veteran_1')]).toEqual([b.P.profile().kp, false]);
  expect(b.P.profile().kp).toBeGreaterThanOrEqual(kp0 + 300);
});
