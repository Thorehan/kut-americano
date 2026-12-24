import { expect, it } from 'vitest';
import * as core from '@kut/core';

// Yalnız ücretli Pass'te verilen eşya KP ile hiçbir yoldan alınamaz: mağaza, KP seti, parça havuzu.
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;
const P = await import('../src/profile');

const UCRETLI = [...core.PAID_ITEMS];
/** Parça havuzu (parca.ts); o dal birleşmeden bu sınama atlanır. */
const HAVUZ = (core as { PARCA_ESYA?: Record<string, string> }).PARCA_ESYA;

it('KP fiyatı yok ve satın alınamaz', () => {
  expect(UCRETLI.length).toBeGreaterThanOrEqual(5);
  P.profile().kp = 1_000_000;
  for (const id of UCRETLI) {
    const t = P.THEMES.find((x) => x.id === id);
    if (!/^(emote|yuz)-/.test(id)) expect([t?.price, !!t?.pass, !!t?.ucretli], id).toEqual([0, true, true]);
    expect(P.buyTheme(id), id).not.toBe('ok');
    expect(P.ownsTheme(id), id).toBe(false);
  }
  expect(P.profile().kp).toBe(1_000_000);
});

it('hiçbir KP setinde yok; bütün KP setleri alınsa da gelmez', () => {
  for (const st of P.SETS.filter((s) => s.type === 'kp')) {
    expect(st.items.some(core.isPaidPassItem), st.id).toBe(false);
    expect(P.buySet(st.id), st.id).toBe('ok');
  }
  expect(P.profile().ownedThemes.some(core.isPaidPassItem)).toBe(false);
});

it.skipIf(!HAVUZ)('parça havuzunda yok', () => {
  expect(Object.keys(HAVUZ!).some(core.isPaidPassItem)).toBe(false);
});
