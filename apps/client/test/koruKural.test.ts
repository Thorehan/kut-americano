import { expect, it } from 'vitest';
import { KORU_SEVIYE, type KoruDurum, koruSorulur, misafirUyarilir, saglayiciAdlari } from '../src/koruKural';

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

it('misafir maç hakkı uyarısı: yalnız son hak kalınca, bir kez, kayıt yolu varken', () => {
  const d = { hak: { limit: 2, left: 1 }, kayitYolu: true, status: 'off' as const, dropped: false, asked: false };
  expect(misafirUyarilir(d)).toBe(true);
  expect(misafirUyarilir({ ...d, status: 'guest' })).toBe(true);
  expect(misafirUyarilir({ ...d, hak: null })).toBe(false); // ayar kapalı, kayıtlı ya da bilinmiyor
  expect(misafirUyarilir({ ...d, hak: { limit: 2, left: 2 } })).toBe(false);
  expect(misafirUyarilir({ ...d, hak: { limit: 2, left: 0 } })).toBe(false); // artık kayıt penceresi çıkar
  expect(misafirUyarilir({ ...d, hak: { limit: 1, left: 1 } })).toBe(false); // hiç oynamadı
  expect(misafirUyarilir({ ...d, hak: { limit: 5, left: 1 } })).toBe(true);
  expect(misafirUyarilir({ ...d, kayitYolu: false })).toBe(false);
  expect(misafirUyarilir({ ...d, asked: true })).toBe(false);
  expect(misafirUyarilir({ ...d, dropped: true })).toBe(false);
  expect(misafirUyarilir({ ...d, status: 'signedOut' })).toBe(false);
});
