# Küt: Kural Okey içerik sitesi (§78) — `apps/site/`

`kuralokey.com` için düz sayfalardan oluşan rehber sitesi: 9 sayfa, 404, `sitemap.xml`, `robots.txt`.

- Oyun paketini yüklemez, betik çalıştırmaz.
- "Hemen oyna" düğmeleri oyunun adresine gider. Adres yalnız `adres.mjs` içindeki `OYUN` sabitinde yazılır; sayfa kaynaklarında yerine `{{OYUN}}` durur.

Kararlar (ISTISARE "Durum + kararlar §78"):
- adres kuralokey.com;
- kurallar oyundaki gibi;
- fark sayfası "Yalnız Küt'te ne var, ne yok";
- "Küt (Amerikano)" adı kullanılır.

**Yayında (2026-12-13'ten beri):** `https://kuralokey.com` (www dahil; http → https).
- `main` dalına her gönderimde Cloudflare Workers Builds `kut-site` Worker'ını kendiliğinden yeniden dağıtır (Root directory `apps/site`).
- Elle `wrangler deploy` yapılmaz, hiçbir klasörden. Gönderimi (push) istişare yapar, kullanıcı onayıyla.
- Kurulum, uyarılar ve geri alma: en alttaki "Yayın ve kurulum" bölümü.

## Yapı

| Yol | Ne |
|---|---|
| `src/*.html` | Sayfa parçaları. İlk satır `<!--{"title":…,"description":…}-->`, sonrası sayfanın `<main>` bölümü. |
| `build.mjs` | Parçalara ortak üst çubuğu, alt bilgiyi, "Kuralları oyunda dene" kutusunu, sonraki sayfa bağlantılarını ve telefondaki alt çubuğu ekler. `public/` altına yazar; `sitemap.xml` ve `robots.txt`'yi de üretir. Bağımlılık yok. |
| `sahne.mjs` | Elle oynatılan parçalar (§78 ek): sahneler (`<!--sahne:KİMLİK-->`), 15 el şeridi (`<!--serit:eller-->`, Eller sayfası), dizilen ıstaka (`<!--istaka:dizilir-->`, Nasıl oynanır sayfası). Parçaya işaret yazılınca `build.mjs` yerine sahneyi koyar; adımların taş konumlarını sayfanın `<head>` bölümüne `<style>` olarak ekler. Betik yok: adımlar gizli radyo düğmeleriyle değişir (dokunma, fare, klavyede ok tuşları). Ortak görünüm `site.css`'te (`.sahne`, `.masa`, `.kontrol`). Hareketi azalt ayarında geçişler kapanır. |
| `adres.mjs` | Oyunun adresi (`OYUN`) ve denetimleri: kaynakta elle yazılmış oyun adresi ya da `_redirects`'te farklı bir hedef varsa derleme durur. |
| `public/sahne.js` | N32: sahnelerde taşı basılı tutup sürükleyerek oynatma (bağımlılıksız, ~4,3 KB, gzip ~1,7 KB). Yalnız sürüklemeli sahnesi olan sayfaya `defer` ile yüklenir. Adımlar yine radyo düğmelerindedir; betik yalnız doğru yere bırakılan (ya da dokunulan) taşla bir sonraki adımı seçer. Betik yüklenmezse (`onerror`), hareketi azalt açıksa ya da tarayıcıda PointerEvent yoksa sahne düğmelerle ve ok tuşlarıyla aynen oynanır. `<html class="surukle">` sayfa başında konur, ipucu satırı sonradan eklenip sayfayı kaydırmaz. |
| `public/` | Yayınlanan dosyalar: üretilmiş HTML, `site.css` (elle yazılır), `taslar/` (oyunun klasik taş çizimi, 54 PNG), `fonts/` (Nunito 600–900, latin + latin-ext; SIL OFL 1.1, metni `fonts/Nunito-OFL.txt`, `@fontsource/nunito` 5.3.0 paketinden). |
| `wrangler.jsonc` | Yalnız düz dosya sunan Worker (`kut-site`). `html_handling: auto-trailing-slash` → `/kut-elleri` adresi `kut-elleri.html` dosyasını açar. Bilinmeyen adres → `404.html`. |
| `public/_redirects` | Kısa bağlantılar (`/oda/<kod>`, `/davet/<kod>`); elle yazılır, `build.mjs` dokunmaz. Cloudflare okur, dosyanın kendisi sunulmaz. Aşağıda "Kısa bağlantılar". |
| `tools/_dar.html` | Yalnız ölçüm için: 390 px görüntü almak için çerçeve. Yayına girmez. |
| `tools/paylasim.html`, `tools/paylasim.mjs` | Paylaşım görseli (og:image) kaynağı ve üreticisi: `node apps/site/tools/paylasim.mjs` → `public/paylasim.jpg` (1200×630, JPEG %92, ~72 KB; 300 KB'ı geçerse hata verir). Yerel Chrome ister (`CHROME=<yol>` ile değiştirilir). `build.mjs`'e bağlı değildir; görünüm değişince elle çalıştırılır, görsel depoya üretilmiş hâliyle girer. Aynı kaynaktan iki üretim bayt bayt aynı çıkar. "Reklamsız" yazılmaz (istişare kararı). |
| `tools/simge.mjs`, `tools/simge/` | Site simgesi üreticisi ve çizimleri (kullanıcı kararı 2026-12-14: "Krem taş üstünde okey"). `okey.svg`: oyundaki okey çiçeği, 8 yaprak (`apps/client/src/textures.ts` `drawRosette` oranları). `okey-16.svg`: 16 px için 6 yapraklı sade çizim. `node apps/site/tools/simge.mjs` → `public/favicon.ico` (16 sade, 32 ve 48 tam; PNG katmanlı, saydam), `public/favicon.svg` (tam çizim), `public/apple-touch-icon.png` (180, saydamlıksız, yeşil keçe zemin). Yerel Chrome ister; `build.mjs`'e bağlı değildir. Taslaklar: `site-simge-taslak` dalı. |
| `public/paylasim.jpg` | Bütün sayfaların paylaşım görseli: `og:image` (+ tür, 1200×630, açıklama) ve `twitter:card=summary_large_image`, `twitter:site=@kuralokey`. |

- **Sayfa ekleme ya da değiştirme:** `src/` altındaki parçayı düzenle, sonra `npm run site` çalıştır; `public/` yenilenir. Üretilmiş HTML depoya girer, yayın hattının ayrıca derleme yapması gerekmez.
- **Yerelde açmak:** `npx wrangler dev --local -c apps/site/wrangler.jsonc --port 8791`

## Kısa bağlantılar

Oda daveti ve arkadaş ekleme ayrı iki adrestir; ikisi de `public/_redirects` ile web oyununa gider. Yeni sunucu kodu ve panel ayarı yok.

| Adres | Gittiği yer |
|---|---|
| `/oda/<kod>` | oyun, `?oda=<kod>` |
| `/davet/<kod>` | oyun, `?davet=<kod>` |
| `/oda`, `/davet` (kodsuz) ve kodun ardında fazladan bölüm olan adres | sitenin ana sayfası |

- **302 (geçici):** 301 olursa tarayıcı ezberler; oyunun adresi değişince eski yol takılı kalır.
- **Kurallar çakışmaz:** hiçbir adres iki kurala birden uymamalı. İlk sürümde sondaki `/oda/*` kuralı canlıda `/oda/<kod>` adresini de yakaladı (yerelde satır sırası geçerliydi, canlıda değildi). Bu yüzden `/oda/*` ve `/davet/*` yazılmaz.
- **Sonunda `/`** olan adres de çalışır. Adresin arkasına başka uygulamanın eklediği sorgu (`?…`) oyuna taşınmaz.
- **Kodun biçimi burada denetlenmez** (`_redirects` desen desteklemez). Denetimi oyun yapar: `packages/core/src/protocol.ts` `normalizeCode`, `apps/client/src/scenes/MenuScene.ts` (`oda`, `davet`).
- **Paylaşım kartı** oyun sayfasından gelir (`apps/client/index.html` `og:` etiketleri).
- `sitemap.xml`'e girmez. Oyunun adresi değişirse `adres.mjs` içindeki `OYUN` ile birlikte bu dosyanın dört satırı da değişir; ikisi ayrı kalırsa `npm run site` hata verip durur.

## Sayfalar

| # | Adres | Başlık |
|---|---|---|
| 1 | `/` | Küt nasıl oynanır? Gerçek Küt (Amerikano) kuralları |
| 2 | `/kut-nasil-oynanir` | Küt nasıl oynanır? Adım adım kurallar |
| 3 | `/kut-elleri` | Küt'te 15 el: her elin kuralı ve açmak için gerekenler |
| 4 | `/kut-puan-hesaplama` | Küt puan hesaplama: bitiş, okeyle bitiş, katlar ve cezalar |
| 5 | `/kutte-okey-ve-yaygin-yanlislar` | Küt'te okey nasıl olur? Gösterge, sahte okey, 12-13-1 |
| 6 | `/esli-kut` | Eşli Küt: takım oyunu nasıl işler |
| 7 | `/kut-terimleri` | Küt terimleri: per, küt, seri, işlek, istek, açmak |
| 8 | `/sik-sorulanlar` | Küt hakkında sık sorulanlar (+ `FAQPage` yapısal verisi) |
| 9 | `/kutte-ne-var-ne-yok` | Küt'te ne var, ne yok: kısa liste |
| 10 | `/hesap-silme` | Hesabını silmek (yalnız alt bilgide; menüde ve sonraki sayfalarda yok) |

- Her sayfada şunlar var:
  - kendi `title`, `description`, `canonical` ve Open Graph etiketleri;
  - üst çubukta "Hemen oyna";
  - telefonda altta sabit "Hemen oyna" çubuğu;
  - sayfa sonunda "Kuralları oyunda dene" kutusu ve iki sonraki sayfa bağlantısı.
- Rakip adı, metni ve görseli yok.
- 101 ve düz okeyin kuralları yazılmadı (kodumuzda yok; karar "yalnız Küt").
- Gizlilik ve destek sayfaları mağaza adımında ayrıca yazılır (ALAN_ADI.md).

### Hesabını silmek (`/hesap-silme`)

Yalnız bugün doğru olanlar yazılır. Kaynak: origin/main 86b3272 ve oyunun `ayarlar-b` 8eab7c3 adayı; 2026-12-24'te yayındaki 40f05fe ile kod okunarak yeniden karşılaştırıldı. Sürüm yazmayan satırlar 86b3272.

| Cümle | Kaynak |
|---|---|
| Sağ üstteki dişli, Hesap, "Hesabı sil" satırında Sil | `apps/client/src/scenes/MenuScene.ts:597`; `apps/client/src/ui/settingsPlan.ts` `accountRows` (8eab7c3) |
| `?hesap=sil` silme penceresini açar, kendi başına silmez; oynanmamış tarayıcıda "Burada oynanmış bir oyun görünmüyor" | `apps/client/src/silBaglanti.ts`; `MenuScene.ts:952-999` (8eab7c3) |
| Oyunun adresi değişti; hesabını geçirmeyen, ilk açılıştaki "Hesabını getir"e dokunur (metin kullanıcı onaylı, 2026-12-29) | `apps/client/src/ui/adresTasima.ts:323-343` `getirSatiri`, `hesabiniGetir`; `apps/client/src/ui/anlatici.ts:200` (a5b1840) |
| Kalıcı Olarak Sil, sonra oyun adını aynen yazma; hata yazıları; bitince oyun baştan açılır | `apps/client/src/scenes/MenuScene.ts:949-1022` |
| Sunucuya ulaşılamazsa ya da sunucu hesabı tanımazsa (401) hiçbir şey silinmez; "Hesap silinemedi" penceresi, Yeniden dene, Yalnız bu cihazdan sil | `apps/client/src/silSonuc.ts`; `apps/client/src/ui/silinemedi.ts`; `apps/client/src/account.ts:1200-1209` (40f05fe) |
| Cihazdan silinenler | `apps/client/src/profile.ts` `resetProfile` |
| Ad 30 gün bekler, sonra kayıt silinir | `packages/core/src/names.ts` `holdMs`, `nameExpired`; `apps/worker/src/index.ts` `nameSweep` (9a88414) |
| Arkadaş, davet ve engel listelerinden çıkarma; kalanı parça parça | `packages/core/src/social.ts` `socialCleanup`, `silmeParca` (9a88414) |
| Altyapı yedeği 30 güne kadar | Cloudflare belgesi; silinen hesabı kapsayıp kapsamadığı doğrulanmadı, bu yüzden "kalabilir" |

- **Bugün yalnız misafir hesap var** (giriş sistemi kapalı), bu yüzden sayfa parolasız akışı anlatır. Giriş açılınca eklenecek: giriş adı ve parolası olan hesapta ad yerine parola istenir; yalnız Google ya da Apple ile bağlı hesapta ad yazılır; oturum kapandıysa önce giriş yapılır (`packages/core/src/auth.ts:977-987`, `MenuScene.ts:951-993`). "Parola istenmez" cümlesi o gün değişir.
- **İletişim adresi (kullanıcı 2026-12-24):** kuralokey-destek@googlegroups.com, "Silemiyorsan" bölümünün sonunda (`#yaz`). Yanıt süresi yazılmadı; yalnız ad ve hesap numarasıyla e-postadan hesap silinmez (kullanıcı kararı 2026-12-24). Adres satır sonunda tireden bölünmez, dar ekranda yalnız @ önünden bölünür (`.eposta`).
- **"Neler kalır" 9a88414'e göre düzeltildi:** ad kaydı 30 gün dolunca silinir (`apps/worker/src/index.ts` `nameSweep`); arkadaş, davet ve engel listelerinden çıkarılır, kalanı parça parça (`social.ts` `socialCleanup`, `silmeParca`; `referral.ts` `forgetReferral`); eski engeller, engelleyen arkadaş listesini açınca bildirilir (`social.ts` `engelKuyruk`). Google bağlantısı hesapla silinir (`auth.ts` `authCleanup`).
- **Yayın sırası:** bu sayfa, oyunun `ayarlar-b` 8eab7c3 sürümünden ÖNCE yayınlanmaz. O sürüm 40f05fe ile yayına çıktı; bu şart tamam.
- **Uygulama çıkınca eklenecek:** uygulamada oynayan hesabını uygulamanın içinden siler (Ayarlar › Hesap › Hesabı sil); sayfadaki bağlantı uygulamayı açmaz.

## Kural cümlelerinin kaynağı

Her kural cümlesi `packages/core` kodundan ve ISTISARE'den doğrulandı. 1, 2 ve 5. sayfaların cümle cümle
kaynağı: `docs/ui-cila/site-78/metin.md` (dal site-78). O listedeki "⚑ varsayım" işaretleri §78 kararıyla
kesinleşti. Yeni sayfalarda kullanılanlar, 2026-12-13 koduyla (95fc8b5) yeniden bakıldı; satır numaraları o koda göre:

| Cümle | Kaynak |
|---|---|
| 106 taş, 2 okey | `tiles.ts:24-37` |
| Taş değeri 1–9 / 10 / okey 25 | `tiles.ts:13,40-41` |
| Bitiş −50; okeyle ×2, çift okeyle ×4; Çift Eli ayrıca ×2 | `game.ts:9,31,948` |
| İşlek ve okeyi alınma cezası (+50) hiçbir elde katlanmaz; elde kalan okeyin +50'si yalnız Çift Eli'nde katlanır | `game.ts:12-18,924,1008,1054-1068,1077` (3634262) |
| Çift Eli: kimse bitiremese de ×2; (25 + 2 + 50) × 2 = 154 | `game.ts:1052-1054,1077` (3634262); `packages/core/test/cift-eli-puan.test.ts` |
| Elde kalan okey cezasını biten (eşlide bitiren takım) almaz | `game.ts:954-956` |
| Deste biterse berabere; çarpan 1 (Çift Eli'nde 2), herkes elindekini yazar | `game.ts:1022,1034,1054` (3634262) |
| Eşli: bitiren takım bitiş puanı + kendi +50 cezaları; karşı takım iki elin toplamı × kat + +50 cezaları; ortakların cezaları toplanır, katlanmaz (Çift Eli'nde elde kalan okeyin +50'si katlanır); puan iki ortağa aynen | `game.ts:1079-1085` (3634262) |
| Tekli: biten de el içindeki +50 cezalarını yazar (−50 + 50 = 0) | `game.ts:966` |
| Kütte okey yalnız 4'lü kütte alınır; 3'lü kütte alınmaz; iki okeyli 4'lü kütte eksik iki rengin her biri bir okeyi alır (N16, 95fc8b5) | `melds.ts:205-213` |
| Perine başkasının işlediği okey alınırsa perin sahibine ceza yazılmaz | `game.ts:814,819`; işaretleme `game.ts:859` |
| Küt ve seride en az bir gerçek taş; Çift Eli'nde iki okey de çift | `melds.ts:46,65,84-89` |
| Aynı uca bir sırada en çok 2 taş; okey de taş sayılır | `game.ts:16-20` |
| Kazanan: oyunun sonunda en düşük toplam; eşitlikte ikisi de birinci | `room.ts:1491`; uzunluk `contracts.ts:49,100-102` |
| Online eşleştirmede varsayılan kısa oyun | `match.ts:47-49` |
| Özel eller 4 el: Çift Eli, Elden Bitme, Çift Eli, Elden Bitme | `contracts.ts:78-80`, `game.ts:333-337` |
| Rastgele sıra: hızlı oyunda yalnız kısa oyunda; arkadaş odasında tam oyunda da; özel ve seçili eller hep sırayla | `apps/client/src/scenes/MenuScene.ts:1089,1426-1428`; `room.ts:516`; `game.ts:333-342` |
| Rastgele: aynı el art arda gelmez, bir oyunda en çok 2 kez | `contracts.ts:116,122-127` |
| Arkadaş odası: seçili eller tam oyun sırasıyla; gelişmiş seçimde serbest sıra, tekrar olur, en çok 15 el | `game.ts:1006-1008`; `contracts.ts:84-97`; `room.ts:518-520` |
| 15 elin sırası (13 normal el, sonra Çift Eli, en son Elden Bitme) | `contracts.ts:25-40,66-70` |
| Kısa oyun 5 el | `contracts.ts:49,57-63` |
| Yalnız Elden Bitme / yalnız Çift Eli türleri (4 el) | `match.ts:54-55` |
| Çift Eli 5 çiftle açılır | `game.ts:100,759-762` |
| Çifti bende sorusu; ortada 5 ve altında kapanır | `game.ts:106-110,694` |
| Seri en fazla 5 taşla dizilir | `melds.ts:33` |
| Seri başa sarmaz | `melds.ts:58-61` |
| Yandan alınan taş ve aynı renk-sayıdaki eşi o sırada atılmaz; başka atılacak taş yoksa engel kalkar (N15, 95fc8b5) | `game.ts:446-466,628,891-893` |
| İşlek taş cezası +50 | `game.ts:13,904` |

**Oyunla karşılaştırma, 2026-12-21** (satır numaraları 19a4c08'e göre). Yukarıdaki iki tablodaki kuralları değiştiren
bir fark bulunmadı: `tiles.ts` 95fc8b5'ten beri aynı, `game.ts` ve `melds.ts` farkları tek tek okundu. Eklenen cümleler:

| Cümle | Kaynak |
|---|---|
| Süre dolunca yalnız zorunlu hamle: ortadan çek, bir taş at; atılabilecek başka taş varken okey atılmaz | `bot.ts:317-334`; `room.ts:1572,1607` |
| Serinin ucundaki okey konduğu yanda kalır; o yanda sayı yoksa öbür uca geçer (12 · 13 · okey = 11-12-13) | `melds.ts:61-92`; `game.ts` `lay.placed` |
| Bir taş + iki okey küt de seri de olabilir; kural tek tür istiyorsa o tür, yoksa dizen seçer; tür sonradan değişmez | `game.ts:296,803` (`layKindChoices`, `shapeOf`); `melds.ts:147` |
| Kendi elini kurma: küt 3–4, seri 3–7, çift 2 taş; en çok 4 çeşit per (kodda "istek satırı"), açılış en çok 14 taş | `custom.ts:12-16,72-105` |
| Çift isteyen özel elde çift dizme ve "Çifti bende" geçer; kat ×1 | `game.ts:787,853,1047` |
| Özel elli oyun istatistik, rozet, sıralama ve ödüle sayılmaz | `room.ts:1050,1088`; `profile.ts` `gameReward`; `TableScene.ts:6324` |
| Online eşlide durdurma: takıma 2 istek (reddedilen de düşer), bir elde en çok 1 duruş, en çok 5 dakika, herkes hazırsa erken başlar | `pause.ts:7-23` |
| Okeyle bitiş 50 KP, çift okey 150 KP, Çift Eli'nde çift okey 250 KP; rozet 7 gün (Çift Eli'nde mor) | `ciftOkey.ts:9-38`; yalnız online `room.ts:1085` |
| Online masalar (altı): girişler Çaylak 100, Esnaf 500, Usta 2.000, Ustabaşı 5.000, Ağa 10.000, Paşa 25.000 KP; Esnaf = masa seviyesi 5 + 3 Çaylak galibiyeti, Usta = 10 + 5 Esnaf, Ustabaşı = 13 + 4 Usta, Ağa = 15 + 8 Usta, Paşa = 20 + 10 Ağa (2b5630c) | `match.ts` `TABLES`, `EK_MASALAR`; `masa.ts` `TABLE_LOCKS`, `tableLock` |
| Üst masadaki galibiyet alt masanın koşuluna da sayılır (2b5630c) | `masa.ts` `ustGalibiyet` |
| Masa seviyesini ve galibiyeti yalnız eşleşmeli, sonuna kadar oynanan online oyun ilerletir; arkadaş odası ve botlarla oyun ilerletmez; galibiyet = potu kazanmak (1fb0039) | `masa.ts:5-8`; `room.ts:1052-1060` |
| Eşleşmeli oyunda boş koltuğa bilgisayar oyuncu oturabilir; o oyun da masa seviyesine sayılır (istişare 2026-12-29) | `room.ts` `masaSayilir` |
| Pot = girişi kesilen oyuncuların girişleri (en çok giriş × 4); en düşük puan alır, eşitlikte bölünür (1fb0039) | `room.ts:1023-1046`; ekranda "Pot en çok" `ui/onlineMac.ts:123` |
| 12 hediye ve fiyatları; KP gönderenden düşer, alana gitmez; kapatan oyuncuya gönderilemez | `gifts.ts:13-26`; `room.ts:959-985` |
| Seri diz / Küt diz / Çift diz (yalnız Çift Eli) | `diz.ts:24`; `TableScene.ts:4420-4425` |
| Ek bölmeye ayrılan taşlara dizme dokunmaz | `TableScene.ts:490,3059` |
| Sıra sana geçince ışıltı, ses, titreşim (elin ilk hamlesinde de) | `TableScene.ts:5297-5301` |

**Oyunda canlı olup sitede eksik kalanlar, 2026-12-23** (satır numaraları e9124d3'e göre; adı yalın yazılan dosyalar `packages/core/src` ya da `apps/client/src` altındadır):

| Cümle | Kaynak |
|---|---|
| Maç türleri: Kısa 5, Tam 15, yalnız Elden Bitme 4, yalnız Çift Eli 4 el; aynı masa + aynı tür eşleşir | `match.ts:60-63,194-202`; `MenuScene.ts` `PREF_INFO` |
| Online oyunu bırakma: KP kesilir, online kilit, art arda büyür; onay penceresi uyarır | `TableScene.ts:7669-7704`; `profile.ts` `leavePenalty` |
| Kopunca koltuk korunur, aynı yere dönülür | `room.ts:545-575` |
| Oda kodu 4 karakter; çağrı 10 dakika; en çok 100 arkadaş; oyun adıyla ya da bağlantıyla ekleme | `protocol.ts:195-196`; `presence.ts:18`; `social.ts` `SOCIAL_LIMITS`; `ui/friends.ts:282,429-450` |
| Davet: yeni oyuncu 3 online oyun bitirince davet eden 200, gelen 100 KP; aylık sınır (sayısı yazılmaz) | `referral.ts` `REFERRAL` |
| Öner: inebilecek perleri hazırlar, tekrar basınca sıradaki seçenek | `TableScene.ts:4962-5006` |
| Basılı tutunca per (Çift Eli'nde çift) kalkar; okey serinin sol yarısında başa, sağ yarısında sona | `view/kurallar.ts:29-32`; `TableScene.ts:4840-4849` |
| Yakından bakma: basılı tut ya da iki parmak; Ayarlar'dan kapanır | `ui/settings.ts:175-176`; `yakinBak.ts` |
| El sonu tablosunda "Cezalar" sütunu (İşlek atma, Okey çaldırma, Elde okey); Çift Eli'nde elde kalan okey taşların içinde | `TableScene.ts:6089-6100`; `view/finishPlan.ts:24-31`; `game.ts` `ExtraParts` |
| Hazır ifadeler, serbest yazı yok; favori en çok 5; Ayarlar'dan kapanır | `emotes.ts:1-4`; `ui/favori.ts:7`; `ui/settings.ts:150-151` |
| Öğretici 5 bölüm, kaldığın bölümden sürer; ek konular özel eller, okeyle bitiş, puan, eşli oyun; kısa öğretici ~3 dakika | `ogretici.ts` `BOLUMLER`, `EK_KONULAR`, `siradaki`; `ui/ogreticiWin.ts` `ogreticiHarita`; `MenuScene.ts` `showExperience` |
| İnternetsiz botlarla oyun; KP sonra posta kutusuna, günlük sınırla (sayısı yazılmaz) | `offlineKp.ts`; `posta.ts:207` |
| Oyun sonu KP 300 / 150 / 75 / 25 (tekli); her yeni seviyede KP | `profile.ts` `PLACE_KP`, `grant`; `TableScene.ts:6848` |
| Günlük ödül 100 → 7. gün 500 KP | `profile.ts` `DAILY_REWARDS`, `dailyAvailable` |
| 3 günlük + 3 haftalık görev; haftalık pazartesi yenilenir | `progress.ts` `refreshTasks`; `profile.ts` `thisWeek` |
| Rozet seviyeleri Bronz'dan başlar; ödül Rozetler sekmesinden alınır | `profile.ts` `TIER_NAMES`, `TIERED_BADGES`, `claimBadges` |
| Küt Pass: 1 Ocak 2027'de (İstanbul) başlar; metin kullanıcı kararıyla (28 Aralık 2026) önceden yayınlanır ve başlangıçtan sonra da doğru kalır. Puan oyunlardan ve görevlerden; 30 kademe; KP, 2 ay ifadesi (5·15), 4 ay sözü (8·11·17·26), 3 profil resmi (1·14·23), 5 set eşyası (6·12·18·24·30); liste tam değil, metinde "gibi" denir. Eşyalar kalıcı; ay değişince puan ve kademeler sıfırlanır. Kart ana menüde başlangıçtan önce de durur ("Ocak'ta başlıyor") (e5cf79a) | `packages/core/src/pass.ts` `PASS`, `PASS_THEMES`, `PASS_SCHEDULE`, `FREE_SET_TIERS`, `freeReward`, `passOf`, `claimPass`; `apps/client/src/pass.ts` `passTeaser`, `passCardKind`; `ui/pass.ts` `PASS_SOURCES`, `passMenuCard` |
| Hesap silinince Küt Pass ilerlemesi ve Pass eşyaları da gider | `account.ts` `pass`, `passItems` (hesap kaydında) |
| Mağaza fiyat aralıkları (KP ile alınanlar), 14 yeni ıstaka, setler (%25) | `profile.ts` `THEMES` (`added: 1`), `SETS`, `SET_DISCOUNT` |
| Istaka ve çerçeve masada herkese görünür; öbürleri oyuncu kartında | `ProfileScene.ts:1436,1477`; `TableScene.ts:6368` |
| Arkadaş odasında kurucunun masası herkeste görünür; "Hep kendi masamı göster" (Ayarlar, yeni oyunda geçerli) açıksa kendi masası (03e6cd7) | `room.ts:938-943`; `masaGorunumu.ts`; `ui/settings.ts:163` |
| Online masanın kenarı: Çaylak sade ceviz, Esnaf bakır, Usta gümüş, Ustabaşı gümüş ve altın, Ağa altın, Paşa altın ve lacivert (2b5630c) | `masaKenar.ts` `MASA_KENAR` |

Yayında olmayan özellikler siteye yazılmaz.
Fiyat ya da ödül değişirse `src/sik-sorulanlar.html`'deki tablo ve cümleler elle güncellenir; FAQPage görünen
metinle aynı kalmalıdır.

**Sahneler** (`sahne.mjs`; 95fc8b5 ve f3f8701'de `game.ts` aynı):

| Sahne · cümle | Kaynak |
|---|---|
| Okeyle bitiş · kuralı açan per dizebilir; açmadan bitilemez | `game.ts:781-797,890` |
| Okeyle bitiş · son taş yana atılmaz, ortaya vurulur (işlek olsa da) | `game.ts:890-900` |
| Okeyle bitiş · son vurulan taş okeyse okeyle bitiş, ×2; biten −100 | `game.ts:9,31,899,948` |
| 15 el şeridi · el adları, sırası ve açmak için gerekenler; her örnek o elin açılış kuralına uyar | `contracts.ts:25-40,66-70`; açılış `game.ts:734-741` |
| 15 kuralın örneği · el adları, sırası, perlerin türü ve boyu; Çift Eli 5 çift; Elden Bitme 14 taş dizilir, kalan taş ortaya vurulur | `contracts.ts:49-65,91-95`; açılış `game.ts:839-872` |
| 15 el şeridi · Çift Eli 5 çiftle açılır; okey bir taşın yerine geçer (taş + okey çifttir) | `game.ts:100,759-767`; `melds.ts:83-90` |
| 15 el şeridi · Elden Bitme: tek sırada biri hariç hepsi dizilir, kalan taş ortaya vurulur | `game.ts:723-728,751-752` |
| Dizilen ıstaka · 14 taşlık el (başlayan 15 alır) | `game.ts:8,549` |
| Okeyle bitiş · diğerleri elindekini iki katı yazar; elde kalan okey 25 sayılır, ayrıca +50 ceza, ceza katlanmaz (25 × 2 + 50 = 100) | `tiles.ts:13,39-41`; `game.ts:15,948,957-966` |
| El açma · 3. elin kuralı 3'lü küt + 3'lü seri; ikisi birlikte, tam bu boyda açılır | `contracts.ts:28`; `game.ts:255-275,734-740` |
| El açma · açtığın sırada başka per dizilmez, işleme yapılmaz, okey alınmaz | `game.ts:735,743,806,838` |
| El açma · sonraki sırada kütte eksik renk işlenir, en çok 4 taş | `game.ts:833-848`; `melds.ts:154-160` |
| İşleme · herkesin perine işlenir; aynı sırada aynı uca en fazla 2 taş | `game.ts:16-20,833-860` |
| İşleme · 4'lü kütteki okey eksik renkle alınır; rakibin perinden alınca perin sahibine +50, kendi ya da ortağının perinden cezasız | `game.ts:11,801-820,485-488`; `melds.ts:196-210,225-243` |
| İstek · sıradaki almazsa taş atandan ve sıradakinden sonrakilere sorulur; isteyen yan taş + ortadan 1 taş alır; sıra sıradakinde kalır | `game.ts:585-604,635-660` |
| İstek · ortada 5 ya da daha az taş kalınca kapanır | `game.ts:104-110,591` |
| Koltuk sırası: sen → sağ → üst → sol (sahnelerde Zeynep, Mehmet, Ayşe) | `apps/client/src/layout.ts:71-77`; `game.ts:928` |
| Çifti bende · atılan taşın eşi sıradakinden başkasındaysa önce ona sorulur; yan taş + ortadan 1 taş; Pas derse sıradaki normal oynar | `game.ts:665-704,934-940` |
| İşlek · yere işlenebilen taşı atan: taş eline döner, ortadan 1 taş çeker, +50 hemen yazılır (N6), sıra geçer | `game.ts:13,411-418,902-916,472-476` |
| İşlek · son taş işlek olsa da ortaya vurulur, ceza yok | `game.ts:894-900` |

Örnek hesap (Puan sayfası) koddaki formülle hesaplandı: (7 + 10 + 10) × 2 = 54; 25 × 2 + 50 = 100.

## Ölçüm (2026-12-13, yerel `wrangler dev --local`)

- **Bağlantı denetimi:** 9 sayfa, 47 farklı iç adres (sayfa, taş görseli, CSS, yazı tipi, çapa).
  - Kırık bağlantı 0, kırık çapa 0.
  - Bilinmeyen adres 404 ve 404 sayfası açılıyor.
  - `robots.txt` ve `sitemap.xml` 200.
  - FAQ yapısal verisi geçerli JSON.
- **Yerleşim:** 9 sayfa + 404 × 1280 / 812 / 390 = 30 durum. Ölçülenler:
  - kesilme: kutusundan taşan öğe;
  - yatay taşma;
  - bindirme: yazı satırı ↔ yazı satırı ↔ taş görseli;
  - 13 px altı yazı.

  Sonuç: hepsinde **0**. Sabit üst çubuk ve alt çubuk, kaydırınca içeriğin üstünden geçtiği için akışla karşılaştırılmadı.
- **Aracın sağlaması:** sayfaya bilerek konan bir bindirme, bir kesilme ve 11 px yazı yakalandı.
- **Görüntüler:** `docs/ui-cila/site-78/kod/` (1280, 812, 390; tam sayfa).
- **Kural metni düzeltmesi (dal site-kural-duzeltme, 2026-12-13):** aynı denetim yeniden yapıldı.
  - 30 durumda kesilme, taşma, bindirme ve 13 px altı yazı 0.
  - 47 iç adres: kırık bağlantı ve kırık çapa 0. FAQ JSON geçerli.
  - Görüntüler: `docs/ui-cila/site-kural/` (değişen 8 sayfa × 1280 / 812 / 390; tam sayfa).
- **İlk ekran ve okeyle bitiş sahnesi (dal site-ilk-ekran, 2026-12-13):**
  - 30 durum (9 sayfa + 404 × 1280 / 812 / 390) ve sahnenin 5 adımı × 3 genişlik = 15 durum: kesilme, taşma, bindirme, 13 px altı yazı 0.
  - 47 iç adres: kırık bağlantı ve çapa 0; her `label for` bir düğmeye bağlı.
  - İlk ekran (görünen alan): 1280×800'de masa 101–588, adım düğmesi 614–654 px; 390×844'te masa 398–666, adım düğmesi 692–732 px, alt çubuk 775'ten başlıyor ("Hemen oyna" alt çubukta).
  - Klavye: ok tuşları adımı değiştiriyor, odaktaki adımın numarası çerçeveli.
  - Görüntüler: `docs/ui-cila/site-ilk-ekran-kod/` (ilk ekran, tam sayfa, 5 adım × 3 genişlik, geçiş anı, hareketi azalt).
- **Başlık cilası (aynı dal):** ana sayfa başlığının iki cümlesi ayrı satırda kalır (`<br>`, satır kırılmaz; yazı boyu sütuna göre küçülür). 1280–320 arası 12 genişlikte iki satır, başlık sütundan taşmıyor; 90 durumda ölçüm 0. İlk ekran görüntüleri yenilendi.
- **Sürükleyerek oynatma (N32 prototipi, ana sayfa okeyle bitiş):**
  - Desteden taşı ıstakaya, seriyi yere, okeyi ortaya sürükle; dokunmak da adımı ilerletir; yanlış yere bırakılan taş yerine döner. Okey ortaya oturunca: okey vurulur (büyüyüp oturur), ışınlar açılır, masa parlar ve hafifçe sarsılır, kıvılcımlar saçılır, "×2" damgası iner (oyundaki `okeyCelebration` sekansının sade yankısı). Kutlama CSS'tedir: betik yokken de 4. adımda görünür; hareketi azaltta yoktur.
  - Ölçüm: betik açıkken 90 durum (9 sayfa + 404 × 3 genişlik, şerit 15 el × 3, sahne 5 adım × 3) ve 360 / 320'de sahne adımları: yerleşim 0. İlk ekran değişmedi (390×844'te adım düğmesi 692–732, alt çubuk 775).
  - Hız (yerel, 3 tekrar): betikli ve `sahne.js` engelli sayfada CLS aynı (1280 ≈ 0,008; 390 ≈ 0,041, ikisi de yazı tipi yüklenmesinden, betikten önce de vardı); +1 istek.
  - Rozet düzeltmesi: "Okeyle bitti!" rozeti 14 px'ten küçük yazılmadığı için dar masada okey ile ıstaka arasına sığmıyordu (390'da 2 px boşluk, 360'ta −0,6 px, 320'de −4,2 px; kısım 1'den beri). Masa 420 px'ten darsa rozet ıstakanın üstüne (solda), ×2 damgası sağa geçer; ıstaka kenarına en az 8 px boşluk kalır. Geniş masada boşluk 10–20 px, yeri değişmedi.
  - Görüntüler: `docs/ui-cila/site-surukle/` (kare kare, 1280 ve 390; betiksiz ve hareketi azalt yedekleri).
- **Per seçme → yere koyma (N36 denemesi, okeyle bitiş 2. adım):** sarı 5, 6, 7 tek tek dokunularak seçilir (kalkar, altın ışık), okeye dokunulursa okey sallanır ve ipucu "Okeyi sona sakla" der; üçü seçilince seri yere sürüklenir ya da yerdeki alana dokunulur. Betik çalışırken sürüklemeli adımlarda ipucu başlığın altına çıkar, ileri düğmesi çerçeveli (ikincil) görünür; betik yoksa ya da hareketi azaltta bugünkü gibi. Tasarım notu ve kareler: `docs/ui-cila/site-sec-yerlestir/`. `sahne.js` 7,6 KB (gzip 2,5 KB; önce 1,7 KB). Ölçüm: 5 genişlik × 5 adım + seçili ve uyarı hâlleri (sallanma 5 ayrı anda): yerleşim 0; ilk ekran değişmedi (390'da adım düğmesi 692–732).
- **Etkileşim dili B "canlı" (S3 kararı):** Kuralları oku, menü çipleri, sayfa kartları, Sonraki sayfalar, el şeridi, adım numaraları ve adım düğmeleri üstüne gelince 2–3 px kalkar (altında taş kalınlığı gölgesi), basınca iner; logo taşları açılışta bir kez düşüp oturur, üstüne gelince K-Ü-T dalgası; Küt / Seri / Okey kartlarında taşlar sırayla kalkıp eğilir, okey parlar. Odak çerçevesi her yerde aynı (koyu zeminde altın, kâğıtta koyu yeşil). Dokunmatikte (`hover: none`) kalkma yok, basma ve kart taşı hareketi var (`<body ontouchstart>`: iOS Safari `:active` için). Hareketi azaltta hepsi kapalı. Ortalama: ✕ ve şerit numaraları 2 px üst dolguyla eşik içinde. site.css gzip +1,2 KB. Ölçüm 5 genişlik × 10 sayfa: yerleşim 0. Görüntüler `docs/ui-cila/site-b-canli/`.
- **Büyük KÜT logosu (S3 kararı, alt bilgi imzası):** her sayfanın alt bilgisinin başında 64 px K-Ü-T taşları ve "KURAL OKEY" (`aria-hidden`; adı alt bilgi yazısı zaten söylüyor). Üstüne gelince dalga; hareketi azaltta yok. Ortalama: K ve T eşik içinde (0,06em üst dolgu), Ü yalnız harf işaretinden (işaretsiz +0,4). Ölçüm 5 genişlik × 10 sayfa: yerleşim 0. Görüntüler `docs/ui-cila/site-imza/`.
- **Tanı kipi (N39, `?tani=1`):** Gerçek iPhone'da sorunu bulmak için geçici olarak eklendi (d11d7bf); sürükleme iPhone'da doğrulanınca kaldırıldı. Panelin görüntüsü `docs/ui-cila/site-n39-dokunma/tani-kipi-390.jpg`.
- **N39: telefonda dokunma ve sürükleme çalışmıyordu (iPhone):**
  - Neden 1 (gerçek dokunma olayıyla bulundu, CDP `Input.dispatchTouchEvent` + iPhone öykünmesi): parmağın altında taşın değil görünmez öğenin olması.
    - 1. adımda destenin üstünde sıradaki taşın görünmez kopyası (`img.k3`), 2. ve 3. adımda gizli rozet (`span.rozet.g18`) var.
    - Bunlarda `touch-action: auto` olduğu için tarayıcı dokunuşu kaydırma sanıyordu; sürüklemenin ilk hareketinde `pointercancel` geliyordu.
    - Düzeltme: taşın dokunma alanında başlayan dokunuşta kaydırma `touchstart`'ta (pasif olmayan dinleyici) durduruluyor. Masanın boş yerinden kaydırma çalışmaya devam ediyor.
  - Neden 2 (olası): "hareketi azalt" açıkken sahne yalnız düğmeyle oynanıyordu. iPhone'da bu ayar açıksa belirti tam "yalnız düğme çalışıyor" olur.
    - Artık dokunma ve sürükleme bu ayardan bağımsız. Ayar açıkken yalnız el, kayma ve sallanma yok.
  - Neden 3: uzun basmada seçme ve kopyalama balonu açılıyordu. iOS Safari için `-webkit-user-select` ve `-webkit-touch-callout: none` eklendi; `contextmenu` ve `selectstart` iptal ediliyor.
  - Söz dizimi ES2018'e indirildi (`?.`, `??`, `??=` ve boş `catch` yok; esbuild ile karşılaştırıldı).
  - Davranış (karar):
    - 1. adımda desteye dokunmak taşı çekiyor (sürüklemek de olur); ipucu "Desteye dokun, bir taş çek.", el desteye dokunuyor.
    - 2. adımda seçip yere dokunmak da yerleştiriyor.
    - Yalnız 3. adımda (okeyi ortaya vur) dokununca "Dokunmak yetmez" uyarısı çıkıyor.
    - Düğmeler her zaman görünür.
  - Deneme (gerçek dokunma olayı, iPhone kimliği, 390 ve 320; "hareketi azalt" kapalı ve açık):
    - dokunarak 1 → 2 → 3 geçiyor;
    - uzun basıp (650 ms) sürükleyerek 1 → 2 → 3 → 4 geçiyor;
    - taşın 6 px dışından başlayan sürükleme geçiyor;
    - hiçbirinde `pointercancel` yok, seçme menüsü yok;
    - boş masada parmakla kaydırma sayfayı kaydırıyor.
    - Fareyle 1280'de (iki ayarda da): 1 → 2 → 3, okeye tıklama 3'te kalıyor, sürükleme 4.
  - Yerleşim: 5 genişlik × 5 adım, ayrıca 390 / 320'de "hareketi azalt" açıkken: temiz (yalnız gölge taş geçişi, bilerek).
  - İlk ekran: 390'da düğme 692–732, alt çubuk 775; 320'de düğme 682–721.
  - Görüntüler `docs/ui-cila/site-n39-dokunma/`.
- **Yalnız sürükleme + öğretici el (kullanıcı, telefon denemesi):**
  - Taşa dokunmak artık hiçbir adımı bitirmiyor; adımı yalnız doğru yere sürüklenen taş bitiriyor. 2. adımda da seçili seriyi yere götürmek için sürüklemek gerekiyor.
  - Dokunulunca ipucu kırmızımsı "Dokunmak yetmez: … basılı tut, … sürükle." uyarısına dönüyor (`dokun`, aria-live) ve öğretici el hemen yeniden oynuyor.
  - Öğretici el (sahne.js, çizim kendimize ait SVG): parmak ucu taşın üstüne geliyor, basıyor, hedefe sürüklüyor, bırakıyor. Altında taşın yarı saydam gölgesi birlikte kayıyor.
  - Her adımda nereden nereye: 1. adımda desteden ıstakadaki yuvaya (`yuva`), 2. adımda önce taşlara tek tek dokunuyor, üçü seçilince seriyi yere götürüyor, 3. adımda okeyden ortaya.
  - Adıma girince 0,9 sn sonra başlıyor ve 3 kez oynuyor; dokununca duruyor, 5 sn bir şey yapılmazsa yeniden oynuyor. Yalnız genişlik değişince yeniden ölçülüyor (telefonda adres çubuğu her kaydırmada başa sardırmasın). "Hareketi azalt" açıkken ve betik yoksa el çıkmıyor.
  - Adım düğmeleri olduğu gibi duruyor (klavye ve betiksiz kullanım için).
  - Ölçüm:
    - Davranış (1280 / 390 / 320): desteye, okeye ve seçimden sonra yere dokunmak adımı değiştirmiyor; kısa sürükleme taşı geri gönderiyor; tam sürükleme adımı geçiriyor.
    - Yerleşim: 5 genişlik × (3 uyarı + 3 el + yere dokunma) = 35 hâl. 30'unda sorun yok; kalan 5'i yalnız gölge taşın gerçek taşın üstünden geçmesi, bu bilerek böyle.
    - İlk ekran değişmedi: 390'da düğme 692–732, alt çubuk 775.
    - Boyut: `sahne.js` 14 KB (gzip 4,6 KB).
  - Görüntüler `docs/ui-cila/site-ogretici-el/`.
- **Masa etiketleri arası aralık (eşik 4 px):** Ölçüm aracı artık masadaki yazılı etiketlerin (rakip adları, "Yerdeki perin", ipucu, rozet) aralarındaki boşluğu da ölçüyor. Önce "Yerdeki perin" ile "Mehmet" arası 360'ta 3,6 px idi; 340'ta −4, 320'de −10,6 px, yani üst üste biniyordu. Bu kısım 1'den beri vardı; yazı 13 px'in altına inmediği için dar masada büyüyordu. Masa 380 px'ten darsa etiket sola alınıyor (`left: 2.5cqw`). Sonra 1280 / 812 / 600 / 430 / 390 / 375 / 360 / 340 / 320'de 4 px'ten yakın etiket yok; 320'de aralık 15,2 px.
- **Dar ekranda "‹ Önceki adım" (Geri kararı, seçenek b):** 600 px'in altında Geri düğmesi yok (düğme satırına sığmıyor). Bunun yerine 2.–5. adımda yazının altında küçük bir metin bağlantısı var: 15 px, görünen yazı 96 × 20, dokunma alanı görünmez payla 120 × 44. 1. adımda yok, ≥ 600 px'te gizli; orada Geri düğmesi aynen duruyor. Düğme satırı ve ilk ekran değişmedi: 390'da düğme 692–732, alt çubuk 775. Ölçüm: 1280 / 812 / 600 / 599 / 390 / 360 / 320 × 5 adım, yerleşim 0. Ortalama: dy −2,1, noktasız −0,6. Tıklayınca bir önceki adıma dönüyor. Görüntüler `docs/ui-cila/site-onceki-adim/`.
- **Dokunma alanı ≥ 44 px (telefon denemesine hazırlık):** sahne.js taşı imlecin tam altında değil, konumuna göre bulur: 44 px'ten küçük taşın çevresinde görünmez bir pay vardır, paylar çakışırsa merkezi en yakın taş seçilir; görünmez taşlar atlanır. 2. adımda ıstakadaki dört taşın aralığı `max(9,6 cqw, 44 px)`: geniş masada değişmez, dar masada taşlar 44 px aralıkla açılır. Ölçüm (her noktanın hangi taşa düştüğü 1 px ızgarayla): 1280 / 812 / 390 / 360 / 320'de 1.–3. adımın bütün taşları 44 × 44 px ve üstü, çakışan pay 0 px (önce 390'da 2. adımdaki iç taşlar 33–34 px, 320'de 27 px). `sahne.js` 8,4 KB (gzip 2,8 KB). Yerleşim: 5 genişlik × 5 adım + seçili + sallanma (3 an): 0. Görüntüler `docs/ui-cila/site-dokunma-alani/`.
- **"Hemen oyna" düğmesi (N33 🔧):** yan kutudaki (içindekiler) düğmede üstüne gelince koyu dolgu çıkıyor ve yazı 52 px sola kayık duruyordu (`.toc a` kuralı düğmeyi eziyordu). Bütün "Hemen oyna" düğmeleri tek dil: üstüne gelince 2 px yükselir ve üstünden parıltı geçer, basınca iner, klavye odağında altın çerçeve; dokunmatikte yükselme yok, hareketi azaltta geçiş yok. 1280 / 812 / 390 / 360 / 320 × 10 sayfa: yerleşim ölçümü 0.
- **Ortalama ölçümü (kalıcı ilke):** kutulu yazılarda görünen mürekkep kutusunun merkezi ile kutunun merkezi arasındaki fark, yatay ve dikey; eşik ≤ 1 px. Araç: `docs/ui-cila/site-hemen-oyna/_ortalama-olcumu.js` (canvas `measureText` ile mürekkep kutusu; Türkçe harf işaretleri ayrıca işaretsiz de ölçülür). Sağlama: bilerek kaydırılan çip (+3,7 px), adım numarası (+2,5 px) ve düğme (+2,2 px) yakalandı.
- **Dar ekran (N32 öncesi karar):** 380 px altında üst çubuktaki "KURAL OKEY" yazısı gizlenir, logo taşları kalır (bağlantının adı `aria-label`'da). 320 / 360 / 379 / 380 / 390 × 10 durum: yatay taşma ve öbür ölçümler 0. Görüntüler: `docs/ui-cila/site-dar-ekran/`.
- **15 el şeridi ve dizilen ıstaka (aynı dal):**
  - 30 sayfa durumu + şeridin 15 eli × 3 genişlik + sahnenin 5 adımı × 3 genişlik = 90 durum: kesilme, taşma, bindirme, 13 px altı yazı 0 (ıstaka dizildikten sonra ölçüldü).
  - 64 iç adres: kırık bağlantı ve çapa 0; `label for` hepsi bağlı; sayfada yinelenen `id` yok.
  - Klavye: şeritte ok tuşları eli değiştiriyor; "Yeniden diz" ıstakayı baştan dizdiriyor; hareketi azaltta taşlar doğrudan yerinde.
  - Görüntüler: `docs/ui-cila/site-serit-istaka/`.

- **Beş kural sahnesi (kullanıcı 2026-12-14, istişare onayı):** Nasıl oynanır'da El açma (#kural), İşleme ve okeyi alma (#isleme), İstek (#istek), İşlek cezası (#islek); Eller'de Çifti bende (#cift). Okeyle bitiş sahnesiyle aynı bileşen: taşlar sürüklenir (el açmada per birlikte), yanlış taşa dokununca taş sallanır ve ipucu nedenini söyler (`yanlis`), adım düğmeleri her zaman görünür ve yedek yoldur. İstek ve Çifti bende'de masada oyundaki soru kartının sade hâli var: "İste" / "Çifti bende" bir sonraki adımı seçer, "Pas" ne olacağını söyler; ikisi de betiksiz çalışır. Soru kartı olan iki sahnede koltuk adları üst sıradadır (kart 16 px iç boşluk ve 44 px düğmeyle 320'de ancak böyle sığar). Kural sahnelerinde düğmeler en az 44 px, adım numaralarının dokunma alanı görünmez payla 44 px; paragrafın son iki kelimesi bölünmez (dul satır yok).
  - Ölçüm: 5 sahne × adımları (19) × 1280 / 812 / 390 / 360 / 320 = 95 durum; bindirme (yazı ↔ yazı, yazı ↔ taş, 2 px pay), masadan taşma, 13 px altı yazı, kart iç boşluğu, dokunma alanı (≥ 44 px, parçalar arası çakışma yok), dul satır, ortalama (≤ 1 px; harf işareti hariç): hepsi 0. Sayfalar: 9 sayfa + 404 × 1280 / 812 / 390 yerleşim 0; 66 iç adres, 38 çapa, kırık 0; `label for` bağlı, yinelenen id yok.
  - Gerçek dokunma (CDP touch, iPhone tarayıcı kimliği), 390 / 320, hareketi azalt kapalı / açık: 28 deneme; sürükleme zincirleri, uzun basıp sürükleme, dokunmanın sürükleme adımını ilerletmemesi, yanlış taşta uyarı, kart düğmeleri ve Pas: hepsi beklenen adımda, pointercancel 0, menü 0. Fare 1280 (azalt kapalı / açık): zincirler geçti. Ana sayfa sahnesinin N39 testleri aynı. `sahne.js` ES2018 (esbuild es2018 = esnext).
  - Görüntüler: `docs/ui-cila/site-bes-sahne/`.

- **Ana sayfa sahnesinde de 44 kuralı (istişare kararı 2026-12-14):** kural sahnelerindeki kural bütün sahnelere genişletildi (`.paper .sahne` → `.sahne`): düğmeler 40 → 44 px, adım numaraları 32 px görünür + görünmez payla 46 px dokunma alanı, numaralar arası 6 → 12 px. Görünüm farkı: 390'da 1. ve 4. adımda ileri düğmesi numaraların altına iner (3. ve 5. adımda zaten iniyordu). 1280/812/390/360/320'de sayfa yerleşimi 0, ortalama ≤ 0,7 px; gerçek dokunmada numaranın 19 px dışına dokunmak adımı değiştirir (azalt açık/kapalı), N39 testleri aynı. Aynı işte (istişare kararı): ana sayfa sahnesinde de son iki kelime bölünmez (`dulYok`; ipucu, uyarı, sayaç ve puan tablosu hücreleri dahil), "Yerdeki perin" dar masada yukarı alındı (`top:min(12.5%, calc(20% - 22px))`): taşa uzaklık 320/360/390'da 0,2/2,4/4,1 → 6,4 px, 812 ve 1280'de aynı. Önce/sonra (yayındaki b8214d2 ↔ şimdi) ve 390 1. adım yakın: `docs/ui-cila/site-ana-44/`.

- **Sosyal bağlantılar, paylaşım görseli, arama denetimi (istişare kararı 2026-12-14):**
  - **Hesaplar:** `build.mjs` → `SOSYAL` (Instagram, TikTok, YouTube, X; hepsi "kuralokey"). 2026-12-14'te dördü de açıldı, hesap adı "Küt: Kural Okey" görüldü. Alt bilgide imzanın altında ortalı dört yuvarlak düğme: 44 × 44 px, aralık 12 px, elle çizilmiş çizgi SVG (marka dosyası, gömme kod, izleyici yok), `aria-label` "… (yeni sekmede açılır)", `rel="me noopener"`, `target="_blank"`. Üstüne gelince 2 px kalkar ve altın olur, odakta altın halka; hareketi azaltta kalkma yok. Alt bilgi bağlantıları ayrı `<nav aria-label="Site haritası">`.
  - **Yapılandırılmış veri:** ana sayfada `WebSite` + `Organization` (`sameAs` = `SOSYAL`); öbür sayfalarda `BreadcrumbList`, görünen "Ana sayfa › …" satırından üretilir (ikisi ayrışamaz). Sık sorulanlar'daki `FAQPage` artık görünen 9 sorunun hepsini taşıyor (9. soru ilk kayıtta, a03f61e, gerekçesiz eksikti; aşağıya bkz.).
  - **404:** `canonical` gibi `og:url` de yazılmaz. Alt bilgi yazısında son iki kelime bölünmez (320'de "oynanır." tek kalıyordu).
  - **Ölçüm:** 10 sayfa × 1280 / 812 / 390 / 360 / 320 = 50 durum: yerleşim (bindirme, taşma, kesilme, 13 px altı yazı) 0; simgeler 44 × 44, satır ortası ile imza ortası farkı 0 px, simge mürekkebi düğme ortasından en çok 0,1 px. Gerçek dokunma (`Input.dispatchTouchEvent`, 390 / 320, hareketi azalt açık/kapalı, orta + sağ kenar + alt kenar): 48/48 doğru simge, pointercancel 0. Simgeler arası 12 px boşluğa dokunulunca tarayıcı en yakın simgeyi seçer. Bağlantı: 66 adres, 38 çapa, kırık 0. Görüntüler `docs/ui-cila/site-sosyal-paylasim/`.

- **Başlıklar ve SSS (istişare kararı 2026-12-14, arama denetiminin önerileri):**
  - 8 sayfanın `<title>`'ı kısaltıldı (≤54 karakter; Google ≈55–60 gösteriyor). `og:title` aynı kaynaktan üretilir. Ne var ne yok aynı kaldı. Tablo: `docs/ui-cila/site-sosyal-paylasim/ARAMA-DENETIMI.md`.
  - Ana sayfa h1'i "Küt okey nasıl oynanır? Bir eli sen bitir.". İlk satır 8,7 em'den 11,25 em'e uzadığı için sütuna sığma katsayısı `11cqw` → `8.5cqw` (satır sütunun %96'sı). Yazı boyu: 1280'de 46 → 36,9 px, 812'de 29,2 → 25,4 px, 390'da 28 px (aynı), 360'ta 28 → 27,9 px, 320'de 28 → 24,5 px.
  - Ana sayfa ilk ekranında son iki kelime bölünmez: "adım&nbsp;oynat.", "arkadaşlarınla&nbsp;online." (390 ve 360'ta "oynat." tek kalıyordu).
  - Puan sayfası açıklaması 165 → 119 karakter.
  - Sık sorulanlar `FAQPage`'e 9. soru ("Oyunu nerede oynarım?") eklendi. Görünen cevapla aynı metin; bağlantı `<a>` olarak duruyor.
  - Ölçüm: 10 sayfa × 5 genişlik yerleşim 0; h1 beş genişlikte iki satır, taşma 0; ilk ekranda tek kelimelik son satır 0. Görüntüler `docs/ui-cila/site-baslik/`.

- **Site simgesi ve "indirme yok" (kullanıcı kararları 2026-12-14):**
  - `<head>`: `favicon.ico` (`sizes="48x48"`), `favicon.svg` (`image/svg+xml`), `apple-touch-icon.png`. SVG'yi okuyan tarayıcılar onu seçer; 1× ekranda 16 px sekmede 8 yapraklı çizim küçültülerek görünür (ICO'daki 6 yapraklı sade katman yalnız SVG okumayanlarda ve `/favicon.ico`'yu doğrudan isteyen servislerde).
  - "Hemen oyna · indirme yok" → "Hemen oyna" (alt çubuk, sayfa sonu kutusu, ana sayfa büyük düğme); kullanılmayan `.play small` kuralı silindi.
  - İstişarenin eklediği kapsam (tanıtım kuralı: indirme ve üyelik olacak): "indirme yok / indirmeden" geçen her yer nötr yazıldı: ana sayfa açıklaması "Tarayıcıda hemen oyna.", alt bilgi "tarayıcıda oynanır.", Sık sorulanlar "Tarayıcıda açılır: Hemen oyna." (görünen + FAQPage). Sitede "üyelik / kayıt / reklam" hiç geçmiyordu.
  - Mağaza satırı (kullanıcı: "Evet, mağaza satırıyla birlikte"): ana sayfa notunun altında düz yazı "Yakında App Store ve Google Play'de." (`.note.magaza`, rozet/logo yok; "Google&nbsp;Play'de" bölünmez). Beş genişlikte tek satır. Telefonda sahnenin altında kaldığı için ilk ekranda görünmez (kabul edildi). Mağazalar açılınca bu satır mağaza bağlantılarıyla değiştirilecek.
  - Ölçüm: 10 sayfa × 5 genişlik yerleşim 0; "Hemen oyna" yazısı düğme ortasından en çok 0,3 px yatay, 0,8 px dikey; bağlantı 69 adres, kırık 0; üç simge dosyası 200 (`image/vnd.microsoft.icon`, `image/svg+xml`, `image/png`). Görüntüler `docs/ui-cila/site-simge-dugme/`.

- **Oyunla eşitleme (kullanıcı 2026-12-21: "site güncel oyuna göre geride kalıyorsa bunu otomatik olarak güncelle"; dal site-guncel-1221, taban 19a4c08):**
  - Nasıl oynanır: "Süre dolarsa" bölümü; "Perde okey"de uçtaki okeyin yeri ve okeyli perin türü.
  - Eller: "Kendi elini kur" bölümü. Eşli: "Oyunu durdurmak" bölümü. Terimler: KP.
  - Sık sorulanlar: "Masada" (5 soru) ve "Ödüller ve hediyeler" (5 soru, 12 hediyelik fiyat tablosu); FAQPage 9 → 19 soru. "Oyunu nerede oynarım?" cevabına online eşleşme eklendi.
  - Ana sayfa ve sonraki sayfa kartlarında Sık sorulanlar'ın alt yazısı "Kurallar, ödüller, hediyeler".
  - Ölçüm: 10 sayfa × 1280 / 812 / 390 / 360 / 320 = 50 durum, yerleşim 0; 69 iç adres, 43 çapa, kırık 0; FAQPage görünen 19 soruyla aynı. Eklenen cümlelerin son iki kelimesi bölünmez (dul satır yok). Görüntüler `docs/ui-cila/site-guncel-1221/`.

- **Dokunma alanları ve başlıklar (S2 + S3, kullanıcı seçimi 2026-12-22; dal site-dokunma, taban 87c2ea0):**
  - S2, en az 44 px dokunma alanı; görünen boy aynı:
    - Çipler: görünen 35,7 px, görünmez payla 44–45 px. Satır arası 8 → 8,5 px, alt iç pay 10 → 9 px; üç satırda üst blok 193,7 px'te kaldı (812'de iki satır: 106,3 → 105,3).
    - Üstteki "Hemen oyna": bağlantı düğmeyi 3 px görünmez payla sarar (`.play-alan` içinde `span.play`); 40,5 → 46,5 px.
    - Alt bilgi bağlantıları: 22,5 → 44 px yükseklik; yanlarda 8'er px görünmez pay. Alt bilgi uzadı: 1280'de +22, 812'de +37, 390'da +51, 320'de +65 px.
    - "Yeniden diz": 20,5 → 45 px (görünmez pay).
  - S3: h1 `letter-spacing: -0.015em; line-height: 1.1`, h2 `-0.01em; 1.15`; h3 ve büyük harfli etiketler aynı. Ana sayfa h1'i (kendi satır yüksekliği 1.1) beş genişlikte yine iki satır, taşma yok.
  - Ölçüm: dokunma alanı `elementFromPoint` ile gerçek basılan noktalardan, 360 / 390 / 412 ve 390 genişlikte %150 / %200 yakınlaştırmada (büyük yazı). 10 sayfa × 5 genişlik yerleşim 0, kırık bağlantı 0, yeni tek kelimelik satır 0. İlk ekran değişmedi (1280×800 masa 101–588; 390×844 masa 398–666, alt çubuk 775). Görüntüler `docs/ui-cila/site-dokunma/`.
- **Dokunma alanı ve son satır, ikinci tur (istişare 2026-12-24; dal site-dokunma-2, taban 03e6cd7):**
  - Logo: görünen 34 px, görünmez payla 44 px. "Kuralları oyunda dene" kutusundaki "Hemen oyna": 40 → 44 px (görünen boy da 4 px büyür). Menü çipleri S2'den beri zaten görünmez payla 44 px üstünde.
  - Adım numaraları (sahneler ve örnekler) 42,5 → 44 px; yazıların başındaki "Ana sayfa" yolu 20 → 46 px (ikisi de görünmez pay, görünüş aynı).
  - Ölçüm: 11 sayfa × 5 genişlik, bütün sahne adımları; dokunma alanı `elementFromPoint` ile gerçek basılan noktadan. Yerleşim bulgusu 0, tek kelimelik son satır 62 → 0, telefon ve tablet genişliğinde 44 px altı dokunma alanı 0, 783 iç bağlantıda kırık 0. Yazı içindeki bağlantılar ölçüme girmez. Görüntüler `docs/ui-cila/site-dokunma-2/`.
  - Son iki kelime artık `build.mjs` `sonSatir` ile kendiliğinden bağlanır (paragraf, madde, h1–h3; dört kelimeden kısa metin hariç). Kaynakta `&nbsp;` yazmak gerekmez.
- **Sayı dizileri bölünmez (istişare 2026-12-24; dal site-bolunmez, taban 1f9d58a):** 390'da "1-2-3" satır sonunda "1-2-" / "3" diye bölünüyordu. `build.mjs` `diziBolunmez` paragraf, madde, başlık ve kart yazılarındaki dizileri (1-2-3, 12-13-1, 1–13) `.dizi` (`white-space: nowrap`) ile sarar; kaynakta bir şey yazmak gerekmez. Metin değişmedi. Ölçüm: 11 sayfa × 1280 / 812 / 390 / 360 / 320, önce/sonra: bölünen dizi 7 → 0 (ana sayfa, Sorular, Okey ve yanlışlar), başka yeni bulgu 0. Görüntüler `docs/ui-cila/site-bolunmez/`.
- **15 kuralın örneği (kullanıcı 2026-12-22: "B: Kural seç, örneği gör"; dal kural-ornek, taban e0e0474):** Nasıl oynanır › "Elin kuralını açmak" bölümünün sonunda (`#kural-ornekleri`, `<!--ornek:kurallar-->`, `sahne.mjs` `KURALLAR` + `renderKuralSeridi`). Var olan metin yerinde; yan listeye bir satır eklendi.
  - Düzen Eller sayfasındaki şeritle aynı stilleri kullanır; açılışta 1. el seçili. Örnekler oyun sohbetinin listesinden, sıra tam oyun sırası (14 Çift Eli, 15 Elden Bitme); kural motoruyla denendi: 15/15.
  - Seçim radyo düğmesiyle: dokunma, fare, ok tuşları, ekran okuyucu ("1. el: 3'lü Küt"). Örnek alanı `aria-live`; her per bir kez okunur ("Küt: kırmızı 7, sarı 7, mavi 7"). Taşların adı ve rengi yazıyla da var.
  - Düğmelerin dokunma boyu telefonda 44,5 px, 760 px'ten sonra 56 px. Sayfa telefonda yaklaşık 405 px, 1280'de 501 px uzadı. 10 sayfa × 5 genişlik yerleşim 0, kırık bağlantı 0. Görüntüler `docs/ui-cila/kural-ornek/`.
- **Çift Eli puanı (kullanıcı onayı 2026-12-23; dal site-cift-eli-puan, taban 00fa3cb; çekirdek `cift-eli-puan` 3634262):** yalnız Çift Eli'nde elde kalan okeyin +50'si de katlanır, kimse bitiremezse de ×2 yazılır. Nasıl oynanır, 15 el, Puan ve Eşli sayfalarındaki cümleler düzeltildi. Oyundan önce yayınlanmaz. Görüntüler `docs/ui-cila/site-cift-eli-puan/`.
- **Online masalar sırayla açılır (istişare 2026-12-23; dal site-masa-kilidi, taban 1fb0039; oyunda yayında):** Sık sorulanlar'a "Online masalar" bölümü (`#online-masalar`, 4 soru + masa tablosu, FAQPage dahil), Terimler'e "Pot" ve "Masa seviyesi". Var olan metin değişmedi. Giriş ya da eşik değişirse tablo elle güncellenir. Görüntüler `docs/ui-cila/site-masa-kilidi/`.

## Hazırlık notu: mağaza yayını (iş yok, kullanıcı 2026-12-14)
Kullanıcı: uygulama mağazalara (App Store, Google Play) çıkınca telefondan gelen ziyaretçi mağazaya yönlendirilmeli. Mağaza yayınında elden geçecekler:
- "Hemen oyna" düğmeleri (hepsi `OYUN` adresine gidiyor):
  - üst çubuk: `build.mjs` üst çubuk;
  - alttaki yapışkan çubuk: `build.mjs` `.dock`;
  - sayfa sonu çağrısı: `build.mjs` `.cta-box`;
  - ana sayfa büyük düğme: `src/index.html`;
  - sahne son adımı: `sahne.mjs` "Kendin oyna".
- "İndirme yok / indirmeden" sözleri 2026-12-14'te kalktı (aşağıya bkz.). Bugün "tarayıcıda" diyen yerler: alt bilgi "tarayıcıda oynanır." (`build.mjs`), ana sayfa notu "Tarayıcıda açılır; …" (`src/index.html`), ana sayfa açıklaması "Tarayıcıda hemen oyna." ve Sık sorulanlar "Tarayıcıda açılır: Hemen oyna." (`src/sik-sorulanlar.html`, FAQPage dahil).
- Düşünülecekler:
  - telefonda iOS'a App Store, Android'e Google Play bağlantısı (kullanıcı aracısına göre ya da iki rozet yan yana);
  - masaüstünde tarayıcıda oyna;
  - mağaza rozetlerinin kullanım kuralları;
  - sayfa açıklamaları (meta description) ve `sitemap.xml`;
- Karar istişarede verilecek; adresler (ör. /kut-elleri) değişmez.

## Yayın ve kurulum

**Bugünkü düzen (2026-12-13'ten beri):**
- `kut-site` Worker'ı Cloudflare Workers Builds ile bu depoya bağlı. Ayarları: Root directory `apps/site`, Build command boş, Deploy command `npx wrangler deploy`, Production branch `main`.
- `kuralokey.com` ve `www.kuralokey.com` `kut-site`'a bağlı. `api.kuralokey.com` oyun sunucusunun (`kut-americano`) adresi; siteyle ilgisi yok.
- Yayın: `main`'e gönderim (push) → `kut-site` kendiliğinden yeniden dağıtılır. Görev sohbeti push yapmaz; push'u istişare yapar, kullanıcı onayıyla. Elle `wrangler deploy` yapılmaz.

> **⚠ Uyarı: Root directory `apps/site` olmalı.** Boş kalırsa ya da yanlışsa derleme kökteki `wrangler.jsonc`'yi
> kullanır. O dosya oyun sunucusunundur ve `api.kuralokey.com` alan adını (`custom_domain`) içerir. Bu durumda:
> - `kut-site` oyun sunucusunun kodunu dağıtır (geçici adresi her yolda `kut-server ok (cloudflare)` döndürür);
> - **`api.kuralokey.com` alan adı `kut-americano`'dan `kut-site`'a geçer** ve oyun asıl adresinden kopar (çevrimiçi oyun, hesap, pass).
>
> 2026-12-13'te tam olarak bu oldu (yaklaşık 10:39Z–11:10Z). Sonradan yapılan doğru dağıtım alan adını kendiliğinden geri vermedi.
> - Panelde ayarı değiştirmek tek başına yeniden dağıtmaz. Yeni bir dağıtım gerekir: "Retry deployment" ya da `main`'e yeni bir gönderim.
> - Kurulumdan ya da ayar değişikliğinden sonra önce geçici adres (`kut-site.….workers.dev`) denetlenir: ana sayfa site sayfasını, bilinmeyen adres 404'ü vermeli.
> - Aynı anda `https://api.kuralokey.com/` `kut-server ok` vermeli.

**Geri alma:**
- **Siteyi yayından kaldırmak:** `kut-site` → **Settings** → **Domains & Routes** → `kuralokey.com` (ve `www`) kaldırılır. Oyun bu adımdan etkilenmez.
- **Siteyi önceki sürüme döndürmek:** `kut-site` → **Deployments** → önceki dağıtımda **Rollback**. Ya da hatalı commit `main`'de geri alınıp gönderilir.
- **`api.kuralokey.com` siteye geçtiyse** (yukarıdaki uyarı): `kut-site` → **Domains & Routes**'tan `api.kuralokey.com` kaldırılır, `kut-americano` → **Domains & Routes** → **Custom domain** → `api.kuralokey.com` eklenir.
  - Ya da oyun sunucusu bugünkü `main`'den kök dizinden yeniden dağıtılır; kök `wrangler.jsonc` alan adını geri bağlar.
  - Bu bir panel ya da dağıtım işidir: kullanıcı ya da kullanıcı onayıyla istişare yapar, görev sohbeti yapmaz.
  - Sonra `https://api.kuralokey.com/v1/pass` anahtarsız istekte 401 vermeli.

**İlk kurulum (bir kez yapıldı, 2026-12-13; yeniden kurulum gerekirse):**
1. Workers & Pages → Create → Import a repository → `Thorehan/kut-americano`; yukarıdaki ayarlar. **Root directory `apps/site`** (uyarıya bak). Var olan `kut-americano` Worker'ına dokunulmaz.
2. Kök alan adının eski GitHub Pages DNS kayıtları (`@` A/AAAA, `www` CNAME) silinir. **`api` kaydına dokunulmaz.**
3. `kut-site` → Domains & Routes → Custom domain: `kuralokey.com` (ve `www.kuralokey.com`).
4. GitHub → Settings → Pages → Custom domain boş kalmalı. Oyun `oyna.kuralokey.com` adresinde (`kut-oyna` Worker'ı, `apps/client/wrangler.jsonc`); eski github.io adresi de açık kalmalı, çünkü eski oyuncuların hesabı ve ilerlemesi oradan yeni adrese aktarılır (`apps/client/src/adresTasima.ts`). Alan adı yazılırsa github.io başka adrese yönlenebilir ve aktarma çalışmaz.
5. Deneme: `https://kuralokey.com/`, `/kut-elleri`, bilinmeyen adres (404), "Hemen oyna" oyunu açmalı; `api.kuralokey.com` yukarıdaki gibi.
6. İsteğe bağlı: Google Search Console → `sitemap.xml`.
