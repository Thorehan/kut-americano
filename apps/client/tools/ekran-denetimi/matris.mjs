// K25a cihaz matrisi (N35 kararı: iOS 15+, Android 9+). Boyutlar yatay CSS görünüm alanı (oyun yatay oynanır).
// sinif: donanım sınıfı (başarım ölçümünde CPU yavaşlatma katsayısı buradan). Liste docs/cihaz-matrisi.md ile aynı.
export const CIHAZLAR = [
  // iOS telefon
  { ad: 'iPhone SE (2./3.)', kisa: 'iphone-se', w: 667, h: 375, dpr: 2, platform: 'ios', oran: '16:9', sinif: 'orta' },
  { ad: 'iPhone 12/13 mini', kisa: 'iphone-mini', w: 812, h: 375, dpr: 3, platform: 'ios', oran: '19,5:9', sinif: 'orta' },
  { ad: 'iPhone 14/15', kisa: 'iphone-15', w: 844, h: 390, dpr: 3, platform: 'ios', oran: '19,5:9', sinif: 'yuksek' },
  { ad: 'iPhone 15 Pro Max', kisa: 'iphone-pro-max', w: 932, h: 430, dpr: 3, platform: 'ios', oran: '19,5:9', sinif: 'yuksek' },
  // iPad
  { ad: 'iPad (9. nesil)', kisa: 'ipad-9', w: 1080, h: 810, dpr: 2, platform: 'ios', oran: '4:3', sinif: 'orta' },
  { ad: 'iPad mini (6.)', kisa: 'ipad-mini', w: 1133, h: 744, dpr: 2, platform: 'ios', oran: '3:2', sinif: 'orta' },
  // Android telefon
  { ad: 'Android küçük (360×640)', kisa: 'android-kucuk', w: 640, h: 360, dpr: 2, platform: 'android', oran: '16:9', sinif: 'dusuk' },
  { ad: 'Android 20:9 (Galaxy A)', kisa: 'android-20-9', w: 800, h: 360, dpr: 3, platform: 'android', oran: '20:9', sinif: 'orta' },
  { ad: 'Android 20:9 büyük', kisa: 'android-buyuk', w: 915, h: 412, dpr: 2.625, platform: 'android', oran: '20:9', sinif: 'orta' },
  { ad: 'Android 21:9 (Xperia)', kisa: 'android-21-9', w: 960, h: 411, dpr: 3, platform: 'android', oran: '21:9', sinif: 'yuksek' },
  // Android tablet
  { ad: 'Android tablet 16:10', kisa: 'android-tablet', w: 1280, h: 800, dpr: 1.5, platform: 'android', oran: '16:10', sinif: 'dusuk' },
  // masaüstü
  { ad: 'Masaüstü 1280×720', kisa: 'masaustu-720', w: 1280, h: 720, dpr: 1, platform: 'masaustu', oran: '16:9', sinif: 'yuksek' },
  { ad: 'Masaüstü 1920×1080', kisa: 'masaustu-1080', w: 1920, h: 1080, dpr: 1, platform: 'masaustu', oran: '16:9', sinif: 'yuksek' },
];

// Eşikler. Kaynak: kullanıcı kuralları (ortalama ≤ 1 px, boşluk/kesilme/bindirme yok), N35 (dokunma ≥ 44 pt / 48 dp),
// §60 8(a) kararı (11–12 px yazılar 13–14 px'e çıktı → en küçük yazı 13 dünya px). 8(b) "en küçük 14 px" kararı yok.
export const ESIK = {
  ortalama: 1, // px, mürekkep kutusu ortası ↔ düğme yüzü ortası (Türkçe işaretsiz, §ortalama ilkesi)
  enKucukYazi: 13, // dünya px (1280×720 oyun ölçeğinde)
  dokunma: { ios: 44, android: 48 }, // CSS px (iOS'ta pt, Android'de dp)
  bindirme: 0.5, // px; iki yazının mürekkep kutuları bundan fazla kesişirse
  // N41 iç boşluk ilkesi. Phaser: dünya px (1280×720); pencere = en az 300×160 kap, ondan küçüğü kart.
  // HTML: CSS px; telefon = genişlik < 420 ya da yükseklik < 500. satir: yazı satırı kabın en çok %88'i.
  icBosluk: { pencere: 24, telefon: 16, kartYan: 16, kartDikey: 8, satir: 0.88, pencereEn: 300, pencereBoy: 160 },
};

// Başarım bütçesi (N35 önerisi; kullanıcı "uygun" dedi): orta Android = CPU 4×, düşük = 6×.
// 6× için ayrı bütçe kararı yok: ölçülür, aşılırsa uyarı (çıkış kodunu bozmaz).
export const BUTCE = {
  orta: { cpu: 4, masaFps: 30, ilkAcilisMs: 5000, bellekMB: 300, zorunlu: true },
  dusuk: { cpu: 6, masaFps: 30, ilkAcilisMs: 5000, bellekMB: 300, zorunlu: false },
};

// Açılış ölçümünde ağ: "hızlı 4G" benzeri (orta Android'in gerçekçi bağlantısı)
export const AG = { latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 };
