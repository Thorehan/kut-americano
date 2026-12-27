import { describe, expect, it } from 'vitest';
import { DAVET_BOS_MS, DAVET_SURE_MS, DavetSuresi } from '../src/view/davetSuresi';

/** `ms` boyunca 100'er adım; görünen adım sayısı ve son hâl. */
const ilerle = (s: DavetSuresi, ms: number, pencere: boolean) => {
  let gorunen = 0;
  let son = '';
  for (let t = 0; t < ms; t += 100) {
    son = s.adim(100, pencere);
    if (son !== 'gizli') gorunen++;
  }
  return { gorunen, son };
};

describe('davet şeridinin süresi', () => {
  it('pencere açıkken çıkmaz ve süresi harcanmaz', () => {
    const s = new DavetSuresi();
    expect(ilerle(s, 60_000, true)).toEqual({ gorunen: 0, son: 'gizli' });
    expect(ilerle(s, DAVET_BOS_MS, false).gorunen).toBe(0);
    expect(ilerle(s, DAVET_SURE_MS - 100, false)).toEqual({ gorunen: DAVET_SURE_MS / 100 - 1, son: 'gorunur' });
    expect(s.adim(100, false)).toBe('bitti');
  });

  it('art arda gelen pencerelerin arasındaki kısa boşlukta çıkmaz', () => {
    const s = new DavetSuresi();
    for (let i = 0; i < 4; i++) {
      expect(ilerle(s, 2000, true).gorunen).toBe(0);
      expect(ilerle(s, 900, false).gorunen).toBe(0);
    }
  });

  it('görünürken pencere açılırsa gizlenir, kapanınca kalan süreyle sürer', () => {
    const s = new DavetSuresi();
    ilerle(s, DAVET_BOS_MS, false);
    expect(ilerle(s, 4000, false).gorunen).toBe(40);
    expect(ilerle(s, 30_000, true).gorunen).toBe(0);
    ilerle(s, DAVET_BOS_MS, false);
    expect(ilerle(s, 6000, false)).toEqual({ gorunen: 60, son: 'bitti' });
  });
});
