# K6 — N14 iOS "ana ekrana ekle": üst panel ve güvenli alan

Dal `ios-guvenli-alan-k6` (yayın yok).

## Kök sebep (koddan)

- `index.html`'de `apple-mobile-web-app-capable` ve manifest yoktu. iOS ana ekrandaki kısayolu tam ekran uygulama gibi değil, tarayıcı sekmesi gibi açabiliyor; adres/sekme çubuğu görünen alanı daraltır.
- Oyun kutusu (`#app`) yalnız CSS ile (fixed + safe-area) pencere boyuna oturuyordu; görünen alan (visualViewport) hiç ölçülmüyordu, döndürmeden sonra ölçek yenilenmiyordu. Çubuk açıkken kutunun bir kısmı görünen alanın dışında kalabiliyordu ("üst panelde eksik").
- Ölçümde ayrıca: Phaser'ın ilk `scale.refresh()`'i bazen bir önceki ölçüyle hesaplıyor (kutu 409 px iken oyun 430 px kaldı, üstten 11 px taştı). Bir kare sonra ikinci yenileme bunu düzeltiyor.

## Düzeltme

- `index.html`: `apple-mobile-web-app-capable`, `mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style = black-translucent`, manifest bağlantısı.
- `src/pwa/manifest.webmanifest`: tam ekran (yedek: standalone), yatay, koyu yeşil zemin. Vite derlemede `assets/` altına koyar; `start_url` ve `scope` uygulamanın köküne göre (`../`), GitHub Pages alt klasöründe de doğru.
- `src/viewportFit.ts`: görünen alanın yüksekliği ve üst kenarı `--vv-h`, `--vv-top` CSS değişkenlerine yazılır; `#app` bunlara ve güvenli alan paylarına göre konur. Döndürme, pencere değişimi, sayfaya dönüş, visualViewport değişiminde ölçüm 0/120/350/800 ms'de tekrarlanır; her seferinde Phaser ölçeği yenilenir (bir kare sonra bir kez daha). Klavye açıkken (yazı alanı) ölçü değişmez.

## Ölçüm tablosu (çalışan istemci; güvenli alan payları cihaz değerleriyle elle verildi)

| Cihaz (yatay, CSS px) | Görünen alan | Oyun | Görünen alanın içinde | Yan boşluk | Üst/alt boşluk | Ölçek | 13 px yazı | 56 px düğme |
|---|---|---|---|---|---|---|---|---|
| iPhone 15/16 Pro Max, ana ekran (932×430; yan 59, alt 21) | 814×409 | 727×409 | ✓ | 43 | 0 | 0,57 | 7,4 | 32 |
| iPhone 15/16 Pro, ana ekran (852×393; yan 59, alt 21) | 734×372 | 661×372 | ✓ | 36 | 0 | 0,52 | 6,7 | 29 |
| iPhone 11 / XR (896×414; yan 48, alt 21) | 800×393 | 699×393 | ✓ | 51 | 0 | 0,55 | 7,1 | 31 |
| iPhone SE (667×375) | 667×375 | 667×375 | ✓ | 0 | 0 | 0,52 | 6,8 | 29 |
| iPhone Pro Max, Safari çubukları açık (görünen yükseklik 360) | 814×339 | 603×339 | ✓ | 106 | 0 | 0,47 | 6,1 | 26 |
| Android 20:9 (915×412; kamera tarafı 30) | 885×412 | 732×412 | ✓ | 76 | 0 | 0,57 | 7,4 | 32 |
| iPad 10.9" (1180×820; üst 24, alt 20) | 1180×776 | 1180×664 | ✓ | 0 | 56 | 0,92 | 12,0 | 52 |
| Masaüstü 1366×768 | 1366×768 | 1365×768 | ✓ | 0 | 0 | 1,07 | 13,9 | 60 |
| Masaüstü 1920×1080 | 1920×1080 | 1920×1080 | ✓ | 0 | 0 | 1,50 | 19,5 | 84 |

- Oyun 16:9; daha uzun telefonlarda yanlarda, iPad'de üst-altta zemin rengi boşluk kalır (kesilme yok). Bütün durumlarda oyunun tamamı görünen alanın içinde.
- Görüntüler: `iphone-pro-max-ana-ekran.jpg` (taralı: çentik/ada tarafı ve alt çubuk payı), `iphone-safari-cubuk-acik.jpg` (alt çubuk açıkken oyun görünen alana küçülerek oturur).

## Test edilmeyen

- Gerçek iPhone'da ana ekrandan açılış: tarayıcıda güvenli alan payları (`env(safe-area-inset-*)`) taklit edilemiyor; değerler `#app`'e elle verildi. Kullanıcının iPhone 17 Pro Max'inde yayından sonra denenmeli (ana ekrandaki eski kısayol silinip yeniden eklenmeli; iOS meta etiketlerini ekleme anında okur).
- Ana ekran simgesi (apple-touch-icon) yok: simge dosyası N26/N2 simge takımıyla birlikte (K13). Şimdilik iOS sayfanın küçük görüntüsünü kullanır.
