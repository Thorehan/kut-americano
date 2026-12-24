import { expect, it } from 'vitest';
import { adHarfi, susturmaKalir } from '../src/view/koltukAdi';

it('dairedeki harf adın ilk harfi; botta "Bot" atlanır, numaralı botta numara', () => {
  expect(['Kerem', 'ilayda', 'Bot Ayla', 'Bot 2', 'Oyuncu 88090', 'Bot', ''].map(adHarfi)).toEqual(['K', 'İ', 'A', '2', 'O', 'B', '']);
});

it('susturma yeni maçta sıfırlanır, süren maça dönünce kalır', () => {
  expect(susturmaKalir({ onceki: 'oda A', masa: 'oda A', suruyor: true })).toBe(true);
  expect(susturmaKalir({ onceki: 'oda A', masa: 'oda A', suruyor: false })).toBe(false); // aynı odada yeni maç
  expect(susturmaKalir({ onceki: 'oda A', masa: 'oda B', suruyor: true })).toBe(false);
  expect(susturmaKalir({ onceki: 'oda A', masa: 'bot', suruyor: true })).toBe(false);
});
