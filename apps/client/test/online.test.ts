import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// "Bağlı mı" bilgisi: kanıt isteklerden, kısa dalgalanmada değişmez, kullanılmıyorsa ek istek yok.

vi.setConfig({ testTimeout: 30_000 });
const g = globalThis as unknown as Record<string, unknown>;
const events = new Map<string, () => void>();
let nav = { onLine: true };
let doc = { visibilityState: 'visible', addEventListener: () => {} };

async function load() {
  vi.resetModules();
  events.clear();
  return import('../src/net/online');
}
beforeEach(() => {
  vi.useFakeTimers();
  nav = { onLine: true };
  doc = { visibilityState: 'visible', addEventListener: () => {} };
  g.window = { addEventListener: (k: string, f: () => void) => void events.set(k, f) };
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  g.document = doc;
});
afterEach(() => {
  vi.useRealTimers();
  delete g.window;
});

it('ulaşılamayınca 3 sn sonra kopuk, yanıt gelince 1 sn sonra bağlı; her değişim bir kez bildirilir', async () => {
  const O = await load();
  const seen: boolean[] = [];
  const stop = O.onOfflineChange((v) => seen.push(v));
  O.reportNet(false);
  vi.advanceTimersByTime(2000);
  O.reportNet(false); // ikinci hata süreyi uzatmaz
  expect(O.isOffline()).toBe(false);
  vi.advanceTimersByTime(1000);
  expect(O.isOffline()).toBe(true);
  O.reportNet(true);
  expect(O.isOffline()).toBe(true);
  vi.advanceTimersByTime(1000);
  expect(O.isOffline()).toBe(false);
  expect(seen).toEqual([true, false]);
  stop();
  O.reportNet(false);
  vi.advanceTimersByTime(3000);
  expect(seen).toHaveLength(2);
});

it('dalgalanma: ard arda kopup gelince durum hiç değişmez (iki yönde de)', async () => {
  const O = await load();
  const seen: boolean[] = [];
  O.onOfflineChange((v) => seen.push(v));
  for (let i = 0; i < 10; i++) {
    O.reportNet(false);
    vi.advanceTimersByTime(2500);
    O.reportNet(true);
    vi.advanceTimersByTime(300);
  }
  expect(seen).toEqual([]);
  O.reportNet(false);
  vi.advanceTimersByTime(3000);
  for (let i = 0; i < 10; i++) {
    O.reportNet(true);
    vi.advanceTimersByTime(500);
    O.reportNet(false);
    vi.advanceTimersByTime(500);
  }
  expect(seen).toEqual([true]);
});

it('cihazın bilgisi ipucu: açılışta kopuk sayılır, sunucu yanıtlarsa bağlıdır; "ağ geldi" tek başına yetmez', async () => {
  nav.onLine = false;
  let O = await load();
  expect(O.isOffline()).toBe(true);
  const probe = vi.fn();
  O.bindProbe(probe);
  events.get('online')!();
  expect(probe).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(5000);
  expect(O.isOffline()).toBe(true);
  O.reportNet(true);
  vi.advanceTimersByTime(1000);
  expect(O.isOffline()).toBe(false);

  nav.onLine = true;
  O = await load();
  expect(O.isOffline()).toBe(false);
  events.get('offline')!();
  vi.advanceTimersByTime(1000);
  events.get('online')!(); // kısa kopma
  vi.advanceTimersByTime(10_000);
  expect(O.isOffline()).toBe(false);
  events.get('offline')!();
  vi.advanceTimersByTime(3000);
  expect(O.isOffline()).toBe(true);
});

it('yoklama: kullanılmıyorsa hiç; kullanılıyorsa yalnız kopukken, son denemeden bir dakika sonra', async () => {
  const O = await load();
  const probe = vi.fn(() => O.reportNet(false));
  O.bindProbe(probe);
  O.reportNet(false);
  vi.advanceTimersByTime(600_000);
  events.get('online')!();
  expect(probe).not.toHaveBeenCalled();
  expect(O.isOffline()).toBe(true); // ilk kullanım
  vi.advanceTimersByTime(50_000);
  O.reportNet(false); // olağan istek denedi: yoklama ertelenir
  vi.advanceTimersByTime(59_000);
  expect(probe).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000 + 120_000);
  expect(probe).toHaveBeenCalledTimes(3);
  O.reportNet(true);
  vi.advanceTimersByTime(600_000);
  expect(probe).toHaveBeenCalledTimes(3);
});

it('arka plandaki uygulamada kesilen istek kopma sayılmaz', async () => {
  const O = await load();
  doc.visibilityState = 'hidden';
  O.reportNet(false);
  vi.advanceTimersByTime(10_000);
  expect(O.isOffline()).toBe(false);
});

it('account.ts: istekler kaynağı besler; kullanılmıyorken istekler aynı', async () => {
  const mem = new Map<string, string>();
  g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
  mem.set('kut-account', JSON.stringify({ id: 'ka', token: 'ka.x', rev: 3, dirty: false }));
  let down = true;
  let status = 200;
  let calls = 0;
  g.fetch = async () => {
    calls++;
    if (down) throw new Error('ağ yok');
    return { status, json: async () => ({ rev: 3, profile: {}, tester: false }) };
  };
  const O = await load();
  const A = await import('../src/account');
  A.initAccount();
  await vi.advanceTimersByTimeAsync(59_000);
  expect(calls).toBe(1); // bugünkü tek deneme
  await vi.advanceTimersByTimeAsync(2000);
  expect(calls).toBe(2); // bugünkü 60 sn tekrarı
  expect(O.isOffline()).toBe(true);
  down = false;
  status = 503; // sunucu hatası: bağlı da kopuk da saymaz
  await A.refreshAccount();
  await vi.advanceTimersByTimeAsync(2000);
  expect(O.isOffline()).toBe(true);
  status = 200;
  await A.refreshAccount();
  await vi.advanceTimersByTimeAsync(1000);
  expect(O.isOffline()).toBe(false);
});
