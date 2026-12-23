import { beforeEach, expect, it, vi } from 'vitest';

// Hazır mesajların istemci durumu: kapalı sunucu, anlık gelen, tekrar, okundu (sahte sunucu; ekran yok).
const h = vi.hoisted(() => ({ caps: ['hazirmesaj'], calls: [] as string[], list: [] as object[], yeni: {} as Record<string, number> }));
vi.mock('../src/account', () => ({
  accountApi: async (m: string, p: string) => {
    h.calls.push(`${m} ${p}`);
    if (p === '/v1/surum') return { status: 200, body: { protokol: h.caps } };
    if (m === 'GET') return { status: 200, body: { kapali: false, list: [...h.list], yeni: { ...h.yeni } } };
    return { status: 200, body: { ok: true, at: 50 } };
  },
}));

beforeEach(() => {
  vi.resetModules();
  Object.assign(h, { caps: ['hazirmesaj'], calls: [], list: [], yeni: {} });
});

it('sunucuda kapalıysa mesaj ucu hiç çağrılmaz ve durum null kalır', async () => {
  h.caps = [];
  const H = await import('../src/net/hazirmesaj');
  await H.hazirYenile();
  await H.hazirYenile();
  expect(h.calls).toEqual(['GET /v1/surum']);
  expect(H.hazirMesajlar()).toBeNull();
});

it('gelen mesaj bir kez eklenir ve sayılır; okununca sayı düşer', async () => {
  const H = await import('../src/net/hazirmesaj');
  await H.hazirYenile();
  const n = { ref: 'r1', m: 'mac', at: 10 };
  H.hazirGeldi(n);
  H.hazirGeldi(n);
  H.hazirGeldi({ ref: 'r2', m: 'tamam', at: 11 });
  expect([H.hazirYeni('r1'), H.hazirYeni('r2'), H.hazirYeni()]).toEqual([1, 1, 2]);
  await H.hazirOkundu('r1');
  expect([H.hazirYeni('r1'), H.hazirYeni()]).toEqual([0, 1]);
  expect(h.calls.at(-1)).toBe('POST /v1/mesaj/okundu');
});

it('gönderilen konuşmada bir kez görünür; tanınmayan mesaj çizilmez', async () => {
  h.list = [{ ref: 'r1', m: 'gelecekten', at: 1 }];
  const H = await import('../src/net/hazirmesaj');
  await H.hazirYenile();
  await H.hazirGonder('r1', 'mac', 'anahtar-1');
  await H.hazirGonder('r1', 'mac', 'anahtar-1');
  expect(H.konusma('r1')).toEqual([{ ref: 'r1', m: 'mac', at: 50, ben: true }]);
});
