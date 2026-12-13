# K5 — masa görsel hataları

Kod (dal `masa-gorsel-k5`, yayın yok): **N4** ve **N17**. Tasarım (kod onaydan sonra): **N13** ve **N24 görseli**.

## N4 — yan taş alan oyuncuya uçsun (kod)

- Kök: istekte çekirdek `[claim@isteyen, drawDeck@sıradaki]` olaylarını gönderir. `onEvents` her olayda `actor`'u yazıyordu; online'da rakip eli gizli olduğundan `departFor` yan taşı son olayın sahibine (sıradakine) uçuruyordu.
- Düzeltme: `takeDiscard` / `claim` olayında taşı alan `sideTo` olarak tutulur; `departFor` önce ona bakar.

## N17 — istek sırası okunur hızda (kod)

- Bugün: isteyenin ceza taşı 140 ms'de, sıradakinin çekişi 0 ms'de başlıyordu (sıradaki önce alıyormuş gibi).
- Şimdi: sıradakinin çekişi 650 ms gecikir (rakipte uçan taş, bende ıstakaya gelen taş, ses). Çevrimdışı botlar o sürede taş atmaz.
- Ölçüm (yerel motor): isteyenin ceza taşı 140 ms, benim çekişim 649 ms.

## N13 — seçili taşlar dolu yere bırakılınca dağılmasın (tasarım)

`n13-senaryo1.jpg` (kullanıcının şikâyeti), `n13-senaryo2.jpg`. Görüntüler çalışan oyunun kendi ıstakasıyla çizildi; taş yerleşimi `maket-k13.js` ile.

- **Bugün:** blok sırayla yerleştirilir; her taş sağa ilk boşluğa kadar kaydırır, boşluk yoksa herhangi bir boş yuvaya (başka sıraya) düşer → blok dağılır.
- **A — araya gir (öneri):** blok bırakılan yere girer; o sıradaki taşlar en az kayarak yer açar (önce sağa, sonra sola). Sırada yer yoksa sıranın ucundaki taş öbür sıraya geçer; seçili blok hiç bölünmez.
- **B — en yakın boşluk:** blok, bırakılan yere en yakın ve sığdığı boşluğa gider; başka taş kıpırdamaz. Boşluk yoksa A gibi.
- Öneri A: kullanıcı "belirli bir yere yerleştirmek istiyorum" diyor; B bloğu bırakılan yerden uzağa götürebilir (senaryo 2).
- Kod planı: `placeBlock` ve `placeBlockWide` (§69 geniş el) aynı kuralla; sığmayan taş öbür sırada aynı uca en yakın boşluğa.

## N24 — istenemeyen yuvalardaki atılmış taşlar (tasarım)

`n24-gorsel.jpg` (yakın), `n24-{bugun,A,B,C}-masa.jpg` (bütün masa). Durum: son 5 taş, karşıdaki ve sağdaki oyuncunun yuvası istenemez.

- **Bugün:** iki taş da %55 saydam (alttaki %47), alttaki taşın sayısı üsttekinin içinden görünüyor.
- **A (öneri):** saydamlık yok; iki taş koyulaşır (tint), yuvanın köşesinde kilit rozeti (ortadaki "İSTEK YOK" ile aynı simge ve renk).
- **B:** yalnız üstteki taş, koyulaşmış; kilit rozeti.
- **C:** taşlar olduğu gibi; kapalılığı yalnız kilit rozeti söyler.
- Öneri A: "istenemez" bilgisi korunur, üst üste saydam görüntü kalkar.

## Açık sorular

1. N13: A mı B mi?
2. N24: A / B / C?

## Kararlar ve kod (dal `masa-n13-n24-k5`)

- **N13**, kullanıcı: "A: araya girsin". `apps/client/src/rackBlock.ts` (`insertBlock`, saf işlev) hem 15 sütunluk ıstakada hem §69 geniş elde: blok bölünmez, öndeki taş bırakılan sütuna gelir, yerinden çıkan taşlar önce sağdaki sonra soldaki en yakın boşluğa kayar; sırada yer yoksa uçtaki taş öbür sıranın aynı ucuna. Test: `apps/client/test/rackBlock.test.ts` (6 durum + 500 rastgele). Görüntü: `n13-kod-once-sonra.jpg`.
- **N24**, kullanıcı: "Koyulaşsın, kilit olmasın". §73'e göre kilit rozeti yok. İstenemeyen yuvadaki taşlar saydam değil, koyulaşır (`DISCARD_SHUT_TINT`); üstteki taş opak, alttakinin sayısı içinden görünmez; soldaki (alınabilir) yuva aynen. Görüntü: `n24-kod-yakin.jpg`, `n24-kod-masa.jpg`.
