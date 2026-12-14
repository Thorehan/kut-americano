# §74 "Biten el" tek pencere: kod

- Tasarım: [biten-el-tek-74](../biten-el-tek-74/README.md), dal `biten-el-tek-74` d818a88.
- Kararlar: ISTISARE "Kararlar §74 'Biten el' tek pencere (2026-12-14)".
- Görüntüler çalışan oyundan alındı: yerel istemci, `TableScene`.
  - El durumu kuruldu, gerçek motorun `finishRound`'u çağrıldı.
  - El sonu tablosunu `showRoundResult`, pencereyi yeni `showFinishView` çizdi.
  - Bu kez üstüne çizim yok.
  - Örnek eller uydurmadır. Ölçüm betiği: [olcum-k74.js](olcum-k74.js).

## Ne değişti

- **Açılış** (karar: tablodan, dokununca): el sonu tablosunda bitirenin satırında Istaka sütununa **"Biten el · gör ›"** hücresi.
  - Hücrede kupa, bitiren taş(lar) ve kat rozeti (×2/×4) var.
  - Dokununca pencere açılır.
  - Bugünkü akış değişmez: tablo, satırlar, "Istakayı gör" aynen.
- **Deste bitti** (karar: "Masayı gör"): kimse bitiremediyse tablonun alt başlığının altında **"Masayı gör ›"** düğmesi.
  - Aynı pencere, bitiren şeridi olmadan, dört oyuncu satırıyla açılır.
- **Pencere** (`ui/finishView.ts`):
  - Ölçü: 1200 × 654 (deste bittiyse 606).
  - Üstte bitirenin şeridi: ad, BİTİRDİ, eşlide takım, puan + hesap.
    - Perler 0,40'ta; sığmazsa 0,34'e küçülür ve iki sıra olur.
    - Yanında ATTI sütunu, sağda ORTAYA VURDU kutusu: bitiren taş(lar), tür ve kat.
  - Öbür oyuncular için birer satır: ad · per sayısı/açmadı · takım · puan + hesap | AÇTIĞI PERLER | ISTAKADA · N taş | ATTI.
- **Şartlar (istişare):**
  - **Puanlar gerçek hesap.** Pencere ve tablodaki hap aynı yardımcıyı kullanır (`view/finishPlan.ts` `seatPoints`). Tablonun eski satır içi hesabı bu yardımcıya taşındı, sonuç aynı. Hesap yazısı puanın yanında, ortak taban çizgisinde: "+74 puan 37 ×2", bitiren "−100 puan −50 ×2".
  - **"+2" yerine "ve 2 taş daha":** ATTI'da en üstteki taşın altında.
  - **Görünür Kapat düğmesi.** Dışarı ve pencereye dokununca kapanma da sürüyor ("Istakayı gör" gibi). El sonu penceresi kapanınca (yeni el başlayınca) bu pencere de kapanır.
  - **Istaka şeridi = takılı ıstaka** (K11 `rackOf`): kendin için profildeki, diğerleri için kartla gelen.
    - Taşlar dizilim sırasıyla: kendi ıstakam aynen; online'da sunucudan gelen dizilim; yoksa perlere göre (`rackRows`).
    - Tek şeride inerken gruplar arasında tek boşluk kalır. 14 taş sığar; 16 taş küçülerek sığar.
  - **"Başkasının perine işledi" ayrımı yok** (bu tur). İşlenen taş sahibinin perinde görünür.
  - **Ortalama:**
    - Tek başına duran yazılar mürekkebine göre ortalanır: alt başlık, ORTAYA VURDU, bitiş satırı, hücredeki ×N (`ui/text.ts` `inkCenterY`).
    - Satırda ad, durum, takım ve puan aynı sol kenarda; puan ile hesap ortak taban çizgisinde (`setBaseline`).
    - Başlık şeridi oyunun ortak `header()` bileşeni; ona dokunulmadı.
- **"Ortada neler vardı"** ayrı bölüm olarak yok, yerinde gösterilir:
  - ortaya vurulan taş: ORTAYA VURDU kutusu;
  - her oyuncunun atma yığını, bitiren dahil: ATTI sütunu;
  - destede kalan taş: alt başlık;
  - perler: sahibinin satırı.
- **Online:**
  - `viewFor` el bitince herkesin elini açıyor; atılanlar, sahipli perler, bitiren taş ve deste sayısı zaten gidiyor.
  - **Sunucu değişikliği yok.** Test: `packages/core/test/biten-el-74.test.ts`.

## Görüntüler

| Durum | 1280 | 812 |
|---|---|---|
| El sonu tablosu, tekli: bitirenin satırında hücre (okey ×2) | [1280](1280-tablo-tekli.jpg) | [812](812-tablo-tekli.jpg) |
| El sonu tablosu, deste bitti: "Masayı gör ›" | [1280](1280-tablo-deste.jpg) | [812](812-tablo-deste.jpg) |
| El sonu tablosu, eşli: hücre | [1280](1280-tablo-esli-okey.jpg) | [812](812-tablo-esli-okey.jpg) |
| El sonu tablosu, eşli, deste bitti | [1280](1280-tablo-esli-deste.jpg) | [812](812-tablo-esli-deste.jpg) |
| Normal bitiş | [1280](1280-normal.jpg) | [812](812-normal.jpg) |
| Okey ile bitiş ×2 | [1280](1280-okey.jpg) | [812](812-okey.jpg) |
| Çift okey ×4 | [1280](1280-ciftOkey.jpg) | [812](812-ciftOkey.jpg) |
| Elden Bitme (herkeste 14 taş) | [1280](1280-elden.jpg) | [812](812-elden.jpg) |
| Çift Eli · okey ×4 | [1280](1280-cift.jpg) | [812](812-cift.jpg) |
| Deste bitti (dört satır) | [1280](1280-deste.jpg) | [812](812-deste.jpg) |
| Eşli: ortak bitirdi, okey ×2 | [1280](1280-esli-okey.jpg) | [812](812-esli-okey.jpg) |
| Eşli: deste bitti | [1280](1280-esli-deste.jpg) | [812](812-esli-deste.jpg) |
| Eşli: Çift Eli | [1280](1280-esli-cift.jpg) | [812](812-esli-cift.jpg) |

812 görüntüleri aynı çizimin 667 × 375 tuvale küçültülmüşüdür (K21'deki gibi).

## Ölçüm

`k74k.measure()` pencerenin bütün yazı, simge ve taşlarını tarar.

**Neye bakıldı:**
- her öğe çifti arasında en az 4 px aralık; aynı perin/şeridin 2 px bitişik taşları sayılmaz;
- "…" ile kısalan yazı;
- 13 px altı yazı;
- ıstaka şeridinden taşan taş;
- pencereden taşan öğe.

| Durum | Öğe | 4 px altı | Kısalan | 13 px altı | Istaka taşması | Pencere taşması |
|---|---|---|---|---|---|---|
| normal | 86 | 0 | 0 | 0 | 0 | 0 |
| okey | 86 | 0 | 0 | 0 | 0 | 0 |
| çift okey | 84 | 0 | 0 | 0 | 0 | 0 |
| Elden Bitme | 97 | 0 | 0 | 0 | 0 | 0 |
| Çift Eli | 89 | 0 | 0 | 0 | 0 | 0 |
| deste bitti | 81 | 0 | 0 | 0 | 0 | 0 |
| eşli okey | 89 | 0 | 0 | 0 | 0 | 0 |
| eşli deste bitti | 85 | 0 | 0 | 0 | 0 | 0 |
| eşli Çift Eli | 92 | 0 | 0 | 0 | 0 | 0 |

**Düzeltilen:** eşlide "açmadı" ile "Takım A" arası 3,5 px'ti; takım satırı 2 px aşağı alındı.

**Hariç tutulanlar:**
- "Kapat" yazısı kendi düğmesinin üstündedir; sayılmadı.
- El sonu tablosundaki yeni hücre ve düğmenin çevresinde 4 px altı yok.
- Tablodaki ıstaka simgelerinin sırtı dönük küçük taşları zaten bitişik çizilir; o ölçüme dahil edilmedi.

## Denenmedi

- **İki istemcili online.** Görünüm testi var (`biten-el-74.test.ts`), canlı oda kurulmadı.
- Gerçek telefon.
- İzleme ekranı (`SpectateScene`): el sonu tablosu yok, kapsam dışı.
