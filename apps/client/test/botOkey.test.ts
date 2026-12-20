import { expect, it, vi } from 'vitest';
import { memoryAccounts, routeAccountApi } from '@kut/core';

// Botlarla oyunda okeyle bitiş KP'si yalnız test oyuncusu / yapımcı hesabında (account.ts botOkeyReward).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 30_000 });
const accounts = memoryAccounts();
let down = false;
g.fetch = async (url: string, init: RequestInit) => {
  if (down) throw new Error('ağ yok');
  const u = new URL(url);
  const r = await routeAccountApi(init.method!, u.pathname, (init.headers as Record<string, string>).authorization ?? null, init.body ? JSON.parse(init.body as string) : null, (id) => accounts.store(id));
  return { status: r?.status ?? 404, json: async () => JSON.parse(JSON.stringify(r?.body ?? {})) };
};
async function open() {
  vi.resetModules();
  const A = await import('../src/account');
  const P = await import('../src/profile');
  return { A, P };
}

it('sıradan hesapta yok; sunucu cevabı yerel işaretten üstün; internetsiz açılışta son bilinen işaret', async () => {
  let { A, P } = await open();
  P.profile().tester = true; // elle açılmış yerel işaret
  P.saveProfile();
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
  expect(A.botOkeyReward()).toBe(false);

  down = true;
  ({ A, P } = await open());
  expect(A.botOkeyReward()).toBe(false);
  P.profile().tester = true;
  expect(A.botOkeyReward()).toBe(true);
  delete P.profile().tester;
  P.saveProfile();

  mem.set('kut-yapimci', JSON.parse(mem.get('kut-account')!).id);
  ({ A } = await open());
  expect(A.botOkeyReward()).toBe(true);
});
