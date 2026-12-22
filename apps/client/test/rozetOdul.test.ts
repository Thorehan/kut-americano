import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const { adoptProfile, award, badgesDue, claimBadges, profile, resetProfile } = await import('../src/profile');
const { balon } = await import('../src/balon');

describe('rozet ödülü Rozetler sekmesinden alınır', () => {
  beforeEach(() => {
    store.clear();
    resetProfile();
  });

  it('kazanınca KP eklenmez, "Ödülü al" ile bir kez eklenir', () => {
    award('tutorial');
    expect(profile().kp).toBe(0);
    expect(badgesDue()).toEqual(['tutorial']);
    expect(balon('rozetler')).toBe(1);
    expect(claimBadges(['tutorial'])?.kp).toBe(300);
    expect(profile().kp).toBe(300);
    expect(claimBadges(['tutorial'])).toBeNull();
    expect(award('tutorial')).toBeNull();
    expect(profile().kp).toBe(300);
    expect(balon('rozetler')).not.toBe(1);
  });

  it('aynı kartın birden çok seviyesi birlikte alınır, ötekiler bekler', () => {
    award('closer_1');
    award('closer_2');
    award('online');
    expect(claimBadges(['closer_1', 'closer_2'])?.kp).toBe(400);
    expect(badgesDue()).toEqual(['online']);
  });

  it('önceden kazanılmış rozetin ödülü verilmiş sayılır; bozuk kayıt KP vermez', () => {
    adoptProfile({ name: 'x', kp: 50, badges: ['tutorial', 'online'], badgeVersion: 2 });
    expect(badgesDue()).toEqual([]);
    expect(claimBadges(['tutorial', 'online'])).toBeNull();
    adoptProfile({ name: 'x', kp: 50, badges: ['online'], badgeVersion: 2, badgesDue: ['online', 'online', 'tutorial', 'yok', 7] as string[] });
    expect(badgesDue()).toEqual(['online']);
    expect(claimBadges(['online', 'tutorial', 'yok'])?.kp).toBe(200);
    expect(profile().kp).toBe(250);
  });

  it('başka cihazda alınan ödül bulut profiliyle gelir, burada ikinci kez alınamaz', () => {
    award('tutorial');
    adoptProfile({ ...profile(), kp: 300, badgesDue: [] });
    expect(claimBadges(['tutorial'])).toBeNull();
    expect(profile().kp).toBe(300);
  });

  it('KP ödülü olmayan set rozeti beklemeye girmez', () => {
    award('setLale');
    expect(badgesDue()).toEqual([]);
  });
});
