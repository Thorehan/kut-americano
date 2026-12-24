import { describe, expect, it } from 'vitest';
import { PASS_THEMES, type PassReward } from '@kut/core';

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

  it('tanıtım satırı temadan sayılır', () => {
    const ekli = 'ekler' in PASS_THEMES.kis;
    expect(passIcerik(PASS_THEMES.kis, 4)).toEqual(ekli ? ['5 eşya + 3 profil resmi + 1 çerçeve', '2 ay ifadesi + 4 ay sözü'] : ['5 eşya + 2 ay ifadesi + 4 ay sözü']);
  });
});
