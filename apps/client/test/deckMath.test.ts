import { describe, expect, it } from 'vitest';
import { centerCount, waitingCount } from '../src/view/deckMath';

// §71: ortadaki yığın gerçek sayıyı gösterir (her taş bir katman); köşedeki beşliler + ortadaki = kalan.
describe('§71 ortadaki deste', () => {
  it('ortadaki taş sayısı', () => {
    expect(centerCount(49)).toBe(9);
    expect(centerCount(48)).toBe(8);
    expect(centerCount(43)).toBe(3);
    expect(centerCount(42)).toBe(7);
    expect(centerCount(25)).toBe(5);
    expect(centerCount(10)).toBe(5);
    expect(centerCount(7)).toBe(7);
    expect(centerCount(5)).toBe(5);
    expect(centerCount(1)).toBe(1);
    expect(centerCount(0)).toBe(0);
  });

  it('köşedeki beşliler + ortadaki = kalan; ortada hiç 3 altına inmeden beşli girer, en çok 9', () => {
    for (let r = 0; r <= 49; r++) {
      const c = centerCount(r);
      expect(c + 5 * waitingCount(r)).toBe(r);
      expect(c).toBeLessThanOrEqual(9);
      if (waitingCount(r) > 0) expect(c).toBeGreaterThanOrEqual(3);
    }
  });

  it('bekleyen beşli: 49 → 8, 43 → 8, 42 → 7, 7 → 0', () => {
    expect(waitingCount(49)).toBe(8);
    expect(waitingCount(43)).toBe(8);
    expect(waitingCount(42)).toBe(7);
    expect(waitingCount(8)).toBe(1);
    expect(waitingCount(7)).toBe(0);
  });
});
