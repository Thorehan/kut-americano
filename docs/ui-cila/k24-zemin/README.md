# K24 adım 1 (N34) — tuvalin dışı sahnenin zeminiyle dolar

Kullanıcı (iPhone, v0.5 · 8f3757e): "yan kısımlar ve alt kısımda hala boşluklar mevcut, yani tam olarak ekrana yerleşmiş değil".

![önce / sonra](k24-once-sonra.jpg)

## Ne değişti

- Oyun düzeni aynı: 16:9 tuval, aynı ölçek, aynı yer (#app ve güvenli alan payları değişmedi). Dokunma hedefleri kaymaz.
- Tuvalin arkasına tam ekran üç katman (`apps/client/src/pageBackdrop.ts`): çizim tuvali (renk geçişi + ışık), desen (çini, menüde aynı yavaş kayma), karartma. Hepsi dokunuşa kapalı.
- Her karede görünen sahnelerin çizim listesine bakılır: tam ekran `menu-bg` / `table-bg` / `cini-tile` ve tam ekran dikdörtgenler (pencere karartmaları) sırasıyla birleştirilir; dış alan yalnız durum değişince yeniden çizilir. Böylece menü, lobi, profil, önizleme menü zeminini; masa ve öğretici masanın çevre zeminini (çuha değil); izleme ekranı kendi düz zeminini; Pass ekranı kendi katmanını sürdürür. Pencere ya da kural tanıtımı açıkken dış alan da aynı oranda kararır.
- Zemin çizimi tek yerde: `textures.ts` `paintMenuBg` / `paintTableOuter` (doku da dış alan da bunu kullanır; renkler aynı kalır).
- Kural tanıtımındaki karartma `Graphics` → aynı görünüşte `Rectangle` (dış alan da kararsın diye); öğretici ışık tutma karartması dış alana `pageDim` verisiyle iletilir.

## Ölçüm

- Dikiş (19,5:9, menü, tuval kenarının iki yanında 16 sütunun ortalama parlaklığı): önce 33 → 28 basamak; sonra 27,6 → 28,3, basamak yok.
- Denenen boyutlar: 844×390 (19,5:9), 800×360 (20:9), 1024×768 (iPad 4:3, üst-alt), 1280×720 (değişiklik yok: tuval ekranı kaplar).
- Durumlar: menü, menüde pencere (yarım kalan oyun, hoş geldin), masa, masada kural tanıtımı karartması.
- Client tsc ✓, vitest 38/38.
- Ortalama ölçümü: bu işte yeni yazı yok (yalnız zemin).

## Denenmedi

Gerçek iPhone'da ana ekran çizgisi payı (taklit güvenli alanı göstermiyor; katmanlar `inset: 0` olduğu için oraya kadar uzanır). Lobi, mağaza ve öğretici ayrıca açılmadı (aynı zemin görüntüleri, aynı yol). Düşük donanımda maliyet: her karede çizim listesi taranır (yalnız tür kontrolü; ölçüm K25a'da).
