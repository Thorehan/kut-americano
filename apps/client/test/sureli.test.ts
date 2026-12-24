import { expect, it } from 'vitest';
import { applySureli, sureliSon } from '../src/net/sureli';

it('yalnız sunucunun bildirdiği eşya, kalan süre dolana kadar satıştadır', () => {
  expect(sureliSon('rack-gol-kiyisi', 0)).toBeNull();
  applySureli([{ id: 'rack-gol-kiyisi', son: 5_000_000, kalan: 1000 }, null, { id: 'x' }], 100);
  expect([sureliSon('rack-gol-kiyisi', 1099), sureliSon('rack-gol-kiyisi', 1100), sureliSon('x', 100), sureliSon('rack-sabah-buzu', 100)]).toEqual([5_000_000, null, null, null]);
  applySureli(undefined, 200);
  expect(sureliSon('rack-gol-kiyisi', 200)).toBeNull();
});
