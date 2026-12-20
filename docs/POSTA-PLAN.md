# Posta kutusu (N23) ve "yeni" balonu (N8): teknik plan

Plan: origin/main 16eace5. Kod: `posta-cekirdek` dalı (adım 1–3; istemci mantığı `apps/client/src/posta.ts` ve `balon.ts`). Ekran yerleşimi (zarf simgesi sağ üstte) oyun ekranı sohbetinin tasarımıdır; burada veri, sunucu ve akış var.

## 1. Bugün ne var, ne eksik

- Davet ödülü hesap kaydında bekler (`referral.grants`), profil okununca **kendiliğinden** uygulanır, hemen onaylanıp silinir (`/v1/referral/ack`). Oyuncu yalnız geçici bir şerit görür.
- Hediye kodunu sunucu doğrular, KP'yi istemci ekler.
- KP'nin kendisi profilde, cihazda tutulur; sunucu profili bütün olarak saklar.

Koddan görülen üç kayıp yolu (posta kutusu bunları da kapatmalı):

| # | Durum | Sonuç |
|---|---|---|
| a | Ödül uygulanıp onaylandı, profil gönderilirken başka cihaz daha yeni yazmış (409) | Buluttaki profil alınır, ödül kaybolur; onaylandığı için geri gelmez |
| b | Hediye kodu sunucuda "kullanıldı" oldu, yanıt yolda kayboldu | İkinci denemede "zaten kullanılmış", KP verilmez |
| c | 20'den çok bekleyen ödül (`maxGrants`) | En eskisi sessizce düşer. Bugün kendiliğinden alındığı için zor; elle alınınca gerçek olur |

## 2. İki tür mesaj

| | Genel | Hesaba özel |
|---|---|---|
| Örnek | Yama notu, duyuru, özür KP'si | Davet ödülü, hediye kodu, sıralama ödülü (K14) |
| Nerede | Tek kayıt: `posta:genel` adlı AccountDO nesnesi (`name:`, `code:` kalıbı; yeni sınıf / göç yok) | Hesabın kendi kaydı: `rec.mail` |
| Yazma | Yapımcı gönderince 1 | Ödül başına 1 (bugünküyle aynı) |
| Dağıtım | Hesaplara kopyalanmaz; istemci listeyi okur | Profil yanıtıyla gelir |

**Hoş geldin mesajı** istemcinin içindedir (sunucu gerekmez, çevrimdışı da görünür): oyunun kısa tanıtımı, Öğretici ve Kurallar düğmeleri, site bağlantısı (kuralokey.com). Hediyesi olursa (S1) sabit kimlikli ödül olarak sunucudan alınır.

```
Genel:  { id, at, until, title, text, kp?, link?, off? }              en çok 20 canlı
Özel:   rec.mail = { items: [{ id, k, title, text, kp?, at, taken? }],
                     gen: [{ id, kp, at, closed? }] }                 gen: bu hesabın aldığı genel ödüller
```

Metin düz yazıdır (başlık 40, gövde 600 karakter). `link` yalnız sabit listeden: kurallar, öğretici, mağaza, görevler, site. Serbest adres yok.

## 3. Ödül tam bir kez alınır

Temel fikir: **ödülün alındığı işareti ile KP aynı profilin içinde gider.** Profilde bugün de `grantsDone` listesi var; aynısı kullanılır.

1. Oyuncu AL'a basar → `POST /v1/posta/al { id }`. Sunucu mesajı `taken` yapar ve "fiş" döner: `{ id, kp }`.
2. İstemci kimlik `grantsDone`'da yoksa KP'yi ekler, kimliği yazar, profili kaydeder.
3. Profil buluta yazılırken sunucu gelen `grantsDone`'a bakar ve fişi **ancak o zaman** kapatır. Ek yazma yok: o kayıt zaten yazılıyor. Ayrı onay çağrısı kalkar.
4. Kapanmamış fişler her profil okumasında yeniden gelir; istemci önce buluttaki profili alır, sonra 2. adımı uygular.

| Durum | Sonuç |
|---|---|
| Çift dokunma | Düğme kilitlenir; kaçsa bile aynı fiş döner, kimlik ikinci kez uygulanmaz |
| İki cihaz aynı anda | İkisi de aynı fişi alır. Biri yazar, öbürü 409 alıp buluttakine geçer: KP bir kez |
| Yanıt yolda kaybolur | Fiş açık kalır, sonraki okumada uygulanır |
| Profil 409 alır | Fiş kapanmadığı için yeniden gelir (a kapanır) |
| Çevrimdışı | Mesajlar son kopyadan okunur; AL "bağlantı gerekli" der, ödül sunucuda bekler |

Sınır: kapanmamış fiş en çok 40 (`grantsDone` son 50 kimliği tutuyor). Aşılırsa yeni AL "önce eşitlensin" der; hiçbir ödül düşürülmez. Genel ödülün kimliği mesaj canlı kaldıkça `gen`'de kalır, sonra silinir.

Dürüst not: KP cihazda tutulduğu için bu düzen ödül **yinelemesini ve kaybını** önler; cihazındaki profili elle değiştireni önlemez. O bugünkü durumdur, bu iş değiştirmez.

## 4. Bugünkü akışlara bağlanma

- **Davet:** `referral.grants` yerinde durur ve yazılmaya devam eder; posta görünümü onları mesaj gibi gösterir. Taşıma (göç) yok, kimlikler aynı: yayın anında bekleyen ödüller kaybolmaz. `maxGrants` sınırı 20'den 60'a çıkar (toplam ödüllü davet zaten en çok 50; c kapanır).
- **Eski istemci:** yeni istemci profili `?posta=<sürüm>` ile ister. Parametre yoksa sunucu bugünkü `grants` alanını gönderir ve `/ack` çalışır. İki sürüm aynı hesapta kullanılsa da kimlik aynı olduğu için KP bir kez verilir.
- **Eski sunucu:** yanıtta posta alanı yoksa istemci bugünkü kendiliğinden uygulamaya döner.
- **Hediye kodu:** test oyuncusu işareti bugünkü gibi hemen işler. KP'li kod hesaba özel mesaj yazar ve kutuyu açar (b kapanır). Bugün KP'li kod yok, eskiyle çakışmaz.
- **Küt Pass ve görev ödülleri** kendi ekranlarında kalır; kutuya kopyalanmaz.

## 5. Kayıtsız oyuncu ve giriş sistemi

- Her oyuncunun bugün de sessiz bir hesabı var; kutu kayıtsız oyuncuda aynen çalışır. Hiç bağlanmamışsa yalnız hoş geldin mesajı görünür.
- "Hesabını tamamla" kimliği değiştirmez: kutu ve bekleyen ödüller aynı kalır.
- Başka hesaba giriş yapılırsa misafir hesabın alınmamış ödülleri orada kalır. Giriş uyarısına bir cümle eklenir.
- `giris-cekirdek` aynı dosyalara dokunuyor (account.ts, worker, server). Posta kodu onun **üstüne** kurulmalı.

## 6. Ömür ve silme

| Mesaj | Ne zaman kalkar |
|---|---|
| Genel | `until` gelince (S2); kalan gün mesajda yazar |
| Özel, ödüllü, alınmamış | Kendiliğinden kalkmaz; oyuncu iki onayla silerse ödülüyle gider |
| Özel, alınmış | 7 gün sonra |
| Özel, ödülsüz | 60 gün sonra |
| Hoş geldin | Oyuncu silene kadar |

- Oyuncu mesajları tek tek ya da toplu silebilir (kullanıcı kararı, 2026-12-15).
  - Ödülü alınmış ya da ödülsüz mesaj: profildeki gizleme listesiyle, çevrimdışı da.
  - Alınmamış ödüllü mesaj: ekran hesap silmedeki gibi iki kez sorar (kaç mesaj, toplam kaç KP), sonra `POST /v1/posta/sil { ids }`. Sunucuda kalıcıdır: hiçbir cihazda geri gelmez, KP verilmez (davet ödülü, hoş geldin ve genel mesaj dahil). Bağlantı ister.
  - AL ile çakışırsa önce işlenen geçerlidir: AL önceyse KP verilir ve mesaj yine listeden kalkar.
- **Hesap silme:** özel mesajlar hesap kaydının içinde olduğu için oyuncunun silmesinde de yapımcının silmesinde (N40) de birlikte gider; ek temizlik yok. Genel kayıtta kişi bilgisi yok. Silme onayına "alınmamış ödüllerin de silinir" eklenir.

## 7. Yapımcı genel mesajı nereden gönderir

TEST ARAÇLARI içindeki yapımcı bölümünden (S3): başlık, metin, KP (en çok 500), süre (varsayılan ve en çok 30 gün) → önizleme → onay. Yeni yayın gerekmez.

- `POST /v1/owner/posta { title, text, kp?, days, link? }` ve `POST /v1/owner/posta/off { id }`. Yetki sunucuda (`OWNER_IDS` + oturum), yapımcı silmesindeki kalıp.
- Sunucu sınırı: mesaj başına KP tavanı, 20 canlı mesaj, günde 5 gönderim. Gönderim `ownerLog`'a yazılır.
- Ödüllü mesajı yalnız **gönderimden önce açılmış** hesaplar alır; yeni hesap açarak toplanamaz.
- Geri çekme (`off`) mesajı gizler ve yeni almaları durdurur; alınmış KP geri alınmaz.

## 8. "Görüldü" bilgisi ve balonlar (N8)

Profilde tek alan: `seen`. Cihazlar arası taşınır, ek istek ya da ek sunucu işi gerektirmez; eski istemci bilmediği alanı korur. Profil çakışmasında kaybolursa en kötü ihtimalle bir balon yeniden yanar.

| Yer | Balon ne zaman | Ne zaman söner | Bugün |
|---|---|---|---|
| Posta | Okunmamış mesaj ya da alınacak ödül | Okununca / alınınca | yok |
| Görevler | Alınacak ödül | Alınınca | **var** (sayı) |
| Görevler | Günlük / haftalık görevler yenilendi | Sekme açılınca | yok |
| Rozetler | Yeni kazanılan rozet | Rozetler açılınca | yok |
| Mağaza | Yeni eklenen ya da yeni açılan (usta) parça | O alt sekme açılınca | yalnız Istaka, 7 gün, cihazda |
| Küt Pass | Alınacak kademe | Alınınca | **var** (menü kartında sayı) |
| Küt Pass | Yeni ay başladı | Pass açılınca | yok |
| Arkadaşlar | İstek, çağrı | Yanıtlanınca | **var** (sayı) |
| Kurallar | Kural metni değişti | Açılınca | yok |

- Mağaza parçası "hangi sürümde eklendi" numarası taşır; `seen.shop` bundan küçükse yenidir.
- Hiç `seen` alanı olmayan eski oyuncuda her şey görülmüş sayılır: ilk açılışta bütün düğmeler birden yanmaz.
- "KP'n yeter" gibi sürekli yanan balon konmaz; balon anlamını yitirir.

## 9. Workers Free yükü

Günde 500 oyuncu varsayımıyla (sınır: 100.000 DO isteği, 100.000 satır yazma / gün):

| İş | Ek istek | Ek yazma |
|---|---|---|
| Kutuyu görmek | 0: liste profil yanıtına eklenir, yalnız istemcideki sürüm eskiyse | 0 |
| Genel listeyi okumak | Worker belleğinde 5 dk saklanır; oyuncu sayısıyla değil açık Worker kopyası sayısıyla artar | 0 |
| Görüldü / gizle | 0 | Profil yazımına biner; yalnız bu değiştiyse +1 |
| Herkese özür KP'si, 500 kişi alır | ≤1.500 | ≤1.000 (alma + profil), günlük sınırın %1'i |

Genel mesaj 5 dakikaya kadar gecikmeli görünür. Bildirim (push) bu işin parçası değil.

## 10. Adımlar

1. **Çekirdek:** `posta.ts` (genel liste, özel mesaj, fiş, kapanma, ömür) + testler.
2. **Sunucu:** worker + yerel sunucu uçları, 5 dk bellek, yapımcı uçları; eski istemci yanıtı birebir aynı.
3. **İstemci mantığı:** account.ts içinde kutu, AL, çevrimdışı kopya; `seen` ve balon hesapları.
4. **Ekran (oyun ekranı sohbeti):** zarf + pencere, yapımcı formu, balonlar. Önce tasarım onayı.

1–3 ekran olmadan yayınlanabilir: davet ödülü, kutu ekranı gelene kadar bugünkü gibi kendiliğinden uygulanır. Balonların Posta dışındakileri sunucu istemez, önce de çıkabilir.

## 11. Test listesi

- Çift AL; iki cihaz aynı anda AL; yanıt kaybı; AL sonrası 409: her birinde KP tam bir kez.
- Yayın anında bekleyen davet ödülü: yeni istemci, eski istemci ve ikisi birlikte.
- 50 bekleyen ödül: hiçbiri düşmez. 40 açık fiş: yeni AL reddedilir, ödül durur.
- Genel ödül: süresi dolmuş, geri çekilmiş, mesajdan sonra açılmış hesap → verilmez. Süre dolmadan alınıp kapanmamış fiş → yine uygulanır.
- KP'li hediye kodu: yanıt kaybında ödül kutuda.
- Yapımcı uçları: yetkisiz 403, KP tavanı, 20 mesaj, günde 5; metinde bağlantı / biçim çalışmaz.
- Hesap silme (oyuncu ve yapımcı): `rec.mail` kalmaz.
- Çevrimdışı açılış; eski sunucu + yeni istemci; parametresiz istekte yanıt bugünküyle aynı.
- `seen`: alanı olmayan oyuncuda balon yanmaz; iki cihaz; görev yenilenmesi Türkiye saatiyle.
- Yerel workerd'de uçtan uca deneme.

## 12. Kararlar (kullanıcı, 2026-12-15: dördünde de öneri seçildi)

| | Soru | Karar | Neden |
|---|---|---|---|
| S1 | Hoş geldin mesajında hediye olsun mu? | Evet, herkese bir kez 100 KP | Kutunun nasıl kullanıldığını ilk AL ile öğretir; bir video ödülü kadar |
| S2 | Genel mesaj ve içindeki hediye ne kadar kalsın? | 30 gün | Ara veren oyuncu da yetişir, kutu dolmaz |
| S3 | Yapımcı mesajı nereden gönderilsin, KP tavanı ne olsun? | Oyun içi yapımcı bölümü, mesaj başına en çok 500 KP | Yayın beklemeden gönderilir; yanlış yazılan sayı ekonomiyi bozmaz |
| S4 | Balonlarda sayı mı, nokta mı? | Alınacak ya da yanıt bekleyen şeyde sayı, yalnız "yeni" olanda nokta | Sayı "yapılacak iş var" demek olur, menü kalabalıklaşmaz |

## 13. İnternetsiz bot oyununun ödülü (K36)

- **Cihazda birikme:** oyun biterken `isOffline()` ise KP verilmez; o günün toplamı cihaza yazılır (`{ gün, kp, oyun }`, Türkiye günü, ayrı kayıt). Oyun sonu ekranı "ödülün internet gelince posta kutuna düşecek" der.
- **Gönderim:** ek istek yok; toplamlar sıradaki profil yazmasına alan olarak eklenir (Küt Pass olayları gibi). Eski sunucu alanı yok sayar, kayıt cihazda kalır.
- **Doğrulanamaz:** bot oyunu cihazda oynanır, sunucu sayıyı denetleyemez. Koruma üst sınırdır; sınır sunucuda uygulanır.
- **Tutar:** hesap bağlıyken olduğu gibi yapılır (derece 300 / 150 / 75 / 25 + okeyle bitirilen el başına 50; oyun sonunda tek seferde), günde en çok **300 KP**, en çok son **7 gün** (tek seferde en fazla 2.100 KP). Karşılaştırma: birincilik ve iki okeyle bitiş 400, bir video 100–220. Gelecek gün ve hesabın açılışından önceki gün sayılmaz.
- **İki kez gönderim:** cihaz fark değil günün **toplamını** yollar; sunucu hesapta gün başına "yazılan" tutarı saklar ve yalnız `min(toplam, 300) − yazılan` kadarını ekler. Aynı paket on kez gelse de sonuç aynıdır. İki cihazda günün büyük toplamı geçerlidir, toplanmaz.
- **Kutu:** tek mesaj; alınmamış internetsiz ödül varken gelen tutar ona eklenir ("İnternetsiz oynadığın bot oyunundan … KP"); AL ve fiş bugünkü gibi. Sunucu yanıtında yazılan günler döner; cihaz biten günleri ancak o zaman siler.
- **Kararlar (kullanıcı, 2026-12-15):** günlük sınır 300 KP, son 7 gün birikir; XP ve rozet hemen işler, yalnız KP bekler.
