import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  expect(e.refundableFee()).toBe(Math.min(500, fee / 2));
  bildir('refund', fee);
  expect(kp()).toBe(30_000 + 3 * fee);
  expect(e.takeEconomyNotices().map((n) => e.tableName(n.table))).toEqual(Array(5).fill(name));
});

describe('kayıp iadesi sınırı', () => {
  beforeEach(() => void vi.useFakeTimers({ now: Date.UTC(2026, 11, 29, 12) }));
  afterEach(() => void vi.useRealTimers());
  const kaybet = (fee: number) => {
    gelen({ t: 'economy', kind: 'fee', amount: fee, table: 'usta' });
    gelen({ t: 'economy', kind: 'lost', amount: fee, table: 'usta' });
  };

  it('Çaylak ve Esnaf ücretin yarısı, üst masalar 500 KP', () => {
    const iade = TUM_MASALAR.map(({ id, fee }) => (kaybet(fee), [id, e.refundableFee()]));
    expect(Object.fromEntries(iade)).toEqual({ caylak: 50, esnaf: 250, usta: 500, ustabasi: 500, aga: 500, pasa: 500 });
  });

  it('maç başına bir kez, günde üç kez; hak bitince KP verilmez', () => {
    kp(100_000);
    for (const kalan of [2, 1, 0]) {
      kaybet(10_000);
      expect(e.claimHalfRefund()).toBe(500);
      expect(e.claimHalfRefund()).toBe(0);
      expect(e.refundsLeft()).toBe(kalan);
    }
    kaybet(10_000);
    expect(e.refundableFee()).toBe(500); // ekran tutarı bilir, hak yoktur
    expect(e.claimHalfRefund()).toBe(0);
    expect(kp()).toBe(100_000 - 4 * 10_000 + 3 * 500);
  });

  it('hak İstanbul gece yarısında yenilenir; bekleyen maçın iadesi o an alınabilir', () => {
    kp(100_000);
    vi.setSystemTime(Date.UTC(2026, 11, 29, 20, 59, 59));
    for (let i = 0; i < 3; i++) kaybet(500), e.claimHalfRefund();
    kaybet(500);
    expect(e.claimHalfRefund()).toBe(0);
    vi.setSystemTime(Date.UTC(2026, 11, 29, 21, 0, 0));
    expect(e.refundsLeft()).toBe(3);
    expect(e.claimHalfRefund()).toBe(250);
    expect(e.refundsLeft()).toBe(2);
  });

  it('video hakkıyla karışmaz', async () => {
    const { countVideo, videosLeft } = await import('../src/profile');
    const once = videosLeft();
    kaybet(500);
    e.claimHalfRefund();
    expect(videosLeft()).toBe(once);
    countVideo();
    expect(e.refundsLeft()).toBe(2);
  });
});
