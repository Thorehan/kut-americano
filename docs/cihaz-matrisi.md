# Cihaz matrisi ve uyum (K25a)

Karar N35 (2026-12-13): desteklenen en eski sürümler **iOS 15+** ve **Android 9+**. Bu belge hedef cihaz listesini, eşikleri, başarım bütçesini ve iOS 15 / Android 9 uyum taramasını tutar. Ölçüm aracı: `npm run ekran-denetimi` (`apps/client/tools/ekran-denetimi/`).

## 1. Hedef cihazlar (yatay CSS görünüm alanı)

| Cihaz | CSS | DPR | Oran | Platform | Donanım sınıfı |
|---|---|---|---|---|---|
| iPhone SE (2./3.) | 667×375 | 2 | 16:9 | iOS | orta |
| iPhone 12/13 mini | 812×375 | 3 | 19,5:9 | iOS | orta |
| iPhone 14/15 | 844×390 | 3 | 19,5:9 | iOS | yüksek |
| iPhone 15 Pro Max | 932×430 | 3 | 19,5:9 | iOS | yüksek |
| iPad (9. nesil) | 1080×810 | 2 | 4:3 | iPadOS | orta |
| iPad mini (6.) | 1133×744 | 2 | 3:2 | iPadOS | orta |
| Android küçük | 640×360 | 2 | 16:9 | Android | düşük |
| Android 20:9 (Galaxy A) | 800×360 | 3 | 20:9 | Android | orta |
| Android 20:9 büyük | 915×412 | 2,625 | 20:9 | Android | orta |
| Android 21:9 (Xperia) | 960×411 | 3 | 21:9 | Android | yüksek |
| Android tablet | 1280×800 | 1,5 | 16:10 | Android | düşük |
| Masaüstü | 1280×720 · 1920×1080 | 1 | 16:9 | — | yüksek |

Kaynak: `matris.mjs`. Liste değişirse ikisi birlikte değişir.

## 2. Eşikler

| Ölçü | Eşik | Kaynak |
|---|---|---|
| Ortalama | mürekkep ortası ↔ kutu ortası ≤ 1 px (Türkçe işaretsiz) | kullanıcı kuralı (ortalama ilkesi) |
| Kesilme / bindirme | 0 (bindirme > 0,5 px) | kullanıcı kuralı |
| En küçük yazı | 13 dünya px | §60 8(a) kararı. "14 px" genel kuralı (8(b)) için karar yok |
| Dokunma hedefi | iOS ≥ 44 pt, Android ≥ 48 dp | N35 |

## 3. Başarım bütçesi

| Sınıf | Taklit | Masa | İlk açılış | Bellek | Durum |
|---|---|---|---|---|---|
| orta Android | CPU 4×, hızlı 4G | ≥ 30 kare/sn | ≤ 5 sn | ≤ 300 MB | zorunlu (aşılırsa çıkış 1) |
| düşük Android | CPU 6×, hızlı 4G | ≥ 30 kare/sn | ≤ 5 sn | ≤ 300 MB | uyarı (karar yok) |

## 4. Uyum — iOS 15 / Android 9

**Söz dizimi:** Vite'ın varsayılan derleme hedefi (es2020 · safari14 · chrome87) iOS 14+ ve Chrome 87+ için çevirir; iOS 15 güvende.

**Çalışma anı API'leri ve CSS** (`uyum.mjs`, derlenmiş dist üzerinde):
- Bulunan tek sorun: `MenuScene.showInvite` içindeki `liveInvites().at(-1)`. `Array.prototype.at` iOS 15.4'te geldi; 15.0–15.3'te davet şeridi açılırken TypeError verirdi. K25a dalında dizinle değiştirildi; ikinci taramada 0 bulgu.
- Phaser 3.90 ve öteki kütüphanelerde iOS 15.0'da olmayan API çıkmadı (`structuredClone`, `Object.hasOwn`, `findLast`, `toSorted`, `randomUUID`, `requestIdleCallback`, `OffscreenCanvas`, geriye bakan düzenli ifade, static blok taranmıştır).
- CSS: `:has`, `dvh`, `@container`, `color-mix`, `text-wrap` yok. `inset` iOS 14.1+.

**Android 9:**
- Tarayıcıda Chrome Play Store'dan güncellenir; Chrome 87+ hedefimiz sorun değil.
- Uygulama (Capacitor 8, `minSdkVersion 24` = Android 7): sistem WebView'i güncellenmemiş bir Android 9 cihazında WebView 69 kalabilir. Bu sürüm bizim derlememizi (isteğe bağlı zincirleme `?.` Chrome 80+) ayrıştıramaz → siyah ekran.
- Capacitor'ın `android.minWebViewVersion` ayarı (varsayılan 60) bu durumda kendi "WebView'i güncelle" sayfasını gösterebilir. Öneri: `minWebViewVersion: 87`. **Karar bekliyor** (uygulama ayarı).

## 5. İlk koşu (2026-12-13, origin 0557891 + K25a)

Tam rapor: `docs/ui-cila/k25a-ekran-denetimi/ilk-kosu.md`. iPhone mini'de 17 durum: `iphone-mini-durumlar.jpg`. 13 cihaz × 17 durum, 13 dk.

| Ölçü | Sonuç |
|---|---|
| açılamayan durum | 0 |
| kesilme | 0 |
| bindirme | 0 |
| ortalama | 42 (hepsi düğme) |
| küçük yazı | 2 |
| dokunma (< 44 pt / 48 dp) | 193 öğe-durum |
| uyum "kırar" | 1 → düzeltildi → 0 |
| sayfa istisnası | 0 |

- **Ortalama (42):**
  - İkonlu düğmelerde grup ortası sağa 1–2,5 px kayık (ör. "ONLINE OYNA" 2,5, "BAŞLA" 4,5). Nedeni: yazının koyu konturu mürekkebe dahil, ikonun konturu yok.
  - Yalnız beyaz dolguya göre (ekran görüntüsünden) kayma 0,7–2,8 px.
  - Sekme ve çip düğmelerinde dy −1…−1,2 (yazı biraz yukarıda).
  - İkisi de Button bileşeninden geliyor → K26 kapsamı (cap-height ortalaması + ikon grubu).
- **Küçük yazı (2):** takım modunda koltuk takım rozetindeki "A" / "B" harfleri 10 px (812'de 5,2 CSS px). §60 8(a) eşiği 13 px.
- **Dokunma:**
  - Telefonlarda tuval 640–764 CSS px genişliğe iniyor; 1 dünya px = 0,50–0,60 CSS px. 44 pt için 74–88 dünya px gerekir. Oyunun çoğu düğmesi 52–60 px yüksek, yani 26–35 CSS px.
  - Bütün telefonlarda masa düğmeleri, ıstaka taşları, alt sekme çubuğu ve üst çipler eşiğin altında. iPad'de (0,84–0,89) çoğu geçiyor.
  - Bu, K24 adım 2'nin (geniş ekranı kullanma) ve K25b'nin ana girdisi.
- **Başarım** (CPU 4×, 800×360, ağ "hızlı 4G"):
  - ilk açılış 6,8 sn (bütçe 5 sn ✗); menü 8,3 kare/sn; dağıtım 9,4; masa 3,2 kare/sn (bütçe 30 ✗); bellek 26 MB ✓.
  - CPU 6×: açılış 12,6 sn, masa 1 kare/sn.
  - **Yavaşlatmasız (1×) bile masa 19–22 kare/sn** (menü 62, boş sayfa 120; masaüstü i7 + HD 630).
  - Profil: masa karesinin yarıya yakını Phaser Graphics'in her karede yeniden üçgenlenmesi (earcut + batchFillPath). Masada 39 Graphics, karede ~9.700 çizim komutu; koltuk yanlarındaki 8 taş yığını kabının her biri 683 komut. Menüde 15 Graphics / ~3.000 komut.
  - Önerilen iş (ayrı, karar bekliyor): durağan Graphics'i bir kez dokuya pişirmek (`generateTexture` / RenderTexture). Masa 3–5 kat hızlanabilir; ölçümle doğrulanır.
