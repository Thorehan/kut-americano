import { expect, it } from 'vitest';
import { KORU_SEVIYE, type KoruDurum, koruSorulur, saglayiciAdlari } from '../src/koruKural';

const misafir: KoruDurum = { open: true, linked: false, status: 'off', dropped: false, level: KORU_SEVIYE, asked: false };

it('Seviye 5 sorusu: yalnız bağlı olmayan misafire, eşikten itibaren, bir kez', () => {
  expect(KORU_SEVIYE).toBe(5);
  expect(koruSorulur(misafir)).toBe(true);
  expect(koruSorulur({ ...misafir, level: 23 })).toBe(true);
  expect(koruSorulur({ ...misafir, level: 4 })).toBe(false);
  expect(koruSorulur({ ...misafir, asked: true })).toBe(false);
  expect(koruSorulur({ ...misafir, linked: true })).toBe(false);
});

it('sağlayıcı kapalıyken, tam giriş sisteminde ve oturum sorunluyken sorulmaz', () => {
  expect(koruSorulur({ ...misafir, open: false })).toBe(false);
  for (const status of ['guest', 'registered', 'signedOut'] as const) expect(koruSorulur({ ...misafir, status })).toBe(false);
  expect(koruSorulur({ ...misafir, dropped: true })).toBe(false);
});

it('sağlayıcı adları', () => {
  expect(saglayiciAdlari(['Google'], 'ya da')).toBe('Google');
  expect(saglayiciAdlari(['Google', 'Apple'], 've')).toBe('Google ve Apple');
});
