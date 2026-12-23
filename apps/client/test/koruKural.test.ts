import { expect, it } from 'vitest';
import { KORU_SEVIYE, type KoruDurum, koruSorulur, misafirUyarilir, saglayiciAdlari, uygulamaIci } from '../src/koruKural';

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

it('uygulama içi tarayıcı tanınır, normal tarayıcı ve kurulu uygulama tanınmaz', () => {
  const AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 8';
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const inside = [
    `${AND} Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
    `${AND}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.0;]`,
    `${IOS} Mobile/22B83 Instagram 350.0.0.0 (iPhone15,2; iOS 18_1; tr_TR)`,
    `${IOS} Mobile/22B83 [FBAN/FBIOS;FBAV/480.0.0.0]`,
    `${IOS} Mobile/22B83 musical_ly_37.0.0 BytedanceWebview/d8a21c6`,
    `${IOS} Mobile/22B83 Twitter for iPhone/10.60`,
  ];
  for (const ua of inside) expect([ua, uygulamaIci(ua)]).toEqual([ua, true]);
  const outside = [
    `${AND}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36`,
    `${AND}) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36`,
    `${IOS} Version/18.1 Mobile/15E148 Safari/604.1`,
    `${IOS} CriOS/130.0.6723.90 Mobile/15E148 Safari/604.1`,
    `${IOS} Mobile/15E148`, // ana ekrana eklenmiş oyun
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    '',
  ];
  for (const ua of outside) expect([ua, uygulamaIci(ua)]).toEqual([ua, false]);
});
