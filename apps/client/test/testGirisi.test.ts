import { expect, it, vi } from 'vitest';
import { memoryAccounts, routeAccountApi } from '@kut/core';

// TEST ARAÇLARI şifresi yalnız sunucuda doğrulanır: istemcinin yanıtlara göre söyledikleri (ağ yok).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });

const accounts = memoryAccounts();
let rooms: { status: number; body: unknown } | null = null;
const sent: unknown[] = [];
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  const body = init.body ? JSON.parse(init.body as string) : null;
  let r;
  if (u.pathname === '/v1/rooms') {
    sent.push(body);
    if (!rooms) throw new Error('ağ yok');
    r = rooms;
  } else r = (await routeAccountApi(init.method!, u.pathname, (init.headers as Record<string, string>).authorization ?? null, body, (id) => accounts.store(id))) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  return { status: r.status, json: async () => JSON.parse(JSON.stringify(r.body)) };
};

it('doğru, yanlış, çok deneme ve bağlantı yok ayrı ayrı bildirilir; eski sunucunun yanıtı da anlaşılır', async () => {
  const A = await import('../src/account');
  const { testerPassOk } = await import('@kut/core');
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });

  rooms = { status: 200, body: { rooms: [] } };
  expect(await A.checkTesterPass('deneme')).toEqual({ ok: true });
  expect(sent).toEqual([{ pass: 'deneme' }]);
  expect(await testerPassOk('deneme')).toBe(true);

  rooms = { status: 403, body: { error: 'Şifre yanlış.', reason: 'sifre' } };
  expect(await A.checkTesterPass('x')).toEqual({ ok: false, reason: 'sifre', message: 'Şifre yanlış.' });
  expect(await testerPassOk('x')).toBe(false);
  rooms = { status: 403, body: { error: 'Yetki yok.' } }; // eski sunucu
  expect(await A.checkTesterPass('x')).toMatchObject({ ok: false, reason: 'sifre' });

  rooms = { status: 429, body: { error: 'Çok fazla yanlış deneme — biraz sonra tekrar dene.' } };
  expect(await A.checkTesterPass('x')).toEqual({ ok: false, reason: 'sinir', message: 'Çok fazla yanlış deneme — biraz sonra tekrar dene.' });
  rooms = null;
  expect(await A.checkTesterPass('x')).toEqual({ ok: false, reason: 'baglanti', message: 'Sunucuya ulaşılamadı.' });
  expect(await testerPassOk('x')).toBe(false);
});
