# N41: iç boşluk kuralı (Hediye Kodu penceresi ve aynı sınıf)

Kullanıcı şikâyeti: Hediye Kodu penceresinde yazı kenara yapışık, ikinci satırda tek kelime kalıyor, giriş kutusu ve düğmeler de kenara yakın.

## Kural (kalıcı)

| Yer | Eşik | Birim |
|---|---|---|
| Pencere (en az 300×160 kap), her yazı ve düğme | kenardan ≥ 24 | dünya px (1280×720); telefonda tuval küçülünce ≈ 15–16 CSS px |
| Kart (pencereden küçük kap) | yanlar ≥ 16, üst-alt ≥ 8 | dünya px |
| HTML pencere (`promptText`) | ≥ 24; genişlik < 420 ya da yükseklik < 500 ise ≥ 16 | CSS px |
| Yazı satırı | kabın iç genişliğinin en çok %88'i | |
| Dul satır | kendiliğinden bölünen yazının son satırı tek kelime olmaz | |

- Düğmenin alt kenarı 5 px dudak dahil sayılır (HTML'de dudak + 2 px koyu hat = 7 px).
- Sayılmayanlar: üst kenara oturan başlık şeridi (`header()`), kenarın üstüne bilerek konan düğme (köşedeki kapat), kartın köşesindeki sayı rozeti (seviye "1"), HTML pencere açıkken alttaki oyun.
- Ölçü ekran denetimi aracında: `iç boşluk` ve `dul satır` türleri (`apps/client/tools/ekran-denetimi`, eşikler `matris.mjs` → `ESIK.icBosluk`).

## Ölçüm (ekran denetimi, masaüstü 1280×720 + iPhone mini 812×375)

- Bulgu sayısı (masaüstü 720 + iPhone mini): iç boşluk **önce 61 → sonra 0**, dul satır **1 → 0**. Bindirme 0, kesilme 0 (önce de 0).
- Tam matris (13 cihaz, sonra): iç boşluk 0, dul satır 0, kesilme 0, bindirme 0, açılamayan durum 0, sayfa hatası 0.
  - Ortalama 67 (taban çizgisinde olmayan 25), dokunma 235 (yeni 49), küçük yazı 2 (eski). "Yeni"lerin hepsi bu turda araca eklenen durumlarda (el sonu, oyun sonu, masa menüsü, puan tablosu, oyuncu kartı, öğretici, açık pencerenin altındaki menü); yerleri değişmeyen düğmelerin eski dx farkı (K26 kapsamı), N41 taşımalarından gelen yok.
- Ham rapor depo dışında (`rapor.md`, `rapor.json`); taban çizgisi `bilinen.json` tam koşuyla yeniden yazıldı.

### HTML pencereler (bütün `promptText` çağrıları)

En az yan / alt boşluk, CSS px:

| Pencere | Masaüstü önce | Masaüstü sonra | Telefon önce | Telefon sonra |
|---|---|---|---|---|
| Hediye Kodu | 18 / 15 | **24 / 24** | 18 / 15 | **24 / 16** |
| Oda kodu (Katıl) | 18 / 15 | 24 / 24 | 18 / 15 | 24 / 16 |
| Oda kodu (İzle) | 18 / 15 | 24 / 24 | 18 / 15 | 24 / 16 |
| Arkadaşının oyun adı | 18 / 15 | 24 / 24 | 18 / 15 | 24 / 16 |
| Test araçları şifresi | 18 / 15 | 24 / 24 | 18 / 15 | 24 / 16 |
| Son onay (hesap sil) | 18 / 15 | 24 / 24 | 18 / 15 | 24 / 16 |
| Oyuncu adın (denetimli) | 18 / 12 | 24 / 24,3 | 18 / 12 | 24 / 16,3 |
| Yeni adın (denetimli) | 18 / 11 | 24 / 24 | 18 / 11 | 24 / 16 |

- Hediye Kodu notu iki dengeli satır: "Sana verilen kodu yaz / (büyük/küçük harf fark etmez)." (önce: son satırda yalnız "etmez)."). Satırlar `balanceLines()` ile: satır sayısı aynı kalır, genişlik en aza iner (eski WebView'da `text-wrap: balance` yok).
- Giriş kutusu ve düğmeler aynı iç kenarda (24 px).
- Pencere yüksekliği masaüstünde 7–12 px arttı, telefonda ±1 px. Hiçbir öğe kalkmadı, sıra değişmedi.

### Phaser pencereleri (değişen yerler)

| Yer | Öğe | Önce | Sonra | Ne yapıldı |
|---|---|---|---|---|
| El sonu | "Sonraki El" | alt 14 | 24 | düğme sırası 10 px yukarı |
| Oyun sonu | Yeni Oyun / Tablo / Menü | alt 17 | 24 | 7 px yukarı |
| Kurallar | Anladım / Öğreticiyi Oyna | alt 17 | 24 | 7 px yukarı |
| Kurallar | madde satırı | %89 | ≤ %88 | sarma genişliği W·0,88 |
| Görevler, 7 günlük giriş | "Al" | yan 16,5 · alt 14 | yan 26,5 · alt 23,8 | düğme 150×52 → 140×48; gün ızgarası 4 px yukarı (7. gün kutusuna 4 px) |
| Görevler | "Seri: N gün" | yan 22,5 | 26,5 | 4 px içeri |
| Mağaza, KP şeridi | "+100 · 5/5" | yan 12,5 | 20,5 | 8 px içeri |
| Online maç | sol tür düğmeleri | yan 15,5 | 26,5 | iki sütun 11 px sağa (sağdaki "i" 26 px) |
| Profil | Genel / Kurallar / Görünüm | üst 20,5 | 26,5 | sekmeler 6 px aşağı |
| Lobi, ODA KUR | "i" rozeti | üst 21 (yazı) | geçer | 6 px içeri (daire üstte 18, sağda 20: köşe rozeti) |
| Lobi, ad çipi | düzenle ikonu | yan 9,5 · üst-alt 7,4 | geçer | 7 px içeri, 42×42 (dokunma 48×48 kalır); ad sınırı 176 → 168 |
| Iskarta, oyuncu kartı, onay, okey işleme, öğretici seçimi, hediye sonucu, Pass, Usta, Test araçları, Lobi el seçimi | alt sıra düğmeleri | alt 15–23 | ≥ 24 | 1–9 px yukarı |

- Ölçülmeyen: K21 puan tablosu (kâğıt) ve §74 biten el penceresi kendi çizimleriyle çiziliyor (`panel()` değil); onaylı düzenlerine dokunulmadı.
- Kalan kararlar: köşe rozetleri ("i", kapat) kuralın dışında sayıldı; istenirse ayrı iş.

## Görüntüler

- [hediye-1280.jpg](hediye-1280.jpg), [hediye-telefon.jpg](hediye-telefon.jpg): Hediye Kodu önce / sonra.
- [pencere-ad-1280.jpg](pencere-ad-1280.jpg), [pencere-onay-1280.jpg](pencere-onay-1280.jpg), [pencere-oda-1280.jpg](pencere-oda-1280.jpg)
- Phaser: [el-sonu-alt.jpg](el-sonu-alt.jpg), [el-sonu-alt-telefon.jpg](el-sonu-alt-telefon.jpg), [oyun-sonu-alt.jpg](oyun-sonu-alt.jpg), [kurallar.jpg](kurallar.jpg), [gorevler-gunluk.jpg](gorevler-gunluk.jpg), [magaza-video.jpg](magaza-video.jpg), [online-turler.jpg](online-turler.jpg), [profil-sekmeler.jpg](profil-sekmeler.jpg), [lobi-oda-kur-i.jpg](lobi-oda-kur-i.jpg), [lobi-ad-cipi.jpg](lobi-ad-cipi.jpg)
