import { expect, it, vi } from 'vitest';
import { memoryAccounts, onlineGameDone, routeAccountApi } from '@kut/core';

// Çift okey rozetim (account.ts ciftOkeyUntil): sunucudan gelir, internetsiz açılışta durur, başka hesaba geçmez.

vi.setConfig({ testTimeout: 30_000 });
const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
const accounts = memoryAccounts();
let down = false;
g.fetch = async (url: string, init: RequestInit) => {
  if (down) throw new Error('ağ yok');
  const u = new URL(url);
  const r = await routeAccountApi(init.method!, u.pathname, (init.headers as Record<string, string>).authorization ?? null, init.body ? JSON.parse(init.body as string) : null, (id) => accounts.store(id));
  return { status: r?.status ?? 404, json: async () => JSON.parse(JSON.stringify(r?.body ?? {})) };
};
async function open(wait = true) {
  vi.resetModules();
  const A = await import('../src/account');
  let n = 0;
  A.onCiftOkey(() => n++);
  A.initAccount();
  if (wait) await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
  return { A, heard: () => n };
}

it('sunucudan gelir, internetsizken son bilinen süre, süre bitince ve başka hesapta yok', async () => {
  let { A, heard } = await open();
  expect(A.ciftOkeyUntil()).toBeNull();
  expect(heard()).toBe(0);
  const id = A.accountId()!;
  await onlineGameDone(accounts.store(id), id, { peer: async () => null } as never, Date.now(), { hands: 5, place: 1, okeys: 1, cifts: 1 });

  ({ A, heard } = await open());
  await vi.waitFor(() => expect(A.ciftOkeyUntil()).toBe(accounts.map.get(id)!.ciftOkey), { timeout: 8000 });
  expect(heard()).toBe(1);

  down = true;
  ({ A } = await open(false));
  const until = A.ciftOkeyUntil()!;
  expect(until).toBe(accounts.map.get(id)!.ciftOkey);
  expect(A.ciftOkeyUntil(until)).toBeNull();

  const acc = JSON.parse(mem.get('kut-account')!);
  mem.set('kut-account', JSON.stringify({ ...acc, id: 'baskahesap0001' }));
  ({ A } = await open(false));
  expect(A.ciftOkeyUntil()).toBeNull();
});
