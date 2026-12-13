# K9 — masa cilası: dört üst üste binme

Dal `cila-k9`, K8 kodunun (dffa5d6) üstünde: kural kartı K8'in yeni kartı olduğu için oradan çıktı.
Bütün kareler çalışan koddan alındı (1920×1080; 1280 ve 812 küçültmeleri ayrıca). Takım masası, tohum 44,
32 karakterlik ad, 1234 puan.

![önce / sonra](k9-once-sonra.jpg)

## Ne değişti

| # | Sorun (ölçüm, eski kod) | Düzeltme | Ölçüm (yeni kod) |
|---|---|---|---|
| 1 | Yan kart: raf şeridi taş sayısına 0 px, rozete 0.5 px; "Takım B · 1234 puan" kartın 3 px dışına taşıyor | Kart 146 → 152 px; sayı/arka taşlar y +3, rozet y +7, puan 3 px aşağı; şerit kutusu sayının altına; puan `fitText` ile kart içine (14 → en az 13 px) | şerit↔sayı 4, şerit↔rozet 4.5, arka taş↔ad 4.8, rozet↔puan 6.4, puan kart içinde 4.9 px |
| 2 | Üst kart: şerit rozetin üstünde (15×5.5 px) ve uzun puanın üstünde | Sayı + arka taşlar üst satıra (y −16), arka taş ölçeği 0.18 → 0.15, şerit onların altına; puan, rozetin soluna sığacak kadar `fitText` | şerit↔sayı 4, şerit↔rozet 5.5, şerit↔puan 4.9, rozet↔puan 10 (kapalı) / 5.5 (açık) |
| 3 | Kural kartı: açıklama "fazlalık"a 0.5 px | `RULE_DESC_W` 302 → 296; fazlalık aynı yerde (x 408) | 15 sözleşmenin en kötüsü 7.5 px; en fazla 2 satır |
| 4 | "KURALI AÇTI!" gibi rakip balonu üst rakibin perlerini örtüyor (−14 px) | `seatBubbleSpot`: balon, perlerin ve atık yerlerinin 8 px yakınına giremez; üst rakipte aynı satırda sağa-sola, yandakilerde biraz yukarı denenir; yer yoksa konuşanın kendi kartının üstünde çıkar | perlere 39 px (bu masada yer bulunamadı, kartın üstüne düştü) |
| 5 | Okey kutlaması: alttaki ipucu şeridi kutlama alt yazısıyla üst üste | Kutlama başlarken ipucu şeridi 200 ms'de söner, kutlama bitince geri gelir; alt yazı değişmedi | şerit alfa 0 (kutlama boyunca) |

Kod: `apps/client/src/view/SeatView.ts`, `apps/client/src/layout.ts` (`RULE_DESC_W`),
`apps/client/src/scenes/TableScene.ts` (`okeyCelebration`, `bubble`, yeni `seatBubbleSpot`).
Protokol, kurallar, sunucu: değişmedi.

## Açık karar

- **Balonun son çare yeri.** Masada boş yer kalmayınca balon konuşanın kartında çıkıyor; birkaç saniye adı ve
  puanı örtüyor (resimde 4. satır). Öteki seçenek, eskisi gibi perlerin üstünde kalmak. Ben kartı seçtim:
  adı saniyeler içinde geri geliyor, perlerin taşları ise oyuncunun o an okuduğu bilgi.

## Sınamadıklarım

- Ölçümler gizli tarayıcı bölmesinde yapıldı; burada animasyonlar ilerlemediği için kutlama ve perler
  `tween.seek` ile bitiş hâline atlatılarak çekildi. "Önce" balon karesinde üçüncü per yarım çizilmiş
  (aynı nedenle); üst üste binme yine görünüyor.
- Telefonda (gerçek dokunmatik) ve tekli masada ayrı kare almadım; tekli masada da kartlar aynı kodla çiziliyor.

## Dosyalar

- `k9-once-sonra.jpg`: beş sorun, önce/sonra yakın plan.
- `1280-{once,sonra}-{kartlar,balon,kutlama}.jpg`, `812-…`: tam kareler.
- `olcum-k9.js`: ölçüm ve çekim betiği (tarayıcıda, masa açıkken).

## Yayın sonrası notlar (0557891 sonrası, dal `k9-notlar`)

### 1. Yan kart "Takım B · 1234 puan" ↔ alt turuncu kenar
Ölçüm (1280, tuval pikseli, mürekkep ↔ kenarın iç yüzü): **önce** "p" alt çizgisi kenara **0,7 px** (taban çizgisi 3,3 px), rozete 6,8 px → < 4 px, düzeltildi.
Rozetin altı ile kenarın iç yüzü arası 19,5 px idi; mürekkep ~11,3 px → iki boşluk birden 4 px olamıyordu. Dikey kart **152 → 154**, yalnız **alta** uzar (merkez 1 px aşağı: üst kenar, avatar, ad, taş sayısı, mini ıstaka, rozet yerinde); puan `h/2 − 5,5`.
**Sonra:** 14 px ("Takım B · 0 puan") rozete 4,5 / kenara 4,0 px; 13 px ("Takım B · 1234 puan", sığmak için küçülür) 5,2 / 4,0 px. Yatay ortalama dx −0,7 / 0. Kartın altındaki ilk öğe (yan atılan taşlar) y 397; kart gölgesi 355'te biter.
Görüntü: `k9-yayin-sonrasi-puan.jpg`.

### 2. Kural kartı katlama düğmesi "sonra" karesinde soluk
Hata değil, an farkı: düğme tanıtım sırasında gizlenir (alpha 0) ve kart yerine inince 160 ms'de belirir. `1280-sonra-kartlar.jpg` bu belirme ortasında alınmış (düğme ortalaması rgb 181,174,139; tam hâli 240,194,72 — `1280-sonra-balon.jpg`). Kare kare izleme (33 ms adım): 0 → 0,18 → 0,39 → 0,57 → 0,78 → 0,97 → 1; tanıtım sonrası kalıcı değer 1. Kod değişmedi.
