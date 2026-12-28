import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TUM_MASALAR, type ServerMsg } from '@kut/core';

/** Online maçın KP bildirimleri cihazdaki bakiyeye: ücret düşer, pot ve iade eklenir, kaybedilen yeniden düşmez. */
let gelen: (m: ServerMsg) => void;
let kp: (yeni?: number) => number;
let e: typeof import('../src/net/economy');
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  const { connection } = await import('../src/net/connection');
  vi.spyOn(connection, 'on').mockImplementation((f) => ((gelen = f), () => true));
  const { profile } = await import('../src/profile');
  kp = (yeni) => (yeni === undefined ? profile().kp : (profile().kp = yeni));
  e = await import('../src/net/economy');
  e.initEconomy();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(TUM_MASALAR)('$name: ücret, pot, kayıp ve iade', ({ id, name, fee }) => {
  const bildir = (kind: 'fee' | 'pot' | 'refund' | 'lost', amount: number) => gelen({ t: 'economy', kind, amount, table: id });
  kp(30_000);
  bildir('fee', fee);
  expect(kp()).toBe(30_000 - fee);
  bildir('pot', 4 * fee);
  expect(kp()).toBe(30_000 + 3 * fee);
  bildir('fee', fee);
  bildir('lost', fee);
  expect(kp()).toBe(30_000 + 2 * fee);
  expect(e.refundableFee()).toBe(fee / 2);
  bildir('refund', fee);
  expect(kp()).toBe(30_000 + 3 * fee);
  expect(e.takeEconomyNotices().map((n) => e.tableName(n.table))).toEqual(Array(5).fill(name));
});
