# K28 (N37): taş isteme sırası

Kullanıcı: "Taş istemede bir yavaşlık var taşı istediğimde ortadan bir taş ile birlikte gelmesi çok uzun sürüyor, taş çekmem ve taşı almayan kişinin taş çekmesi aynı anda oluyor ve karışık gözüküyor, ilk önce hızlı bir şekilde bana üstten bir taş ile verilsin daha sonra taşı ortadan çekecek kişi alsın".

## Zaman çizelgesi

Ölçüm: sahnenin başlattığı tween'lerin kaydı, botlu masada, gerçek çekirdek hamleleriyle (`olcum-k28.js`).

### Ben istiyorum (sıradaki bot çeker)

| Ne | Önce | Sonra |
|---|---|---|
| Yan taş → ıstakam | 0–380 ms | **0–300 ms** |
| Ortadan ceza taşı → ıstakam | 645–1025 ms | **100–400 ms** |
| Sıradakinin (bot) çekişi | 650–970 ms (**ceza taşımla üst üste**) | **450–770 ms** (benimkiler inince) |
| Benim taşlarımın bitişi | 1025 ms | **400 ms** |
| Toplam | 1025 ms | 770 ms |

### Bot istiyor (sıradaki benim)

| Ne | Önce | Sonra |
|---|---|---|
| Yan taş → isteyen bot | 0–440 ms (yavaş kalkıp sönerek) | **0–300 ms** (görünür gidiş) |
| Ortadan ceza taşı → isteyen bot | 140–460 ms | **100–400 ms** |
| Benim çekişim (ıstakama) | 643–1023 ms (arada ~180 ms boşluk) | **~448–828 ms** |
| Toplam | 1023 ms | ~828 ms |

## Değişiklik

- `view/claimTiming.ts`: `CLAIM_FLY_MS` 300, `CLAIM_EXTRA_DELAY` 100, `DRAW_AFTER_CLAIM_MS` 650 → 450.
- İsteyen bensem ceza taşım artık sıradakinin çekişini beklemiyor; yan taşın 100 ms ardından geliyor.
- Yan taş ve ceza taşı hızlı (300 ms). Sıradakinin çekişi bugünkü normal süresinde (ıstakama 380 ms, rakibe 320 ms).
- Botun istediği yan taş isteyen koltuğa görünür gider: easeInOut, 1 → 0,2 saydamlık. Önce easeIn ile yerinde durup sönüyordu.
- N17 korunuyor: istekten sonra sıradakinin çekişi isteyenin alışını bekler; yalnız bekleme 650 → 450 ms.
- N4 korunuyor: online'da rakip eli gizliyken yan taş isteyen koltuğa uçar (`sideTo`).
- Bot ve online aynı yol: istek ile sıradakinin çekişi aynı olay paketinde gelir (`claim` + `drawDeck`). Yerel denetçi ve sunucu aynı sırayı üretir.
- "Çifti bende" (Çift Eli) aynı hızlı yolu kullanır. Orada sıradakinin çekişi aynı pakette yok, oyuncu kendisi çeker.

## Animasyon "az"

- Süreler tween süresi olduğundan "Animasyonları azalt" kipinde hepsi aynı oranda (3×) kısalır; sıra değişmez.
- Ölçüm: aynı sıra (yan taş 0, ceza taşı 100, sıradaki 450 tween-ms), gerçek sürede 0–100 / 33–133 / 150–257 ms.

## Görüntüler

Kare kare, oyun ms'si:
- `once-ben-kareler.jpg`, `sonra-ben-kareler.jpg`: ben istiyorum. Önce 800 ms karesinde benim 11'im ve botun çekişi birlikte uçuyor.
- `once-bot-kareler.jpg`, `sonra-bot-kareler.jpg`: bot istiyor.
- `az-ben-kareler.jpg`: animasyon az.

Kare alma ağır olduğu için tween saati kayıt sırasında 0,2× yavaşlatıldı. Sıra ve oranlar aynıdır.

## Denenmedi

- **İki istemcili online** (yerel Node sunucusu `apps/server`, port 2567): sunucudaki botların isteğe uygun eli üretmesi elle yönlendirilemiyor. Online'da da aynı `onEvents` → `sync` yolu çalışıyor.
- Gerçek telefon.
