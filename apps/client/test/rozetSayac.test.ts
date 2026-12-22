import { expect, it, vi } from 'vitest';
import { memoryAccounts, routeAccountApi } from '@kut/core';

// Sunucunun rozet sayıları istemcide: yeni sunucu gönderir, eski sunucu göndermez (son bilinen kalır, ilk açılışta 0).
const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });

const accounts = memoryAccounts();
let old = false;
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  const body = init.body ? JSON.parse(init.body as string) : null;
  const r = (await routeAccountApi(init.method!, u.pathname, (init.headers as Record<string, string>).authorization ?? null, body, (id) => accounts.store(id))) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  const out = JSON.parse(JSON.stringify(r.body));
  if (old) delete out.counts;
  return { status: r.status, json: async () => out };
};

it('sayılar profil yanıtından okunur, değişince haber verilir; eski sunucuda son bilinen kalır', async () => {
  old = true;
  const A = await import('../src/account');
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
  expect(A.accountCounts()).toEqual({ friendGames: 0, invites: 0, gifts: 0 });
  let calls = 0;
  A.onAccountCounts(() => calls++);
  old = false;
  const id = A.accountId()!;
  accounts.map.set(id, { ...accounts.map.get(id)!, counts: { friendGames: 3, gifts: 12 }, referral: { online: 0, paid: [{ id: 'x', at: 1 }] } });
  await A.refreshAccount();
  expect(A.accountCounts()).toEqual({ friendGames: 3, invites: 1, gifts: 12 });
  expect(calls).toBe(1);
  await A.refreshAccount();
  expect(calls).toBe(1);
  old = true;
  await A.refreshAccount();
  expect(A.accountCounts()).toEqual({ friendGames: 3, invites: 1, gifts: 12 });
});
