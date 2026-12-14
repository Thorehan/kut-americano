# N41b: başlıkta kontur kesikliği ("HEDİYE KODU"nun H ve U'su)

Kullanıcı: HTML pencere başlık şeridindeki "HEDİYE KODU" yazısında H'nin sol ve U'nun sağ dış konturu düz kesik.

## Kök nedenler

1. **HTML başlıklar** (`ui/htmlPrompt.ts`, `label()`): başlık yazısı `overflow:hidden` bir etikette (… kısaltması için).
   Şeridin 6 px `-webkit-text-stroke`'u harfin 3 px dışına taşar; etiketin genişliği yalnız yazının ilerleme genişliği
   olduğundan ilk harfin sol, son harfin sağ dış konturu kesiliyordu. Üst/alt tam (satır yüksekliği 38 px). Bütün
   HTML pencere başlıkları aynıydı (HEDİYE KODU, SON ONAY, ODA KODU, OYUNCU ADIN, YENİ ADIN, ARKADAŞININ OYUN ADI, TEST ARAÇLARI).
   **Düzeltme:** etikete iki yandan 4 px iç pay + aynı kadar eksi kenar (`LABEL_INK_PAD`): yerleşim ve centerInk
   ortalaması değişmez, kırpma kutusu kontur payı kadar genişler.
2. **Phaser yazıları** (`ui/inkFit.ts`): Phaser satır genişliğini harfin ilerleme genişliğinden alır, konturun yalnız
   yarısını ekler. İlerleme kutusunun dışına uzanan harf mürekkebi (T'nin solu 1 px, "El"in sağı 0,7 px) ve gölge
   kayması/bulanıklığı tuvalden taşıyordu ("Taş At" düğmesinin T'si, "Sonraki El", "Tablo", "Kapat", "AYARLAR",
   lobi kartları). Ayrıca tam sınırda biten mürekkebin kenar yumuşatma saçağı kesiliyordu ("Maç"ın ç çengeli, alt kenar).
   **Düzeltme:** §75'teki üst/alt boşluğun yatay karşılığı (`inkOverflowX`): satır başına mürekkep ölçülür, hizalama
   payı düşülür, yalnız taşan (ya da kenara 1 px'ten yakın) yazıya sol/sağ boşluk eklenir; çapa düzeltilir, mürekkep
   ekranda yerinde kalır. Aynı 1 px saçak payı üst/alt hesaba da eklendi. Harf aralıklı ya da sabit genişlikli
   yazı ölçülmez (Phaser harf harf çizer).

## Denetim aracı: "kontur kırpılması" ölçüsü

`tools/ekran-denetimi/sayfa.js`: konturlu ya da gölgeli her Phaser yazısının kendi tuvalinin en dış sütun/satırında
(alfa > 64, en az 2 piksel) mürekkep varsa bulgu (piksel taraması). HTML'de `-webkit-text-stroke` yazısının mürekkep
kutusu (measureText + yarım kontur) en yakın `overflow`'lu atasının dolgu kutusunu aşıyorsa bulgu.

| Koşu | kontur kırpılması |
|---|---|
| önce (9d4c4a7, 2 cihaz, 17 durum) | 28 (8 durumda HTML başlık + 20 Phaser yazısı) |
| yalnız yatay düzeltme | 8 (hepsi alt/yan saçak) |
| sonra, tam matris (13 cihaz) | **0** |

Tam matris (sonra): açılamadı 0, kesilme 0, bindirme 0, ortalama 1 (bilinen, K26 "Animasyon: tam"), küçük yazı 0,
dokunma 229 (bilinen; önce 232), iç boşluk 0, dul 0, kontur 0; **yeni 0**. bilinen.json değişmedi (yeni türde bulgu yok).

## Görüntüler (3×: CSS boyutunun 3 katı, en yakın komşu; üstte önce, altta sonra)

- `*-pencere-hediye.png`, `*-pencere-onay.png`: HTML başlık şeridi (1280 masaüstü + iPhone 15).
- `*-masa-tekli.png`: "Taş At" düğmesi.
- `*-menu-online.png`: lobi kartları "Kısa Maç" / "Tam Maç" (ç çengeli).
- `*-menu-ayarlar.png`: "AYARLAR" başlığı.
- `*-masa-el-sonu.png`: "Ortada taş kalmadı".

Öneki `masaustu-720` = 1280×720 @1, `iphone-15` = 844×390 @3.
