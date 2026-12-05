# Küt: Kural Okey — İstişare Planı

> Durum: **v0.2** (2026-11-17) — Faz 1 deneme sürümü yapıldı; açık sorular varsayımlarıyla kodlandı. Kararlar bölümü kesinleşenleri, "Açık sorular" bölümü cevap bekleyenleri tutar.
> Açık sorulara cevap verildikçe bu dosya güncellenir; deneme sürümü kodlaması bu dosyadaki kurallara göre yapılır.

---

## 1. Oyunun özeti

Küt (Amerikano), rummy ailesinden "kontratlı" bir oyundur: her elde masada **bir kural (kontrat)** geçerlidir ve oyuncu o kuralı yere açmadan (kural kilidini açmadan) taş dizemez, işleyemez, eli bitiremez. Biz bunu **101 Okey görselliğiyle, okey taşlarıyla** oynatıyoruz.

- **Küt:** Aynı sayı, farklı renk (ör. kırmızı 7 – mavi 7 – siyah 7).
- **Seri:** Aynı renk, ardışık sayı (ör. sarı 4-5-6). **Başa sarma yok:** yalnızca 1-2-3 … 11-12-13. 12-13-1 ve 13-1-2 geçersiz.
- **Okey (joker):** Her zaman **sahte okey simgeli taş**. Gösterge yok, okey her elde aynı taştır.

## 2. El kuralları (15 el)

Her el sıradaki kural geçerlidir. UI'da sabit bir **Kural Paneli** o elin kuralını gösterir.
*(22.11.2026: kullanıcı isteğiyle 13 ele çıktı — 4'lü küt + 4'lü seri, iki 4'lü kütün önüne alındı; 5'li seri + 3'lü küt ve 5'li seri + 4'lü küt eklendi.)*
*(24.11.2026: 15 ele çıktı — 4'lü küt + 3'lü seri ve 4'lü seri + 3'lü küt, 4'lü seriden sonra eklendi.)*

| El | Kural | Açmak için gereken |
|---|---|---|
| 1 | 3'lü küt | 1 × küt (3 taş) |
| 2 | 3'lü seri | 1 × seri (3 taş) |
| 3 | 3'lü küt + 3'lü seri | küt + seri (6 taş) |
| 4 | 4'lü küt | 1 × küt (4 renk, 4 taş) |
| 5 | 4'lü seri | 1 × seri (4 taş) |
| 6 | 4'lü küt + 3'lü seri | 4'lü küt + 3'lü seri (7 taş) |
| 7 | 4'lü seri + 3'lü küt | 4'lü seri + 3'lü küt (7 taş) |
| 8 | 4'lü küt + 4'lü seri | küt + seri (8 taş) |
| 9 | İki 4'lü küt | 2 × küt (8 taş) |
| 10 | İki 4'lü seri | 2 × seri (8 taş) |
| 11 | 5'li seri | 1 × 5'li seri |
| 12 | 5'li seri + 3'lü küt | 5'li seri + 3'lü küt (8 taş) |
| 13 | 5'li seri + 4'lü küt | 5'li seri + 4'lü küt (9 taş) |
| 14 | Elden bitme | Tüm el tek hamlede (bkz. açık soru S4) |
| 15 | Çift eli | Çiftlerle bitiş, puanlar ×2 (bkz. açık soru S5) |

**Açma (kural kilidi):** O elin kuralı yere açılır → kilit açılır. **Açtığın sırada yalnızca kural iner, fazlalık inmez:** ne ek per ne de kurala eklenen fazla taş (ör. 3'lü küt elinde 4'lü küt açılmaz). Fazlalıklar **bir sonraki sırada** dizilir/işlenir, bitebiliyorsan bitersin. Kural açılmadan **elden bile bitilemez**.

**Dizme ve işleme:** Kuralı açmış oyuncu, sonraki sıralarında elindeki perleri yere dizebilir ve yerdeki perlere (kendi ve rakiplerin) uyan taşları işleyebilir.

**Okeyi alma ve işlek taş:** Yerdeki herhangi bir pere **işlenebilen** (uca eklenebilen, ör. `1-2-3` serisine `4`; `kırmızı-sarı-siyah 7` kütüne `mavi 7`) ya da bir perdeki **okeyin yerini tutan** (ör. `1-okey-3` perinde `2`) taş **işlek taştır**.
- Okeyin yerini tutan taşı elinde tutan oyuncu, sırasında o taşı okeyin yerine koyup **okeyi eline alabilir**. Okeyi alınan **rakibe +50 ceza** yazılır.
- **Kütte okey ancak 4'lü kütte alınır:** 4'lü kütte okey tek eksik rengin yerindedir (ör. kırmızı–sarı–mavi 7 + okey → siyah 7 ile alınır). 3'lü kütte (kırmızı 7 – sarı 7 – okey) okeyin hangi rengin yerine geçtiği belli olmadığından **alınamaz**; eksik renk yine işlenebilir.
- İşlemek zorunlu değildir; oyuncu işleği elinde bekletebilir. Ama **işlek taşı yere atarsa:** attığı taşı **geri alır, ortadan 1 taş daha çeker, kendisine +50 ceza** yazılır ve **sıra sonraki oyuncuya geçer** (o sırada taş atılmamış sayılır).
- **Elde kalan okey:** el bittiğinde cezası yazılan bir oyuncunun elinde okey kalmışsa, taş değerine (25) ek olarak okey başına **+50 ceza** yazılır ve herkese duyurulur. Bitiren (takım modunda bitiren takım) bu cezayı almaz.
- **İpucu yok:** gerçek oyunda işlek taşlar gösterilmez, işlenebilir perler parlamaz ve işlek atmadan önce uyarı gelmez — atan doğrudan cezayı yer. Bu ipuçları sadece **öğreticide** açıktır.
- **Bitiş taşı:** elde tek taş kalınca o taş **yana atılmaz, ortaya (destenin üstüne) vurulur ve el biter** — işlek olsa bile ceza yazılmaz.
- *Varsayımlar (onay bekliyor):* okey almak için kuralın açılmış olması gerekir ve kuralın açıldığı sırada okey alınmaz (işleme ile aynı). Kendi ya da takım arkadaşının perindeki okeyi almak serbesttir, ceza yazılmaz. +50 cezalar el sonunda puana çarpansız eklenir.

### Rastgele mod

Menüden **🎲 Rastgele Mod** seçilirse 15 elin kuralı sırayla değil, aşağıdaki oranlarla rastgele çekilir. İlk el dahil her el her kural olabilir (ilk el 5'li seri bile gelebilir). El başında kural bir çark gibi döner, sonra gerçek kurala oturur.

| Kural | Oran |
|---|---|
| 3'lü Küt | %9 |
| 3'lü Seri | %9 |
| 3'lü Küt + 3'lü Seri | %8 |
| 4'lü Küt | %7 |
| 4'lü Seri | %7 |
| 4'lü Küt + 3'lü Seri | %7 |
| 4'lü Seri + 3'lü Küt | %7 |
| 4'lü Küt + 4'lü Seri | %6 |
| İki 4'lü Küt | %6 |
| İki 4'lü Seri | %6 |
| 5'li Seri | %6 |
| 5'li Seri + 3'lü Küt | %6 |
| 5'li Seri + 4'lü Küt | %5 |
| Elden Bitme | %6 |
| Çift Eli | %5 |

- Aynı kural **art arda gelmez** ve bir oyunda **en fazla 2 kez** gelir; bu sınırlar yüzünden gerçekleşen oranlar tabloya çok yakın ama birebir değildir.
- Kolay kurallar biraz daha sık, özel eller (Elden Bitme, Çift Eli) daha seyrek gelir. Oranlar `packages/core/src/contracts.ts` içindeki `RANDOM_WEIGHTS` ile tek yerden değiştirilir.
- Online (Faz 3) geldiğinde bu, ayrı bir "rastgele mod odası" olur.

## 3. Dağıtım ve tur akışı

- 4 oyuncu. Her oyuncuya **14 taş**, başlayan oyuncuya **15 taş**.
- Başlayanın **fazlalık (15.) taşı oyun başında herkese gösterilir.**
- Başlayan oyuncu her elde bir sonrakine geçer.
- Sıra akışı (okey düzeni):
  1. Soldaki oyuncunun attığı **yan taşı al** *veya* **ortadan çek**.
  2. Kural açılmadıysa kuralı aç / açıldıysa per diz, işle.
  3. Bir taş at (attığın taş sağındakinin önüne düşer).

### İstek mekaniği (yan taş)

- Atılan taş öncelikle **sırası gelen oyuncunundur** (atanın sağındaki). O alırsa ortadan çekmez — normal hamledir.
- O almazsa (ortadan çekmeyi seçerse) **önce diğer oyuncular "İstiyorum" diyebilir.** Yanında olmayan kişiden taş isteyen, yan taşı **ortadaki üst taşla birlikte** alır (eline +2 taş). **Sırası gelen oyuncu ortadan ancak istek bittikten sonra çeker** — biri isterse ortadaki taş değişir, sıradaki bir alttakini çeker.
- İstek sayısında **sınır yok.**
- Stratejik kullanım: ortadaki taş lazım olmasa bile ortadakini görmek veya sıradaki oyuncuyu engellemek için istenebilir.

## 4. Oyun modları

- **Tekli:** 4 oyuncu, herkes kendi puanı.
- **Takım:** Karşılıklı oturanlar takımdır (2'ye 2).

## 5. Puanlama

Puanlar ceza mantığındadır; **15 el sonunda en düşük puan kazanır** (biten taraf eksi puan alır).

| Bitiş | Biten (kişi/takım) | Diğerleri |
|---|---|---|
| Normal bitiş | **−50** | Elde kalan taşların toplamı |
| Okey ile bitiş | **−100** | Ceza ×2 |
| Çift okey ile bitiş | **−200** | Ceza ×4 |
| Çift eli — normal | **−100** | Ceza ×2 |
| Çift eli — okey | **−200** | Ceza ×4 |
| Çift eli — çift okey | **−400** | Ceza ×8 |

- Taş değerleri: 1–9 kendi sayısı, **10 ve üstü (10, 11, 12, 13) = 10 puan**.
- Takım modunda karşı takım elinde kalan taşları hesaplar.

## 6. Teknoloji kararı: **Web**

| | Web (seçildi) | Unity |
|---|---|---|
| GitHub'dan link ile oynanabilir prototip | GitHub Pages, anında | WebGL build ağır, mobil tarayıcıda zayıf |
| Mobil mağaza | Capacitor ile Android/iOS | Güçlü |
| PC web sürümü | Aynı kod tabanı | Ayrı build |
| Online | Node.js + WebSocket, kural motoru sunucuyla ortak | Photon/Netcode, ayrı dil |
| İterasyon hızı | Kaydet → tarayıcı yenilenir | Daha yavaş |

**Yığın:**
- **Dil:** TypeScript
- **Kural motoru:** `packages/core` — saf TypeScript, UI'dan bağımsız, Vitest ile test edilir. İstemci, botlar ve online sunucu **aynı motoru** kullanır (hile koruması için sunucu otoriter olur).
- **Oyun ekranı:** Phaser 3 + Vite (masa, ıstaka, sürükle-bırak, animasyon)
- **Online (Faz 3):** Node.js + `ws` (WebSocket) üzerinde kendi küçük oda protokolümüz (`packages/core/src/protocol.ts`). Colyseus yerine bu seçildi: kural motoru zaten sunucuda otoriter çalışıyor, gizli bilgi (rakip elleri) her oyuncuya ayrı görünümle (`viewFor`) gönderiliyor; Colyseus'un durum eşitleme katmanına ihtiyaç kalmadı. Oda mantığı (`packages/core/src/room.ts`) platformdan bağımsızdır: yerelde Node sunucusu (`apps/server`), yayında Cloudflare Durable Object (`apps/worker`, her oda = bir Durable Object) aynı kodu çalıştırır.
- **Mobil paket (Faz 4):** Capacitor
- **Yayın:** GitHub Actions → GitHub Pages

```
kut-americano/
├─ packages/core/      # taş, deste, per doğrulama, kontratlar, puanlama, tur akışı
├─ apps/client/        # Phaser + Vite oyun istemcisi
├─ apps/server/        # (Faz 3) WebSocket oyun sunucusu (oda, botlar, yeniden bağlanma)
└─ docs/ISTISARE.md    # bu dosya
```

## 7. Görsel yön (101 Okey tarzı, özgün çizim)

- Yatay (landscape) mobil ekran; yeşil çuha masa, ahşap ıstaka (2 sıra).
- Krem taşlar; 4 renk sayı: kırmızı, sarı, mavi, siyah. Sahte okey simgeli joker taşı.
- Ortada kapalı deste ve kalan taş sayısı; her oyuncunun köşesinde attığı yan taş yığını.
- Rakiplerin avatarı, taş sayısı ve **"Kural açtı" rozeti**.
- **Kural Paneli** (üst orta): "El 3/11 — 3'lü küt + 3'lü seri", kilit simgesi (açık/kapalı).
- Butonlar: Diz / Kuralı Aç / İşle / İstiyorum / Sırala (seri–küt).
- Tüm grafikler bu proje için özgün çizilir; mevcut bir okey uygulamasının görselleri kopyalanmaz.

## 8. Yol haritası

| Faz | Hedef | Çıktı |
|---|---|---|
| 0 | İstişare | Bu doküman, kuralların netleşmesi |
| 1 ✅ | **Deneme sürümü** | Tarayıcıda 1 kişi + 3 bot, tekli + takım modu, 11 el, puan tablosu |
| 2 | **GitHub prototipi** | GitHub reposu + Pages linki, telefonda açılır, takım modu |
| 2.5 ✅ | Öğretici | ~2 dk rehberli tek el: kural aç, taş at, çek, per diz, işle, okeyi al, son taşla bit |
| 3 ✅ | Online | Oda kodu / davet linki, 1–4 insan + bot, yeniden bağlanma, süre aşımı. Yayında: Cloudflare Workers + Durable Objects (kut-americano.*.workers.dev; Render ücretsiz planda bile kart istediği için) |
| 4 | Mobil uygulama | Capacitor ile Android (sonra iOS) |
| 5 | PC web | Masaüstü düzeni ve klavye/fare iyileştirmeleri |

**Faz 1 iş listesi:**
1. Proje iskeleti (monorepo, TypeScript, Vite, Vitest)
2. Kural motoru: taş/deste, per doğrulama (küt/seri/okey), 11 kontrat, açma/işleme, istek mekaniği, puanlama — testleriyle
3. Masa ekranı: ıstaka, sürükle-bırak, yan taş, orta deste, Kural Paneli
4. Basit botlar (kural tabanlı: per arar, kontrata yakın taşları tutar, istek kararı verir)
5. El sonu / oyun sonu puan ekranı

## 9. Açık sorular

Cevaplanmayanlar için parantez içindeki **varsayım** ile başlanır.

- **S1 — Taş seti:** Standart okey takımı mı (4 renk × 13 × 2 + **2 sahte okey** = 106 taş), yoksa 4 joker mi (108 taş)? *(Varsayım: 106 taş, 2 okey. 4×14+1 = 57 taş dağıtılır, ortada 49 kalır.)*
- **S2 — "Okey ile bitiş" ve "çift okey ile bitiş" tam olarak ne?** Son atılan taşın okey olması mı, bitiş elinde okey kullanılması mı? Çift okey = iki okeyle mi bitmek? **Cevap:** son taş tek okeyse ortaya vurulur → *okey ile bitiş* (×2). Elde sadece iki okey kaldıysa (ör. iki okey + bir işlek: işlek işlenir, kalan iki okey) ikisi birden ortaya vurulur → *çift okey ile bitiş* (×4). Çift Eli'nde bunlar ×4 ve ×8 olur. Oyunda "Çift Okey!" butonu; önizleme: `?onizleme`.
- **S3 — Elde kalan okeyin ceza değeri?** *(Varsayım: 25 puan.)*
- **S4 — 10. el "Elden bitme":** Önceden hiç açmadan, tüm 14 taşı tek hamlede perleyip bitmek mi? Bu elde ara açma yok mu? *(Varsayım: evet, tek hamlede bitiş; puanlama normal bitiş gibi.)*
- **S5 — 15. el "Çift eli":** Kaç çift gerekli — 7 çift mi? Çift = aynı renk + aynı sayı mı? Okey çiftin yerine geçer mi? *(Varsayım: 7 çift, aynı renk-aynı sayı, okey bir taşın yerine geçer.)*
- ~~**S6 — Kontrat açıldıktan sonra dizme**~~ — **Cevaplandı:** açılış sırasında sadece kural iner; fazlalıklar sonraki sırada.
- ~~**S7 — İşlemede okey değiştirme**~~ — **Cevaplandı:** evet; okeyi alınan rakibe +50, işlek taşı atana +50 (bkz. §2).
- **S8 — İstek zamanlaması ve öncelik:** Birden fazla kişi aynı anda isterse kim alır? İstek penceresi ne zaman kapanır? *(Varsayım — Faz 1'de böyle kodlandı: sırası gelen oyuncu yan taşı almayıp desteye dokunduğunda önce diğer oyunculara sıra yönüne göre tek tek sorulur (en yakın önce, 8 sn süre); ilk "İSTE" diyen yan taş + ortadaki üst taşı alır, ardından sırası gelen oyuncu ortadan çeker ve devam eder.)*
- **S9 — Deste biterse:** Ortada taş kalmazsa el nasıl biter? *(Varsayım: el berabere biter, herkes elindeki cezayı yazar, kimse eksi almaz.)*
- **S10 — Takım modunda kural açma:** Takım arkadaşının açtığı kural diğerinin kilidini de açar mı? *(Varsayım: hayır, herkes kendi kuralını açar; takım biri bitince biter.)*
- **S11 — "Elden bitmek −50":** Bunu "eli bitirmek" (normal bitiş) olarak yorumladık. Doğru mu?

## 10. İsim ve gelir modeli (karar verildi — 2026-11-18)

### İsim adayları

| İsim | Neden |
|---|---|
| **Küt: Kural Okey** *(seçildi)* | Halkın bildiği ad + oyunun farkı (her elin kuralı) tek bakışta anlaşılır. |
| Kontrat Okey | Oyunun mekaniğini anlatır; "kontrat" kelimesi oyuncuya yabancı gelebilir. |
| Kilit Okey | "Kural kilidi" fikrinden; kısa ve akılda kalır. |
| On Bir El | 11 elli yapıya vurgu; okey kelimesi olmadığı için aramada zayıf. |

Kararlaştırılan ad: **Küt: Kural Okey** (mağazada kısa ad: **Küt**). Yayından önce yapılacaklar: TÜRKPATENT marka araması ve Google Play / App Store isim kontrolü. "Amerikano" adı tek başına kullanılmamalı: App Store'da *Amerikano Card Game* adlı bir uygulama var. Kesinleşmeden önce TÜRKPATENT marka araması ve Google Play / App Store isim kontrolü yapılmalı.

### Gelir modeli: hibrit, oynanışı satmayan *(kararlaştırıldı, Faz 4'te uygulanacak)*

Okey uygulamaları çoğunlukla ücretsiz + uygulama içi satın alma + reklam kullanıyor; kullanıcı şikâyetlerinin başında **sık reklam** ve **ödeme sorunları** geliyor. Öneri:

1. **Ödüllü reklam (isteğe bağlı):** oyuncu kendisi seçerse izler (ör. günlük bonus ×2, el sonu ekranında ekstra ödül). Zorunlu geçiş reklamı yok; en fazla birkaç elde bir, el arasında.
2. **"Reklamsız" tek seferlik satın alma.**
3. **Kozmetik satış:** taş temaları, masa çuhası, ıstaka, avatar çerçevesi, kural çarkı efektleri. Oyun avantajı vermez.
4. **Abonelik (Faz 3 ile):** özel oda kurma, arkadaş istatistikleri, kozmetik paketleri.

**Çip / para birimi:** oyun içi çip sadece oynayarak ve ödüllü reklamla kazanılsın, **satılmasın ve hiçbir şeye bozdurulmasın**. Satılan çiple masaya girilen yapı mağazalarda "kumar simülasyonu" (yaş sınırı yükselir) sayılır ve Türkiye mevzuatı açısından risklidir; böyle bir şey düşünülürse önce hukuki görüş alınmalı.

**Teknik:** mobil uygulama (Faz 4, Capacitor) ile Google Play Billing / App Store IAP ve AdMob eklenir; web sürümünde reklam/satın alma yok.

## 11. Video, kişiselleştirme, gelir ve pazarlama (karar: 2026-11-19)

### Kararlar
- **Para birimi: Küt Puanı (KP).** Sadece kazanılır (oynayarak, günlük ödül, video). **Satılmaz, gerçek paraya çevrilmez.** Kozmetik açmak için harcanır. Oyundaki ceza puanıyla karışmasın diye her yerde "KP" ve altın jeton simgesiyle gösterilir.
- **Ödüllü video (ilk gelir kaynağı):** oyuncu isterse izler. Şimdilik **simüle**: 15 sn sayaç, atlanamaz, sonra ödül. Mobil sürümde (Faz 4) aynı yere AdMob ödüllü reklamı bağlanır.
  - Video ile **+100 KP** (günde en fazla 5)
  - **Günlük ödülü 2 kat**
  - **Oyun sonu ödülünü 2 kat**
- **Profil:** isim, avatar (emoji) ve renk; istatistikler; seviye (XP) ve rozetler; taş ve masa temaları. Şimdilik cihazda saklanır (localStorage); hesap/bulut eşitleme ileride.

### Ekonomi (ilk ayar — oynandıkça dengelenir)
| Kaynak | KP | XP |
|---|---|---|
| Günlük ödül (seri 1→7. gün) | 100 · 150 · 200 · 250 · 300 · 400 · 500 | — |
| Ödüllü video | 100 (günde 5) | — |
| Eli bitirmek | 25 (okey ile 50) | 30 |
| Oynanan her el | — | 10 |
| Oyun sonu: 1. / 2. / 3. / 4. | 300 / 150 / 75 / 25 | 100 / 50 / 25 / 10 |
| Rozet | 100–300 | — |
| Seviye atlamak | 100 × yeni seviye | — |

Temalar: taş teması 1000–3000 KP, masa rengi 800 KP. Yani aktif bir oyuncu birkaç günde bir tema açar; video izleyen daha hızlı açar.

### Gelir modeli (sırasıyla)
1. **Ödüllü video** (AdMob) — bedava oyunun ana geliri, oyuncu isteğe bağlı izler.
2. **Reklamsız** tek seferlik satın alma (zorunlu reklam zaten yok; ileride eklenirse kaldırır + ödüllü videoları izlemeden verir).
3. **Premium kozmetik** (sadece gerçek parayla açılan özel taş/masa temaları, çerçeveler).
4. **Küt Pass** (aylık sezon görevleri) ve **VIP** (online özel oda ayarları, rozet) — oyuncu sayısı artınca.
Hiçbiri oyun avantajı satmaz; KP satılmaz.

### Pazarlama fikirleri
- **Davet et, kazan:** davet linkiyle gelen arkadaş ilk oyununu bitirince ikisine de KP (online altyapı hazır, Faz 4'te hesapla bağlanır).
- **Paylaşılabilir sonuç kartı:** oyun sonunda "Okey ile bitirdim!" görseli → WhatsApp/Instagram.
- **Günlük seri ve görevler:** her gün gelme alışkanlığı (günlük ödül serisi hazır).
- **Sezonluk temalar:** bayram, yılbaşı, futbol sezonu taş/masa temaları.
- **Kısa video içerik:** "okeyi aldım +50" anları, kural anlatan 15 sn videolar (TikTok/Reels/Shorts).
- **Mağaza (ASO):** anahtar kelimeler okey, 101, küt, amerikano, kontrat okey; ekran görüntülerinde kural paneli ve rastgele mod çarkı.
- **Topluluk:** kahvehane/okey grupları, arkadaş turnuvası (online oda kodu ile).

## 12. Bot davranışı

Botlar sadece açık bilgiyle (kendi eli, masa, atılan taşlar, rakiplerin taş sayısı) oynar:
- Kuralı fırsat bulur bulmaz açar; okeyi kural için gerekmedikçe kullanmaz.
- Kural açıldıktan sonra **okeyi elde saklar**; şu durumlarda kullanır:
  - bu sıra okeyle bitebiliyorsa: bir okeyi son taş olarak ayırır, gerisini dizer ve **okeyle biter** (rakiplere ×2),
  - normal bitebiliyorsa,
  - bir rakip bitmeye yaklaştıysa (kuralı açık ve az taşı kalmış, ya da deste bitiyor) — elde kalan okey +50 ceza olduğu için okeyi pere koyar.
- Rakip bitmeye yakınken yüksek değerli taşlardan önce kurtulur; işlek taş atmaz; fırsat buldukça rakipten okey alır.
- Botların temkin düzeyi koltuğa göre biraz farklıdır, hepsi aynı oynamaz.
- 20 oyunluk simülasyon (220 el): 199 el bitti, 3 okeyle bitiş, 180 okey alma, 69 kez elde okey kaldı (çoğu kuralı açamayan botlarda), işlek cezası 0.

## 13. App Store ve Google Play hazırlığı (karar: 2026-11-19)

**Kararlar:** iki mağazaya **birlikte** çıkılacak · geliştirici hesabı **kişisel** · görsel yön: ~~Kahvehane premium~~ → **Çini** (24.11.2026: gece turkuazı + safran, 8 köşeli çini yıldızı, okey taşı biçimli kartlar; hepsi kodla çiziliyor).

**Durum (24.11.2026):** Adım 1 büyük ölçüde bitti (mağaza ikonu kaldı). Adım 2 başladı: Capacitor 8 Android projesi (`apps/client/android`, appId `com.kuralokey.app`), yatay kilit, tam ekran, ekran açık kalır, Android geri tuşu, arka planda ses durur, yerel titreşim. Derleme GitHub Actions'ta (`.github/workflows/android.yml`): her push'ta kurulabilir deneme APK'sı; yükleme anahtarı gizli değişken olarak eklenince imzalı AAB. iOS projesi ve davet linkiyle uygulamayı açma sonraki adımda.

### Sıralı adımlar
| # | Adım | Kim | Çıktı |
|---|---|---|---|
| 1 | **Görsel kimlik:** yeni buton/panel dili, arka planlar, motifler, ikonlar, logo; mağaza ikonu | Claude (+ senin OpenAI anahtarın) | Oyun "şablon" görünmekten çıkar; mağaza görsellerinin temeli |
| 2 | **Mobil paket (Capacitor):** Android + iOS projeleri, yatay ekran kilidi, tam ekran, açılış ekranı, uygulama ikonu, titreşim, Android geri tuşu, arka plana alınınca ses/zamanlayıcı, davet linkiyle uygulamayı açma | Claude | `android/`, `ios/` projeleri |
| 3 | **Hesap ve bulut profil:** anonim hesap + Google / Apple ile giriş (iOS'ta başka giriş varsa Apple ile giriş zorunlu), profil ve KP'nin Cloudflare'de saklanması, **uygulama içinden hesap silme** (Apple şartı) | Claude | Cihaz değişince ilerleme kaybolmaz |
| 4 | **Yasal sayfalar:** gizlilik politikası, KVKK aydınlatma metni, kullanım şartları (GitHub Pages'te); Play "Veri güvenliği" ve App Store "Uygulama gizliliği" formları; yaş derecelendirmesi (kumar/çip satışı olmadığı için düşük yaş grubu beklenir) | Claude yazar, sen formları gönderirsin | Mağaza zorunlulukları |
| 5 | **Reklam ve satın alma:** AdMob ödüllü video (Avrupa/onay için UMP, iOS'ta ATT izni), "Reklamsız" ve premium temalar (RevenueCat ile tek altyapı) | Claude + senin AdMob/RevenueCat hesapların | Simüle video gerçek reklama döner |
| 6 | **Mağaza sayfaları:** ikon (512 ve 1024 px), ekran görüntüleri (telefon + tablet, yatay), Play özellik görseli (1024×500), kısa/uzun açıklama (TR + EN), anahtar kelimeler | Claude | Yüklemeye hazır klasör |
| 7 | **Test:** Play'de **kapalı test — en az 12 test kullanıcısı, kesintisiz 14 gün** (kişisel hesap şartı); iOS'ta TestFlight | Sen test kullanıcılarını toplarsın, ben derlemeleri hazırlarım | Üretime çıkış izni |
| 8 | **Yayın:** Play üretim + App Store incelemesi; öncesinde TÜRKPATENT marka araması ve mağazada isim kontrolü | Sen gönderirsin | Mağazada! |

### Senin açman gereken hesaplar (sırası gelince)
- **OpenAI API anahtarı** (adım 1) — görsel başına birkaç sent; tüm set için birkaç dolar.
- **Google Play Console** — tek seferlik 25 $ (kişisel). **Apple Developer Program** — yıllık 99 $.
- **iOS derlemesi:** bu bilgisayar Windows; iOS için Mac ya da bulut derleme gerekir. Plan: GitHub Actions'ın macOS makineleri (açık depoda ücretsiz) ya da Codemagic.
- **AdMob** ve **RevenueCat** (adım 5).

### Bilinen riskler
- **Apple 4.2 "asgari işlevsellik":** web sitesini uygulamaya saran kabuklar reddedilebiliyor. Bizim artımız gerçek bir oyun olması; yine de çevrimdışı oynanabilirlik, titreşim, bildirim gibi yerel özellikler eklenecek.
- **12 test kullanıcısı / 14 gün:** kişisel Play hesabı için zorunlu; test kullanıcıları oyunu gerçekten açmalı.
- **Hedef API:** Play, yeni uygulamaların güncel Android sürümünü hedeflemesini istiyor; Capacitor'ın güncel sürümüyle karşılanacak.

## 14. Son sürüm istişaresi: içerik ve UI/UX (karar: 2026-11-24)

Oynanış oturdu; mağaza sürümünden önce içerik ve kullanım deneyimi tamamlanacak.

### Kararlar
| Konu | Karar |
|---|---|
| **Oyun süresi** | **Kısa (5 el, ~15 dk)** ve **Tam (15 el)**. Kısa + Sıralı: 3'lü Küt → 3'lü Seri → 4'lü Küt + 3'lü Seri → 5'li Seri → Çift Eli. Kısa + Rastgele: 5 el oranlarla çekilir. |
| **Botlar** | Tek bot çeşidi, ama **düşük olasılıkla insansı hatalar**: işlek taşı atmak, okeyi elde gereksiz tutmak, okeyi alınabilecek (kilitlenmemiş) bir yere koymak. |
| **Görevler** | **Günlük görevler basit** (ör. 1 oyun oyna, 2 el bitir, 1 video izle); zor olanlar (ör. okeyle bit) **haftalık görev**. 7 günlük giriş takvimi ve günlük video ile KP kazanma sürer. |
| **Rozetler** | 8 → ~20 rozet. |
| **Kozmetik** | Taş arkası desenleri ve avatar çerçeveleri (mağazada KP ile). |
| **İstatistik** | Profilde kural bazında istatistik (açma, bitirme). |
| **Dil** | **Türkçe + İngilizce** (ayarlardan seçilir). Metinler içerik işinden sonra çevrilir. |

### Denetimde bulunan UX eksikleri (karar gerektirmeden yapılacak)
- **Kaldığın yerden devam:** uygulama kapanınca (arama, sistemin kapatması) yarım kalan yerel oyun kayboluyordu → her hamlede kaydedilir, menüde "Devam et" sorulur.
- Eski görünümde kalan ekranlar: el başı şeridi, yan taş isteği penceresi, balon bildirimleri, açılıştaki boş ekran.

### Uygulama sırası
1. Kaldığın yerden devam · kısa oyun · bot hataları ✅
2. Günlük/haftalık görevler · rozetler · kozmetikler · kural istatistikleri ✅ · kalan eski ekranlar
3. İngilizce

## 15. İstişare: masa ekonomisi, online maç bulma, ıstaka ve kural düzeltmeleri (2026-11-29)

> Bu bölüm istişaredir: **onay gelmeden kodlanmaz.** Her madde numaralı; onay maddeler/fazlar halinde verilebilir.
> Durum işaretleri: ✅ karar verildi · 🔧 hata (kanıtlandı) · 📐 tasarım önerisi (itiraz yoksa böyle yapılır)
> Sayısal değerler (masa ücretleri, süreler, puanlar, kademe sayıları, "en fazla 6 yan taş") **önerimdir**; onay sırasında değiştirilebilir.

### A. Oyun kuralı ve hata düzeltmeleri
| # | Konu | Karar / tasarım |
|---|---|---|
| A1 🔧 | **Rakibe koyduğun okeyi geri alınca rakip ceza yiyor** | Kök sebep: ceza, okeyi *kimin koyduğuna* bakmadan perin sahibine yazılıyor (`doSwapJoker`). Yeni kural: **okey, perin sahibi dışında biri tarafından işlendiyse** o okey alınınca ceza **yazılmaz**. Bu okeylerin üstünde küçük bir **"ceza yazılmaz" işareti** görünür (perin sahibi böyle bir cezayı kendi oluşturamaz). Perin sahibinin kendi koyduğu okey alınırsa +50 aynen sürer. |
| A2 ✅ | **Yandan alınan taş aynı tur geri atılamaz** | Ceza değil, kural: atmaya çalışınca uyarı "Yandan aldığın taşı bu tur geri atamazsın." Motor (RuleError) + botlar uyar. |
| A3 🔧 | **İşlek taşı pere sürüklerken yanlışlıkla atılıyor (ceza)** | Kök sebep: atma alanı (yarıçap 70) hem kendi per alanının sağ ucuyla hem Bot 1'in per alanıyla çakışıyor. Çözüm: atma yalnızca **atma yuvasının kendi dikdörtgenine** bırakınca olur; bir perin üstündeyse **per her zaman önceliklidir**; ikisi de değilse taş ıstakaya döner. Oyun yardım etmez (işlek uyarısı yok), sadece hareketin niyeti doğru okunur. |
| A4 ✅ | **Okey işleme uyarısı genişliyor** | Okeyin gideceği yer hesaplanır: **kilitliyse** (yerini tuttuğu taşın iki kopyası da yerde/atılmışsa ya da 3'lü kütteyse) "Okey kilitli bir yere iniyor; kimse alamaz." **Kilitli değilse** "Okey X'in yerini tutacak; o taş başkasındaysa okeyi alabilir. İstersen okeyi başka bir yere koyabilirsin." Ayrıca elde okeyden başka az taş kaldıysa: "Okeyi işlersen **okeyle bitme** ihtimalini kaybedersin" (oyun başına **bir kez** gösterilir; oyuncu yine özgürdür). |

### B. Istaka ve hazırlık (açılmamış per)
| # | Konu | Karar / tasarım |
|---|---|---|
| B1 ✅ | **Akıllı toplu serme** | Birden çok taş seçip bırakınca oyun, taşları **geçerli perlere bölmeyi** dener (ör. iki ayrı 4'lü küt, küt + seri). Kural: bölme **tek ve kesin** olmalı — her taş tam bir pere düşmeli, artık taş kalmamalı ve başka geçerli bir bölünme olmamalı. Belirsizse (birden çok yol varsa) tahmin etmez: taşlar hazırlık şeridine iner, oyuncu kendisi ayırır. |
| B2 ✅ | **Hazırlık şeridi** | Açılmamış perler artık masadaki kendi alanında değil, **ıstakanın hemen üstünde belirgin bir şeritte** bekler; üstünde yanıp sönen **AÇILMADI** etiketi kalır. Sürükle-bırak kısayolu (geçerliyse hemen iner) sürer. Tur bitince (taş atılınca) şeritteki taşlar **ıstakaya geri döner**. |
| B3 ✅ | **Istaka butonu** | Yandaki "Küt Diz / Seri Diz" butonu yerine tek **Istaka** butonu → küçük menü: **Kendi dizilimim** · **Seri diz** · **Küt diz**. "Kendi dizilimim" = oyuncunun **elle sürükleyerek** yaptığı son düzen; otomatik dizmeler bu kaydı bozmaz, oyuncu istediği an kendi düzenine döner. (Yeni gelen taşlar kendi düzende boş yuvaya eklenir.) |
| B4 ✅ | **Taş yan çevirme** (oyuncunun kendi işareti) | Istakadaki taşa **çift dokununca** yan döner; üstünde küçük bir işaret ikonu olur. Oyun **hiç yorum yapmaz** (işlek olup olmadığını söylemez); tamamen oyuncunun not tutmasıdır. **Sınır: aynı anda en fazla 6 yan taş** (hesap aşağıda). |
| B5 📐 | **Puan çipinin yeri** | Istakanın üstündeki "Sen · puan · kural açık" çipi kaldırılır; puan sağ üstteki **Puan** butonunun içinde gösterilir (ör. "Puan 42"), "kural açık/kapalı" bilgisi kural kartına taşınır. Istakanın üstünde sadece durum yazısı kalır. |
| B6 📐 | **Alt kısım yukarı** (iPhone'da sekme hareketi) | Istaka ve butonlar ~28 px yukarı alınır; masa yüksekliği buna göre biraz kısalır. Ayrıca uygulamada ekranın alt **güvenli alanı** (home çubuğu) boş bırakılır. |

**Yan çevirme sınırının hesabı (B4):**
- Bir anda işlek olabilecek taş türleri masaya bağlıdır: her seri en fazla **2** tür kabul eder (alt ve üst uç), her 3'lü küt **1** tür (eksik renk), 4'lü küt **0**, okeyli perlerde okeyin yerini tutan **1** tür. Her türden **2** kopya vardır. Yani teorik üst sınır elin tamamıdır (masada çok seri varsa 14–21 taşın hepsi işlek olabilir) → sınırı kural değil **yer** belirler.
- Yan taş yaklaşık **1,4 yuva** kaplar (genişlik 104 → boy 144). Istaka 2 × 15 = **30 yuva**; en kalabalık el ~21 taş. 21 + 0,4 × Y ≤ 30 → Y ≤ 22; ama tek satıra (15 yuva) sığma ve okunabilirlik için pratik sınır **6** (21 taşlık elde 6 yan taş = 23,4 yuva, iki satıra rahat dağılır).

### C. Menü, modlar ve online maç bulma
| # | Konu | Karar / tasarım |
|---|---|---|
| C1 ✅ | **Ortadaki büyük buton = Online Oyna** | Basınca **sıraya girer**; buton "Rakip aranıyor 00:07" gibi **sayaçla** döner, tekrar basınca sıradan çıkar. |
| C2 ✅ | **Maç bulundu penceresi** | 4 koltuk görünür (avatarlar katıldıkça dolar, reddeden çıkar), **Kabul / Reddet** butonları ve ~10 sn süre. Herkes kabul ederse masa açılır; biri reddederse diğerleri sıraya geri döner. |
| C3 ✅ | **Botlarla Oyna** ayrı buton | Yanında ikinci buton; açılan küçük sayfada **Tekli/Takım · Kısa/Tam · Sıralı/Rastgele** seçilir (mevcut seçenekler aynen). |
| C4 ✅ | **Rastgele yalnız kısa modda** | Tam (15 el) her zaman sıralı oynanır; Tam seçilince Rastgele kilitlenir, basınca "Tam modda rastgele oynanmaz" uyarısı. |
| C5 ✅ | **Özel eller modu** | Kısa modun bir türü: yalnız **Elden Bitme ve Çift Eli** oynanır, **4 el** (sırayla). |
| C6 ✅ | **İlk elde maçtan çıkış** | İlk el bitmeden çıkan **ceza almaz**, maç bozulur (diğerleri sıraya döner, girişler iade). Ama **60 dakika içinde 2. kez** yaparsa normal çıkış cezası (KP + kilit) uygulanır; hak **60 dk temiz kalınca** sıfırlanır. |
| C7 ✅ | **Ceza sayacı ana ekranda** | Cezalıyken Online Oyna butonunun üstünde **geri sayım** (ör. "4:32") görünür; butona basınca ayrıntılı pencere. |
| C8 ✅ | **İsim değiştirme video ile** | 1. değişiklik 1 video, 2. değişiklik 2 video, 3. ve sonrası 3 video (en fazla 3). İlk isim belirleme ücretsiz. |

### D. Masa ekonomisi (yalnız online)
| # | Konu | Karar / tasarım |
|---|---|---|
| D1 ✅ | **Giriş ücretli masalar** | Yalnız online. Masa seviyeleri önerisi: **Çaylak 100 · Esnaf 500 · Usta 2.000 · Ağa 10.000 KP**. Yeni oyuncu dostu: Çaylak masası herkese açık; KP'si 100'ün altına düşene günde bir kez **"çay parası" 200 KP** destek. |
| D2 ✅ | **Pot** | Girişler ortada toplanır, **birinci hepsini alır**; takımda kazanan takım ikiye böler. Kesinti yok. |
| D3 ✅ | **Kaybedene video iadesi** | Kaybeden oyun sonunda **isteğe bağlı video** izleyerek giriş ücretinin **yarısını** geri alır (oyun başına bir kez). |
| D4 ✅ | **Satış (gerçek para)** | **KP satılmaz.** Gerçek parayla yalnız **kozmetik + hediye paketleri** ve "Reklamsız": ör. "Çay Ocağı paketi" (20 çay + 5 gül hediyesi + özel çerçeve), "Lale seti" (taş + masa + çerçeve). KP sadece oynayarak kazanılır → masa ekonomisi kumar sınıfına girmez, yaş sınırı düşük kalır. |
| D5 ✅ | **Hediye ısmarlama** (çay, kahve, gül, lokum…) | Online masada bir oyuncunun avatarına dokun → hediye seç (KP ile ya da paketten). Hediye kısa bir animasyonla avatarın yanında belirir, profilde **"aldığı hediyeler"** sayısı artar. **Alana KP gitmez** (hesaplar arası KP taşıma ve hile yolu kapalı). |

### E. İlerleme, rozet ve haftanın oyuncusu
| # | Konu | Karar / tasarım |
|---|---|---|
| E1 ✅ | **Haftanın oyuncusu** | Sıralama puanı: her online oyunda **1. +10 · 2. +5 · 3. +2 · 4. +1**, okeyle bitiş +2 (eksi yok → yeni oyuncu dostu). Pazartesi sıfırlanır; ilk 3'e **"Haftanın Oyuncusu" rozeti + özel çerçeve + KP**. Menüde liderlik tablosu (ilk 50 + senin sıran). |
| E2 ✅ | **Kademeli rozetler** | Tekrarlayan rozetler **bronz → gümüş → altın** (3 kademe): ör. Okey Avcısı 1 / 5 / 25 okey, Online Galibi 1 / 5 / 25 galibiyet, Bitirici 10 / 50 / 200 el. Kademe yükseldikçe madalyon rengi ve parıltısı değişir. |
| E3 ✅ | **Zor rozetler** | Çift Eli'nde okeyle bit, çift okeyle bit, Elden Bitme'yi okeyle bit, bir oyunda 3 el bitir vb. |
| E4 ✅ | **Rozetler herkese açık** | Online'da bir oyuncunun avatarına dokununca **profil kartı**: seviye, rozetler (en iyi 6 + tümü sekmesi), aldığı hediyeler, haftalık sıralama. |
| E5 📐 | **Mağaza çeşitlenir** | Her türde 8–10 öğe (taş, masa, taş arkası, çerçeve); bir kısmı sadece rozet/haftanın oyuncusu ile açılır. |

### F. Öğretici
| # | Konu | Karar / tasarım |
|---|---|---|
| F1 🔧 | **Okeyle bitiş örneği tutarsız** | Kural 3'lü Küt iken botların masasında yalnız seriler var (bir bot "3'lü seri ile açmış" gibi). Düzeltme: her botun yerde en az bir **3'lü kütü** olacak (açtığı kural), seriler sonradan dizilmiş görünecek. |
| F2 ✅ | **Örnek daha oynanabilir** | Okeyle bitiş örneğinde en az **1 tur**: taş at → rakipler oynar → ortadan çek; bu sırada işlek gelir. Senaryo dışı hamleler (yandan almak vb.) öğreticide engellenir. |

### Bağımlılık ve uygulama fazları
Online ekonomi, maç bulma, haftanın oyuncusu, herkese açık rozetler ve hediyeler **sunucuda hesap + bulut profil** ister (bkz. §13 adım 3). Profil şu an cihazda; sunucu olmadan KP/rozet/sıralama kolayca değiştirilebilir. Bu yüzden:

| Faz | İçerik | Sunucu gerekir mi? |
|---|---|---|
| **Faz 1 — Kural ve hata** | A1 · A2 · A3 · A4 · F1 · F2 | Hayır (motor + istemci) |
| **Faz 2 — Istaka ve ekran** | B1–B6 · C3 · C4 · C5 · C8 · E2 · E3 · E5 · kalan eski ekranlar | Hayır |
| **Faz 3 — Hesap ve bulut profil** | Anonim hesap, Google/Apple ile giriş, profil/KP/rozet sunucuda, hesap silme | Evet (temel) |
| **Faz 4 — Online ekonomi** | C1 · C2 · C6 · C7 · D1 · D2 · D3 · D5 · E1 · E4 | Evet |
| **Faz 5 — Mağaza ve satış** | D4 (RevenueCat ile paketler), Reklamsız | Evet + mağaza hesapları |
| **Faz 6 — İngilizce** | Tüm metinler TR + EN | Hayır |

### Uygulama durumu ve notlar (2026-11-29)
- **Faz 1 ✅** (318ae09): A1–A4, F1–F2.
- **Faz 2 ✅**: B1–B6, C3–C5, C8, E2, E3, E5, online lobi yeni görünümde.
- Uygulamada verilen küçük kararlar (itiraz gelirse değişir):
  - **B2:** Şerit yalnız hazırlıkta per varken ya da sıran sende taş sürüklenirken görünür; grup başına değil, şeridin köşesinde **tek** "AÇILMADI / YERE İNMEDİ" etiketi (küçük gruplarda etiketler üst üste biniyordu). Şerit açıkken kendi perlerin destenin altına sıkışır.
  - **B4:** Ayrı bir işaret ikonu yerine taşın **yan dönmesinin kendisi** işarettir (ıstakada yer kaplamasın diye yan taş biraz küçük çizilir).
  - **B5:** Puan, sağ üstteki puan butonunun içinde sayı olarak; "Kural açık/kapalı" kural kartında adın yanında rozet.
  - **C3:** Faz 4'e kadar ortadaki büyük buton "Botlarla Oyna"dır; online maç bulma gelince ortaya o geçer, bu buton yanına kayar.
  - **C8:** Online lobideki isim değiştirme de aynı video kuralına bağlandı.
  - **E2:** Kademeli rozetler: Okey Ustası 5/25/100 okey · Okey Avcıbaşı 10/30/100 okey alma · El Ustası 10/50/200 el · Şampiyon 3/25/100 birincilik · Online Galibi 1/5/25 · Gedikli 100/250/500 oyun. Her kademe ayrı rozet (bronz/gümüş/altın madalyon).
  - **E3:** Çift Eli Ustası (Çift Eli'nde okeyle bit), Tek Hamlede Okey (Elden Bitme'yi okeyle bit), Üçleme (bir oyunda 3 el), Özel Eller Ustası, Efsane (Çift Eli'nde çift okey).
  - **E5:** Her türde 9 öğe; her türden biri yalnız rozetle açılır (Yakut taş ← Şampiyon Bronz, Altın Çuha ← Okey Ustası Bronz, Sultan arka ← El Ustası Gümüş, Taç çerçeve ← Şampiyon Altın).

## 16. Oyun testi geri bildirimleri (2026-11-30)

### Uygulananlar
| # | Konu | Karar |
|---|---|---|
| G1 ✅ | **Çift Eli tam 5 çiftle açılır** | Açılışta **tam 5 çift** iner (fazlası o sırada inemez). Sonraki sıralarda çift, seri ve küt dizilir, yerdeki seri/küt perlerine işlenir (okey alma da açık); son taş ortaya vurulup bitilir. Puanlar ×2 aynen. |
| G2 ✅ | **Çift Eli: "çifti bende"** | Atılan taşın eşi (aynı renk + sayı) sıradakinden başka birindeyse ona **sıradakinden önce** sorulur; alırsa yan taş + ortadan 1 taş onundur, sıradaki ortadan çeker. Almazsa sıra normal akar (sıradaki yan taşı alabilir, sonra istek sırası). Eşi zaten sıradakindeyse ayrıca sorulmaz. Botlar da uyar. |
| G3 ✅ | **Okeyi serinin istenen ucuna işleme** | Okey bir serinin iki ucuna da gidebiliyorsa: perin **sol yarısına** bırakılırsa/dokunulursa başa, **sağ yarısına** sona işlenir (3-4-5'e okey → 2 ya da 6). Onay penceresi hangi taşın yerine geçeceğini yazar. |
| G4 ✅ | **Bot temposu** | ~%35 yavaş + küçük rastgele bekleme (insan gibi). |
| G5 ✅ | **Oto dizme çiftleri seriye katıyordu** | Aynı taşın ikinci kopyası seriye/küte katılmaz, yanında ayrı grup olur (3-4-5-6-7-8 + 6). |
| G6 ✅ | **Istaka dolunca alınan taş görünmüyordu** | Önce gruplar arası boşluklu dizilim; sığmazsa boşluksuz, taşlar yan yana (30 yuva). Taşlar **ancak 30'u aşınca** üst üste biner (sıra başına 18 → en fazla 24). Taş sayısı 30'a inince ve yeni elde ıstaka normale döner. |
| G7 ✅ | **Sürüklerken boş "per dizmek için buraya bırak" şeridi** | Kaldırıldı; şerit yalnız hazırlıkta per varken görünür. |

| G9 ✅ | **Öğreticide okeyi işleme** | Okey pere bırakılınca hamle yapılmaz; "OKEYİ ELDE TUT" penceresi nedenini anlatır (okeyle bitmeye çalışıyoruz, okey elde dururken işlemek önerilmez); okey ıstakaya döner. |
| G10 ✅ | **Ana menü düzeni** | Ortada büyük ONLINE OYNA (sıra sayacı / ceza geri sayımı), altında küçük "Botlarla Oyna" ve seçim özeti. |

### İstişare (onay bekliyor) — Faz 4 online ile birlikte
| # | Konu | Öneri |
|---|---|---|
| G8 📐 | **Online kural eleme (oy çokluğu)** | Online masa kurulurken (maç bulunduğunda) oyuncular 15 elden oynamak istemediklerini işaretler; **oy çokluğuyla** (4 kişide en az 3 oy) elenen eller çıkar, kalanlar oyun sonuna kadar sırayla oynanır. Öneriler: oy süresi 15 sn; en az 5 el kalmalı (fazla eleme engellenir); botlar oy kullanmaz (oy vermeyen "eleme" demiş sayılmaz). Oda kurulumunda (arkadaşlarla) kurucu da elemeyi önerir, odadakiler oylar. |

## 17. Faz 3 — hesap ve bulut profil (2026-11-30)

### 3a ✅ Anonim hesap + bulut yedeği + hesap silme (2026-11-30 yayında)
- İlk açılışta sessizce anonim hesap açılır (kimlik + gizli anahtar; sunucu anahtarın yalnız SHA-256 özetini saklar). Jeton cihazda.
- Profil (isim, avatar, KP, XP, rozetler, temalar, görevler, istatistikler) değiştikçe ~4 sn içinde buluta yazılır; uygulama arka plana alınırken bekleyen yedek hemen gönderilir. Bağlantı yoksa oyun aynen çalışır, 1 dk sonra tekrar denenir.
- Sürüm (rev) ile çakışma kontrolü: başka cihaz daha yeni yazdıysa buluttaki alınır (3b'de çoklu cihaz için).
- **Ayarlar → Hesabı Sil**: onay penceresi ne silineceğini yazar; sunucu verisi ve cihazdaki ilerleme kalıcı silinir (App Store / Google Play kuralı). Sunucuya ulaşılamazsa hiçbir şey silinmez.
- Sunucu: her hesap bir Durable Object (`AccountDO`, wrangler.jsonc migration v2). Uç noktalar: `POST /v1/account`, `GET/PUT /v1/profile`, `DELETE /v1/account`. Yerel Node sunucusu aynı API'yi bellekte sunar.
- **Dağıtıldı** (`npm run deploy -w @kut/worker`, sürüm 2ccbc718): hesap API'si ve yeni Çift Eli kuralları api.kuralokey.com'da; deneme hesabıyla aç/yaz/oku/sil ve online oda açma doğrulandı. Sonraki sunucu değişikliklerinde aynı komut.

### 3b 📐 Google / Apple ile giriş (onay + hesap bilgisi bekliyor)
- Amaç: telefon değişince ilerlemeyi geri yüklemek; anonim hesap Google/Apple kimliğine **bağlanır** (yeni hesap açılmaz).
- Gerekenler (senin tarafında):
  - Google Cloud Console'da OAuth istemci kimlikleri (Android + iOS + Web).
  - Apple Developer hesabı (yıllık ücretli) ve "Sign in with Apple".
- Sunucu tarafı: kimlik jetonları Google/Apple'ın açık anahtarlarıyla doğrulanır. Bir "dizin" Durable Object'i, sağlayıcı kimliğini hesap kimliğiyle eşler.
- Ek öneri: hesap açmaya IP başına hız sınırı (Cloudflare Rate Limiting), gizlilik politikasına "bulut yedeği" maddesi.

## 18. Faz 4a — online maç bulma (2026-11-30, yayında)
- Sıra + sayaç (C1), Kabul/Reddet penceresi (C2), ilk elden çıkış kuralı (C6), ana ekranda ceza sayacı (C7).
- Öneri değerleri (değiştirilebilir): kabul süresi 10 sn; en az 2 kişi 30 sn beklerse eksik koltuklar bot; odaya bağlanma süresi 20 sn (gelmeyenin yerine bot); maçlar Kısa (5 el, sıralı).
- Sunucu: MatchmakerDO (tek, küresel), RoomDO.prepareMatch; worker sürümü 104b4fd9. Yayında iki deneme istemcisiyle eşleşme, kabul, oyun başlangıcı ve ilk elde çıkışla maçın bozulması doğrulandı.
- Sırada: 4b masa ekonomisi (D1–D3), 4c haftanın oyuncusu / profil kartı / hediyeler (E1, E4, D5), 4d kural eleme oylaması (G8, onay bekliyor).

## 19. Geri bildirim (2026-11-30): hediye kodu, test oyuncusu, seçili eller
| # | Konu | Karar |
|---|---|---|
| H1 ✅ | **Maç arama görünümü** | Nefes alma yerine butonun çevresinde parıldayan altın çerçeve + çerçevede dolaşan ışık; nefes alma çok hafif (%1). |
| H2 ✅ | **Pencere açılışı** | Arka karartma yalnız solarak gelir (ölçeklenmez); panel hafifçe açılır. Tüm `popIn` pencereleri. |
| H3 ✅ | **Hesap silme ikinci onay** | "Kalıcı Olarak Sil"den sonra "SON ONAY": oyuncu adını aynen yazmadan silinmez. |
| H4 ✅ | **Hediye kodu** | Ayarlar → Hediye Kodu. Kodlar sunucuda doğrulanır (depoda yalnız SHA-256 özeti, \`core/redeem.ts\`); her hesap bir kodu bir kez kullanır; 8 yanlış denemede 1 saat bekleme. Ödül: test oyuncusu ve/veya KP. Yeni kod = özetini ekle + sunucuyu dağıt. |
| H5 ✅ | **Test oyuncusu** | Tester kodu girilince profil çipinde "TEST", profil ekranında "★ TEST OYUNCUSU" etiketi ve karşılama penceresi. Maçtan çıkış / ilk elden çıkış cezası ve online kilidi uygulanmaz. Oyun içi kurallar (işlek +50 vb.) herkes için aynı. |
| H6 ✅ | **Arkadaş odası: seçili eller + Hazırım** | Oda kurarken ELLER: Tüm eller / Elleri seç (15 elden işaretle, en az 1; seçilenler sırayla oynanır, rastgele kapalı). Odada seçilen eller listelenir; kurucu odada da değiştirebilir. "Başlat" yerine herkes "Hazırım" der; bağlı herkes hazır olunca oyun başlar; kurucu ayar değiştirince hazırlık sıfırlanır. |
- **Yayında** (worker sürümü 2db136a4): hediye kodu (yanlış / doğru / ikinci kullanım) ve seçili ellerle oda + Hazırım gerçek sunucuda doğrulandı.
| H7 ✅ | **El seçme ekranı + hazır geri sayımı** | Her satır: solda işaret kutusu, üstte küçük "TUR n", altında sola hizalı el adı. Herkes hazır olunca 3 sn geri sayım ("Başlıyor 3… · iptal"); bu sürede biri hazırlığını geri alırsa, odaya biri girer/çıkarsa ya da kurucu ayar değiştirirse başlama iptal olur. |
| H8 ✅ | **Rozet ekranı: kademeli rozet tek kart + ilerleme** | Okey Ustası gibi kademeli rozetler tek kartta; madalyon kazanılan en yüksek kademenin renginde, altında I·II·III işaretleri (sonrakiler sönük: devamı olduğu görünür). Kilitli kartta biraz ilerleme varsa mini ilerleme çubuğu (ör. 3 / 10), hiç yoksa yalnız kilit + ödül. Karta dokununca ayrıntı: durum, ilerleme ve kalan, ödül, Bronz → Gümüş → Altın merdiveni. |

## 20. Geri bildirim (2026-11-30, akşam)

### Uygulananlar
| # | Konu | Karar |
|---|---|---|
| J1 ✅ | **Pencere kapatınca arkaya tıklama** | Butonlar parmak kalkınca ve basış da aynı butonda başladıysa çalışır; rozet kartı, atma yerleri, pencere arka planları da aynı kural (onTap). Kapat'a basmak arkadaki kartı açmaz. |
| J2 ✅ | **Son taş** | Son taş pere ya da masanın herhangi bir yerine bırakılınca işlenmez; ortaya vurulup el biter (okeyse ×2). Desteye/ortaya/atma yuvasına dokunmak da yeter. |
| J3 ✅ | **Öğretici** | Sürükleme yerlerinde kayan parmak ipucu; bitmeden "Okeyle Bitiş" seçilirse uyarı (Anladım, okeyle bitişe geç / Öğreticiye devam). Öğretici istatistik saymaz (yalnız bir kez "İlk Adım" rozeti). |
| J4 ✅ | **Yarım oyun** | Yalnız botlu oyun kaydedilir. "Botlarla Oyna"ya basınca kayıt varsa Devam Et / Yeni oyun başlat (yeni oyun eski kaydı siler). |
| J5 ✅ | **Ödüllü video** | Kademeli: 100 → 120 → 150 → 180 → 220 KP (günde 5); ana ekranda 5 noktalık ilerleme; son videodan sonra ödül yok ve yazar. İsim değiştirme videoları günlük haktan düşmez. |
| J6 ✅ | **Online maç türü** | ONLINE OYNA → Kısa (5 el) · Tam (15 el) · Sadece Elden Bitme (4 el) · Sadece Çift Eli (4 el); her tür kendi sırasında eşleşir. Yayında (worker 7d07ebeb): iki "Sadece Çift Eli" oyuncusu eşleşti, 4 el Çift Eli açıldı; "Kısa" bekleyen onlara karışmadı. |
| J7 ✅ | **Rozet birleştirme** | Aynı işi sayan rozetler tek rozetin seviyeleri (I–V: Bronz·Gümüş·Altın·Zümrüt·Elmas). Okey Avcısı 1·5·15·40·100 vb. Mevcut profiller bir kez dönüştürülür (KP tekrar verilmez). |
| J8 ✅ | **Atılan taşlar** | Atma yerine dokununca o oyuncunun attığı taşlar (2+ taş varsa). |
| J9 ✅ | **Okeyi yerleştirme** | Okey serinin iki ucuna da gidebiliyorsa: seri büyütülür, uç seçilir, "Buraya İşle" ile onaylanır. |
| J10 ✅ | **Taş temaları** | Göz yormayan desenler; Türk Kahvesi yeniden (krem + kahve + fincan); yeni Çini, Lale, Saray. |
| J11 ✅ | **Diğer** | Test oyuncusu ismi ücretsiz/sınırsız değiştirir; mağazada "KÜT PUANIN" ile sayı üst üste binmiyor; Botlarla Oyna penceresi ortada, alt menü alt kenardan uzak; oyun içi menü dışına dokununca kapanır. |

### İstişare (onay bekliyor) — Faz 4c sosyal
| # | Konu | Öneri |
|---|---|---|
| K1 📐 | **Arkadaşlar** | Profil kartında "Arkadaş ekle" (istek → onay). Arkadaşlar ekranı: çevrimiçi durumu, profilini ziyaret (seviye, rozetler, hediyeler), "odama davet et". Sunucuda arkadaş listesi hesapta (AccountDO) + istek kutusu. |
| K2 📐 | **İzleyici** | Online odada bir oyuncuyu izleme isteği; izlenen oyuncu onaylarsa izleyici yalnız onun gözünden (eli dahil) masayı görür. İzleyici hamle/emote/sohbet yapamaz. Masada izlenen oyuncunun yanında küçük "👁 1" işareti. Öneri: en fazla 3 izleyici, izlenen istediği an izleyiciyi çıkarabilir, izleyici 1 tur gecikmeli görür (hile olmasın). |
| K3 📐 | **Emote ve çay ikramı** | Masada avatarına dokun → hazır kısa ifadeler (Selam, Tebrikler, Hadi!, Şans…) ve hediye (çay, kahve, gül, lokum: KP ile ya da paketten). Hediye animasyonla avatarın yanında belirir, profilde "aldığı hediyeler" sayılır; alana KP gitmez (D5). Spam sınırı: 10 sn'de bir emote. |
| K4 ❓ | **Online kilitlenme bildirimi** | "Sıra bana geçti, taş alamıyorum, kilitlendi" (tek kişi + botlar, online oda). Gerçek sunucu mantığıyla 3 tam oyunda (Çift Eli, Elden Bitme, 5 farklı el; insan gibi çeken, yan taş alan, isteğe cevap veren test oyuncusu) yeniden üretilemedi. Bilgi gerekli: hangi el/kural, ekranda hangi yazı vardı, deste ışıklı mıydı, bir pencere açık mıydı. Önlem olarak pencerelerin dokunuşu yutmasına yol açan hatalar (J1, hediye kodu penceresi) düzeltildi. |

## 21. Kural: seri en fazla 5 taşla dizilir (2026-12-01)
- Yere dizilen seri en fazla **5 taş** (1-2-3-4-5-6-7 tek seri olmaz). 1–8 gibi uzun dizilim 5'li + 3'lü olarak ikiye bölünür; 7 taş 4'lü + 3'lü.
- Dizildiği sırada 5'li seri daha uzatılamaz (o sırada ona uyan taş işlek de sayılmaz, atınca ceza yok). Sonraki sıralarda yerdeki seriye işleme serbest (seri uzayabilir).
- "Öner", botlar ve akıllı toplu serme en fazla 5'li seri kurar; 6'lı seri bırakılırsa tek ve kesin şekilde 3'lü + 3'lü bölünür.
- **Yayında** (worker 5f20a50d): online maçlarda da geçerli.

## 22. Faz 4b — masa ekonomisi (2026-12-01)
- **Masalar** (Online seçicide "MASA" satırı): Çaylak 100 · Esnaf 500 · Usta 2.000 · Ağa 10.000 KP giriş. KP'si yetmeyen masa kilitli görünür; seçim hatırlanır. Eşleşme hem maç türüne hem masaya göre yapılır (farklı masalar eşleşmez).
- **Ücret** oyun başlarken yalnız masaya gelen gerçek oyunculardan kesilir (gelmeyenin yerine bot oynar, ondan ücret alınmaz).
- **Pot** = kesilen ücretlerin toplamı; oyun sonunda ücreti kesilenler arasında en düşük puanlı oyuncunundur (botlar pot almaz; eşitlikte bölünür).
- **Maç bozulursa** (biri ilk elde çıkarsa) herkesin ücreti iade edilir, çıkan dahil.
- **Kaybeden** oyun sonunda bir kez video izleyip ücretinin yarısını geri alabilir.
- **Çay parası**: KP 100'ün altındaysa günde bir kez +200 KP (Çaylak masasına dönülebilsin). Açılıştaki pencereler kapanınca gösterilir.
- **Bilinen sınır:** KP hâlâ cihazda tutuluyor; sunucu ücreti/potu bildirir ama bakiyeyi doğrulayamaz (ör. değiştirilmiş istemci KP'si olmadan yüksek masaya girebilir). Tam koruma için KP'nin hesapla birlikte sunucuya taşınması gerekir (AccountDO'da cüzdan; ücret ve pot sunucuda işlenir) — mağaza/satış (Faz 5) öncesi yapılmalı.
- **Yayında** (worker 44f88a8d): online maçlarda masa ücreti, pot ve iade işler.

## 23. Düzeltme: Çift Eli'nde çiftteki okey alınır (2026-12-01)
- "Kırmızı 5 – okey" çiftindeki okey, ikinci kırmızı 5 ile alınabilir (okeyi alınan çiftin sahibine +50, kural §2 ile aynı). Bu taş işlek sayılır: atılırsa işlek cezası.
- İki okeyden oluşan çiftte okeyin yerini tuttuğu taş belli olmadığından alınamaz (3'lü kütteki okey gibi).
- Hata: okeyin yerini tuttuğu taş hesabı yalnız seri ve kütte yapılıyordu; çiftte okey hiç alınamıyordu.
- **Yayında** (worker ef10dc59): online maçlarda da geçerli.

## 24. Geri bildirim (2026-12-01, akşam)
| # | Durum | Konu | Ne yapıldı |
|---|---|---|---|
| H1 | ✅ | **Çift Eli: istemediğin taş tekrar sorulmuyor** | "Çifti bende"ye hayır diyen oyuncuya, sıradaki ortadan çekince yan taş isteğinde aynı taş tekrar sorulmaz. |
| H2 | ✅ | **Elden Bitme'de yere dizme yok** | "Per Ekle"/"Geri Al" gizli, hazırlık alanına bırakılmaz. "Elden Bit" eli kendisi perlere böler ve biter (seçili tek taş varsa o atılır; yoksa okey atılabiliyorsa okeyle bitilir). "Öner" yalnız ıstakayı perlere göre dizer. |
| H3 | ✅ | **Çift Eli butonu** | Açtıktan sonra "Per Koy" / "Çift Koy" / "Per/Çift Koy" (hazırlanana göre). Yerdeki çiftler önce, perler sonra; yer varsa ayrı satırda, yoksa aralarında belirgin boşluk. |
| H4 | ✅ | **Yan çevrilen taş** | Küçülmez; alt kenarı ıstaka sırasıyla hizalı. |
| H5 | ✅ | **Oyun içi profil** | Oyuncu kartına dokun → seviye, rozet, oyun, galibiyet + bu oyundaki puanı. Dışarı dokununca ya da "Kapat" ile kapanır. Online'da kart bilgisi oyuncunun cihazından gelir (yalnız gösterim). |
| H6 | ✅ | **Kural kartı** | Yukarı kaydır (ya da tutamağa dokun) → küçük şerit; şeridi aşağı çek ya da dokun → geri açılır. Tercih hatırlanır. |
| H7 | ✅ | **Geri sayım** | Online'da son 10 sn ıstakanın sağ üstünde uyarı rozeti sayar; son 5 sn kırmızı, büyüyüp küçülür, tık sesi ve titreşim, ıstaka çerçevesi kızarır. |
| H8 | ✅ | **El sonu: ıstakayı gör** | Elde kalan taşlar yerine ıstaka simgesi ("14 taş · Istakayı gör"); dokununca o oyuncunun ıstakası, oyuncunun dizdiği gibi (online istemciler dizilimini sunucuya bildirir; botlarda perlere göre). |
| H9 | ✅ | **Test oyuncusu araçları** | Bir kez +100.000 KP. Ayarlar'da yalnız test oyuncusuna görünen gizli düğme → şifre → "+100.000 KP", "Rozet Aç" (istenen rozet / bir sonraki seviye), "Odaları Gizlice İzle" (süren odalar → oyunculara görünmeden dört ıstaka, perler, son atılan taş). İsim değiştirme zaten sınırsız. |

**Güvenlik (H9):** şifre depoda yok (yalnız SHA-256 özeti). Oda listesi ve izleme sunucuda iki koşulla açılır: hesabın test kodunu kullanmış olması (AccountDO kaydı) **ve** şifre. İzleyici odanın koltuklarında görünmez, hamle yapamaz.
- **Yayında** (worker 5f9be056): online'da çift sorusu düzeltmesi, ıstaka dizilimi, oyuncu kartı ve test oyuncusu izleme.

## 25. Düzeltme: son taş her zaman ortaya vurulur (2026-12-01)
- Hata: son taş bir perdeki okeyin yerini tutuyorsa (işlek), taş pere konup okey ele geçiyor ve oyun devam ediyordu. İstemci bunu bazı yollarda engelliyordu ama kural çekirdekte yoktu; botlar ve süre dolunca sunucunun oyuncu yerine oynadığı hamle bunu yapabiliyordu.
- Kural (çekirdekte, her yerde geçerli): elde tek taş kaldıysa pere işleme ya da okeyle değiştirme denemesi **ortaya vurma** sayılır, el biter. Yana atma zaten ortaya vurmaydı (işlek cezası yok). Botlar son taşla okey almaz.
- **Yayında** (worker 8b7e8882): online maçlarda da geçerli.

## 26. Düzeltme: el tamamen yere inemez, bitiş son taşla olur (2026-12-05)
- Hata (bug test): elde siyah 6-7 varken siyah 5 çekilince 5-6-7 per inip el bitiyordu; "iki taşı varken yandan aldı, 3 taşla per indirip bitti". Atılacak taş yokken bitiş olmamalı.
- Kural (çekirdekte, her yerde): perler elin tamamını kapsayamaz; elde ortaya vurulacak en az bir taş kalmalı (yalnız iki okey kalıyorsa çift okey bitişi aynen geçerli). Elden Bitme'de de 1 taş dışında hepsi dizilir, o taş ortaya vurulur.
- "Öner" eli tamamen hazırlamaz (4+ taşlı perden bir taş, okey varsa okey geri kalır). Botlar ve süre dolunca sunucunun oynadığı hamle de aynı kurala uyar.
- **Yayında** (worker 57aab01a): online maçlarda da geçerli.
