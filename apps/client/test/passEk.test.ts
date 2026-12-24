import { describe, expect, it } from 'vitest';
import { PASS, PASS_THEMES, freeReward, type PassReward } from '@kut/core';

// Küt Pass: KP'nin yanında gelen profil resmi ve çerçeve.
(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {}, key: () => null, length: 0 } as Storage;
const { passEki, passIcerik } = await import('../src/passEk');
const odul = (item: unknown) => ({ kind: 'kp', kp: 60, ek: { item } }) as unknown as PassReward;

describe('Pass ek eşyaları', () => {
  it('profil resmi ve çerçeve tanınır', () => {
    expect(passEki(odul('yuz-karbereli'))).toEqual({ item: 'yuz-karbereli', ad: 'Kar Bereli', yuz: '👧' });
    expect(passEki(odul('frame-kis-orgu'))).toEqual({ item: 'frame-kis-orgu', ad: 'Kar Örgüsü' });
  });

  it('eki olmayan, tanınmayan ya da çerçeve olmayan eşyada yalnız KP', () => {
    for (const r of [{ kind: 'kp', kp: 60 } as PassReward, odul(undefined), odul(7), odul('yuz-yarinki'), odul('rack-kis')]) expect(passEki(r)).toBeNull();
    expect(passEki({ kind: 'item', item: 'frame-kis', slot: 'frame', piece: 5 })).toBeNull();
  });

  it('Kış Masalı: dört kademe KP ile ek eşya verir; söz ve kutu kademeleriyle çakışmaz', () => {
    const t = PASS_THEMES.kis;
    const yol = Array.from({ length: PASS.tiers }, (_, i) => [i + 1, freeReward(t, i + 1)] as const).filter(([, r]) => passEki(r));
    expect(yol.map(([k, r]) => [k, passEki(r)!.ad])).toEqual([[1, 'Kar Bereli'], [14, 'Atkılı'], [20, 'Kar Örgüsü'], [23, 'Kestaneci']]);
    for (const [k, r] of yol) expect([r.kind === 'kp' && !!r.soz, t.kutu!.includes(k)]).toEqual([false, false]);
  });

  it('tanıtım satırı temadan sayılır', () => {
    expect(passIcerik(PASS_THEMES.kis, 4)).toEqual(['5 eşya + 3 profil resmi + 1 çerçeve', '2 ay ifadesi + 4 ay sözü']);
    expect(passIcerik({ ...PASS_THEMES.kis, ekler: undefined }, 4)).toEqual(['5 eşya + 2 ay ifadesi + 4 ay sözü']);
  });
});
