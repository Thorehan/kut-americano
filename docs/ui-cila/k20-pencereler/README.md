# K20 (N28) — açılır pencereler oyunun dilinde: kod

Karar: "Evet, kodlansın" → öneri A (yalnız görünüm; davranış aynı). Tasarım paketi: dal `pencere-dokumu-k20` (ba59ee3).
Bu dal (`pencere-k20-kod`) 2fe2371'den.

![1280](kod-1280.jpg)

## Değişen

- `apps/client/src/ui/htmlPrompt.ts` — yedi pencerenin tek kaynağı:
  - panel = `panel()` (turkuaz kenar, koyu dış hat, üst ışık bandı, köşe yıldızları);
  - başlık = `header()` (safran şerit panelin üst kenarına oturur; yüz 38 px + 6 px dudak; BÜYÜK HARF);
  - düğmeler = `Button` görünümü (İptal turkuaz cam 128 px; ana eylem yeşil, hesap silmede kırmızı; sığmazsa 18 → 15 px);
  - giriş = oluk (koyu iç, turkuaz kenar, altın imleç); öneri çipleri küçük turkuaz düğme.
  - Panel en az şerit + 60 px (ekranın %92'sini geçmez); üstte 26 px pay (klavye açıkken şerit kesilmez).
- `apps/client/src/scenes/MenuScene.ts` — SON ONAY çağrısına `danger: true` (kırmızı "Hesabı Sil").
- Klavye, yapıştırma, şifre gizleme, canlı ad denetimi, Esc/Enter, dışarı dokununca kapanma: değişmedi (DOM'da).

## Ortalama (yeni ilke)

Tasarım maketindeki hata ("SON ONAY" şeridin yukarısında): CSS satır kutusu iniş payı da ayırdığı için büyük harfler yukarıda kalıyordu.
Kodda her yazı (başlık, düğmeler, öneri çipleri) pencere açılınca ölçülüp yüzünde ortalanır (`centerInk`):
taban çizgisi DOM'dan, mürekkep yazı tipinden; dikeyde Türkçe işaretler (İ noktası, Ş/Ç çengeli) hesaba katılmaz, yatayda harf yan boşlukları düzeltilir.

- Ölçüm (8 pencere × 1280×720 ve 812×375): başlık dx −0.2…0.1, düğmeler dx −0.1…0.2; dikey (işaretsiz) 0. İşaretli hâlde İ'li yazılar (İptal, İstek, İzle) −2, Ç/Ş'li başlıklar +2 — fark yalnız işaretin kendisi.
- Bağımsız denetim (ekran görüntüsünün pikselleri, 812×375, 1:1): SON ONAY şeridi yüz y 10–48 (orta 29.0), yazı + kontur y 18–39 (orta 28.5) → −0.5 px. `kod-serit-ortalama.jpg`.

![şerit](kod-serit-ortalama.jpg)

## Diğer ölçümler

Her iki boyutta, 8 pencere: kesilme 0 (ilk koşuda "ARKADAŞININ OYUN ADI" kesiliyordu: panel genişliği şeridin kısılmış genişliğinden hesaplanıyordu → yazının kendi genişliği; düzeldi), bindirme 0, pencere ve şerit ekranda, şerit panelin içinde, öğeler arası en dar boşluk 6 px.

## Dokunulmayan

- `index.html` açılış ekranı ("Yeniden dene") — istişare kararıyla dudak eklendi, aşağıda "Kod ekleri".
- Phaser pencereleri zaten oyunun dilinde.

Görseller: `kod-1280.jpg`, `kod-812.jpg`, `kod-serit-ortalama.jpg`. Ölçüm betiği: `olcum-k20.js` (tarayıcıda, menü açıkken: `k20b.open(ad)` → `k20b.measure()`).

## Kod ekleri (istişare K20 kararı)

### Klavye açık — 8 pencere × 812×190 (iPhone yatay, klavye açıkken görünen alan)
Giriş kutusuna odaklanınca ve pencere kaydırılınca:

| Pencere | şerit üstü (kaydırma başı) | odakta giriş (y) | kaydırma payı | sonda düğmeler (y) | kesilme / bindirme | en dar boşluk |
|---|---|---|---|---|---|---|
| ad | 6 | 87–139 ✓ | 102 | 81–133 ✓ | 0 / 0 | 6 |
| ad (alınmış + öneriler) | 6 | 87–139 ✓ | 146 | 25–133 ✓ | 0 / 0 | 6 |
| hediye kodu | 6 | 110–162 ✓ | 76 | 102–154 ✓ | 0 / 0 | 10 |
| son onay | 6 | 110–162 ✓ | 76 | 102–154 ✓ | 0 / 0 | 10 |
| oda kodu | 6 | 64–116 ✓ | 30 | 102–154 ✓ | 0 / 0 | 14 |
| arkadaş adı | 6 | 64–116 ✓ | 30 | 102–154 ✓ | 0 / 0 | 14 |
| test araçları | 6 | 91–143 ✓ | 57 | 102–154 ✓ | 0 / 0 | 10 |
| test oda kodu | 6 | 91–143 ✓ | 57 | 102–154 ✓ | 0 / 0 | 10 |

Şerit hiçbirinde kesilmiyor (üst 6 px), giriş odakta tam görünüyor, düğmeler kaydırılınca tam görünüyor. Ortalama düzeni klavyeden etkilenmez (aynı ölçüler). Görüntü: `kod-klavye-acik.jpg`.
Sınanmadı: gerçek iOS klavyesi (görsel görüntü alanı küçülür, düzen alanı küçülmez; tarayıcı odaktaki girişi kendi kaydırır) — bu ölçüm düzen alanı 190 px olan en kötü durum.

### Boot "Yeniden dene" düğmesi — oyunun yeşil düğmesi
`apps/client/index.html` `.boot-fail button`: yüz #5fe08a→#21a957, üst ışık bandı, sağ üst köşe yıldızı, 5 px dudak #11743a, koyu dış hat, yazı gölgesi (htmlPrompt `buttonCss` ile aynı); basınca 3 px iner. Yükseklik max(48 px, 7vh), yan pay max(34 px, 5vh) — yıldız yazıya değmez.
Ölçüm (800×360): yazı 17 px, kutu 177×48, ortalama dx 0,3 / dy −0,5, yazı ↔ yıldız 6,3 px, kesilme yok. Görüntü: `boot-yeniden-dene.jpg` (önce / sonra).

### Ortak taban çizgisi (istişare ortalama ilkesi eki, dal `k20-taban`)
Düğme ve çip yazıları artık büyük harf yüksekliğine (cap) göre ortalanır: aynı satırdaki kardeşler aynı taban çizgisinde durur; "p/y/g" kuyruğu ve Türkçe işaretler hesaba girmez. Başlık şeridi (tek başına) mürekkep ortasıyla kalır.
Ölçüm (1280, 8 pencere; taban y px — İptal / yanındaki):
| Pencere | önce | sonra |
|---|---|---|
| ad | 427,5 / 428 | 429,5 / 429,5 |
| hediye kodu | 435,5 / 437 | 437,5 / 437,5 |
| son onay | 435,5 / 437,5 | 437,5 / 437,5 |
| oda / arkadaş | 412,5 / 414 | 414,5 / 414,5 |
| test araçları / test oda | 426 / 427,5 | 428 / 428 |
| öneri çipleri (3) | 390 / 390 / 390 | 390,5 / 390,5 / 390,5 |
Sonra her düğmede cap ortası ↔ yüz ortası 0 px; eski mürekkep ölçüsüyle "İptal" +2, "2 video izle · Kaydet" +1,5 (kuyruklar aşağıda kalır — ilke gereği).
