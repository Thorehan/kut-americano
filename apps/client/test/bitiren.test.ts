import { expect, it } from 'vitest';
import { bitirdiYazi } from '../src/view/bitiren';

it('kendin bitirince ikinci kişi, başkası bitirince adıyla', () => {
  expect(bitirdiYazi(0, 'Sen')).toBe('Sen bitirdin');
  expect(bitirdiYazi(0, 'Deniz')).toBe('Sen bitirdin'); // çevrim içi masada 0. koltukta oyuncunun adı durur
  expect(bitirdiYazi(2, 'Ortak')).toBe('Ortak bitirdi');
});
