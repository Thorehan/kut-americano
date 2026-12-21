import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GIFTS } from '@kut/core';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const sent: unknown[] = [];
const adimlar: string[] = [];
let durum = 'synced';
vi.mock('../src/net/connection', () => ({ connection: { on: () => () => {}, send: (m: unknown) => (sent.push(m), adimlar.push('gönder')) } }));
let borc: unknown[] = [];
vi.mock('../src/account', () => ({ refreshAccount: async () => H.payGiftDebits(borc), syncState: () => durum, accountApi: async () => ({ status: 200, body: { protokol: ['hediye'] } }) }));
vi.mock('../src/posta', () => ({ flushProfile: async () => void adimlar.push('yaz') }));

const P = await import('../src/profile');
const H = await import('../src/net/hediye');

beforeEach(() => {
  mem.clear();
  P.resetProfile();
  sent.length = adimlar.length = 0;
  durum = 'synced';
});

describe('masada hediye', () => {
  it('ödeme bir kez düşülür: aynı anahtar ikinci kez gelirse KP değişmez', () => {
    P.profile().kp = 1000;
    expect(H.payGift(150, 'a')).toBe(true);
    expect(H.payGift(150, 'a')).toBe(false);
    expect(P.profile().kp).toBe(850);
    expect(P.profile().giftsDone).toEqual(['a']);
  });

  it('son 50 anahtar tutulur, KP eksiye düşmez', () => {
    P.profile().kp = 10;
    for (let i = 0; i < 60; i++) H.payGift(1, `k${i}`);
    expect(P.profile().kp).toBe(0);
    expect(P.profile().giftsDone).toHaveLength(50);
    expect(P.profile().giftsDone![49]).toBe('k59');
  });

  it('yedeklenmemiş profil göndermeden önce yazılır', async () => {
    await H.sendGift(2, 'gul');
    expect(adimlar).toEqual(['gönder']);
    durum = 'pending';
    await H.sendGift(1, 'cay');
    expect(adimlar).toEqual(['gönder', 'yaz', 'gönder']);
    expect(sent).toEqual([{ t: 'gift', to: 2, id: 'gul' }, { t: 'gift', to: 1, id: 'cay' }]);
  });

  it('ayar varsayılanı açık; kapalıysa sunucuya off gider', async () => {
    expect(await H.giftsSupported()).toBe(true);
    H.sendGiftPref();
    P.profile().giftsOff = true;
    H.sendGiftPref();
    expect(sent).toEqual([{ t: 'giftPref', off: false }, { t: 'giftPref', off: true }]);
  });

  it('yanıt gelmeyince profil okunur: borç varsa KP bir kez düşer ve ödendi sayılır, yoksa belirsiz kalır', async () => {
    P.profile().kp = 1000;
    borc = [];
    expect(await H.settleGift()).toBe(false);
    expect(P.profile().kp).toBe(1000);
    borc = [{ key: 'x', kp: 150 }];
    expect(await H.settleGift()).toBe(true);
    expect(await H.settleGift()).toBe(false);
    expect(P.profile().kp).toBe(850);
    borc = [];
  });

  it('listedeki her hediyenin çizimi var', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../src/ui/hediyeCiz.ts', import.meta.url), 'utf8');
    for (const g of GIFTS) expect(src, g.id).toContain(`id === '${g.id}'`);
  });
});
