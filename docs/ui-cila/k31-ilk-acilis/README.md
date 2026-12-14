# K31: ilk açılış ≤ 5 sn @CPU 4×

Bütçe (N35, ekran denetimi `BUTCE`): orta Android (Galaxy A 20:9, CPU 4×), "hızlı 4G" (9 Mbit/sn, 60 ms), önbelleksiz;
ilk açılış = sayfa açılışından yükleme ekranının (#boot) solmaya başlamasına kadar.

| Ölçü (orta Android, CPU 4×) | önce (9d4c4a7) | sonra |
|---|---|---|
| ilk açılış, `--durum menu-acilis` koşuları | 6701 ms | 3477 · 3662 · 4966* ms |
| ilk açılış, tam matris koşusu | — | 3609 ms |
| düşük Android (CPU 6×, yalnız uyarı) | 7351 ms | 4362 · 4896 · 5535 ms |

\* ilk ölçüm, yalnız FX + table-bg + önizleme + yazı tipi değişiklikleriyle (menü zemini ve döşeme sprite'ı öncesi).
Başsız Chrome, masaüstü i7 + HD 630, VITE_E2E derlemesi. Kare hızı ölçüleri (menü/dağıtım/masa) koşudan koşuya
oynuyor (masa 24 → 39,7 / 28 / 26,6 / 28,4 kare/sn); K31 masaya dokunmaz, masa kare hızı K27'nin konusu.

## Neye gidiyordu (profil, `tools/ekran-denetimi/acilis-profili.mjs`)

Küçültülmemiş derlemede CPU 4× profil (profil kendisi yavaşlatır; oranlar önemli):

- **Tuval dokularının çizimi + GPU'ya yüklenmesi** (`_processTexture`, `createTextures` → `canvas`): ~2,1 sn öz süre.
  Chrome 2B çizim komutlarını yükleme anına erteler; yük süresi aslında çizim süresi. Menüde ölçülen dağılım
  (yavaşlatmasız): menu-bg 125 ms, 52 taş 56 ms, ıstaka 22 ms, geri kalanı < 5 ms.
- Phaser'ın açılışta derlediği FX gölgelendiricileri (PreFX/PostFX boru hatları): ~0,75 sn. Oyunda preFX/postFX yok (§63 D1).
- Menüde masa zemini (table-bg, 1920×1080) ve 43 tema önizlemesi (pass kartı 2 tanesini gösteriyor).
- Türkçe harf dosyaları (Nunito latin-ext) ilk "ğ ş ı İ" çizilince iniyordu (açılışın sonunda).

## Değişiklikler (görünüm aynı)

1. `main.ts`: `disablePreFX`, `disablePostFX` (kullanılmıyor).
2. `textures.ts` + `MenuScene.ts`: menü `createTextures(this, { tableBg: false })` → table-bg çizilmez, "bayat" işaretlenir;
   menü kurulduktan 1,8 sn sonra boşta çizilir. Masa sahnesi zaten `createTextures(this)` çağırıyor: menüden hemen
   geçilirse masa kendisi çizer (iki yol da tarayıcıda denendi).
3. `ui/pass.ts` + `textures.ts`: `createThemePreviews(scene, only?)`; pass kartı yalnız gösterdiği parçanın önizlemesini çizer
   (43 → 2). Mağaza, Usta ve set pencereleri eskisi gibi hepsini çizer.
4. `textures.ts` + `ui/hud.ts`: menu-bg yarım çözünürlükte (640×360, `MENU_BG_RES = 0.5`), `setDisplaySize` ile tam ekran.
   Yalnız üç yumuşak radyal geçiş (kenar yok); 1920×1080 çizimle karşılaştırma: en çok 3/255, ortalama 0,45/255 fark.
5. `ui/hud.ts`: çini döşeme sprite'ı dünya boyunda (1280×720), doku `setTileScale(1/S)`. Phaser döşeme sprite'ı kendi
   boyunda boş bir tuval açıp yüklüyordu (1920×1080). tilePosition doku pikselinde kalır: kayma hızı ve dönemi aynı.
6. `main.ts`: `document.fonts.load(..., 'Aa1 ğşıİ')` → latin-ext dosyaları da baştan, paralel.

## Denetim

- Tam matris (13 cihaz): açılamadı 0, kesilme 0, bindirme 0, ortalama 1 (bilinen), küçük yazı 0, dokunma 232 (bilinen),
  iç boşluk 0, dul 0; **yeni 0**; sayfa hatası 0.
- typecheck temiz; istemci testleri 57/57.

## Yeniden ölçmek

```
npm run ekran-denetimi -- --cihaz iphone-se --durum menu-acilis --uyum-yok --basarim-uyari
node tools/ekran-denetimi/acilis-profili.mjs --cpu 4 --cikti profil.json
```
