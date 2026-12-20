import { expect, it } from 'vitest';
import { keepRail } from '../src/view/railKeep';

// 2 sıra × 3 sütun + 3 yuvalık ray
const rail = (i: number) => i >= 6 && i < 9;

it('üste ayrılan taşlar yuvasında kalır, alttakiler yeni dizilimini alır', () => {
  const now = [1, null, 2, 3, null, null, null, 8, 9];
  expect(keepRail(now, [3, 2, 1, null, null, null, null, null, null], rail)).toEqual([3, 2, 1, null, null, null, null, 8, 9]);
});

it('alta sığmayan taş rayın boş yuvasına, o da doluysa sona gider; hiçbir taş kaybolmaz', () => {
  const now = [1, 2, 3, 4, 5, 6, null, 8, 9];
  const out = keepRail(now, [1, 2, 3, 4, 5, 6, 7, 10, null], rail);
  expect(out).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
