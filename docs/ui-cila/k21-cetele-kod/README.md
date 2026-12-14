# K21 (N29) puan tablosu C "kahvehane çetelesi": kod

Kullanıcı kararları:
- üslup "C: kahvehane çetelesi";
- el yazısı "yalnız başlık ve süslerde";
- "defter görünümü sadece puan tablosu için geçerli el sonlarında veya sıralamada eski görünüm korunacak";
- Caveat indirme onayı (fonts.google.com).

El sonu, oyun sonu (kürsü) ve sıralama ekranlarına dokunulmadı.

## Ne değişti

- `TableScene.showScores`: tasarım paketindeki C maketinin (`../k21-puan-kagit/maket-k21.js`) oyuna geçmiş hâli. Gerçek veriyle çalışır: biten eller, süren elin cezaları, takım modu, uzun adlar.
  - Kraft kâğıt (900 × 660) ve kurşun kalem sütun çizgileri.
  - Elin kazananı kırmızı kalemle kutulu; süren el taralı satırda ("sürüyor · ceza").
  - Toplam üstte ve altta kalın çizgi arasında.
  - Başlığın yanında çetele çentikleri: biten her el bir çizik, beşte bir kırmızı çapraz.
  - Eşli modda takım rozeti + "Takım A/B" altında iki oyuncunun adı.
- `ui/cetele.ts`: kâğıt, kalem çizgisi (tekrarlanabilir titreme), çentik, kutu, tarama yardımcıları. Ayrıca ortak taban yardımcısı `onBase`.
- `openOverlay(..., panelli = false)`: bu pencerede oyunun yeşil paneli çizilmez, kâğıt kendi zeminidir. Öbür pencereler aynı.
- El yazısı yalnız "PUAN TABLOSU" başlığında ve "Toplam"da. Rakamlar, adlar, kural adları, "sürüyor · ceza", "Düşük puan iyidir" Nunito.

## Yazı tipi

- `apps/client/src/fonts/caveat-700-tr.woff2`: Caveat 700, Google Fonts'un kendi alt küme hizmetiyle (`text=`) yalnız Türkçe büyük/küçük harfler, rakamlar ve temel noktalama. **45,2 KB** (tam latin + latin-ext 70,6 KB).
- Lisans `Caveat-OFL.txt`: SIL OFL 1.1, yazı tipinin kendi telif satırıyla. Lisansın tam metni Nunito paketindeki OFL ile aynıdır.
- Harf denetimi: 97 karakterin hepsi Caveat'tan çiziliyor, yedek yazı tipine düşen yok (`caveat-turkce-harf.png`).
- Açılışı yavaşlatmaz:
  - `@font-face` yalnız tanım;
  - masa kurulduktan 2,5 sn sonra boşta yüklenir;
  - tablo daha önce açılırsa önce yedek yazıyla çizilir, yazı tipi gelince başlık ve "Toplam" yeniden ölçülüp yerine oturur (denendi).
- Derlemede ayrı dosya (`assets/caveat-700-tr-*.woff2`).
- Caveat harfleri kendi genişliğinden sağa taşar (son "U" kesiliyordu). Yazıya sağdan 12 px pay verildi; çizgi ve çentik yerleşimi payı hesaba katmaz.

## Ölçüm (1280; tekli/eşli × 14 el + süren · 15 el bitti · 3 el + süren · boş)

| Durum | yazı | bindirme | kâğıttan taşma | aynı satırda en yakın iki yazı | en küçük yazı |
|---|---|---|---|---|---|
| tekli 14 + süren | 107 | 0 | 0 | 8,5 px | 13 px (kısalan uzun ad) |
| eşli 14 + süren | 77 | 0 | 0 | 8,5 px | 13 px (iki oyuncu adı satırı) |
| tekli 15 bitti | 107 | 0 | 0 | 25,5 px | 13 px |
| eşli 15 bitti | 77 | 0 | 0 | 12 px | 13 px |
| tekli 3 + süren | 40 | 0 | 0 | 8,5 px | 13 px |
| boş ("Henüz biten el yok") | 16 | 0 | 0 | 32,5 px | 13 px |

- Mürekkep kutuları her yazının kendi tuvalinden alındı (alfa > 128).
- En küçük yazı 13 px yalnız sığmayan adın küçülmüş hâlidir; geri kalan ≥ 14 px.

**Ortak taban (istişare ilkesi):**
- Her satırda el no, kural adı, ×2, "sürüyor · ceza" ve puanlar aynı taban çizgisinde (fark 0 px).
- "Toplam" (Caveat 28) toplam puanlarla aynı tabanda; önce 1,5 px yukarıdaydı.
- Başlık satırı: "El", "Kural" ve küçülen ad aynı tabanda (önce 0,5 px).
- Tek istisna: eğik "PUAN TABLOSU" başlığı ile sağ uçtaki "Tekli oyun · 15 el". İkisi sayfanın iki ucunda, kardeş değil; başlık tek başına duran yazı.

**812 (iPhone mini, tuval 667 × 375):** `812-tekli-dolu.jpg`, `812-esli-dolu.jpg` gerçek CSS boyunda. Yerleşim 1280 ile aynı (tuval ölçeklenir). Küçük yazı / dokunma hedefi konusu K25a raporundaki genel bulguyla aynı (K25b).

## Dosyalar

- `k21c-genel.jpg`: altı durum bir arada.
- `1280-{tekli,esli}-{dolu,son}.jpg`, `1280-tekli-erken.jpg`, `1280-tekli-bos.jpg`: tam boy.
- `812-*.jpg`: gerçek CSS boyunda.
- `caveat-turkce-harf.png`: Caveat 700 Türkçe harf denetimi.
- Örnek veri: oyunun kendi masa sahnesinde, `history` ve `extraPenalties` doldurularak (tester adı yerine 32 geniş karakterli "W…" ad).

## Düzeltme: kazananın puanı elle yuvarlak (kullanıcı, 14.12.2026)

Kullanıcı: "madem el yazısına önem verilmiş, - puanların dikdörtgen çevresini de elle çizilmiş gibi yuvarlak içine alınsın".

- Kırmızı dikdörtgen yerine kırmızı kalem halkası (`ui/cetele.ts` `penOval`):
  - tek çizgi; uçlar tam kapanmaz ya da biraz üst üste biner;
  - kalem basıncı: uçta ince, ortada kalın (şerit dolgu);
  - 4 biçim (başlangıç açısı, eğim, dalga, açık/üst üste) satıra göre sabit: tablo her açılışta aynı.
- Boyut: rakamın mürekkep ortasında, genişliği rakama göre, en çok sütun yarısı − 7 px. −200 de sarılır.
- Ölçü (tekli + eşli, 14'er halka):

| Ölçü | Tekli | Eşli |
|---|---|---|
| Sütun çizgisine en az | 20,3 px | 69,4 px |
| Üst/alt satır rakamına en az | 7,4 px | 7,4 px |
| Yan sütun rakamına en az | 56,4 px | — |
| Halkanın içinde rakama pay | 8 px | 8 px |

- Bindirme 0, kâğıttan taşma 0, en küçük yazı 13 px.
- Çizgi uçları: süren el taraması ve başlık alt çizgisi artık Toplam'ın iki kalın çizgisiyle aynı x'te başlayıp bitiyor. Önce sağda taşıyordu: tekli ~4 px, eşli ~40 px.
- "Tekli oyun · 15 el" yerinde.
- Görüntüler:
  - `halka-1280-tekli.jpg`, `halka-1280-esli.jpg`;
  - `halka-812-*.jpg` (667×375 tuval, gerçek CSS boyu);
  - `halka-yakin-2x.jpg` (2× yakın).
