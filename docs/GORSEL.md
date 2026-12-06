# Görsel kimlik: "Kahvehane Premium"

Okey'in doğal mekânı kahvehane ve ev masası. Hedef: sıcak, el yapımı, kaliteli bir masa oyunu hissi — "AI şablonu" gibi duran düz, parlak, yuvarlak köşeli kutular yerine **malzeme** hissi (ahşap, pirinç, emaye, çuha, çini).

## Malzemeler ve renkler
| Rol | Malzeme | Renk |
|---|---|---|
| Zemin | koyu ceviz ahşap, loş sıcak ışık | `#2a170b` → `#5a3418` |
| Masa | yeşil çuha (temalarla değişir) | `#1b7349` |
| Çerçeve / kenar | fırçalanmış pirinç | `#c9a24a` gölge `#7a5a1c` parlama `#f6dc8f` |
| Ana buton | yeşil emaye + pirinç çerçeve | `#2f7d4f` |
| İkincil buton | ceviz ahşap + pirinç çerçeve | `#6b4423` |
| Tehlike / ceza | nar kırmızısı emaye | `#a8323a` |
| Vurgu | çini turkuaz / lacivert | `#2a9d8f` / `#1f4f7a` |
| Yazı | krem, koyu kabartma gölgeli | `#f6ecd6` |

## Biçim kuralları
- **Butonlar:** düz renk yok. Pirinç çerçeve (2 kademe: koyu dış hat + parlak iç hat), içi emaye ya da ahşap; üstte yumuşak ışık, altta gölge. Basınca içe göçer (gölge kalkar, 2 px aşağı iner).
- **Paneller:** koyu ceviz çerçeve, pirinç iç çizgi, köşelerde küçük pirinç süs; içi deri/çuha koyuluğunda.
- **Başlıklar:** serif, kabartmalı (Fraunces). Gövde yazıları okunaklılık için Nunito kalır.
- **Süs:** çini geometrik motif (8 köşeli yıldız geçmesi) sadece ince şeritlerde ve başlık altlarında; dini sembol kullanılmaz.
- **İkonlar:** pirinç, kabartma; tek renk silüet + ışık.
- **Yapay zekâ görselleri:** sadece doku, arka plan, süs, amblem ve ikon için. **Görselde yazı olmaz** (Türkçe harfler bozuluyor); yazılar oyunda fontla basılır.

## Üretim
- Komutlar: `tools/art-prompts.json`
- Betik: `node tools/gen-art.mjs` (eksik olanları üretir), `--force` hepsini yeniden üretir, `--only=id1,id2` seçili olanları.
- Anahtar: depo kökünde `.env.local` dosyasına `OPENAI_API_KEY=...` (git'e girmez). Model `OPENAI_IMAGE_MODEL` ile değiştirilebilir.
- Çıktı: `apps/client/public/art/*.png` — oyun bu dosyalar varsa onları, yoksa koddaki çizimleri kullanır.

> **Not (2026-12-05):** Bu belgenin üstündeki "Kahvehane Premium" bölümü tarihseldir. Uygulanan yön **Çini**dir (İstişare §13, 24.11.2026: gece turkuazı + safran, 8 köşeli çini yıldızı, okey taşı biçimli kartlar, "şeker" butonlar). Aşağıdaki bölüm Çini yönünü korur.

## UI cilası — tasarım yaklaşımı (İstişare §26 Paket 4, G1–G6) · 2026-12-05

**İlke:** testçilerin beğendiği görünüm ve yön **değişmez**; hiçbir özellik kaldırılmaz, yeri değişmez. İş "his" ve tutarlılık: basış, geçiş, sayı ve kutlama anları. Yalnız ucuz animasyonlar (tween + tek seferlik çizim; her karede yeniden çizim yok). Mobil öncelikli.

### 1. Rakip incelemesi (Google Play mağaza sayfaları, ekran görüntüleri)
İncelenen: **101 Yüzbir Okey Plus** (Zynga/Peak, 50 Mn+ indirme, 4,4 ★), **Okey Plus** (Zynga/Peak, 4,6 ★), **101 Okey Yalla** (Yalla Game, 10 Mn+, 4,6 ★). **Erişemediklerim:** mağaza fragman videolarını izlemedim; üç oyunun da mağaza görsellerinde **el sonu ekranı yok** (bu yüzden el sonu karşılaştırması yalnız kendi önerimize dayanıyor). 101 Okey Plus'ın uygulaması açılıp ekran ekran incelenmedi.

| Gördüğüm | Kimde | Bizde |
|---|---|---|
| Ana menüde **canlı sayılar**: "5.544 oyuncu", "31.737 oyuncu çevrimiçi", etkinlik geri sayımları (23:57:07) | 101 Okey Plus, Okey Plus | Yok (sunucu işi; bu paketin dışında, fikir olarak not) |
| Menüde büyük, resimli oda kartları; her kartta ana + ikinci düğme | 101 Okey Plus | Taş biçimli kartlar var (daha sade; iyi) |
| Altta tek büyük **"HEMEN OYNA"** düğmesi | 101 Okey Plus | Var ("Online Oyna") |
| Masada **dev ıstaka**, çok büyük ve kalın rakamlı taşlar, ıstaka iki yanında dikey "Seri Diz / Çift Diz" | 101 Okey Plus, Okey Plus | Istaka büyük; dizme Istaka menüsünde |
| Aktif oyuncunun avatarı çevresinde **ışıklı halka** | Yalla | Kartta altın çerçeve nabzı; online son 10 sn rozeti |
| Avatar yanında **hediye/emoji** (karpuz, top, çıkartma balonları), hazır mesaj paneli, sesli sohbet | üçü de | Yok (Faz 4c §20 K3; bu paketin dışında) |
| **Kutlama anları:** dev "X12" çarpan damgası, "VS" düello girişi, "TURBO" mührü | Yalla | Çarpan şeridi var ama durağan |
| Pencerelerde parlayan kenar ve başlıkta geri sayım "(30s)" | Yalla | Pencereler sade; istek penceresinde ilerleme çubuğu |
| Günlük bonus kırılımı (giriş + bonus + seviye = toplam), şans çarkı | Okey Plus | Günlük ödül serisi var; çark **istemiyoruz** (§26: kumar hissi) |
| Masa zemini renk temaları (yeşil, mavi, bordo) | 101 Okey Plus | Var (çuha temaları) |

**Bizde eksik olan "his":** (1) basınca fiziksel geri bildirim her yerde aynı değil, (2) sayılar bir anda değişiyor (KP, puanlar), (3) önemli anlar (okeyle bitiş, çarpan, el bitirme) durağan, (4) sıranın kimde olduğu ve süre daha görünür olabilir, (5) geçiş süreleri ve açılış biçimleri her ekranda farklı.

### 2. Mevcut durum denetimi
| Konu | Bulgu | Yer |
|---|---|---|
| Buton basışı | Tek bileşen var ama basışta **%94 küçülme** (60 ms) + bırakınca 90 ms; titreşim yok, ses yalnız bırakınca | `apps/client/src/ui/Button.ts:194-210` |
| Buton dışı dokunulanlar | **22 dokunma alanı** (`add.zone` + `onTap`) basış görüntüsü vermiyor: oyuncu kartı, el sonu ıstaka simgesi, deneyim kartları, oda listesi satırları… | `ui/text.ts:123` (`onTap`), `view/SeatView.ts`, `scenes/TableScene.ts` (showRoundResult), `scenes/MenuScene.ts` (showExperience) |
| Menü kartları | Kendi basış kuralı: **parmak değince** 140 ms sonra çalışıyor (Button'daki "parmak kalkınca, basış da buradaysa" kuralına uymuyor → tıklama sızması riski) | `scenes/MenuScene.ts:1164-1171` (`tileCard`) |
| Pencere açılışı | 3 farklı biçim: `popIn` (karartma solar + içerik %95→100, 180/220 ms) **16 yerde**; masa pencereleri yalnız solma 180 ms **11 yerde** (`openOverlay`); elle solma 120–220 ms **21 yerde** | `ui/text.ts:54`, `scenes/TableScene.ts:2421` |
| Süreler | Kodda **25 farklı** tween süresi (60–900 ms; en çok 120, 180, 220, 260) | tüm `apps/client/src` |
| Yazı ölçeği | `txt()` ile **26 farklı** yazı boyutu (10–64 px); butonlarda 9 boyut (15–22) | tüm sahneler |
| Buton boyları | **20 farklı** buton yüksekliği (36–96 px) | tüm sahneler |
| Titreşim | 10 farklı süre (10–90 ms), her çağıran kendi değerini seçiyor | ~28 çağrı |
| Emoji / ikon karışımı | Rozet simgeleri emoji (🦅 🃏 ✅ 🏆 ☕ ✔ ✳ ⚡ 🎓 🎬 📖 📅 ⭐ 🛍), bot avatarları (🤖 🎲 👾 🤝), oyuncu avatarları (16 hayvan/yüz emojisi), öğretici başlıklarında 🎉. Emoji her telefonda farklı görünüyor (Windows'ta bazıları düz yazı simgesi); ikon setimiz ayrı (25 çizim ikon) | `profile.ts:86`, `profile.ts:177-235`, `controller.ts:66-68`, `tutorial.ts` |
| Sayı değişimi | KP ve puanlar bir anda değişiyor (sayarak artmıyor) | `scenes/MenuScene.ts` (refreshVideo, `kpText.setText`), `showRoundResult` |
| Kutlama | Çarpan şeridi durağan; okeyle bitişte ayrı bir an yok | `scenes/TableScene.ts:2808` (`multiplierStrip`) |
| Sahne geçişi | Menü→masa solma 220 ms; Lobi açılış 200 ms; Profil 160 ms | `MenuScene.ts:779,1029,1219,1371`, `LobbyScene.ts:73`, `ProfileScene.ts:148` |
| Menü kartları süzülmesi | Kartlar sürekli ±1° sallanıyor (2200 ms döngü) — hoş, ama "Animasyonları azalt" olmadığı için kapatılamıyor | `MenuScene.ts:1175` |
| Performans | Çizim ölçeği `RENDER_SCALE = 1.5` (1920×1080 tuval); "Animasyonları azalt" ayarı yok | `layout.ts:7`, `main.ts:31` |
| Belge | `GORSEL.md` başlığı eski yönü ("Kahvehane") anlatıyordu (yukarıda not düşüldü) | `docs/GORSEL.md` |

### 3. Öneri
Her madde: **ne değişir · dosyalar · iş büyüklüğü (S ≤ yarım gün, M ≈ 1 gün, L 2–3 gün) · risk.**

**G5 — Tutarlılık (temel; önce bu, görünür değişiklik yok)**
- Tek kaynak `ui/tokens.ts`: süre **hızlı 120 · orta 180 · yavaş 250 ms** (kutlama en çok 900); kolaylık eğrileri (giriş `Quad.easeOut`, yay `Back.easeOut`); yazı ölçeği **12 · 14 · 16 · 18 · 22 · 28 · 36 · 56** (26 boyut bunlara yuvarlanır); buton boyları **S 44 · M 56 · L 64** (+ ana menü dev düğmesi); boşluk 8'in katları; titreşim **hafif 8 · orta 15 · güçlü 30 · hata 40 ms**.
- Bütün pencereler tek açılışla: `popIn` (masadaki `openOverlay` de). Sahne geçişleri 200 ms.
- Emoji → çizim ikon: **rozet simgeleri ve bot avatarları** ikon setine çizilir (oyuncu avatarları için karar gerekiyor, bkz. 4).
- Dosyalar: `ui/tokens.ts` (yeni), `ui/text.ts`, `ui/Button.ts`, `ui/icons.ts`, sahneler (mekanik değişim). **M–L** (ikon çizimi dahil). Risk: **orta** — çok dosyaya dokunur; ekran ekran, her geçişte ekran görüntüsüyle karşılaştırılır.

**G1 — Basış hissi**
- Button: küçülme yerine **çökme**: yüz 3 px aşağı iner, alt dudak 5→2 px'e kısalır, gölge daralır (basılı doku önceden çizilir, önbellekte); bırakınca yay (Back.easeOut 140 ms, ~1.5 px geri sekme). Parmak değince kısa **tık** sesi + **8 ms** titreşim; eylem yine parmak kalkınca (mevcut güvenli kural). Devre dışı: 2×4 px sallanma + hata sesi (var).
- Aynı his buton dışı dokunulanlara: `onTap` yerine `pressable(obj)` (basınca %97 + koyulaşma, bırakınca yay). Menü kartları (`tileCard`) bu kurala geçer: **eylem parmak kalkınca** (tıklama sızması riski kapanır).
- Dosyalar: `ui/Button.ts`, `ui/text.ts`, `scenes/MenuScene.ts` (tileCard), `view/SeatView.ts`, satır/kart dokunmaları. **S–M.** Risk: **düşük** (davranış aynı, yalnız görünüm/his).

**G6 — Performans bütçesi + "Animasyonları azalt" (G1'den hemen sonra; yeni animasyonlar baştan buna uysun)**
- Bütçe: orta sınıf Android'de **60 fps**; geçişler ≤ 250 ms; aynı anda en çok 1 tam ekran efekt; her karede Graphics yeniden çizimi yok; parçacık ≤ 24.
- Ölçüm: `?debug` ile ekranda fps; gerçek bir orta sınıf telefonda deneme (senin telefonunla). Düşük cihazda `RENDER_SCALE` 1.5 → 1.25 seçeneği (cihaz ölçüsüne göre, ayrıca karar).
- Ayarlar'a **"Animasyonları azalt"** (+ cihazın "hareketi azalt" tercihi varsayılan): süreler kısalır/sıfırlanır, menü kartı süzülmesi, ışık süpürmesi, arka plan kayması ve parçacıklar kapanır, sayılar sayarak değil hemen gelir. Uygulama: tüm süreler `dur()` üzerinden.
- Dosyalar: `ui/tokens.ts`, `profile.ts` (ayar), `scenes/MenuScene.ts` (Ayarlar). **S.** Risk: **düşük**.

**G2 — Ana menü**
- Açılış sırası tek zamanlamada: üst çubuk → başlık → kartlar (mevcut kart girişi 60 ms aralıkla, 250 ms).
- "Online Oyna" büyük düğmede **6 sn'de bir ışık süpürmesi** (çapraz parlak şerit, 700 ms; maskeli tek görüntü).
- Arka planda çok yavaş çini deseni kayması (tek TileSprite, saniyede birkaç piksel) — azaltılmış modda kapalı.
- **KP sayarak artar** (400 ms) + jeton parlaması; ödül/çay parası/video sonrası.
- Dosyalar: `scenes/MenuScene.ts` (create, buildTopBar, tileCard), `ui/hud.ts` (kpPill), `ui/rewards.ts` (showGain). **M.** Risk: **düşük** (tam ekran TileSprite düşük cihazda fps'e bakılarak).

**G3 — Masa**
- Taş çekme/atma **yay çizer** (orta noktada hafif yükselme) ve altında yumuşak gölge; yere değince 2 px oturma + "tok" sesi. (Bugün düz yol, `view/TileLayer.ts:164-198`.)
- Per inerken taşlar 40 ms arayla sırayla oturur + "tak" sesi; okey alma ve işlek cezasında oyuncu kartında kısa vurgu ve uçan "+50".
- **Sıra halkası:** sırası gelen oyuncunun kartında süreyi gösteren ince dolan halka (online); mevcut son 10 sn rozeti kalır.
- Dosyalar: `view/TileLayer.ts`, `scenes/TableScene.ts` (onEvents), `view/SeatView.ts`, `sfx.ts`. **L.** Risk: **orta** — TileLayer merkezi (sürükleme, öğretici ışıkları); süreler ≤ 250 ms, sürüklenen taşa dokunulmaz.

**G4 — El ve oyun sonu**
- Satırlar **önceki sıradan yeni sıraya kayar** (300 ms; E1 sıralamasıyla), puanlar sayarak gelir (500 ms), kazanan satırda küçük yıldız patlaması (≤ 24 parçacık).
- Okeyle / çift okeyle bitişte çarpan şeridinde **"×2 / ×4" damgası** (büyükten küçüğe "pat" + ses) — rakiplerdeki X12 anının bizim sade karşılığı.
- Oyun sonu kürsüsü basamak basamak yükselir.
- Dosyalar: `scenes/TableScene.ts` (showRoundResult, multiplierStrip, showFinal). **M.** Risk: **düşük**.

### 4. Önerilen uygulama sırası
1. **G5 jetonları + G1 basış + G6 ayarı** (temel; birlikte bir paket, görünür etki yalnız basış hissi) → ekran görüntüleriyle onay.
2. **G2 ana menü** → onay.
3. **G3 masa** (en riskli; ayrı commitlerle: yay/gölge, per oturması, sıra halkası).
4. **G4 el/oyun sonu.**
5. **G5 emoji → ikon** geçişi (çizim işi; karar 1'e göre).

**Kaldırılan / yeri değişen yok.** Tek davranış değişikliği: menü kartları parmak değince değil **kalkınca** çalışır (diğer bütün düğmelerle aynı kural).

### 5. Kullanıcıya sorulacak kararlar
1. **Oyuncu avatarları emoji mi kalsın?** (a) kalsın, yalnız rozet ve bot simgeleri çizim ikona geçsin (**önerim**: ucuz, tutarlılığın çoğu sağlanır); (b) 16 avatar da çizim setine geçsin (her telefonda aynı görünür ama ayrı bir çizim işi, L).
2. **Buton basışı "çökme" olsun mu** (küçülme yerine; bütün düğmeleri etkiler)? Önerim: **evet**.
3. **Ana menüde arka plan kayması** olsun mu? (a) çok yavaş, azaltılmış modda kapalı (**önerim**); (b) hiç olmasın.
4. **Sıra halkası** (online, avatar çevresinde dolan süre) eklensin mi? Önerim: **evet** (son 10 sn rozeti de kalır).
5. **Düşük cihazda çizim ölçeği 1.25** denensin mi (daha akıcı, biraz daha yumuşak kenar)? Önerim: önce ölçelim; karar senin telefonundaki denemeden sonra.

## Güncelleme bildirimi ve yükleme ekranı — tasarım yaklaşımı (İstişare §36) · 2026-12-06

Görüntüler `docs/ui-cila/guncelleme/tasarim-*` (812×375 ve 1280×720, gerçek ekranda geçici prototip).

**Yükleme ekranı (`index.html`, HTML/CSS).** Betik inmeden görünür.
- Zemin: koyu çuha #0a2a2e, ortada hafif turkuaz ışık.
- Logo: menüdeki logonun HTML kopyası, K-Ü-T basılı üç krem taş. Taşlar sırayla hafifçe iner-kalkar; azaltılmış harekette sabit.
- Altında "KURAL OKEY" hapı, altın kenarlı ilerleme çubuğu ve durum yazısı ("Yükleniyor…" ya da "Güncelleniyor…").
- Ölçüler ekran yüksekliğine bağlı (vh). Telefonda taş ≈47×66 px, yazı ≥14 px.
- İlerleme gerçek adımlarla dolar: betik → yazı tipleri → dokular → menü. Oyun hazır olunca 350 ms solar; en az 300 ms görünür.
- 10 sn'de açılmazsa çubuk yerine "Bağlantını kontrol et" ve **Yeniden dene** düğmesi (telefonda 146×48 px).
- Güvenli alanlar için padding var; "telefonu yan çevir" katmanı üstte kalır.

**Ana menü kartı.** Üst çubukta KP hapı ile video düğmesi arasındaki boşlukta (x 546–1006, y 8–80); logonun üstünde kalır, hiçbir şeyi örtmez.
- Koyu kart, altın kenar, altın daire içinde yıldız simgesi.
- "Yeni sürüm hazır" (24) ve yeşil **Güncelle** düğmesi.
- Sağda × "Sonra": kart o oturumda bir sonraki menüye dönüşe kadar kapanır.
- Telefonda düğme ve × görselden büyük dokunma alanıyla (≥84 dünya birimi ≈ 44 px).

**El sonu penceresi.** Puan notu satırının yerine altın renkli satır: "Yeni sürüm hazır · güncellersen birkaç saniye içinde masana geri dönersin". Düğme sırası iki düğme olur: turuncu **Güncelle** ve yeşil **Sonraki El**.
- "Sonra" ayrı bir düğme değil: Sonraki El'e basmak ertelemek demek; bildirim sonraki el sonunda yeniden çıkar.
- Puan notu yalnız güncelleme satırı görünürken gizlenir; sonraki el sonunda geri gelir.

**Akış.**
- Güncelle'ye basınca önce kayıt yazılır (kayıtlı oyun, oturum, ıstaka dizilimi), sonra sayfa adresine sürüm kimliği eklenerek yeniden yüklenir; yükleme ekranı "Güncelleniyor…" der.
- Açılınca online oturum varsa aynı odaya ve koltuğa, botlu oyunda kayıtlı ele dönülür.
- Menüde kısa "Güncellendi ✓" bildirimi çıkar.
- Uygulamada (Capacitor) bildirim yok; yükleme ekranı var.

## Arka plan karartması (İstişare §48, kalıcı ilke) · 2026-12-07

**İlke.** Arka plan karartması, gölgelendirmesi ve benzeri arka plan efektleri hiçbir ekranda aşağıdan, sağdan ya da soldan kayarak, ya da ölçeklenerek gelmez. Her zaman tam ekran yerinde durur; yalnız saydamlığı değişir: açılışta belirir, kapanışta söner. Pencere ya da panel kendi hareketini korur (alttan çıkma, hafif büyüme).

**Uygulama.**
- Tek yardımcı: `apps/client/src/ui/backdrop.ts`.
  - `sheetIn`/`sheetOut`: alttan açılan paneller için. Karartma dış kapsayıcıda yerinde kalır, panel bir iç kapsayıcıda kayar.
  - `backdropIn`/`backdropOut`: ayrı katmandaki karartmalar için.
  - Ortadan açılan pencereler `popIn` (ui/text.ts) ile açılır. `popIn` de karartmayı ölçeklemez, yalnız soldurur.
- Süreler: giriş 200 ms, çıkış 150 ms. "Animasyon: az"da anında.
- Dışına dokununca kapanma gibi dokunuş davranışları çağıranda kalır.
- Karartma içerikle aynı kapsayıcıdaysa ve kapsayıcı hareket ediyorsa, içerik iç kapsayıcıya alınır (`splitBackdrop`).

**Kontrol maddesi (her tasarım raporunda).**
- Yeni pencere, panel, kart ya da sekansın karartması yarı açıkken tam ekran mı? Kenarında açık bant kalıyor mu?
- Karartma kayıyor ya da büyüyor mu?

Görüntüler `docs/ui-cila/karartma/` altında. Bekleme odasında Ayarlar paneli yarı açıkken önce (karartma panelle kayıyor, üstte açık bant) ve sonra (karartma tam ekran).

## Uyarı bileşeni — tasarım yaklaşımı (İstişare §38) · 2026-12-06

Görüntüler `docs/ui-cila/uyari/{812,1280}-{masa-uyari,masa-ceza,menu-ceza,lobi-bilgi}.jpg`. Her dosyada yan yana üç kare var: Bugün | Seçenek A | Seçenek B. Kareler geçici bir prototipten alınan gerçek ekran; prototip commit edilmedi. Lobi karesi sahte oda verisiyle çekildi, sunucuya bağlanılmadı. Metinler örnektir; U8 gözden geçirmesi kodla birlikte yapılır.

**Bugün.**
- Masada uyarı, küçük yönlendirme şeridinin metnini değiştirir. Yazı 812×375'te ≈7 px.
- Ceza üç parçadır: deste altında kırmızı balon, ıstaka kenarında yüzen "+50" ve yönlendirme şeridi.
- Menü ve lobide balonun yeri çağrıya göre değişir. Lobide balon basılan düğmenin yanında çıkar.

**Ortak ölçü (iki seçenekte aynı).**
- Yazı 25 birim (812×375'te ≈13 px), en çok iki satır. Kartın genişliği metne göre, en çok 780.
- Solda tür simgesi:
  - Uyarı: turuncu, "!".
  - Ceza: kırmızı, "!"; kaybedilen miktar 34 birimle metnin önünde ("+50", "−100 KP").
  - Bilgi: turkuaz, "i".
  - Başarı: yeşil, "✓".
- Yer:
  - Masada kartın alt kenarı yönlendirme şeridinin hemen üstünde, yatayda ortada.
  - Menü ve lobide üst çubuğun hemen altında, ortada.
  - Her ekranda aynı yer.

**Seçenek A — koyu kart.**
- Koyu zemin (#06191b), tür renginde 3 px çerçeve, renkli daire içinde simge, beyaz yazı.
- Masada çuhadan ve krem taşlardan net ayrılır. Menüdeki koyu panellerle aynı ailedendir.

**Seçenek B — krem kart.**
- Kural kartı ve taş yüzüyle aynı malzeme: krem yüz, alt kalınlık, koyu dış çizgi. Solda tür renginde sekme, koyu yazı.
- Karşıtlığı en yüksek olan bu.
- Ancak masada krem taşlara ve sol üstteki kural kartına benzer; uyarı olduğu bir bakışta daha az belli olur.

**Öneri: A.** Masada uyarı ve ceza taşlardan ve kural kartından hemen ayrılıyor; tür, çerçeve ve simge renginden okunuyor.

**Çakışmalar.**
- **U5 "taşları örtmez":**
  - Telefonda ≥13 px yazılı iki satırlık bir kart için masada boş yer yok.
  - Önerilen yerde kart kendi per alanının alt kısmını kısa süre örter.
  - Masanın ortası (deste üstü) seçilirse bu kez deste ile yan per alanları örtülür.
  - Kart 2,5–5 sn kalır ve dokununca kapanır.
  - Menüde logonun üst yarısı, lobide oda kodu satırı örtülür.
- **Lobi onayları:** "Kod: TEST" ve "Link kopyalandı" bugün basılan düğmenin yanında çıkar. U5'e göre sabit yere taşınırlar. Düğmenin yanında kalmaları daha anlaşılır olabilir; karar istişarede.
- **U7:** yönlendirme şeridinin büyütülmesi görüntülerde yok; kodla birlikte yapılır.
- **U6 (giriş, sallanma, süre, art arda gelme):** prototipte yok; kodla denenir.

## Dağıtma, dökülme, karıştırma — tasarım yaklaşımı (İstişare §34 Adım 0) · 2026-12-06

Taslak görüntüler `docs/ui-cila/dagitma/`:
- `taslak-812-0-el-sonu-dokulme.jpg`
- `taslak-812-1-dagitmaya-hazir.jpg` ve `taslak-1280-1-dagitmaya-hazir.jpg`
- `taslak-812-2-dagitirken.jpg`

Bunlar oyun ekranına konsoldan çizilmiş durağan taslaklardır; kod yok. Hareket ve süreler yazıyla anlatılır. Bütün sekanslar görseldir: eller ve deste bugünkü gibi el başında sunucuda (çekirdekte) belirlenir; dokunuş yalnız animasyonun temposunu sürer.

### 1. Zaman çizelgesi

**El sonu (A):**

| Adım | Süre | Ne olur |
|---|---|---|
| Bitiş hamlesi | bugünkü | Bitiş damgası, ×2/×4 aynen. |
| Devrilme | ≈1,0 sn | Dört ıstaka masaya doğru ≈15° devrilir (0,25 sn). Taşlar ortaya kayıp düşer (0,6 sn, art arda): rastgele açı, hafif üst üste binme; ≈%55'i yüzü açık. Yerdeki perler o an yerinde kalır. Ses: devrilme "tok" + dökülme şıkırtısı; hafif titreşim. |
| El sonu penceresi | oyuncu | Bugünkü pencere ve "Istakayı gör" aynen. Dökülen taşlar arkada masada durur. |

- **Taş sayısı:** dökülmede en çok ≈64 taş ayrı ayrı çizilir; gerisi yığının altında kalır (D, performans).
- **A3, bilgi sızmaz:** rakip eli istemcide yoksa o taşlar ters düşer.

**Yeni el (B):**

| Adım | Süre | Ne olur |
|---|---|---|
| Toplanma | 0,3 sn | Pencere kapanınca yerdeki perler ortadaki yığına kayar. |
| Ters dönme | 0,4 sn | Yüzü açık taşlar dalga hâlinde ters döner (B1). |
| Karıştırma | 1,0 sn | 3–4 hızlı dalga; taşlar rastgele kayar ve döner. Takip edilemez (B2), karıştırma sesi. |
| Dizme | 0,8 sn | 22 yer: 21 yığın × 5 taş + 1 tek taş = 106 (B3). Masanın ortasında 2 sıra × 11. |

- **Toplam:** ≈2,5 sn (B5).
- **İlk el (B4):** dökülme ve ters dönme yok. Ters yığın gelir, kısa karıştırma (0,6 sn) ve dizme (0,8 sn).
- **"Animasyon: az":** hepsi 0,4 sn'lik tek geçiş.

**Dağıtma (C):**

| Adım | Süre | Ne olur |
|---|---|---|
| Hazır | ≤5 sn | Dağıtan bensem ortada "Dağıtma sırası sende · masaya dokun" ve 5 sn halkası (C5). |
| Her dokunuş | 220 ms uçuş | Sıradaki yığın sıradaki oyuncuya uçar: başlayan → saat yönünün tersi (bugünkü sıra yönü). Hızlı dokunuşlar kuyruğa girer; kalkışlar en az 90 ms arayla. |
| Turlar | 12 dokunuş | 5 + 5 + 4 (C3). Üçüncü turda yığından 4 taş gider; kalan tek taşlar yerinde kalır. |
| Fazlalık | 0,5 sn | Tek taş başlayana gider. Uçarken yüzü bir an büyük açılır (C4; bugünkü `extraTile` gösterimi). |
| Deste | 0,4 sn | Kalan taşlar ortadaki desteye toplanır; sayı (49) görünür (C9). |
| Kural sekansı | ≈2,2 sn | §40: kural ortada, sonra sol üste kayar. Sıra süresi bundan sonra başlar. |

- **Otomatik dağıtma (C8):** 12 yığın 110 ms arayla, ≈1,5 sn.
- **C6:** ilk dokunuş 5 sn'de gelmezse otomatik dağıtılır. Başladıktan sonra 2 sn dokunulmazsa kalanı otomatik tamamlanır. Dağıtmanın tamamı için üst sınır 10 sn.
- **Kendi taşların:** yığın ıstakana varınca açılır ve bugünkü gibi dizilir (C9). Taslak 2'de ilk 5 taş ıstakada.

### 2. Yerleşim (taslaklarda ölçüldü)

- **Yığınlar:** taş arkası ölçek 0,44 (≈46×63 birim), yığın içinde taş başına 5 birim kalınlık.
  - 11 yığınlık sıra ≈520 birim; iki sıra y≈236 ve y≈318, ortada.
  - 812×375'te bir yığın ≈24×33 px.
  - Yan oyuncuların per alanlarına ve koltuk kartlarına binmez. Desteyi örter; deste o sırada yok.
- **Dokunma alanı:** masanın tamamı (C3, nişan yok). Yığının küçüklüğü sorun değil.
- **Dağıtan:** koltuğunda (ben: ıstakanın sol üst köşesinde) altın "DAĞITAN" etiketi.
- **Başlayan:** koltuğunda yeşil "BAŞLAR · +1" etiketi (fazlalığı alacağı belli olur).
- **İpucu ve ilerleme:**
  - Ortada, yığınların altında (y≈392) koyu hap: "Dağıtma sırası sende · masaya dokun"; solunda 5 sn halkası. 812×375'te yazı ≈13,5 px.
  - Dağıtırken yerini 12 noktalık ilerleme ve "5 / 12 · dokundukça dağılır" alır.
  - Başkası dağıtıyorsa yalnız "Bot 3 dağıtıyor" (küçük, aynı yerde).

### 3. Dağıtma sırasında ekranda ne durur

- **Duranlar:** koltuk kartları, kural şeridi (kural sekansı dağıtmadan sonra oynar), menü düğmesi, skor düğmesi.
- **Gizli:** yönlendirme şeridi (ipucu hapı onun işini görür).
- **Soluk ve kapalı:** Öner, Istaka, Per Ekle, Geri Al, Taş At, Kuralı Aç (dokunulursa sessizce yok sayılır).
- **Diğerleri:** sıra halkası yok. Istaka boştur; taşlar geldikçe dolar. Atık yuvaları boş.
- **Öğretici:** dağıtma yok, bugünkü gibi (C12). İzleyici sekansı izler, dokunamaz.

### 4. Ayar metni (C7)

- Ayarlar → Oyun, anahtar: **"Taşları ben dağıtayım"** (varsayılan açık).
- Alt yazı: "Kapalıysa sıra sana gelince taşlar kendiliğinden dağıtılır."
- "Animasyon: az" açıkken anahtar soluk görünür ve yanında "Animasyon azken dağıtma otomatik" yazar.

### 5. Sunucu mesajları taslağı (C10–C11, Adım 3)

- **El başı:** `state` bugünkü gibi elleri taşır. Eski istemci yeni alanları yok sayar ve bugünkü gibi başlar.
- **Yeni alan:** `deal?: { dealer, starter, step, auto, until }` (`step` 0–12; `until`, dokunulmazsa otomatik dağıtmanın başlayacağı an).
- **İstemci → sunucu:** `{ t: 'act', action: { type: 'dealTap' } }`.
  - Sunucu yalnız dağıtandan ve `step < 12` iken kabul eder; en az 80 ms aralık.
  - Fazlası sessizce düşer.
- **Sunucu → herkes:** `{ t: 'dealStep', step, to }`, her kabul edilen dokunuşta (C10 canlı görünüm). Otomatik dağıtmada sunucu `auto: true` yollar; istemciler 110 ms aralıkla kendileri oynatır.
- **Bitiş:** `{ t: 'dealDone' }`, ardından bugünkü sıra akışı. `turnLeft` bu andan sayılır. El başı beklemesi (`holdUntil`) dağıtma bitene kadar uzar.
- **Kalıcılık:** dağıtma ilerlemesi oda kaydına yazılmaz. Sunucu yeniden başlarsa ya da oyuncu yeniden bağlanırsa dağıtma atlanır, el doğrudan başlar (C11).
- **Botlu oyun (yerel):** aynı akış `LocalController` içinde; sunucu yok.

### 6. Açık noktalar

- **Dağıtma yönü:** sıra yönü bugün 0 → 1 → 2 → 3 (ben → sağ → üst → sol). Taslakta dağıtan ben, başlayan sağdaki Bot 1. Gerçek okeyde dağıtım sağdan başlar ve aynı yöndedir; onay gerekir.
- **5 + 5 + 4 ve 5'li yığınlar:** üçüncü turda yığından 4 taş alınınca masada 4 tek taş kalır. Bunlar fazlalık ve desteyle birlikte toplanır. Alternatif: üçüncü tur 4'lü yığınlar hâlinde baştan dizilir; o zaman B3'teki "5'li" kuralı bozulur.

### 7. Güncelleme: kullanıcı düzeltmeleri (İstişare §44, D1–D12) · 2026-12-06

Bu bölüm yukarıdaki C tablosunun dokunuş, tur ve deste satırlarının ve 1. bölümdeki sürelerin yerine geçer. Dökülme, karıştırma ve dizme sırası aynen kalır, yalnız süreleri kısalır (D2).

Görüntüler `docs/ui-cila/dagitma/`, 812×375 ve 1280×720, ikisi de gerçek oyun ekranına konsoldan çizilmiş durağan taslak (kod yok):
- `guncel-{812,1280}-1-hazir.jpg`: dağıtmaya hazır, 22 yer (21 beşli + 1 tek), ipucu ve 5 sn halkası.
- `guncel-{812,1280}-2-ilk-dokunus.jpg`: 1. dokunuş sürerken; fazlalık başlayana uçarken yüzü açık, 2 noktalı ilerleme.
- `guncel-{812,1280}-3-yerlesim.jpg`: dağıtma bitti; ortada küçük yığın, bekleyen yığınlar ıstakaların arkasında.
- `guncel-{812,1280}-4-ekleme.jpg`: ortada taş azalınca bekleyen bir yığının ortaya alttan girişi.

**Yeni zaman çizelgesi (D2, D3, D9–D12):**

| Adım | Süre | Ne olur |
|---|---|---|
| Hazır | ≤5 sn | "Dağıtma sırası sende · ekrana dokun", 5 sn halkası; altında küçük yazı "2 dokunuş: önce 10'ar taş, sonra 4'er". |
| 1. dokunuş | ≈1,1 sn | Sırayla herkese bir beşli (başlayandan, sıra yönünde). Fazlalık tek taş hemen başlayana uçar, yüzü bir an büyük açılır (0,25 sn). Beklemeden sırayla herkese ikinci beşli. 8 yığın: uçuş 120 ms, kalkışlar 70 ms arayla. |
| Ara | ≤2 sn | İkinci dokunuşu bekler; 2 sn'de gelmezse kendiliğinden sürer. |
| 2. dokunuş | ≈0,4 sn | Sırayla herkese 4 taş (4 yığından 4'er; her yığında 1 taş kalır). |
| Artanlar | 0,35 sn | 49 taş: ortaya küçük yığın, kalanlar ıstakaların arkasına (aşağıda). |
| Kural sekansı | §40 | Kural ortada, sonra sol üste kayar. Sıra süresi bundan sonra başlar. |

- **Otomatik (5 sn dokunulmazsa ya da ayar kapalıysa):** iki adım arada beklemeden, toplam ≈2 sn. "Taşları ben dağıtayım" ayarı aynen (§34 C7).
- **Kısaltılan süreler:** yeni elde toplanma + ters dönme + karıştırma + dizme ≈2,5 sn yerine ≈1,5 sn; dökülme 0,6 sn. "Animasyon: az" açıkken hepsi tek 0,3 sn geçiş, dağıtma otomatik.
- **İlerleme:** 12 nokta yerine 2 nokta; yazı "1. dokunuş · sırayla 5 + 5 taş", "2. dokunuş · sırayla 4 taş".

**Dokunuş kuralı (D4):**
- Sahnenin tamamında dokunup kaldırma sayılır (masa, ıstaka, boş alan).
- Sayılmaz: bir düğmeye ya da etkileşimli nesneye (menü, skor, ayarlar, uyarı kartı) dokunmak; bir panel ya da pencere açıkken (ayarlar, menü, skor tablosu, onay pencereleri) yapılan her dokunuş.
- Uygulama notu: sahne düzeyinde `pointerup`, üstünde etkileşimli nesne yoksa ve açık panel yoksa sayılır. Basılı tutup kaydırma (sürükleme) sayılmaz.

**Artan taşların yerleşimi (D5–D8):**
- Dağıtmadan sonra 49 taş kalır: 9 beşli yığın + 2. dokunuşta yarım kalan 4 tek taş.
- **Ortada:** küçük yığın, ortadaki deste yerinde (x 640, y≈282): bir beşli + 4 tek taş = 9 taş. Yalnız en üstteki taş görünür; altında kalan taş sayısı (49) bugünkü gibi yazar (D8: sayı göstergesi aynen).
- **Istakaların arkasında:** kalan 8 beşli, oyuncu başına 2 yığın, her oyuncunun koltuğunun dış tarafında, masanın kenarında (taş arkası ölçek 0,44):
  - ben: ıstakanın sol üst köşesinin üstünde, masanın alt kenarında;
  - sağ (Bot 1): koltuk kartının altında;
  - üst (Bot 2): koltuk kartının sağında, ekranın üst kenarında;
  - sol (Bot 3): koltuk kartının üstünde.
  - 812×375'te bir yığın ≈24×33 px; per alanlarına, atık yuvalarına ve düğmelere binmez.
- **Ekleme (D6, D7):** ortada 2 taş ya da daha az kalınca sıradaki bekleyen yığın (başlayanın yığınlarından başlayıp sıra yönünde) 0,35 sn'de ortaya kayar ve mevcut yığının **altına** girer; en üstteki taş üstte kalır, oyuncunun eli altındaki taş değişmez.
- Hepsi görseldir: çekilen taş sunucuda (çekirdekte) belirlenir; görünür yığınlar yalnız kalan sayıyı yansıtır.

**Sunucu mesajları (5. bölümün güncellemesi):** `deal.step` 0–2. `dealTap` en az 80 ms arayla, yalnız dağıtandan ve `step < 2` iken kabul edilir. `dealStep` her adımda `{ step }` taşır; istemci adımın yığınlarını kendi oynatır. Otomatik sürme: hazırda 5 sn, adımlar arasında 2 sn.

**Açık kalan:** dağıtma yönü (6. bölüm) aynen açık; taslakta başlayan sağdaki Bot 1, yığınlar ondan başlayıp sıra yönünde gider. 5+5+4 sorusu D10–D12 ile kapandı (4'lük turda her yığından 1 tek taş kalır, ortadaki yığına girer).

**Kodlandı (2026-12-06):** yukarıdaki 7. bölüm aynen kodlandı (`apps/client/src/view/DealView.ts`, `packages/core/src/deal.ts`). Yön: başlayan dağıtanın sağı, dağıtma başlayandan sıra yönünde. Kod görüntüleri `docs/ui-cila/dagitma/kod-{812,1280}-*.jpg`. Ayrıntı ve test: ISTISARE §44 "Durum §34/§44 kod".

## Istaka eklentisi — tasarım yaklaşımı (İstişare §39 A, §43 varsayımıyla) · 2026-12-06

Görüntüler `docs/ui-cila/istaka-eklentisi/`. Hepsi geçici bir prototipten alınmış gerçek ekran; prototip tarayıcıda canlı sahnenin üstüne çizildi, kod değişmedi, commit edilmedi.
- `secenekler-{812,1280}.jpg`: Bugün | A | B | C.
- `secenekler-812-serit.jpg`: açmadan önce hazırlık şeridi açıkken A | B | C.
- Tek kareler: `{812,1280}-{bugun,A,B,C}.jpg`, `812-{A,B,C}-serit.jpg`, `1280-C-serit.jpg`, `1280-C-secili.jpg`.

Durum: elde 26 taş (14 + yan taşlar), yerde kendi 3 perim (3'lü küt, 4'lü seri, 3'lü seri). §43 varsayımı: açtıktan sonra hazırlık yerde, şerit yok; açmadan önce şerit bugünkü gibi.

**Bugün.** 26 taş iki sıraya boşluksuz dizilir. Perler arasında boşluk kalmaz, okunması zorlaşır; 30'u geçince yuvalar sıklaşır (sıkıştırma).

**Ortak kurallar (üç seçenekte de aynı):**
- Eklenti yalnız fazla taş varken görünür. Açılma ve kapanma Paket 4'teki gibi: 22. taşta açılır; ≤21 olunca ve eklenti boşalınca kapanır.
- Taşlar ıstakadaki boyda (0,56; telefonda ≈30 px). Hiçbir şey küçülmez, masa alçalmaz.
- "Sonradan takılmış" görünümü:
  - Ahşabın tonu ıstakadan farklı.
  - Pirinç kelepçeler ve vida başları var.
  - Köşede "EK +N" etiketi.
- Seçme, sürükleme, yan çevirme, basılı tutup per kaldırma, Seri/Küt diz ve "Kendi dizilimim" eklentideki taşlarda da çalışır. Seri/Küt diz önce ıstakayı boşluklu doldurur, kalanı eklentiye koyar.
- Çekilen taş ıstakada yer yoksa eklentiye düşer.
- Protokol aynen: eklenti `RackLayout.slots`'ta 30'dan sonraki yuvalar olur (`cols` 15 kalır). İzleyici ve el sonu "Istakayı gör" de aynı yuvaları çizer.
- iPhone alt çubuğu: üç seçenekte de ıstakanın altına bir şey eklenmez; alt boşluk (≈34 px) aynen kalır.

**Seçenek A — geniş üst raf.**
- Ne: ıstakanın üst kenarına üç kelepçeyle takılan, 10 yuvalık tam boy raf (sol baştan).
- Kapasite: 10 taş.
- Ne örter:
  - Masanın alt kenarından ≈75 birim yükselir; kendi per alanının sol yarısını örter (3'lü küt ve 4'lü serinin yarısı kayboluyor).
  - Açmadan önce hazırlık şeridinin "HAZIRLIK" sekmesini ve sol yarısını örter.
- Durum yazısı: sağa kayar.
- Artısı: taşlar tam görünür.

**Seçenek B — kısa sağ raf.**
- Ne: yalnız fazla taş kadar geniş (4 taşta 4 yuva) ve ıstakanın sağ ucuna yaslı raf; taş arttıkça sola doğru uzar.
- Kapasite: 8–10 taş; fazlası durum yazısına ve sol tarafa dayanır.
- Ne örter:
  - Kendi per alanının sağ ucunu (3'lü serinin yarısı).
  - Açmadan önce şeritteki hazırlık perlerinin bir kısmını.
- Durum yazısı: sola kayar.
- Artısı: az fazla taşta küçük yer kaplar.

**Seçenek C — arka ray (öneri).**
- Ne:
  - Istakanın arkasına iki kelepçeyle takılan koyu ahşap bir ray; üçüncü sıra yükseltilmiş arka sıra olarak durur.
  - Taşlar 1. sıranın arkasında. Üst kısımları (sayı) masanın alt kenarına ≈30 birim taşar; alt uçları (nokta) 1. sıranın arkasında kalır.
- Kapasite: 15 taş (ıstaka boyu).
- Ne örter: masanın yalnız alt ≈30 birimini. Kendi perlerim ve açmadan önceki hazırlık şeridi görünür kalıyor; şeridin alt kenarına birkaç birim biner.
- Durum yazısı: eklentideki taşların sağında kalır. Fazla taş 9'u geçerse yazı rayın üstüne biner, ya da kısa süre yukarı kayar (kod sırasında denenecek).
- Dokununca (`1280-C-secili`): taş 18 birim öne/yukarı çıkar ve altın çerçeve alır, tam görünür. Sürüklemek ıstakadaki gibi.
- Artıları: masayı en az örten seçenek bu. Gerçek ıstakadaki arka sıraya da benziyor.

**Öneri: C.** A ve B masada kendi perlerimi ya da açmadan önceki hazırlığı örtüyor; C ikisini de açık bırakıyor. A'nın tek artısı, taşların altının (nokta) da görünmesi.

**Kodlandı: C (§39, 2026-12-06).** Kod sırasında netleşenler:
- Rayda taşlar boşluksuz ve sola yaslı dizilir (Seri/Küt diz); ıstakanın iki sırası boşluklu kalır.
- Durum yazısı raydaki son taşın sağına kayar; sığmazsa sağa yaslanıp rayın üstünde durur (istişare kararı).
- Yan çevrilen taş rayda üst kenara hizalanır, tam görünür. Görüntüler `sonra-{1280,812}-*.jpg`.

**Düzeltme (§39 C, 2026-12-07).** İstişare: durum yazısı hiçbir ray taşının sayısını örtmez; Seri/Küt diz önce ıstakanın iki sırasını doldurur.
- Seri/Küt diz: el ıstakaya sığıyorsa (≤30 taş) ray boş kalır. Önce gruplar boşluklu ve bölünmeden denenir; sığmazsa boşluklar artan yuva kadar kullanılır (önce baştaki gruplar, yani perler). 30'u aşan elde ıstaka boşluksuz dolar, yalnız sığmayanlar raya gider (sola yaslı).
- Durum yazısı: raydaki son taşın sağına sığıyorsa orada, normal boyda. Sığmıyorsa ince hâle geçer (yükseklik 32, yazı 22; gerekirse 20, telefonda ≈10 px'ten küçük olmaz) ve ray taşlarının üst kenarının hemen üstüne çıkar. Per alanındaki ve şeritteki taşları, etiketleri, iki atma yuvasını ve "EK +N" etiketini örtmeyen ilk yer aranır; orada sığmazsa biraz daha yukarı çıkar (en çok destenin altına kadar). Uzun geçici yazılar (Öner notu gibi) de aynı kuralla.
- Görüntüler `duzeltme-{812,1280}-{1-seri-diz-27-tas-hepsi-istakada,2-uzun-yazi-ray-ustu,3-uzun-yazi-perler-varken,4-kisa-yazi-ray-sagi,5-seri-diz-33-tas}.jpg`. `sonra-*` kayıt olarak duruyor.

**Yerdeki taş için alt sınır önerisi (§39 B2).**
- Bugünkü per alanı ölçekleri (`ZONE_SCALES`), 812×375 ve 1280×720'de taş genişliği:

| Ölçek | 0,40 | 0,36 | 0,32 | 0,28 | 0,25 | 0,22 | 0,19 | 0,16 | 0,14 |
|---|---|---|---|---|---|---|---|---|---|
| 812×375 (px) | 21,7 | 19,5 | 17,3 | 15,2 | 13,5 | 11,9 | 10,3 | 8,7 | 7,6 |
| 1280×720 (px) | 41,6 | 37,4 | 33,3 | 29,1 | 26,0 | 22,9 | 19,8 | 16,6 | 14,6 |

- Istakadaki taş: 0,56 → telefonda ≈30 px.
- Öneri: yerdeki taş **0,34'ün altına inmesin**. Telefonda ≈18,4 px, 1280'de ≈35 px; sayı ve renk rahat seçilir.
- Basamaklar 0,40 → 0,37 → 0,34 olur.
- Sığmayan durumlar için küçültme dışı çözümler (ayrı istişare):
  - Alanda ikinci ve üçüncü satır: yan alanlar 192 birim yüksek, 0,34'te 3 satır sığar.
  - Kendi alanını masanın boş ortasına doğru genişletmek.
  - Alan içinde yatay kaydırma.
- §32 T5'in küçülme basamağı bu sınıra göre yeniden yazılır.
