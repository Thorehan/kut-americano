# §71 Deste — kod sonucu (A: gerçek yığın)

Karar: ISTISARE "Karar §71 deste". Tasarım paketi dal `deste-71` (`docs/ui-cila/deste-71/PLAN.md`).
Görüntüler çalışan koddan (dal `deste-71-kod`, solo oyun, 1280 ve 812). Durumlar deste sayısı elle ayarlanarak çekildi.

## Ne değişti

| Parça | Şimdi |
| --- | --- |
| Ortadaki yığın | Her taş bir katman (2,6 birim), alt kenar sabit (y 317). Ortadaki sayı = kalan − 5 × bekleyen beşli (49 → 9, 43 → 3, 42 → 7, 0 → 0). `DeckPile`, `deckMath.centerCount`. |
| Çekme | Taş yığının üst yüzünden kalkar (`deckFrom()`; rakip çekişi, yan taş isteği ve işlek de). |
| Beşli girişi | Kayma 350 ms (bugünkü gibi); yığın beşli varınca 120 ms'de 5 katman yükselir, beşli o an söner. Azaltılmış animasyonda kayma yok, yığın anında 7 olur. |
| 0 taş | İnce boş yuva çizgisi (beyaz, %28). |
| Fare üstü | Üstteki taş 8 birim kalkar; 8–9 katmanlık yığında halkaya ≥4 birim kalacak kadar (8 katmanda 4,8, 9'da 2,2). |
| Sayı | Halkanın altında, `DECK.y + 67` (y 339–356). |
| "İSTEK YOK" | **Sayıyla aynı satırda, sağında**; ikisi birlikte ortalanır (aşağıda neden). Açılışta büyüme 1,5 → 1,15 (yanındaki sayıya değmesin). |
| Hata | `create()` içinde `claimTag = null`, `claimClosedRound = -1`. |
| §70 vitrin | Taş arkası çerçevesi yeni yığına göre (`[604, 215, 72, 108]`); yakın görünümde de gerçek yığın (7 katman). |
| Kaçınma | Durum yazısının boş yer arayıcısı sayıdan ve "İSTEK YOK" hapından kaçar; kendi balonum "İSTEK YOK"tan kaçar. Rozetin sınırı artık hapın kendisi (kabın `getBounds`'u yalnız yazıyı, 59×13, ölçüyordu; hap 78×23). |

## Kararın dışına bir adım: "İSTEK YOK" sayının yanında

Karar "İSTEK YOK onun altına (DECK.y+98)" diyordu. Ölçümde altta kendi per alanına biniyor:

| Kendi perlerim | `DECK.y+98` altta (y 358,5–381,5) | Seçilen: sayının sağında (y 336–359) |
| --- | --- | --- |
| Normal, tek sıra (taşlar 388,2'den) | 6,7 (çerçeveye 3,7) | 29,2 |
| Normal, iki sıra (381,3'ten) | **−0,2 (değiyor)** | 22,3 |
| Ray açık, tek sıra (365,2'den) | **biniyor** | 6,2 |
| Ray açık, iki sıra (358,3'ten) | **biniyor** | **−0,7 (değiyor)** |

Yan yana düzen üç durumu çözer. Kalan tek dar durum: ray açık + iki sıra per + son 5 taş; sayı ve rozet üst per sırasına 0,7 birim değer. Eski yerleşimde (rozet `DECK.y+84`) ray tek sırada bile 2,3 biniyordu. Tam çözüm ray açıkken per alanının üstünü 363'e indirmek olur (ray perleri tek sırada küçülmez, iki sırada 0,16'ya iner); §39 kararına dokunduğu için istişarenin.

## Bindirme ölçümü (1280 mantıksal)

| Aralık | Birim |
| --- | --- |
| Yığın köşesi ↔ halkanın iç kenarı (1–9 katman, durur) | 23,9 … 6,2 |
| Aynısı, fare üstünde | 17,5 … 4,2 |
| Yığının alt köşesi ↔ halka | 7 |
| Halkanın dış alt kenarı (332) ↔ sayı | 7 |
| Halka ↔ "İSTEK YOK" | 4 |
| Sayı ↔ "İSTEK YOK" (yatay) | 8 |
| "İSTEK YOK" ↔ §66 uyarı şeridi (460,5) | 101,5 |
| Kendi per alanı | yukarıdaki tablo |

## Denendi

- Birim testi `test/deckMath.test.ts` (3 test): ortadaki sayı, köşe + orta = kalan, bekleyen beşli. İstemci 9/9; çekirdek 317 testin 316'sı geçti, `istaka-tasma-69` benzetimi tüm takımda 30 sn zaman aşımına düştü, tek başına geçti (çekirdeğe dokunulmadı). `tsc` ve `vite build` temiz.
- Tarayıcıda (gizli pane, kareler elle ilerletildi):
  - 49/25/10/5/1/0: `d71-kod-{tam,yari,son10,son5,son1,bos}`.
  - Beşli girişi: `d71-kod-ekleme-{once,kayarken,sonra}`; katman sırası 3 → 5 → 7, beşli varınca. Azaltılmış: `d71-kod-ekleme-azanim` (anında 7).
  - Gerçek çekme: yığın 4 → 3, taş ıstakaya uçtu. Kalkış noktası `topY()` ile aynı (270,6).
  - Fare üstü: `d71-kod-fare-ustu-{8,6}`; 8 katmanda kalkış 4,8, 6 katmanda 8.
  - Hata düzeltmesi: ikinci oyun, öğreticiden sonra, §70 önizlemesinden sonra. Üçünde de `claimClosedRound` −1'den 0'a geçti, rozet canlı (78×23), "Son 5 taş" duyurusu çıktı: `d71-kod-hata-{ikinci-oyun,ogretici-sonrasi,vitrin-sonrasi}`.
  - §70 vitrin: `d71-kod-vitrin-arka` (yığın 9 katman, çerçeve sarıyor, yakın görünümde 7 katman).
  - Kesit: `1280-d71-kod-kesit.png` (üst: 6 durum; alt: beşli girişi, azaltılmış, fare üstü).
- Denenmedi:
  - İzleme ekranı (çevrimiçi oda gerekir). `SpectateScene` desteyi yalnız yazıyla gösterir; bu kodda değişmedi.
  - Telefonda dokunma.
  - Gerçek tempoda hareket akıcılığı: gizli pane'de tween'ler duvar saatine göre ilerledi, kareler elle adımlandı.
