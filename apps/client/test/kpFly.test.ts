import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)) } } }));
vi.mock('../src/ui/rewards', () => ({ fmt: String }));
vi.mock('../src/ui/text', () => ({ fitText: () => null, txt: () => null }));
vi.mock('../src/layout', () => ({ GAME_W: 1280, GAME_H: 720, UI: {} }));
vi.mock('../src/profile', () => ({ KP: 'KP', profile: () => ({ kp: 0 }) }));

import { coinCount, nextShown } from '../src/ui/kpFly';

describe('K38 KP jetonları', () => {
  it('jeton sayısı miktarla artar, 3 ile 8 arasında kalır', () => {
    expect([1, 25, 50, 100, 200, 400, 100_000].map(coinCount)).toEqual([3, 4, 5, 6, 7, 8, 8]);
  });
  it('sayı her varışta artar, son jetonda gerçek KP olur', () => {
    for (const [from, real, n] of [[300, 400, 6], [0, 7, 8], [5, 5, 3]]) {
      let v = from;
      for (let left = n; left > 0; left--) {
        const w = nextShown(v, real, left);
        expect(w).toBeGreaterThanOrEqual(v);
        v = w;
      }
      expect(v).toBe(real);
    }
  });
  it('uçuş sürerken gelen ikinci kazanç da sayılır', () => {
    let v = nextShown(100, 200, 6);
    for (let left = 5 + 5; left > 0; left--) v = nextShown(v, 250, left);
    expect(v).toBe(250);
  });
});
