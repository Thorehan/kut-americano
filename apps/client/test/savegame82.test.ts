import { describe, expect, it } from 'vitest';
import { Game, type CustomContract } from '@kut/core';
import { saveUsable, saveVersion } from '../src/savegame';

const el: CustomContract = { reqs: [{ kind: 'cift', size: 2 }, { kind: 'kut', size: 3 }] };

describe('§82 Faz 3: yerel kayıt', () => {
  it('hazır kurallı oyun sürüm 1 kalır', () => {
    const s = new Game({ seed: 1, length: 'short' }).state;
    expect(saveVersion(s)).toBe(1);
    expect(saveUsable(1, s)).toBe(true);
    expect(saveUsable(2, s)).toBe(false);
  });

  it('özel elli oyun sürüm 2 yazar ve JSON turundan sonra aynı elle sürer', () => {
    const s = new Game({ seed: 1, fixedOrder: [100, 100, 0], customContracts: [el] }).state;
    expect(saveVersion(s)).toBe(2);
    const back = JSON.parse(JSON.stringify(s));
    expect(saveUsable(2, back)).toBe(true);
    expect(saveUsable(1, back)).toBe(false);
    const g = Game.restore(back);
    expect(g.contract.custom).toBe(true);
    expect(g.totalRounds).toBe(3);
  });

  it('tanımı bozuk ya da eksik özel el kaydı açılmaz', () => {
    const s = new Game({ seed: 1, fixedOrder: [100, 0], customContracts: [el] }).state;
    expect(saveUsable(2, { ...s, customContracts: [{ reqs: [{ kind: 'seri', size: 99 }] }] })).toBe(false);
    expect(saveUsable(2, { ...s, contractOrder: [101, 0] })).toBe(false);
    expect(saveUsable(1, { ...s, customContracts: undefined })).toBe(false);
  });
});
