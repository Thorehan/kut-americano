import { describe, expect, it } from 'vitest';
import { sallanma } from '../src/ui/sallan';

describe('kapalı düğme sallanması', () => {
  it('defalarca sallanınca tam yerine döner', () => {
    const o = { x: 1155.3 };
    for (let i = 0; i < 50; i++) {
      const koy = sallanma(o);
      for (const p of [1.7, 4, 2.2, 0.3, 3.9, 0]) koy(p);
    }
    expect(o.x).toBe(1155.3);
  });
  it('sallanırken taşınırsa yeni yerinde kalır', () => {
    const o = { x: 100 };
    const koy = sallanma(o);
    koy(3);
    o.x = 50;
    koy(4);
    expect(o.x).toBe(54);
    koy(0);
    expect(o.x).toBe(50);
  });
});
