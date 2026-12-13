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
*(06.12.2026, §28 C: Çift Eli 14., Elden Bitme en son 15. el oldu; "Sadece özel eller" sırası Çift, Elden, Çift, Elden. Koddaki `CONTRACTS` dizisi değişmedi — oynanış sırası `FULL_ORDER`'da; seçili eller de bu sırayla oynanır.)*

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
| 14 | Çift eli | Çiftlerle bitiş, puanlar ×2 (bkz. açık soru S5) |
| 15 | Elden bitme | Tüm el tek hamlede (bkz. açık soru S4) |

**Açma (kural kilidi):** O elin kuralı yere açılır → kilit açılır. **Açtığın sırada yalnızca kural iner, fazlalık inmez:** ne ek per ne de kurala eklenen fazla taş (ör. 3'lü küt elinde 4'lü küt açılmaz). Fazlalıklar **bir sonraki sırada** dizilir/işlenir, bitebiliyorsan bitersin. Kural açılmadan **elden bile bitilemez**.

**Dizme ve işleme:** Kuralı açmış oyuncu, sonraki sıralarında elindeki perleri yere dizebilir ve yerdeki perlere (kendi ve rakiplerin) uyan taşları işleyebilir.

**Okeyi alma ve işlek taş:** Yerdeki herhangi bir pere **işlenebilen** (uca eklenebilen, ör. `1-2-3` serisine `4`; `kırmızı-sarı-siyah 7` kütüne `mavi 7`) ya da bir perdeki **okeyin yerini tutan** (ör. `1-okey-3` perinde `2`) taş **işlek taştır**.
- Okeyin yerini tutan taşı elinde tutan oyuncu, sırasında o taşı okeyin yerine koyup **okeyi eline alabilir**. Okeyi alınan **rakibe +50 ceza** yazılır.
- **Kütte okey ancak 4'lü kütte alınır:** 4'lü kütte okey tek eksik rengin yerindedir (ör. kırmızı–sarı–mavi 7 + okey → siyah 7 ile alınır). 3'lü kütte (kırmızı 7 – sarı 7 – okey) okeyin hangi rengin yerine geçtiği belli olmadığından **alınamaz**; eksik renk yine işlenebilir.
- İşlemek zorunlu değildir; oyuncu işleği elinde bekletebilir. Ama **işlek taşı yere atarsa:** attığı taşı **geri alır, ortadan 1 taş daha çeker, kendisine +50 ceza** yazılır ve **sıra sonraki oyuncuya geçer** (o sırada taş atılmamış sayılır).
- **Elde kalan okey:** el bittiğinde cezası yazılan bir oyuncunun elinde okey kalmışsa, taş değerine (25) ek olarak okey başına **+50 ceza** yazılır ve herkese duyurulur. Bitiren (takım modunda bitiren takım) bu cezayı almaz.
- **İpucu yok:** gerçek oyunda işlek taşlar gösterilmez, işlenebilir perler parlamaz ve işlek atmadan önce uyarı gelmez — atan doğrudan cezayı yer. Bu ipuçları sadece **öğreticide** açıktır.
- **Bitiş taşı:** elde tek taş kalınca o taş **yana atılmaz, ortaya (destenin üstüne) vurulur ve el biter** — işlek olsa bile ceza yazılmaz.
- *Kesinleşti (§78 kararı):* okey almak için kuralın açılmış olması gerekir ve kuralın açıldığı sırada okey alınmaz (işleme ile aynı). Kendi ya da takım arkadaşının perindeki okeyi almak serbesttir, ceza yazılmaz. +50 cezalar el sonunda puana çarpansız eklenir.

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

- **S1 — Taş seti:** Standart okey takımı mı (4 renk × 13 × 2 + **2 sahte okey** = 106 taş), yoksa 4 joker mi (108 taş)? *(Kesinleşti (§78 kararı): 106 taş, 2 okey. 4×14+1 = 57 taş dağıtılır, ortada 49 kalır.)*
- **S2 — "Okey ile bitiş" ve "çift okey ile bitiş" tam olarak ne?** Son atılan taşın okey olması mı, bitiş elinde okey kullanılması mı? Çift okey = iki okeyle mi bitmek? **Cevap:** son taş tek okeyse ortaya vurulur → *okey ile bitiş* (×2). Elde sadece iki okey kaldıysa (ör. iki okey + bir işlek: işlek işlenir, kalan iki okey) ikisi birden ortaya vurulur → *çift okey ile bitiş* (×4). Çift Eli'nde bunlar ×4 ve ×8 olur. Oyunda "Çift Okey!" butonu; önizleme: `?onizleme`.
- **S3 — Elde kalan okeyin ceza değeri?** *(Kesinleşti (§78 kararı): 25 puan.)*
- **S4 — 10. el "Elden bitme":** Önceden hiç açmadan, tüm 14 taşı tek hamlede perleyip bitmek mi? Bu elde ara açma yok mu? *(Varsayım: evet, tek hamlede bitiş; puanlama normal bitiş gibi.)*
- **S5 — 15. el "Çift eli":** Kaç çift gerekli — 7 çift mi? Çift = aynı renk + aynı sayı mı? Okey çiftin yerine geçer mi? *(Varsayım: 5 çift (2026-12-13 koddan düzeltildi); kod `CIFT_OPEN_PAIRS` = 5, tam 5 çiftle açılır; aynı renk-aynı sayı, okey bir taşın yerine geçer.)*
- ~~**S6 — Kontrat açıldıktan sonra dizme**~~ — **Cevaplandı:** açılış sırasında sadece kural iner; fazlalıklar sonraki sırada.
- ~~**S7 — İşlemede okey değiştirme**~~ — **Cevaplandı:** evet; okeyi alınan rakibe +50, işlek taşı atana +50 (bkz. §2).
- **S8 — İstek zamanlaması ve öncelik:** Birden fazla kişi aynı anda isterse kim alır? İstek penceresi ne zaman kapanır? *(Varsayım — Faz 1'de böyle kodlandı: sırası gelen oyuncu yan taşı almayıp desteye dokunduğunda önce diğer oyunculara sıra yönüne göre tek tek sorulur (en yakın önce; süre online 9 sn — `room.ts` `claimMs` —, çevrimdışı 8 sn — `TableScene` `CLAIM_SECONDS` (2026-12-13 koddan düzeltildi)); ilk "İSTE" diyen yan taş + ortadaki üst taşı alır, ardından sırası gelen oyuncu ortadan çeker ve devam eder.)*
- **S9 — Deste biterse:** Ortada taş kalmazsa el nasıl biter? *(Kesinleşti (§78 kararı): el berabere biter, herkes elindeki cezayı yazar, kimse eksi almaz.)*
- **S10 — Takım modunda kural açma:** Takım arkadaşının açtığı kural diğerinin kilidini de açar mı? *(Kesinleşti (§78 kararı): hayır, herkes kendi kuralını açar; takım biri bitince biter.)*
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

### §26 B ölçümü (2026-12-05)
Araçlar: `packages/core/sim/botSim.ts` (ölçüm) ve `sim/botTune.ts` (karışık masa, ayar düğmeleri `BOT_TUNING`). Eski bot `sim/botV1.ts`'de dondurulmuş kopya; iki bot da yeni çözücüyü (§26 D) kullanır, fark yalnız kararlardır.

| Ölçü (4 aynı bot, 210 el, 15 el × 14 oyun) | Eski | Yeni |
|---|---|---|
| El başına istek (claim) | 3.57 | **5.78** |
| El başına yan taş alma | 9.82 | 10.95 |
| Ortalama açma sırası (kendi sırası) | 4.02 | 4.39 |
| Okeyle açma oranı | %37.1 | **%30.1** |
| Okeyi alınma cezası (el başına) | 30.2 | **24.5** |
| Bitiş oranı | %94.3 | %95.7 |

**Karışık masa** (2 yeni + 2 eski, koltuklar yer değiştirerek; el başına ortalama puan, düşük iyi): örnek A 1800 el: yeni **38.74** · eski 39.94 (−1.20); örnek B 1800 el: yeni **35.55** · eski 41.33 (−5.78). Kontrol (tüm düğmeler kapalı): fark 0.00. Yeni botlar eskilerden kötü değil. Not: 300 ellik örneklerde fark ±2.5 oynuyor (dağıtım şansı); karar 1800 ellik örneklerle verildi.

Düğme düğme (480–720 el, gürültü ±1.5): okeyle açma temkini −1.0 (iyi) · yeni istek kararı −1.7 (iyi) · okey yerleşimi (düzeltilmiş) +0.1 (nötr) · **yeni yan taş alma kararı +2.9 (kötü)** → sırası gelen botun yan taş kararı eski kuralda bırakıldı (`BOT_TUNING.takes = false`).

**B1 eki (kullanıcı kararı 2026-12-05):** istek eşiği aynen kalır; tek eşiyle yarım per kuran **10 ve üstü** taş evreye bağlı ihtimalle istenir: erken %35 · orta %12 · geç %2 (koltuk iştahıyla; zar durumdan türetilir). Karışık masa (1800'er el): ek açık −0.72 / −2.82, ek kapalı −1.20 / −5.78 puan/el. Yeni botlar eskilerden yine iyi; ek, botları ortalama ~1.7 puan/el zayıflatıyor (insansı istek karşılığında), oranlar düşürülmedi.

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

## 26. İstişare: öğretici, botlar, son 5 taş, Öner, el sonu, toplu taşıma, UI, Instagram (2026-12-05)

> İstişare bu bölümde **tamamlandı**; kodlama başka bir oturumda yapılır. Henüz hiçbir madde kodlanmadı.
> Durum işaretleri: ✅ karar verildi · 🔧 hata (kök sebep kodda bulundu) · 📐 tasarım önerisi (itiraz yoksa böyle yapılır)
> Sayısal değerler (eşikler, süreler, oranlar) **öneridir**; simülasyon ve oyun testiyle ayarlanır.
> Kullanıcıya sorulup alınan kararlar: "Küt biliyorum" → kısa öğretici, atlanabilir · son 5 taşta "çifti bende" de kapanır · Instagram videoları ekran kaydı + yapay zekâ sesi.

### A. Öğretici
| # | Konu | Karar / tasarım |
|---|---|---|
| A1 ✅ | **Deneyim seçimi** | İlk açılışta tek soru, üç kart: **Tamamen yeniyim** (hiç okey oynamadım) · **Okey biliyorum** · **Küt biliyorum**. Seçim profile kaydedilir (`experience: 'new' \| 'okey' \| 'kut'`), bulut yedeğine girer, Ayarlar'dan değiştirilebilir. İki öğretici var: "Tamamen yeniyim" → **Uzun**; diğer ikisi → **Kısa**. "Küt biliyorum" seçene kısa öğretici teklif edilir, **Atla** ile menüye geçer. Menüdeki Öğretici kartından ikisi de her zaman açılabilir. |
| A2 ✅ | **Uzun öğretici** (hiç bilmeyen, ~6–7 dk) | Bölümlere ayrılır; her bölüm bitince kaydedilir, yarıda bırakan kaldığı bölümden sürer. **1** Taşlar ve ıstaka (4 renk, 1–13, her taştan 2, okey) · **2** Per nedir: küt ve seri (üç taş seçtiren mini alıştırma) · **3** Sıra akışı: çek → oyna → at; yan taş ile orta farkı · **4** El kuralı ve "açma" · **5** **Açamadığın sıra:** elinde yerdeki pere uyan bir taş var ama kural açık değil → işleyemezsin, atarsan +50 → **çift dokunup yan çevir** (kendine not), başka taş at · **6** Kuralı aç; sonraki sıra per diz · **7** İşle (yan çevirdiğin taş şimdi işlenir) · **8** Okeyi al (+50 rakibe) · **9** Yan taş isteği ("İstiyorum": yan taş + ortadan 1 taş) · **10** Okeyi perde kullan, son taşı ortaya vur · **11** Okeyle bitiş (mevcut örnek) ve puanlama özeti · **12** Özel eller (Elden Bitme, Çift Eli) bilgi kartı. |
| A3 ✅ | **Kısa öğretici** (okey/küt bilen, ~3 dk) | Bugünkü 8 adımın düzeltilmiş hâli + eksik mekanikler: yan çevirme (açamadığın sırada, A2-5 ile aynı sahne), yan taş isteği, Istaka menüsü ve Öner. Okeyle bitiş örneği sonda isteğe bağlı kalır. |
| A4 🔧 | **"Okeyi elde tut" yanlış yerde çıkıyor** | Kök sebep: öğreticide okey içeren **her** pere bırakma engelleniyor (`TableScene.ts:1262` ve `:1607`, aşama ayrımı yok). Temel öğreticinin 7. adımında okey + sarı 12 + sarı 13 kendi alanına sürüklenirken kendi perinin üstüne denk gelirse uyarı çıkıyor; oysa o adımda okeyle per açmak isteniyor. Düzeltme: büyük "OKEYİ ELDE TUT" penceresi **yalnız okeyle bitiş örneğinde** çıkar. Temel akışta okeyli grup kendi perinin üstüne düşse de yeni per olarak hazırlanır; okeyi tek başına yanlış pere işleme denemesi pencere açmadan kısa bir yönlendirmeyle geri çevrilir. |
| A5 ✅ | **Kurtarma sekansları** | Her adımın "beklenen sonucu" yanında **ara durumları** tanımlanır; öğretici her an oyuncunun nerede olduğunu durumdan okur ve metni/ışığı ona göre değiştirir: **eksik taşla hazırlık** (ör. üç 7'den ikisi indi) → "Bir taş eksik: siyah 7'yi de ekle", ışık kalan taşta ve şeritte → tamamlanınca ışık **Kuralı Aç** butonuna geçer · **yanlış taş seçildi** → "Bu taş değil", doğru taş parlar · **fazla taş hazırlandı** → Geri Al gösterilir · **grup hazır ama onaylanmadı** → buton ışığı · **yanlış yere bırakıldı** → taş döner, hedef yeniden gösterilir · **20 sn hareketsizlik** → parmak ipucu tekrar oynar. Hiçbir ara durum senaryoyu kilitlemez. |
| A6 ✅ | **Tüm mekanikler kullandırılır** | Uzun öğretici bitince oyuncu şunların hepsini en az bir kez **kendi eliyle** yapmış olur: per seçme, sürükleyerek ve butonla açma, taş atma, ortadan çekme, yan taş alma, isteme, per dizme, işleme, yan çevirme, okey alma, okeyle per, ortaya vurma. Bugün engellenen "yan taşı al" ve "iste" hamleleri kendi adımlarında serbest bırakılır. |

### B. Botlar
| # | Konu | Karar / tasarım |
|---|---|---|
| B1 🔧 | **Botlar taş istemiyor** | Kök sebep (`bot.ts` `wantsClaim`): kuralı **açmış bot hiç istemez**; açmamış bot yalnız taş **hemen yeni bir per tamamlıyorsa** ister. Sırası gelen bot da (`wantsDiscard`) tek eşle almaz: bir eş 6–10 puan sayılıyor, eşik 11. Yani elde mavi 12 varken atılan kırmızı 12 ne alınır ne istenir — testte görülen tam olarak bu. |
| B2 ✅ | **El değeri ile karar** | Yeni ölçü `handValue`: tam perler + **yarım perler** (iki renkli küt adayı, bitişik ya da tek boşluklu seri adayı) − elde kalacak beklenen ceza. Yarım per, onu tamamlayacak taşlardan **hâlâ görünmeyen kopya sayısıyla** ağırlıklanır (iki kopyası da yerde/atılmışsa değeri sıfır). Karar: taşı alınca el değeri, maliyetten fazla artıyor mu? Sırası gelen için maliyet yok sayılır (ortadan çekmenin yerine geçer); isteyen için maliyet ortadan gelecek ek taştır. |
| B3 ✅ | **Evreye göre iştah** | Erken (destede 30'dan çok taş): yarım per kuran taş istenir. Orta (13–30): yalnız per tamamlayan ya da kuralı açtıran. Geç (12 ve altı) ya da rakip bitmeye yakın: yalnız kuralı açtıran / hemen bitirten; **10 ve üstü taş istenmez**. Elinde 18+ taş olan istemez (bugünkü sınır kalır). Koltuğa göre iştah biraz farklıdır. |
| B4 ✅ | **Gerekmese de isteme** | El çok kötüyse (kural açılmamış, perlere giren taş 3 ya da daha az) ve evre erkense bot, taş işine yaramasa bile **ortadaki taş için** isteyebilir (koltuğa göre %15–35). Yan taş 8 puan ve üstüyse bu yapılmaz. |
| B5 ✅ | **Çift Eli iştahı** | Bugün yalnız çift tamamlayan taş, o da el 15 taşı geçmediyse alınıyor. Yeni: çift tamamlayan taş el 17'ye kadar alınır/istenir; açılmadan önce 5 çifte uzak olan bot erken evrede ortadan taş için de ister (elde tek taş çokken çekilen taşın çift yapma ihtimali yüksektir). "Çifti bende" hakkı her zaman kullanılır. |
| B6 ✅ | **Okeyle açma temkini** | Bugün kural ancak okeyle açılıyorsa bot ilk fırsatta açıyor (1. elde bile). Yeni: okeysiz açabiliyorsa okeysiz açar; **yalnız okeyle** açabiliyorsa bekler ve şu durumlarda açar: bir rakip bitmeye yakın ya da deste azaldı · 4+ sıradır açamıyor ve eli ağır · açınca bu ya da sonraki sıra bitebilecek (inisiyatif) · okey **kilitli** yere iniyor (alınamaz, risk yok) · koltuğa göre küçük bir "inisiyatif" ihtimali (%10–25). |
| B7 ✅ | **Okeyi nereye koyar** | Okey kullanılacaksa sıra: **1** kilitli yer (3'lü küt, ya da yerini tuttuğu taşın iki kopyası da açıkta) · **2** yerde **başkasının** açılmış perine işleme (§15 A1: bu okey alınsa da kimseye ceza yazılmaz) · **3** kendi yeni perinde alınabilir yer (alınırsa +50). Açmak zorunda değilken 3. seçenek tercih edilmez. |
| B8 ✅ | **Ölçüm** | Değişiklik öncesi ve sonrası 200'er el simülasyon: el başına istek sayısı, ortalama açma sırası, okeyle açma oranı, okeyi alınma cezası, bitiş oranı, ortalama ceza. Ayrıca karışık masa (2 yeni + 2 eski bot): yeni botların ortalama puanı eskilerden **kötü olmamalı**. Sonuçlar §12'ye yazılır. |

### C. Kural: son 5 taşta istek kapanır
| # | Konu | Karar / tasarım |
|---|---|---|
| C1 ✅ | **Kural** | Ortada **5 ya da daha az taş** kalınca yan taş isteği kalkar: sırası gelen yandan alır ya da ortadan çeker, başka kimseye sorulmaz. Normal elde de Çift Eli'nde de geçerlidir; Çift Eli'ndeki **"çifti bende" de kapanır**. (Kodda: ortada 5 ve altında istek kapanır — `game.ts` `CLAIM_CLOSED_AT` = 5, `claimsOpen` (2026-12-13 koddan düzeltildi).) |
| C2 📐 | **Gösterim** | Eşiğe inildiği an bir kez duyuru ("Son 5 taş: istek kapandı") ve destenin üstünde küçük kalıcı rozet. |
| C3 ✅ | **Kapsam** | Kural çekirdekte (`packages/core`), botlar ve online sunucu aynı kodu kullanır; worker dağıtımı gerekir. Testler: 6 taşta istek sorulur, 5 taşta sorulmaz; Çift Eli'nde 5 taşta "çifti bende" sorulmaz. |

### D. Öner ve oto dizme
| # | Konu | Karar / tasarım |
|---|---|---|
| D1 🔧 | **Öner perleri bozuyor** | Kök sebep (`solver.ts` `findGreedyMelds` / `bestMeld`): her adımda **en uzun seriyi** alıyor, geri kalanına bakmıyor. Siyah 7-8-9 + 5-5-5 + 6-6-6 elinde önce siyah 5-6-7-8-9'u kuruyor, iki küt ikişer taşa düşüyor: 9 taş yerine 5 taş iniyor. |
| D2 ✅ | **En iyi bölünüş** | Yeni çözücü bütün bölünüşleri arar (dal-sınır; `candidatesContaining` hazır) ve şu sırayla seçer: **1** en çok ceza puanı yere iner · **2** en az okey harcanır · **3** elde kalan taşlar en iyi yarım perleri bırakır. Örnek elde sonuç 7-8-9 + 5-5-5 + 6-6-6. Süre sınırı: en kalabalık elde (21 taş) birkaç ms; sınır aşılırsa bugünkü yönteme düşer. |
| D3 ✅ | **Kuralı açarken** | Kuralı açan birden çok seçenek varsa (5-5-5 ya da 6-6-6), **elde kalanı en iyi bırakan** seçilir. |
| D4 📐 | **Alternatif** | Öner'e tekrar basınca varsa sıradaki bölünüş gelir ("2/3"); oyuncu beğendiğini bırakır. |
| D5 ✅ | **Istaka dizme ve botlar** | "Seri diz / Küt diz" önce en iyi bölünüşün perlerini gruplar, kalanları seçilen düzene göre dizer (G5'teki ikinci kopya kuralı sürer). Botlar da aynı çözücüyü kullanır (`meldCoverage`, `canFinishThisTurn`). |

### E. El sonu tablosu
| # | Konu | Karar / tasarım |
|---|---|---|
| E1 🔧 | **Sıralama** | Bugün satırlar koltuk sırasıyla çiziliyor (rastgele görünmesinin sebebi). Yeni: **toplam puana göre**, en düşük (en iyi) en üstte, solunda sıra numarası; eşitlikte bu elin puanı düşük olan üstte. Önceki ele göre sıra değiştiyse küçük ▲▼ işareti. |
| E2 ✅ | **Takım kimliği** | Her takımın **sabit rengi ve rozeti** olur (koddaki `UI.teamA` / `UI.teamB`). Aynı renk masadaki oyuncu kartında, el sonunda, puan tablosunda ve oyun sonunda kullanılır. El sonunda takım modunda satırlar takım bloğu hâlinde durur: takım başlığı, altında iki oyuncu. |
| E3 ✅ | **Sütunlar** | **Elde kalan** (oyuncunun bu elde yazdığı kendi cezası) · **Eşiyle bu el** (takımın bu elki toplamı, yan yana) · **Toplam** (tüm ellerin toplamı; sıralama buradan). Teklide "Eşiyle bu el" sütunu yoktur. "Istakayı gör" ve çarpan şeridi aynen kalır. |

### F. Istaka: toplu per taşıma (101 Okey Plus'taki gibi)
| # | Konu | Karar / tasarım |
|---|---|---|
| F1 ✅ | **Basılı tut → per birlikte kalkar** | Istakada bir taşa ~300 ms basılı tutulunca, o taşın içinde olduğu **yan yana duran geçerli per** (3+ taş, seri ya da küt; arada boşluk ya da peri bozan taş yok) birlikte kalkar: hafif titreşim, taşlar birlikte büyür. Grup ıstakada başka yere taşınabilir ya da kendi alanına/hazırlık şeridine bırakılıp per olarak hazırlanır. |
| F2 📐 | **Ayrıntılar** | Per otomatik seçilir: taşın içinde olduğu bitişik en uzun geçerli dizi (okey dahil). 5'ten uzun seri ıstakada bütün taşınır, yere inerken §21 bölme kuralı işler. Kısa dokunuş (seç), çift dokunuş (yan çevir) ve normal sürükleme (tek taş) değişmez. Mevcut bir uzun basma davranışı varsa çakışma kodlamadan önce kontrol edilir. |
| F3 📐 | **Öğreticide** | Kısa ve uzun öğreticide bir adım. |

**101 Okey Plus'tan gelebilecek diğer özellikler** (genel bilgimle derlendi; uygulama bu oturumda açılıp incelenmedi — kodlamadan önce ekran ekran karşılaştırma yapılmalı):

| Özellik | Bizde | Öneri | Öncelik |
|---|---|---|---|
| Toplu per taşıma | yok | F1 | Yüksek |
| Günlük / haftalık görevler | yok (günlük ödül serisi var) | "3 el bitir", "bir okey al" gibi görevler, KP ödülü | Yüksek |
| Taş dağıtma, çekme, atma animasyon ve sesleri | kısmen | G3 | Yüksek |
| Sıra süresinin avatar çevresinde halka olarak dönmesi | yalnız son 10 sn rozeti (§24 H7) | Halka + mevcut rozet | Orta |
| Istakada el toplamı sayacı | yok | Küçük "elde kalan ceza" sayacı (kendi elin, ipucu sayılmaz) | Orta |
| Hazır ifadeler, emoji, hediye | istişarede (§20 K3) | Faz 4c ile | Orta |
| Arkadaş listesi, davet | oda kodu var; arkadaş istişarede (§20 K1) | Faz 4c ile | Orta |
| Bağlantı kopunca geri dönme | süre dolunca sunucu oynuyor; yeniden bağlanma **doğrulanmalı** | Test et, eksikse tamamla | Orta |
| Lig / sezon kademeleri | Haftanın Oyuncusu var | Sonra | Düşük |
| Şans çarkı | günlük ödül var | Gerek yok (KP satılmıyor; kumar hissi vermesin) | Düşük |
| VIP / abonelik | planlı (§10) | Faz 5 sonrası | Düşük |

### G. UI cilası
> Mevcut tasarım testçilerce beğeniliyor: yön değişmez, **hiçbir özellik kaldırılmaz**; iş "his" ve tutarlılık. Her paket önce yazılı tasarım yaklaşımıyla sunulur.

| # | Konu | Tasarım |
|---|---|---|
| G1 📐 | **Basış hissi** | Bugün buton basınca %94 küçülüyor ve ses veriyor (`ui/Button.ts`). Yeni: buton "fiziksel" olur — basınca 3–4 px aşağı çöker, alt gölgesi kısalır, bırakınca yaylanır; kısa titreşim. Menü kartları, sekmeler, liste satırları aynı bileşenden geçer. |
| G2 📐 | **Ana menü** | Öğeler kademeli belirir; büyük butonda ara sıra ışık süpürmesi; arka planda çok yavaş çini deseni; KP değişince sayı sayarak artar. |
| G3 📐 | **Masa** | El başı taş dağıtımı; çekme/atma yay çizer ve gölge bırakır; per inerken "tak" sesi; okey alma ve işlek cezasında kısa vurgu; sıra geçişinde ışık kayması. |
| G4 📐 | **El ve oyun sonu** | Puanlar sayarak gelir, satırlar yeni sıraya kayar (E1), kazanana ucuz parçacıklı kutlama. |
| G5 📐 | **Tutarlılık** | Tek geçiş tipi (≤ 200 ms), tek tipografi ölçeği, tek ikon seti; platforma göre değişen emojiler (🎓 🎲) çizim ikona çevrilir. |
| G6 📐 | **Performans** | Orta sınıf Android'de 60 fps; animasyonlar ≤ 250 ms; Ayarlar'a "Animasyonları azalt". |

Sıra: rakip ekranlarını incele (101 Okey Plus ve iki rakip) → `docs/GORSEL.md` güncelle → buton sistemi + ana menü → onay → masa → el sonu.

### H. Instagram: içerik ve üretim
**Karar ✅:** videolar **oyundan ekran kaydı + yapay zekâ sesi** ile üretilir (yüz yok). Aynı videolar TikTok ve YouTube Shorts'a da gider (§11).

**Üretim hattı:** senaryo (15–30 sn; ilk 2 saniyede kanca) → çekim (oyundaki **çekim modu**) → ses (metinden Türkçe ses) → kurgu (CapCut şablonu: logo, renkler, büyük altyazı, lisanslı müzik) → yayın → ölçüm.

**İçerik sütunları:** **1** "Küt 101": her el kuralı bir video (15 video hazır seri) · **2** "Bunu biliyor muydun?": okey alma +50, işlek cezası, yan çevirme, istek · **3** An videoları: okeyle bitiş ×2, çift okey, son taşta dönüş · **4** Duyuru: yeni özellik, yayın tarihi · **5** Topluluk: test oyuncusu yorumları, Haftanın Oyuncusu.

**Yapılacaklar listesi:**
- [ ] Hesap: kullanıcı adı, biyografi, profil görseli, bağlantı (alan adı), öne çıkanlar kapakları
- [ ] Marka şablonu: kapak düzeni, altyazı yazı tipi, renkler, 1 sn giriş/çıkış
- [ ] Ses seçimi: 3 Türkçe ses adayı aynı metinle denenir, biri "marka sesi" olur; telaffuz listesi (küt, per, işlek, ıstaka, okey)
- [ ] **Çekim modu** (geliştirme işi): test oyuncusu araçlarına hazır el kurma + temiz kayıt görünümü; dikey 9:16 kadraj için üstte başlık, altta altyazı alanı bırakan çerçeve (oyun yatay)
- [ ] İlk 9 video çekilip stoklanır; hesap dolu ızgarayla açılır
- [ ] Takvim: haftada 3 Reels + 2 hikâye
- [ ] Müzik: yalnız ticari kullanıma açık kitaplıklardan
- [ ] Yapay zekâ sesi için platformun etiketleme kuralı yayın öncesi kontrol edilir
- [ ] Reklam: mağaza bağlantısı olmadan reklam verilmez; önce test daveti / bekleme listesi. Yayında 3 farklı video küçük bütçeyle denenir, en iyisi büyütülür (bütçe ayrı karar)
- [ ] Ölçüm: ilk 3 saniyede tutma, tamamlama oranı, profil ziyareti, bağlantı tıklaması; iki haftada bir en iyi/kötü video gözden geçirilir

### Uygulama sırası (kodlayan oturum için)
| Paket | İçerik | Not |
|---|---|---|
| **1 — Çekirdek** | C1–C3 · D1–D5 · B1–B8 | Sırayla: önce son 5 taş, sonra çözücü (botlar ona dayanır), sonra bot kararları + simülasyon. Worker dağıtımı gerekir. |
| **2 — Masa** | E1–E3 · A4 · F1–F3 | İstemci. |
| **3 — Öğretici** | A1–A3 · A5 · A6 | F1 ve D bittikten sonra (öğretici onları da anlatır). |
| **4 — UI cilası** | G1–G6 | Önce tasarım yaklaşımı, onay, sonra kod. |
| **5 — İçerik** | H (çekim modu + şablonlar) | Kod işi yalnız çekim modu. |

**Çalışma ağacı notu (giderildi — §27 kaydedildi ve yayında):** bu istişare yazılırken depoda kaydedilmemiş değişiklikler vardı (`bot.ts`, `game.ts`, `TableScene.ts`, `test/finish-rule.test.ts`: "elin tamamı yere inemez, bir taş ortaya vurulur" işi). Bu bölüm onlara dokunmadı; Paket 1 aynı dosyaları değiştireceği için önce o iş bitirilip kaydedilmeli.

### Uygulama durumu — Paket 1 (2026-12-05, yayında: worker e06fc74d)
| Madde | Durum | Commit |
|---|---|---|
| C1–C3 son 5 taş | ✅ `CLAIM_CLOSED_AT = 5`; yan taş isteği ve Çift Eli "çifti bende" ortada ≤5 taşta sorulmaz. Eşiğe inince bir kez duyuru ("Son 5 taş: yan taş isteği kapandı") + destenin altında kalıcı "İSTEK YOK" rozeti. Testler: 6'da sorulur, 5'te sorulmaz, Çift Eli 5'te çift sorusu yok. | e53b9c2 |
| D1–D5 çözücü | ✅ `findMeldPlans` (dal-sınır, ölçüt D2), `findGreedyMelds` artık en iyi bölünüşü verir (arama sınırı aşılırsa açgözlüye düşer), `findContractOptions` (D3), Öner'e tekrar basınca "Öneri 2/3" (D4), Seri/Küt diz önce en iyi bölünüşü gruplar (D5). Kabul testi geçti (7-8-9 + 5-5-5 + 6-6-6). 400 rastgele elde (15–22 taş) toplam ~0.5 sn. | d8920b4 |
| B1–B8 botlar | ✅ (bir istisna) — ölçüm §12'de. İstek kararı, okeyle açma temkini, okey yerleşimi yeni. Karışık masada yeni botlar eskilerden iyi (1800'er elde −1.2 ve −5.8 puan/el). | e713738 |

**Verilen küçük kararlar:**
- **Yan taş alma (sırası gelen, `wantsDiscard`) eski kuralda kaldı.** §26 B2'deki "el değeri" ile alma simülasyonda belirgin kötü çıktı (+2.9 puan/el, eski+yeni birleşimi de +2.5 / +3.1). Yeni kural `BOT_TUNING.takes` ile açılabilir.
- **İstek eşiği** (erken evre, el değeri artışı) 1.4 × koltuk iştahı (0.85–1.15). 1.0 da "kötü değil" çıktı ama daha zayıf (−1.5'e karşı −3.5 ortalama).
- **El değeri** = 3 × perdeki taş (+ açmışsa yerdeki pere işlenebilen) + 3 × okey + 1.5 × yarım per (görünmeyen kopya ağırlıklı) − 0.08 × elde kalan ceza.
- **Orta evre** isteği: yalnız per tamamlayan (perdeki taş +3) ve değeri 10'dan küçük taş; **geç evre**: yalnız kuralı açtıran.
- **Okeyle açma (B6):** "4+ sıradır açamıyor" = bu elde 4+ taş atmış ve elde ceza ≥ 60; "bitebilecek" = açınca kalan taşlardan en fazla 2'si pere girmiyor; deste ≤ 20 de açtırır.
- **Okey yerleşimi (B7):** okey pere giriyorsa ve daha çok ceza indiriyorsa eskisi gibi pere girer; girmiyorsa sıra kilitli yer > başkasının peri > kendi peri.
- Öner seçenekleri en fazla 3; durum satırında "Öneri 2/3 · tekrar bas: sonraki".

**Açık soru (istişareye):**
- **B1'in örnek durumu tam karşılanmıyor:** elde mavi 12 varken atılan kırmızı 12, yüksek ceza puanı yüzünden hâlâ istenmiyor (yarım per kazancı < eşik). Seçenekler: (a) böyle kalsın — botlar puanca güçlü, istek sayısı zaten %60 arttı (önerim); (b) yarım per için cezayı yok sayıp daha "insansı" istesinler — simülasyonda eşik 1.0 bile bu durumu tetiklemiyor, daha cömert ayar puanı kötüleştirebilir.
  - **Karar ve yayın (2026-12-05):** kullanıcı "böyle kalsın" dedi, ek olarak tek eşiyle yarım per kuran 10+ taş evreye bağlı ihtimalle istenir: **erken %35 · orta %12 · geç %2** (koltuk iştahıyla). Karışık masa (1800'er el): yeni botlar eskilerden **−0.72 / −2.82** puan/el iyi (ek olmadan −1.20 / −5.78). **Yayında: worker b4eaedd5** (e60753a).

### Uygulama durumu — Paket 2 (2026-12-05, yayında: istemci, worker gerekmez)
**Tasarım yaklaşımı:** mevcut görünüm korunur, hiçbir özellik kaldırılmaz. El sonu tablosu aynı satır kartlarıyla yeniden sıralanır; takım kimliği tek bir yerde (`ui/team.ts`) tanımlanıp her ekranda aynı renk + harf rozeti olarak kullanılır; basılı tutma mevcut sürükleme altyapısının üstüne eklenir (yeni bir hareket sistemi yok).

| Madde | Durum | Commit |
|---|---|---|
| A4 okeyi elde tut | ✅ Pencere yalnız okeyle bitiş örneğinde. Temel öğreticide okey + sarı 12 + sarı 13 kendi perinin üstüne bırakılsa da yeni per olarak hazırlanır (ve kuralı açtıysa yere iner); okey tek başına bir pere bırakılırsa pencere yok, durum satırında kısa yönlendirme. | 8204a5b |
| E1–E3 el sonu | ✅ Satırlar toplam puana göre (düşük üstte), solda sıra no, önceki ele göre ▲▼ (ilk elde yok), eşitlikte bu el. Sütunlar: Istaka (ıstaka simgesi + "N taş · Istakayı gör") · Elde kalan (oyuncunun bu elde kendi yazdığı) · Eşiyle bu el (yalnız takım) · Toplam. Takım modunda iki blok: takım başlığı (sıra, rozet, ad, eşiyle bu el, toplam) + iki oyuncu. Takım rengi + harf rozeti: masadaki oyuncu kartı (avatarın sağ altı), oyuncu penceresi, el sonu, puan tablosu başlığı, oyun sonu. | 119d9db, c201f6c |
| F1–F2 toplu taşıma | ✅ Istakada 300 ms basılı tut → taşın içinde olduğu boşluksuz en uzun geçerli per (3+, seri/küt, okey dahil; seri 5'ten uzun olabilir) hafif titreşimle birlikte kalkar. Sürüklenirse grup olarak taşınır (ıstakada yer değişir; kendi alanına/şeride bırakılırsa per olarak hazırlanır, geçerliyse iner). Sürüklemeden bırakılırsa per seçili kalır ("Per Ekle"). Kısa dokunuş, çift dokunuş (yan çevir) ve tek taş sürükleme değişmedi; 300 ms dolmadan 8 px kayarsa normal sürükleme. | 53471f6 |
| F3 öğretici adımı | ⏳ Paket 3'e kaldı (görevde izin verildi). | — |

**Küçük kararlar:** el sonu penceresi takım modunda 660 px (teklide 620); "Eşiyle bu el" ve "Toplam" takım başlık satırında, oyuncu satırlarında boş. Takım modunda "Elde kalan" = bitiren takımda bitirenin −bonusu (eşinde 0) + kendi ek cezası; karşı takımda kendi eli × çarpan + ek ceza (ikisinin toplamı takımın bu elidir). Telefon oranında (812×375) okunabilsin diye tablodaki küçük yazılar 14 px. Denendi: 1280×720, 812×375, 1024×768; tekli ve takım.

**Açık soru:** yok.

**B1 eki** e60753a — tek eşli 10+ taş için evreye bağlı isteme ihtimali (§12). **Yayında: worker b4eaedd5.**

**Paket 1 canlı doğrulama (son 5 taş):** canlı sunucuda bir oda kurulup 1 test oyuncusu + 3 sunucu botuyla 6 el oynandı (`sim/liveCheck.ts`). Botlar her elde ortada 22 taş varken bitirdiği için deste 5'in altına hiç inmedi; kural canlıda **gözlenemedi**. 184 istek görüldü, hiçbiri 5 ve altında değil (zaten oraya inilmedi). Kural çekirdek testleriyle doğrulanmış durumda ve canlı worker (e06fc74d) bu kodu içeriyor.

### Uygulama durumu — Paket 3 (2026-12-05, yayında: istemci; worker gerekmez — sunucu tarafı B1 eki b4eaedd5 ile yayında)
**Tasarım yaklaşımı:** öğretici kutusu, ışık (spot) ve parmak ipucu aynen kullanılır; yeni olan her şey aynı dilde. Uzun öğretici, her biri kendi hazır masasıyla açılan 12 kısa bölüm: bölüm durumu kendi kurulumundan yeniden kurulduğu için "kaldığı yerden sürme" güvenilir ve hikâye bölümler arasında sürer (5. bölümde yan çevrilen kırmızı 4, 6'da yan çevrili gelir, 7'de işlenir). Kurtarma ipuçları kutunun hemen altında sarı şerittir; ışık o an yapılması gerekene döner.

| Madde | Durum | Commit |
|---|---|---|
| A1 deneyim seçimi | ✅ İlk açılışta (hiç oynamamış, öğretici görmemiş oyuncu) üç kart. Tamamen yeniyim → uzun öğretici · Okey biliyorum → kısa · Küt biliyorum → "kısa öğretici ister misin?" (Kısa öğretici / Atla). Seçim `profile.experience` (bulut yedeğine girer); Ayarlar'da "Deneyim" düğmesi (seçili kart altın çerçeveli, yalnız kaydeder). Menüdeki Öğretici kartı: uzun (kaldığın bölüm) ya da kısa; "sana önerilen" işareti deneyime göre; uzun yarıdaysa "baştan başlat". Mevcut oyunculara soru sorulmaz. | 5bb6921 |
| A2 uzun öğretici | ✅ 12 bölüm: 1 Taşlar ve ıstaka · 2 Per (küt ve seriyi seçtirir) · 3 Sıra (yan taşı al, at, ortadan çek, at) · 4 Kural ve sürükleyerek açma · 5 Açamadığın sıra (işlek, kapalı kural, +50 uyarısı, yan çevir, başka taş at) · 6 Butonla açma + sonraki sırada per diz · 7 İşle (yan çevirdiğin taşı ve kendi perine) · 8 Okeyi al · 9 Yan taş isteme · 10 Okeyle per + ortaya vurma · 11 Puanlama + okeyle bitiş örneği · 12 Özel eller (Elden Bitme, Çift Eli) bilgi kartları. Her bölüm sonunda "Bölüm X tamam" → Sonraki Bölüm / Ana Menü; ilerleme `profile.tutorialLong`. Son bölümde "İlk Adım" rozeti (bir kez) ve öğretici bitti işareti. | 22dc288 |
| A3 kısa öğretici + F3 | ✅ 11 adım: yan çevir → kuralı aç → taş at → (Bot 1 sarı 3 atar, Bot 2 almaz) **İSTE** → ortadan çek → **Istaka → Seri diz** → **basılı tutup per taşı ya da Öner** ("Öneri 2/3" anlatılır) → kırmızı 4 ve 5'i işle → okeyi al → okeyle diz → bitir; okeyle bitiş örneği sonda isteğe bağlı. | 22dc288 |
| A5 kurtarma | ✅ Eksik taşla hazırlık ("Bir taş eksik: Siyah 7 de lazım", ışık eksik taşa + şeride; tamamlanınca ışık "Kuralı Aç"ta) · yanlış taş seçimi (yanlış taş kırmızı halkayla, doğrular ışıklı) · fazla taş ("Geri Al" ışıklı) · hazır ama onaylanmamış grup ("Şimdi bas") · yanlış yere bırakma ("Taş geri döndü: ışıklı yere bırak") · 20 sn hareketsizlik (parmak hedefe dokunur, "İpucu: parmağın gösterdiği yere dokun"). Öğreticide istek penceresinde süre yok; istek adımında PAS reddedilir, pencere yeniden açılır. İşlek taşı atma denemesi "+50 ceza" uyarısıyla engellenir. | 22dc288 |
| A6 hamle kapsamı | ✅ Uzun öğretici bitince oyuncu kendi eliyle: per seçme (2), sürükleyerek açma (4), butonla açma (6), taş atma, ortadan çekme, yan taş alma (3), isteme (9), per dizme (6, 9), işleme (7), yan çevirme (5), okey alma (8), okeyle per ve ortaya vurma (10). "Yan taşı al" ve "iste" yalnız kendi adımlarında serbest. | 22dc288 |

**Denendi (tarayıcı):** uzun öğreticinin 12 bölümü ve kısa öğretici baştan sona bitirildi (1280×720; kısa öğretici ayrıca 812×375 telefon oranında). Yeni oyuncuda deneyim ekranı → "Tamamen yeniyim" → 1. bölüm (gerçek dokunuş); "Sonraki Bölüm" ile geçiş (gerçek dokunuş); yan çevirme gerçek çift dokunuşla; istek penceresinde PAS (reddedildi) ve İSTE gerçek dokunuşla. Kurtarma sekanslarının altısı da tetiklenip ipucu metni ve ışıkları görüldü. Öğretici istatistik saymadı (oynanan oyun 0), rozet bir kez verildi.

**Küçük kararlar:** kısa öğreticide istenen taş sarı 3 (sarı 7 açılan 7 kütüne işlek olduğu için bot onu atınca işlek cezasıyla geri alıyordu). Öğretici masalarında botlar önce sana işe yaramaz taşları alır/atar; ışık ve kutu metinleri hiç okey oynamamış birine göre sadeleştirildi. Öğretici kutusundaki yazılar mevcut boyutta (15/14 px) bırakıldı: telefonda küçük ama okunuyor; büyütmek kutuyu masanın üstüne taşırır (G cilası paketinde ele alınabilir).

**Açık soru:** yok.

### Uygulama durumu — Paket 4 adım 1 (2026-12-05, yayında: istemci 834bc43; worker gerekmez)
**Kapsam:** G5 token'lar + G1 "çökme" basışı + G6 "Animasyonları azalt". Ekran düzenleri (yazı boyları, buton yükseklikleri) bu adımda değişmedi; onlar ekran ekran sonraki adımlarda token'lara taşınacak.

| Madde | Durum |
|---|---|
| G5 token'lar | ✅ `apps/client/src/ui/tokens.ts`: `DUR` (120/180/250/900), `EASE` (out/spring/inOut), `TYPE` (12…56), `BTN_H` (44/56/64), `space(n)=8n`, `HAPTIC` (light 8 · medium 15 · strong 30 · error 40 · celebrate 60). Tüm `haptic(sayı)` çağrıları token'a geçti (10/12→light, 15/20/25→medium, 30→strong, 40→error, 60/70/90→celebrate). |
| G1 çökme basışı | ✅ Buton parmak değince yüz 3 px aşağı iner, dudak 5→2 px incelir, gölge daralır (ayrı "basılı" dokusu); yazı/ikon yüzle iner, bırakınca hafif geri sekmeyle yerine gelir. Basışta kısa tık + hafif titreşim, eylem parmak kalkınca (tek ses). Parmak butondan kayarsa eylem yok. Kapalı buton: hata sesi + hata titreşimi + sallanma. Eski %94 küçülme kaldırıldı. Buton olmayan dokunulabilirler (`pressable`): rozet kartları, ıstaka/atma/okey bölgeleri, oyuncu kartları, test odası satırları, deneyim kartları basılıyken hafif kararır. Menünün büyük kartları da artık parmak kalkınca açılır (kayınca iptal). |
| G6 Animasyonları azalt | ✅ Ayarlar'da ses düğmesinin yanında "Animasyon: tam / az" (`profile.reduceMotion`; hiç seçilmediyse cihazın "hareketi azalt" ayarı). Azaltılmışta tüm sahne tween'leri 3× hızlı, giriş/sallanma gibi süs hareketleri kapalı, sahne geçişleri anlık. |
| Birleştirmeler | Pencere açılışı tek yol: karartmalı pencereler `popIn`, karartmasızlar 180 ms solma. Sahne geçiş solmaları 200 ms (Profil 160→200, Menü 220→200). |

**Görünür farklar:** Ayarlar'daki ses satırı ikiye bölündü (Ses · Animasyon); titreşim şiddetleri birkaç yerde değişti (ör. 20→15, 70/90→60); Profil ve Menü geçişi biraz farklı süreli.

**Denendi (tarayıcı):** 1280×720, telefon 812×375 ve tablet 1024×768'de ana menü, Botlarla Oyna, Ayarlar, masa ve el sonu açıldı, taşma/kayma yok. Basış: basılı doku, yazının inip yaylanarak dönmesi, tek tetikleme, parmak kayınca iptal doğrulandı. Animasyon ayarı açılıp kapandı (hız 3× ↔ 1×, kaydedildi). Tipler temiz; çekirdek 135 + sunucu 8 test geçiyor.

**Ekran görüntüleri** (`docs/ui-cila/adim1/`): öncesi `oncesi-1-ana-menu`, `oncesi-2a-buton-normal`, `oncesi-2b-buton-basili`, `oncesi-3-botlarla-oyna`, `oncesi-4-ayarlar`, `oncesi-5-masa`, `oncesi-6-el-sonu`; sonrası `sonrasi-2b-buton-basili` ve her ekran için `-1280`, `-telefon`, `-tablet` (`sonrasi-1-ana-menu`, `-3-botlarla-oyna`, `-4-ayarlar`, `-5-masa`, `-6-el-sonu`).

**Açık soru:** yok.

### Uygulama durumu — Paket 4 adım 2: G2 ana menü (2026-12-05, yayında: istemci; worker gerekmez)
| Madde | Durum |
|---|---|
| Açılış sırası | ✅ Tek zamanlama: üst çubuk (0 ms, yukarıdan) → K-Ü-T logosu (120 ms'den, 110 ms arayla "küt") → okey ve "KURAL OKEY" şeridi → oyna alanı (600 ms, aşağıdan) → yan kartlar (660 / 720 ms; 250 ms) → alt çubuk (780 ms). Hepsi ~1 sn'de biter. Azaltılmış modda her şey ilk karede yerinde. |
| Işık süpürmesi | ✅ "Online Oyna"nın yüzünden 6 sn'de bir çapraz parlak şerit (700 ms; yüz maskeli, dudağa taşmaz). Yalnız boştayken: arama/ceza sırasında ve pencere açıkken yok. Azaltılmışta kapalı. |
| Arka plan kayması | ✅ Çini deseni `menu-bg`'den ayrıldı, tek döşeme katmanı (`cini-tile`, `ui/hud.ts menuBackdrop`). Ana menüde ≈4 px/sn çapraz kayar, dönem sonunda dikişsiz başa sarar. Lobi/Profil/Önizleme'de durağan. Azaltılmışta durağan. Bellek: yeni tam ekran doku yok (desen 144×216 px döşeme). |
| Ayarlar düzeltmesi | ✅ Telefonda "Animasyon: tam" küçük kalıyordu: Ayarlar satırları 380 px (yarım düğmeler 186 px), Ses ve Animasyon aynı 17 px yazıda. Diğer düğmelerin yeri ve sırası aynı. |
| KP sayarak artar | ✅ `kpCounter` (hud): artışta 400 ms sayarak + jeton kısa parlayıp büyüyerek oturur; azalış anında. Ana menü (günlük ödül, çay parası, video, test KP) ve Profil/Mağaza KP hapı. |

**Görünür fark:** desen artık kenar karartmasının üstünde (kenarlarda çok az daha belirgin, gözle zor fark edilir); logo inişi biraz daha sık (160→110 ms aralık).

**Denendi (tarayıcı):** 1280×720 ve telefon 812×375'te açılış sırası, ışık süpürmesi (maske), desen kayması (döşeme dikişsiz), KP 300→800 sayımı ve jeton parlaması, azalışta anında yazma; azaltılmış modda logo/kartlar/oyna alanı ilk karede yerinde, süpürme ve kayma yok; Profil arka planı doğru. Telefonda gerçek dokunuşla Botlarla Oyna penceresi ve Arkadaşla kartı (lobi) açıldı; tablet ve 1280×720'de ana menü ve Ayarlar taşmasız. Tipler temiz; çekirdek 135 + sunucu 8 test geçiyor.

**Ekran görüntüleri** (`docs/ui-cila/adim2/`): `son-1280`, `son-tablet`, `ayarlar-1280`, `ayarlar-telefon`, `ayarlar-tablet`, `giris-1-ust-cubuk`, `giris-2-logo`, `son-1280-isik-supurmesi`, `isik-supurmesi-yakin`, `son-telefon`, `azaltilmis-mod`. (Gizli tarayıcı panosunda kareler elle ilerletildiği için ara karelerin zamanlaması yaklaşık.)

**Açık soru:** yok. FPS ölçümü gerçek orta sınıf telefonda yapılmadı (G6 bütçesi; kullanıcının telefonunda bakılacak).

### Uygulama durumu — Paket 4 adım 3: G3 masa (2026-12-05, yayında: istemci; worker gerekmez — çekirdek/sunucu değişmedi)
Dört ayrı commit; her biri tek başına geri alınabilir: edfd1f8 (yay/gölge + per oturması + ses) · f108690 (okey/ceza vurgusu) · a454991 (sıra ışığı) · 472f029 (online süre halkası).

| Madde | Durum |
|---|---|
| Yay ve gölge | ✅ Desteden/yandan çekilen, atılan ve pere inen taş hafif yay çizer (yükseklik en çok 46 px), altında yumuşak gölge gider, yere değince 2 px oturur. Istaka içi dizme ve sürükleme düz kalır. Süre değişmedi (380 ms). `TileLayer.halt` sürükleme başlarken yayı da durdurur. |
| Per oturması + ses | ✅ Yere inen perin taşları soldan sağa 40 ms arayla oturur (toplam en çok 400 ms). Atma "tok" ve per "tık" sesleri artık taş yere değince çalar (olay anında değil); her per taşında perde hafif yükselir; üst üste binen sesler seyreltilir. |
| Okey alma / ceza | ✅ Okeyi alanın kartı altın yanar; okey cezası ve işlek cezasında ilgili kart (ben: ıstaka) kırmızı yanar, "+50" süzülüp kaybolur. Balonlar aynen. |
| Sıra ışığı | ✅ Sıra geçince altın ışık önceki oyuncudan sıradakine 250 ms'de kayar, söner. |
| Online süre halkası | ✅ Sırası ya da yan taş sorusu gelen **bağlı insan** rakibin avatarı çevresinde süreyle dolan halka (sıra 45 sn, soru 9 sn; sunucunun `DEFAULT_TIMING` değerleri), son 10 sn kırmızı. Gerçek saate göre çizilir (animasyon ayarından bağımsız). Botlarda ve bağlantısı kopanda yok. Kendi son 10 sn rozetim aynen. |

**Tempo:** hiçbir oyun adımı animasyonu beklemiyor (bot zamanlayıcısı, `ctrl.hold`, sunucu süreleri değişmedi); el süresi aynı. Per sıralaması yalnız görsel.

**Denendi (tarayıcı, botlu el baştan sona):** 1280×720, telefon 812×375 ve tablet 1024×768'de birer el bitene kadar oynandı: çekme, atma, yan taş alma, isteme, kural açma, per dizme, işleme (20'ye kadar), okey alma, el sonu; işlek cezası ayrıca tetiklendi (+50 göründü). Her elin sonunda 47–76 taşta takılan (hâlâ hareket eden), ekran dışı, görünmez taş ve artık gölge **0**. "Animasyon: az" modunda 40 hamlede yay, gölge ve sıra ışığı **0**. Online halka yerel sunucuyla (oda + ikinci insan oyuncu) denendi: halka doldu; sunucu süre dolunca oynayıp yeni süre verince halka yeniden başladı. Testler 135 + 8 geçiyor, tipler temiz.

**Ölçülemeyen:** gerçek telefonda fps. Halkanın ilk turunda sunucunun el başı bekleme payı (~3.5 sn) halkaya eklenmiyor (halka o kadar erken dolar; sıra yine sunucuda).

**Ekran görüntüleri** (`docs/ui-cila/adim3/`): `1280-per-sirayla-iniyor`, `1280-islek-cezasi-50`, `1280-el-sonu`, `telefon-masa`, `telefon-el-sonu`, `tablet-masa`, `tablet-el-sonu`, `online-sure-halkasi`, `online-sure-halkasi-yakin`.

### Uygulama durumu — Paket 4 adım 4: G4 el ve oyun sonu (2026-12-05, yayında: istemci; worker gerekmez — çekirdek/sunucu değişmedi)
İki ayrı commit; her biri tek başına geri alınabilir: ab82ab4 (el sonu) · 7246206 (oyun sonu kürsüsü).

| Madde | Durum |
|---|---|
| Satırların yeni sıraya kayması | ✅ Pencere açıldıktan ~380 ms sonra her satır (takımda her takım bloğu) önceki elin sırasından yeni sırasına 300 ms'de kayar; yükselen satır inenlerin üstünden geçer. İlk elde (önceki el yok) kayma yok. ▲▼, sıra no, "Istakayı gör" ve takım blokları yerinde. |
| Puanların sayarak gelmesi | ✅ "Elde kalan" ve "Eşiyle bu el" 0'dan, "Toplam" önceki toplamdan 500 ms'de sayar; sonunda tam el verisine oturur. |
| ×2/×4 damgası | ✅ Çarpan >1 ise (okey ×2, çift okey ×4, Çift Eli ×2/×4) şeritteki toplam çarpan rozeti büyükten küçüğe damga gibi iner: tok ses (`sfx.stamp`), kısa titreşim, genişleyip sönen halka. ×1'de sade (eskisi gibi). |
| Kazanana kutlama | ✅ El sonunda bitirenin yıldızından 12, oyun sonunda birinci basamağa oturunca 24 parçacıklık tek patlama (mevcut `spark` dokusu; kendini siler). |
| Kürsünün yükselmesi | ✅ Basamaklar sırayla aşağıdan büyür (3. → 2. → 1., her biri 420 ms); avatar/isim basamağın tepesiyle yükselir, "x puan" en son belirir; kazandıysan ışınlar birinci oturunca belirir. Yalnız ilk açılışta: "Tablo"dan dönünce kürsü hazır gelir. |

**Tempo:** "Sonraki El"/"Sonuçlar" ve oyun sonu butonları pencere açılır açılmaz çalışır (hiçbir hareket bekletmiyor); pencere kapanınca süren hareketler durur. Sunucu süreleri, `resultDelay` ve okeyle bitiş kutlaması değişmedi.

**Denendi (tarayıcı, botlu oyun):** tekli 5 el ve takım 2 el oynandı; ayrıca son elin verisi değiştirilerek normal bitiş, okeyle bitiş (×2), çift okey (×4), Çift Eli (×2 ve okeyle ×4), botun bitirmesi ve "kimse bitiremedi" açıldı. Her birinde sayılar el verisine eşit bitti (6/6 durumda deltalar ve toplamlar tutuyor). Sıra değişen elde satırların önceki sıradan yeni sıraya kaydığı, takım bloklarının yer değiştirdiği görüldü. "Sonuçlar" pencere açıldığı karede basıldı: oyun sonu hemen açıldı. "Tablo" → "Geri": kürsü yeniden oynamadı. "Animasyon: az": satırlar, sayılar, damga ve kürsü ilk karede son hâlinde; parçacık 0, bekleyen hareket 0. 1280×720, telefon 812×375 ve tablet 1024×768'de tekli ve takım el sonu ile oyun sonu taşmasız/çakışmasız. Testler 135 + 8 geçiyor, tipler temiz.

**Ölçülemeyen:** gerçek telefonda fps. Online'da "Sonraki El" ayrıca denenmedi; butonun yaptığı iş değişmedi (yalnız `nextRound` gönderir) ve hareketler hiçbir adımı bekletmiyor. Oyun sonunda kazanılan rozet bildirimleri pencerenin üst başlığını bir süre örtüyor (önceden de böyleydi).

**Ekran görüntüleri** (`docs/ui-cila/adim4/`): `1280-cift-okey-x4-damga-ara-kare`, `1280-okey-x2`, `1280-cift-eli-x4`, `1280-oyun-sonu`, `telefon-kimse-bitiremedi`, `telefon-takim-bloklar-yer-degistiriyor`, `telefon-takim-el-sonu`, `tablet-cift-okey-x4`, `tablet-kursu-yukseliyor-ara-kare`, `tablet-kursu-birinci-kivilcim`, `tablet-takim-kursu-ara-kare`, `tablet-takim-oyun-sonu`.

### Uygulama durumu — Paket 4 adım 5: G5 emoji → çizim ikon (2026-12-05, yayında: istemci; worker gerekmez — çekirdek/sunucu değişmedi)
İki ayrı commit: 549fbd3 (rozetler) · 4dd4a36 (botlar ve kalan emojiler). Paket 4'ün son adımı.

| Rozet | Önce | Şimdi |
|---|---|---|
| İlk Adım · Masada · Destekçi · Kural Hocası · Koleksiyoncu · Yükselen · Şampiyon · Tek Hamle | 🎓 🌐 🎬 📖 🛍 ⭐ 🏆 ⚡ | kep · küre · video · kitap · çanta · yıldız · kupa · şimşek (mevcut ikonlar) |
| Ortaklık | 🤝 | iki kişi + yıldız |
| Çabuk El | ⚡ | kronometre |
| Temiz Masa | ✔ | tikli kalkan |
| Sadık Oyuncu | 📅 | üstünde 7 olan takvim |
| Kıdemli | ⭐ | üç yıldız |
| Çift Eli Ustası | 🃏 | iki eş taş, öndekinde yıldız |
| Tek Hamlede Okey | ⚡ | şimşekli taş |
| Üçleme | 🎯 | saplanmış oklu hedef |
| Özel Eller Ustası | ✳ | parıltı |
| Efsane | 👑 | taç |
| Okey Avcısı | 🦅 | kartal başı |
| Okeyci | 🃏 | okey taşı (oyunun kendi taşı) |
| Bitirici | ✅ | daire içinde tik |
| Müdavim | ☕ | ince belli çay bardağı |
| Online Galibi | 🌐 | küre + yıldız |
| Görev Adamı | ✔ | tikli pano |
| Çiftçi | ✳ | iki eş taş |
| Çifte Kavrulmuş | 🃏 | iki okey taşı |

Önce aynı emojiyi paylaşan rozetler (🃏 ×4, ⚡ ×3, ⭐ ×2, ✔ ×2, ✳ ×2, 🌐 ×2) artık birbirinden ayrı. Rozet adları, açıklamaları, ödülleri ve kimlikleri değişmedi. Çizimler `ui/icons.ts` çizgisinde (96'lık beyaz glif, alt gölge) ve özgün. Rozet verisi artık emoji değil, ikon adı tutuyor.

**Botlar:** 🤖 robot · 👾 tek gözlü kubbe yaratık · 🎲 zar · 🎮 oyun kolu · takım ortağı 🤝 → takım. Masa koltuğu, oyuncu kartı, el sonu tablosu, kürsü ve lobide görünüyor. Veri değişmedi: sunucunun `BOT_AVATARS` değerleri ve kayıtlı oyunlar istemcide ikona eşleniyor. Worker'a gerek yok.

**Diğer:**
- Lobide "👑 KURUCU" → çizim taç.
- Öğretici bitiş başlıklarında 🎉 → iki yanda çizim parıltı.
- "🎲 Kural seçiliyor…" ve "⚠ bağlantı koptu" yazılarından emoji kaldırıldı.
- "✔ Görev tamamlandı" → "✓".
- Test aracında 🤖 yerine "(bot)", izleme ekranında ◀ yerine "·".

**Kalan emojiler (bilerek):**
- Oyuncu avatarları (`AVATARS`: 🦊 🐺 🦁 … "Emoji kalsın").
- Bot kimliği olarak veri içindeki 🤖 👾 🎲 🎮 🤝: yalnız anahtar olarak duruyor, ekranda çizim çıkıyor.
- Yazı içi tipografik işaretler: ✓ ✗ ★ ● ○ ▲ ▼ ▾ ← → ↔ • ×. Bunlar emoji değil, yazı tipinden geliyor.

**Denendi (tarayıcı, 1280×720 / 812×375 / 1024×768):**
- Rozet ekranının 4 sayfası:
  - kilitli/açık;
  - bronz, gümüş (koyu boyalı ikon), altın, zümrüt;
  - ilerleme çubuğu.
- Detay penceresi.
- Rozet bildirimi (Efsane).
- Takım masası (Ortak kartı).
- Tekli el sonu tablosu, kürsü.
- Yerel botlarla bütün bot yüzleri.
- Eski biçimli kayıtlı profil (birleşmiş eski rozet kimlikleri, `badgeVersion` yok): açıldı, rozetler seviyelere taşındı, ekran hatasız.
- Konsolda hata yok.
- Testler 135 + 8 geçiyor, tipler temiz.

**Ölçülemeyen:**
- Gerçek iOS/Android cihazda görünüm.
- Test aracındaki "Rozet Aç" listesi ekranda açılmadı (test oyuncusu şifresi gerekiyor). Aynı `badgeIcon()` yardımcısını kullanıyor; tip denetimi temiz.
- Altın madalyada beyaz ikonlar az kontrastlı. Bu önceden de böyleydi (gümüşteki gibi koyu boyama eklenmedi).

**Ekran görüntüleri** (`docs/ui-cila/adim5/`):
- Önce / sonra:
  - `oncesi-` / `sonrasi-rozetler-1…3`;
  - `-rozetler-4-bildirim`;
  - `-takim-ortak-kart`.
- Önce: `oncesi-masa-botlar`.
- Sonra:
  - `sonrasi-rozet-detay`;
  - `sonrasi-telefon-rozetler`;
  - `sonrasi-telefon-el-sonu-botlar`;
  - `sonrasi-telefon-kursu-botlar`;
  - `sonrasi-eski-kayitli-profil`.

### Düzeltme — öğretici: anlatım adımları, temiz başlangıç, yalnız doğru hamle (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)

Kullanıcı bildirdi: anlatım adımlarında taşlar seçiliyor ve görev yanlış hamleyle bitiyor.
- **Nerede:** uzun öğretici 1. bölüm "Taşlar ve ıstaka", 4. adım "Istakanı düzenle". Gerçek dokunuşla yeniden üretildi.
- **Ne oluyordu:** anlatımda 14 taşın hepsi seçilebiliyordu. Seçim sonraki adıma taşınıyordu ve toplu sürükleme "ıstakada taşıma" sayılıp bölümü bitiriyordu.

Değişenler:
- **Anlatım adımı:** taşa ya da boş yere dokunmak "Devam" sayılır. Art arda dokunuşta en fazla saniyede bir adım geçilir. Taş seçilmez, sürüklenmez, basılı tutma çalışmaz.
- **Her adım temiz başlar:** seçim sıfırlanır. Hazırlık ve yan çevirme, adımın beklediği hale gelir: önceki adımda çevrilen taş çevrili, gösterilen per kendi alanında kalır, gerisi temizlenir.
- **"Istakanı düzenle":** yalnız tek taşı başka yuvaya taşımak sayılır. Toplu taşıma ve aynı yere bırakma sayılmaz; ikisi de yönlendirme gösterir.
- **2. bölüm Küt / Seri:** seçmek yetmez; doğru üç taş kendi alanına per olarak bırakılır. Bu bölümde per yere inmez ("Kuralı Aç" kapalı, kural kilidi yok); gerçek kural değişmedi. Yanlış grup ya da eksik taş için yönlendirme var.

Denetimde bulunup kapatılan açıklar:
- Yan taş adımında ya da anlatımda ortadan çekmek senaryoyu kilitliyordu: artık engelli.
- Dizme yalnız dizme adımında ve tam olarak ışıklı taşlarla yapılabiliyor. Eksik dizme de kilitliyordu: sarı 4-5-6 inince sarı 3 hiçbir yere gidemiyordu.
- İşleme ve okey alma yalnız işleme adımında, ışıklı taş ve ışıklı per ile yapılabiliyor.
- Istaka adımında "Küt diz" adımı bitiriyordu, oysa sonraki adım seri dizilimine dayanıyor: artık yalnız "Seri diz" bitirir, "Küt diz" yönlendirme gösterir.

Denendi:
- **Ekranlar:** gerçek dokunuşla 812×375 ve 1280×720'de uzun öğreticinin 12 bölümü, kısa öğretici ve okeyle bitiş örneği baştan sona.
- **Yanlış hamleler:** tüm taşlara dokunma, toplu taşıma, aynı yere bırakma, Öner (1/3, 2/3) + Kuralı Aç, Istaka → Küt diz, yanlış taşı ya da işlek taşı atma, yanlış pere işleme, okeyi tek başına işleme, PAS, yan taş adımında desteye dokunma.
- Hiçbiri adımı bitirmedi ya da senaryoyu kilitlemedi.
- Testler 135+8 ve tip denetimi temiz.

### Düzeltme — öğretici: Istaka menüsü karartmanın arkasında (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)

Kullanıcı bildirdi: Istaka butonu tanıtılırken menü karartmanın arkasında kalıyor, ışık butonda duruyor.
- **Kök sebep:** menü derinliği 950 idi, karartma 1500. Işık yalnız butonu biliyordu.
- **Değişen:**
  - Menü 3300'de: karartmanın ve öğretici kutusunun (3200) üstünde, pencerelerin (4000) altında.
  - Menü açılınca ışık ve "Seri diz" etiketi ilgili satıra geçer. Halka ve etiket menünün üstünde çizilir.
  - Menü dışına dokunulup kapatılırsa ışık butona döner; adım kilitlenmez.
- **Diğer pencereler:** onay, okey ucu seçimi, istek, oyuncu kartı, el sonu ve öğretici pencereleri zaten 4000+ derinlikte; sorun yok.
- **Durum satırı da karartmanın altındaydı (175).** Öğreticide uyarılar ve Öner'in "Öneri 2/3" notu artık 2,6 sn boyunca karartmanın üstünde okunur. "Öneri 2/3" notu saniyelik durum güncellemesiyle hemen siliniyordu; artık 2,6 sn kalıyor (gerçek oyunda da).
- **Görüntüler:** `docs/ui-cila/ogretici/oncesi-telefon-istaka-menusu.jpg` (eski derinlikle canlandırma), `sonrasi-telefon-istaka-menusu.jpg`.

### Düzeltme — rozet bildirimi pencere başlığını örtüyordu (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)
- **Sebep:** Oyun sonunda rozet şeritleri 1,5 sn sonra üstten iniyordu (y=70, derinlik 9600). Oyun sonu penceresi o sırada açık olduğu için şerit "KAZANDIN!" başlığının üstüne biniyordu. Birden çok rozet 1,6 sn arayla iniyor, şeritler kısa süre üst üste geliyordu.
- **Değişen:**
  - Şeritler artık sıraya giriyor. El sonu, oyun sonu ya da Tablo penceresi açıkken bekliyorlar, pencere kapanınca 2,9 sn arayla birer birer iniyorlar.
  - Sahne kapanırken bekleyen şeritler kaybolmuyor. "Menü"ye basılırsa ana menüde, "Yeni Oyun"da yeni masada, online masadan "Lobiye Dön"de lobide, profil ekranında da profilde iniyorlar.
  - Seviye atlama şeridi de aynı sırayı kullanıyor.
  - Pencereler ve butonlar değişmedi.
- **Test:**
  - 1 ve 3 rozet, 1280×720, 812×375 ve 1024×768 boyutlarında denendi.
  - Pencere açıkken ekranda şerit yok. Kapanınca üç şerit sırayla, hiç üst üste binmeden geliyor.
  - Oyun sonu açıkken bekleyen 3 rozet ana menüye geçince sırayla indi.
  - Öğretici bitiş penceresi y=170'ten başladığı için şerit onun başlığını örtmüyor; o pencereye dokunulmadı.
- **Görüntüler:** `docs/ui-cila/rozet/oncesi-1280-oyun-sonu.jpg` (eski davranış), `sonrasi-1280-oyun-sonu.jpg`, `sonrasi-1024-oyun-sonu.jpg`, `sonrasi-telefon-pencere-kapaninca.jpg`.

### Düzeltme — "Online Oyna" ışık süpürmesi aşağı kayıyordu (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)
- **Kök neden:** `buildShine()` maskeyi bir kez, açılış animasyonu başlarken çiziyordu. O anda buton 16 px aşağıdaydı (giriş animasyonu öyle başlıyor). Buton yerine oturunca maske 16 px aşağıda kaldı. Bu yüzden ışık yüzün üst kısmında görünmüyor, dudağın ve butonun altındaki zeminin üstünden geçiyordu. Maske butonun basılmasını ve ölçek değişimini de izlemiyordu.
- **Değişen:**
  - Maske ve bant her karede butonun o anki konumuna, ölçeğine ve basılı haline göre yerleşiyor. Yüz dikdörtgenini artık butonun kendisi veriyor (`Button.faceRect()`): alt dudak hariç, basılıyken çökmüş konum.
  - Buton soluk ya da görünmezken ışık da öyle oluyor.
  - Süre, açı ve 6 sn aralık aynı. Kuyruk ya da ceza varken ışık geçmiyor; boşa dönünce yeniden doğru yerden başlıyor.
- **Test:**
  - 1280×720, 812×375 ve 1024×768: bant yüzün üst kenarından dudağa kadar; dudağa ve zemine taşmıyor.
  - Basılıyken maske 3 px aşağı iniyor (yüzle birlikte). 1,06 ölçekte bant ve maske ölçekle büyüyor.
  - "Animasyon: az" ayarında bant hiç oluşmuyor.
- **Ölçülemeyen:** DPR 3 bu tarayıcı panelinde taklit edilemiyor. Maske dünya koordinatında olduğu için DPR'den bağımsız.
- **Görüntüler:** `docs/ui-cila/isik/oncesi-1280-yakin.jpg` (eski kod), `sonrasi-1280-yakin.jpg`, `sonrasi-telefon-yakin.jpg`, `sonrasi-1024-yakin.jpg`. Referans: `docs/ui-cila/adim2/son-1280-isik-supurmesi.jpg`; orada da bant yüzün alt yarısında ve butonun altında görünüyordu.

### Düzeltme — süre halkası ilk turda erken doluyordu (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)
- **Kök neden 1:** Sunucu el başında 3,5 sn bekliyor (`roundHoldMs`) ve ilk sıranın süresini bu beklemeden sonra başlatıyor. Halka ise el başı mesajı gelir gelmez başlıyordu; bu yüzden 3,5 sn erken doluyordu. Kendi süre rozetim de aynı şekilde erken sayıyordu.
- **Kök neden 2 (ölçerken bulundu):** Sunucu süreyi tur başına değil, sırası gelen oyuncunun *her hamlesinden* sonra yeniden 45 sn'ye kuruyor (çekme, açma, işleme; süre dolunca botun yaptığı her tek hamle dahil). Halka tur boyunca tek sefer işliyordu. Örneğin 8. saniyede taş çeken oyuncuda halka sunucudan 8 sn erken bitiyordu.
- **Değişen (protokol ve sunucu aynı):**
  - İstemci el başını gördüğü andan 3,5 sn sonrasını beklemenin bitişi sayıyor (oyun lobiden başlarken de). Halka bu ana kadar boş duruyor, sonra dolmaya başlıyor.
  - Halka ve kendi süre rozetim, o oyuncunun her hamlesinde baştan başlıyor.
  - Halka anahtarları sahne yeniden açılınca sıfırlanıyor. Önceden sahne nesnesi yeniden kullanıldığı için eski anahtar kalabiliyordu.
- **Test:** Yerel Node sunucusu (localhost:2567), iki sekmede iki insan ve iki bot.
  - **İlk tur:** el başı mesajından otomatik hamleye 48,5 sn geçti. Halka hamleden 43 ms ve 178 ms önce doldu (iki ayrı oyun); eski kodla 3,5 sn erken dolacaktı.
  - **Sonraki tur:** oyuncu 8 sn sonra taş çekti ve bekledi. Kendi rozeti hamleden 98 ms önce, rakip ekranındaki halka 115 ms sonra bitti; eski kodla 8,5 sn erken bitecekti.
  - Açmadan sonraki ikinci otomatik hamlede fark 0,5 sn (gizli sekmede mesaj gecikmesi dahil).
- **Ölçülemeyen:** Gerçek ağ gecikmesi. Halka, mesajın geldiği anı esas aldığı için gecikme kadar (genelde <300 ms) geç biter.
- **Açık soru (sunucu davranışı, değiştirilmedi):**
  - Süre dolunca bot her seferinde *tek* hamle yapıyor ve süre yeniden 45 sn'ye kuruluyor. Bu yüzden ayrılmış (AFK) bir oyuncunun turu açma + atma ile 90 sn'ye kadar uzayabiliyor.
  - Seçenekler: A) böyle kalsın (halka artık doğru gösteriyor); B) süre dolunca bot turun kalanını tek seferde oynasın (sunucuda küçük değişiklik); C) tur başına toplam 45 sn olsun (sunucu ve istemci birlikte).
- Ayrıca bir oyuncu bağlantı koparıp dönünce sunucu o anki sıranın süresini de baştan kuruyor. Halka bu nadir durumu izlemiyor.

### Düzeltme — telefonda sol koltukta balonlar üst üste biniyordu (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)
- **Bulgu (`docs/ui-cila/adim3/telefon-masa.jpg`):** Bir kusur var; üst üste binen etiket değil, *art arda gelen iki balon*. Örneğin önce "Yan taşı almadı", hemen sonra "Per dizdi". İkisi aynı yere çiziliyordu ve uzun olanın ucu ("…adı") kısa olanın yanından görünüyordu. Sol ve sağ koltukta balon ekran kenarına yaslandığı için daha belirgindi; dört koltukta da oluyordu.
- **Değişen:**
  - Her koltuğun tek balon yeri var. Yeni balon gelince eskisi 120 ms'de solup çekiliyor.
  - Eski balon 0,7 sn'den kısa göründüyse yenisi sırada bekliyor; hiçbir balon kaybolmuyor.
  - Balonların yeri, rengi ve süresi aynı.
- **Test:** Dört koltukta art arda iki balon; 812×375, 1024×768 ve 1280×720. Her koltukta tek balon var.
  - En uzun metin ("İŞLEK! Geri aldı +1 · +100") 1280×720'de ekrana sığıyor ve koltuk kartlarıyla çakışmıyor.
- **Görüntüler:** `docs/ui-cila/koltuk/oncesi-telefon-balonlar.jpg` (eski davranışın canlandırması), `sonrasi-telefon-balonlar.jpg`, `sonrasi-tablet-balonlar.jpg`, `sonrasi-1280-uzun-balon.jpg`.

### F4 — basılı tutmada yüklenme halkası ve odak (2026-12-06, yayında: istemci 6b5e451; worker gerekmez)
- **Davranış:**
  - Istakada geçerli bir yan yana perin içindeki taşa basılıyor. 120 ms sonra basılan taşın çevresinde açık altın bir halka saat yönünde dolmaya başlıyor.
  - Aynı anda kalkacak taşlar ortak bir altın çerçeveye alınıyor, ıstakadaki diğer taşlar hafif soluyor (%60).
  - Halka 450 ms'de doluyor: bugünkü titreşim ve kalkış. Halka kayboluyor; çerçeve kalkan peri, sürüklenirken de grubu izliyor. Bırakınca ya da iptalde her şey sıfırlanıyor.
  - Süreler `ui/tokens.ts` → `LONG_PRESS = { ms: 450, chargeAfter: 120 }` (eskiden 300 ms).
- **İptal:** Yüklenme sırasında parmak kalkarsa ya da 8 px'ten fazla kayarsa odak hemen gidiyor. Kayınca normal tek taş sürüklemesi başlıyor.
- **Değişmeyenler:**
  - Per içinde olmayan taşta hiçbir şey başlamıyor.
  - "Animasyon: az" ayarında halka anında tam görünüyor; süre aynı.
  - Kısa dokunuş, çift dokunuş (ikinci dokunuşta titreme yok) ve tek taş sürükleme aynı.
  - 450 ms dolmadan bırakılan basış eskisi gibi dokunuş sayılıyor (taşı seçer).
- **Öğretici:** Basılı tutma adımının metni "Sarı 3'e basılı tut, halka dolunca per kalkar…" oldu.
- **Test:** Kanvasa gerçek fare olaylarıyla, 1280×720 ve 812×375'te.
  - 1-2-3 seri, 7-7-7 küt, mavi 4-okey-6 ve 2…7 altılı seri: odak doğru taşlarda. Tam basışta per kalkıyor, bırakınca seçili kalıyor.
  - Per olmayan sarı 11'de odak hiç oluşmuyor. 300 ms'de bırakınca kalkış yok, odak gidiyor.
  - 14 px kaydırınca odak aynı karede gidiyor; tek taş sürükleniyor ve yerine dönüyor.
  - Kalkan per alt sıraya sürüklenince çerçeve grubu izliyor (derinlik 4990), bırakınca sıfırlanıyor.
  - Çift dokunuşta (70 ms bas, 90 ms ara) odak hiç görünmedi ve taş yan döndü.
  - Sahne saatiyle halkanın başlaması ile kalkış arası 366 ms (beklenen 330; bu ortamda bir kare ~35 ms).
- **Ölçülemeyen:** Gerçek dokunmatik ekran ve titreşim. Masaüstü tarayıcıda fare olaylarıyla denendi.
- **Görüntüler (`docs/ui-cila/f4/`):** `1280-yuklenme-yakin.jpg` (halka yarı dolu, odak), `1280-kalkan-per-yakin.jpg`, `1280-odak-surukleme.jpg`, `telefon-azaltilmis-okeyli-per.jpg`.

## 27. Düzeltme: el tamamen yere inemez, bitiş son taşla olur (2026-12-05)
- Hata (bug test): elde siyah 6-7 varken siyah 5 çekilince 5-6-7 per inip el bitiyordu; "iki taşı varken yandan aldı, 3 taşla per indirip bitti". Atılacak taş yokken bitiş olmamalı.
- Kural (çekirdekte, her yerde): perler elin tamamını kapsayamaz; elde ortaya vurulacak en az bir taş kalmalı (yalnız iki okey kalıyorsa çift okey bitişi aynen geçerli). Elden Bitme'de de 1 taş dışında hepsi dizilir, o taş ortaya vurulur.
- "Öner" eli tamamen hazırlamaz (4+ taşlı perden bir taş, okey varsa okey geri kalır). Botlar ve süre dolunca sunucunun oynadığı hamle de aynı kurala uyar.
- **Yayında** (worker 57aab01a): online maçlarda da geçerli.

## 28. İstişare: oda izleme, gelişmiş el seçimi, el sırası, yer kapma, ıstaka alt basamağı (2026-12-06)

> İstişare bu bölümde **tamamlandı**; henüz hiçbir madde kodlanmadı. Güncellemeler 2026-12-06'da kullanıcı isteğiyle **durduruldu** ("online oyunlar bozuluyor"); bu bölüm, devam kararı verildikten ve §26'nın yarım kalan düzeltmeleri bittikten sonra kodlanır.
> Durum işaretleri: ✅ karar verildi · 🔧 hata / eksik (kök sebep kodda bulundu) · 📐 tasarım önerisi (itiraz yoksa böyle yapılır)
> Sayısal değerler öneridir. Kullanıcıya sorulup alınan kararlar: ıstakada **alt basamak** · "Sadece özel eller" modunda da sıra **Çift, Elden, Çift, Elden**.

### A. Odaları izleme (test oyuncusu aracı)
| # | Konu | Karar / tasarım |
|---|---|---|
| A1 🔧 | **Arkadaş odaları listede görünmüyor** | İzleme hem maç bulma odaları hem arkadaş odaları için yazılmış, ama oda listeye ancak **oyun başlayınca** giriyor (`room.ts` `summary()` oyun yokken `null` döner; `apps/worker` `wire()` yalnız o zaman kaydeder). Bekleme aşamasındaki (henüz başlamamış) arkadaş odası hiç listelenmiyor. Ayrıca liste sunucunun belleğinde tutuluyor: sunucu her yeniden dağıtıldığında boşalıyor ve oda bir sonraki ele kadar görünmüyor. |
| A2 ✅ | **İki sekme** | "Odaları Gizlice İzle" penceresinde **Online maçlar** ve **Arkadaş odaları** sekmeleri. Her satır: oda kodu, oyuncular, el/kural, durum (**Bekliyor** / **Oynanıyor**). Bekleyen odalar da listelenir. |
| A3 ✅ | **İstenen odaya girme** | Satıra dokununca o odaya izleyici olarak girilir. Bekleyen odada bekleme ekranı (koltuklar, seçilen eller) görünür; oyun başlayınca izleme kendiliğinden masaya geçer. Listenin üstünde **oda koduyla doğrudan izle** alanı (liste boşalsa bile girilebilsin). |
| A4 ✅ | **Güvenlik aynı** | Yalnız test kodu kullanmış hesap **ve** şifre ile (§24 H9). İzleyici koltuklarda görünmez, hamle yapamaz. |
| A5 📐 | **Liste kalıcılığı** | Oda, bekleme aşamasında ve her el değişiminde yeniden kaydolur; izleme penceresi açıkken liste 5 sn'de bir yenilenir. |

**Uygulama durumu — Paket 2 (2026-12-06, yerelde; push ve worker dağıtımı yok):**
- **A1:** `Room.summary()` bekleyen odayı da verir: `status: 'waiting'`, koltuklar, seçili eller ve kural sırası. Oda listede, koltukta insan varken görünür. Biten oyundan sonra lobiye dönen arkadaş odası yeniden "Bekliyor" olur.
- **A5:** Oda her lobi değişiminde (giriş, çıkış, ayar, hazırım) ve her el değişiminde yeniden kaydolur. Bağlı kimse kalmayınca düşer.
- **Worker:** `MatchmakerDO` listeyi DO deposunda da tutar. DO bellekten atılınca liste boşalmaz; 2 saatlik süre aşımı aynı.
- **A2:** "ODALARI İZLE" penceresinde **Online maçlar (n)** ve **Arkadaş odaları (n)** sekmeleri var; seçilen sekme hatırlanır. Satırda oda kodu, Bekliyor/Oynanıyor rozeti, el/kural ya da mod, seçili eller ve oyuncu sayısı ile oyuncular yazar. Liste pencere açıkken 5 sn'de bir yenilenir; "Yenile" düğmesi yerinde kaldı.
- **A3:** **Kodla İzle** ile liste boşken de izlenebilir. Bekleyen odada izleyici yeni `spectateLobby` mesajıyla bekleme ekranını görür: koltuklar, kurucu, hazır olanlar, mod, eller ve geri sayım. Oyun başlayınca ekran kendiliğinden masaya geçer.
- **A4:** Yetki aynı; sunucu hesap ve şifreyi doğrular, izleyici koltuk tutmaz.
- **Eski istemci uyumu:** eski istemci bekleyen odayı "El 0/n" diye listeler ve o odaya girince `spectateLobby`'yi tanımadığı için "Bağlanıyor…"da bekler. Oyun başlayınca masayı görür.
- Görüntüler: `docs/ui-cila/izleme/`.

### B. Arkadaş odası: gelişmiş el seçimi
| # | Konu | Karar / tasarım |
|---|---|---|
| B1 ✅ | **Varsayılan aynı kalır** | Oda kurma bugünkü gibi: Tüm eller / Elleri seç (§19 H6). Yeni seçenekler ayrı bir **Gelişmiş** bölümünde durur, kapalı gelir. |
| B2 ✅ | **Adet ve sıra** | Gelişmiş açılınca her elin yanında **− adet +** düğmesi (0 = oynanmaz). Altında **OYUN SIRASI** şeridi: seçilen eller tek tek kutucuk olarak dizilir (ör. Çift, Çift, Elden, Çift…); kurucu kutucukları **sürükleyerek** sıralar. Örnek: 7 Çift Eli + 2 Elden Bitme, hangi elin Çift hangisinin Elden olacağı şeritten belirlenir. |
| B3 ✅ | **Sınırlar** | Tek bir el için ayrı sınır **yok**: isteyen aynı eli baştan sona oynar. Sınır yalnız **toplam el sayısında**: en az 1, en fazla **tam oyundaki el sayısı (15)**. Bu toplam sınırı yalnız **test oyuncusu**, oda kurarken o oda için yükseltebilir (📐 öneri: en fazla 30); normal oyuncuda yükseltme düğmesi görünmez, sunucu da test hesabı olmayan kurucudan 15'ten fazlasını kabul etmez. Şeridin üstünde toplam el ve tahmini süre yazar. Gelişmişte rastgele sıra kapalıdır. *(2026-12-06: kullanıcı kararıyla "bir elden en fazla 10" kaldırıldı, toplam 20 → 15.)* |
| B4 ✅ | **Odadakiler görür** | Seçilen sıra odadaki herkese listelenir; kurucu değiştirince hazırlıklar sıfırlanır (bugünkü kural). Çekirdekte altyapı var (`Game` `customOrder` / `fixedOrder`); tekrar eden el ve serbest sıra eklenecek. |

### C. El sırası
| # | Konu | Karar / tasarım |
|---|---|---|
| C1 ✅ | **Tam oyun: Çift Eli 14., Elden Bitme 15.** | Bugün 14 Elden Bitme, 15 Çift Eli. Yeni sıra: önce Çift Eli, **en son Elden Bitme**. Botlu ve online tam oyunda geçerli. |
| C2 ✅ | **Sadece özel eller (4 el)** | Çift, Elden, Çift, Elden (bugün Elden, Çift, Elden, Çift). |
| C3 📐 | **Uygulama notu** | `CONTRACTS` dizisinin sırası değiştirilmez (kayıtlı oyunlar, istatistikler ve rastgele oranlar dizine bağlı); yalnız tam oyunun ve özel ellerin **oynanış sırası** değişir. Kısa oyun (sonu Çift Eli) aynı kalır. §2 tablosu güncellenir. Kayıtlı yarım oyunlar kendi sırasıyla biter. |

**Uygulama durumu — Paket 1 (2026-12-06, yerelde; push ve worker dağıtımı yok):** `contracts.ts` `FULL_ORDER` (13 normal el, Çift Eli, Elden Bitme) ve `SPECIAL_ORDER` (Çift, Elden, Çift, Elden). `CONTRACTS` dizini aynı; rastgele oranlar ve istatistik dizinleri değişmedi. Tam oyun ve "Seçili eller" (`cleanContractList`) bu sırayla oynanır. Kayıtlı yarım oyunlar kendi `contractOrder`'ıyla biter (test var). İstemci: menüdeki kural listesi ve ipuçları, oda el seçicisi (TUR 14 Çift Eli, TUR 15 Elden Bitme), önizleme ekranı. Kısa oyun aynı. **Not:** canlı worker yeni sırayı ancak dağıtımla alır; o zamana kadar online oyun eski sırayla oynanır (masa sırayı sunucudan okuduğu için ekran doğru gösterir; yalnız oda ekranındaki "tüm eller" listesi yeni sırayı yazar).

### D. Arkadaş odası: yer kapma
| # | Konu | Karar / tasarım |
|---|---|---|
| D1 ✅ | **Koltuk alanı** | Oda bekleme ekranında masa üstten görünür: 4 koltuk (alt, sağ, üst, sol). Takım modunda karşılıklı koltuklar aynı takım rengindedir (§26 E2), böylece kiminle eş olunacağı oturmadan görülür. Oyun sırası koltuk sırasıdır. |
| D2 ✅ | **Boş koltuğa geçme** | Boş koltuğa dokunan oraya geçer; istek gerekmez. Boş kalan koltuklara oyun başlarken bot oturur. |
| D3 ✅ | **Yer iste** | Dolu koltuğa dokun → **Yer iste**. Karşı tarafa "X seninle yer değişmek istiyor · Kabul / Reddet" çıkar (15 sn; cevap gelmezse ret sayılır). Kabulde ikisi yer değişir. |
| D4 ✅ | **Spam sınırı** | Aynı kişiye istek reddedilirse **bir hak daha** kalır; ikinci ret sonrası o kişi için buton **kilitlenir**. O kişi başka bir koltuğa geçerse (ya da yer değişirse) ona karşı haklar **sıfırlanır**. Aynı anda bir oyuncunun yalnız bir bekleyen isteği olur. |
| D5 📐 | **Hazırlık** | Yer değişince yalnız yer değişen iki oyuncunun "Hazırım"ı düşer; başlama geri sayımı iptal olur (§19 H7). Geri sayım sırasında yer değiştirilemez. |

### E. Oda kurma ekranı: sade düzen
| # | Konu | Karar / tasarım |
|---|---|---|
| E1 ✅ | **Tek bakışta sade** | B ve D yeni seçenek getirdiği için ekran yeniden düzenlenir. Üstte **masa ve koltuklar** (D1), altında tek satır özet (**Tekli/Takım · Kısa/Tam · eller**) ve büyük **Hazırım**. Ayarlar kurucuda özet satırına dokununca alttan açılan panelde durur: temel seçenekler üstte, **Gelişmiş** en altta kapalı. Kurucu olmayanlar yalnız özeti ve koltukları görür. |
| E2 ✅ | **Hiçbir özellik kalkmaz** | Oda kodu, paylaşma, seçili eller listesi, Hazırım, geri sayım, isim değiştirme yerinde kalır; yeri değişen her öğe kodlamadan önce tasarım yaklaşımında listelenir. |

### F. Istaka: sıkıştırma yerine alt basamak
| # | Konu | Karar / tasarım |
|---|---|---|
| F1 ✅ | **Sıkıştırma kalkar** | Testçiler taşların sıkışmasını / üst üste binmesini beğenmedi (§16 G6). Istakanın iki sırasında taşlar artık üst üste binmez. |
| F2 ✅ | **Alt basamak** | Taş sayısı eşiği geçince ıstakanın altına, merdiven basamağı gibi öne çıkan **üçüncü bir ahşap sıra** açılır; masa o kadar yukarı kayar. Oyuncu fazla taşlarını ya da istediği perleri oraya sürükler. Yeni gelen taş üst sıralarda yer yoksa basamağa düşer. |
| F3 📐 | **Eşik ve kapanma** | Basamak, el **22 taşı** bulunca açılır (iki sıra aralıklı dizilimle 21 taşı rahat alır). Taş sayısı 21'e inince **ve** basamak boşsa kapanır; üstünde taş varken kapanmaz. Basamak 15 yuva; toplam kapasite 45, bugünkü taş sınırlarıyla dolmaz. |
| F4 ✅ | **Aynı davranışlar** | Basamakta da seçme, sürükleme, yan çevirme, basılı tutup per kaldırma (§26 F1), Seri/Küt diz ve "Kendi dizilimim" çalışır. El sonundaki "Istakayı gör" ve izleyici görünümü basamağı da gösterir (`RackLayout` üç sıra taşır; online istemciler dizilimi bildirirken basamağı da yollar). |
| F5 📐 | **Telefon** | 812×375 oranında basamak açıkken masa yüksekliği azalır; perler ve deste okunur kalmalı. Kodlamadan önce bu oranda ölçülüp ekran görüntüsüyle sunulur; sığmıyorsa basamak yüksekliği kısaltılır (taşlar yarım görünür, dokununca öne gelir). |

**Paket 4 ölçümü: 812×375 telefonda alt basamak (2026-12-06; kodlanmadı, karar bekliyor):**
- **Yöntem:** Kod değişmedi. Botlu oyunda düzen sabitleri (`layout.ts`) tarayıcıda çalışma anında değiştirildi, masa ve ıstaka çizimleri yeniden üretildi. Basamağa örnek taşlar kondu. Görüntüler `docs/ui-cila/istaka-basamak/` klasöründe:
  - `telefon-0-bugun`: bugünkü düzen
  - `telefon-1-tam-basamak-88`: tam basamak
  - `telefon-2-yarim-basamak-44`: yarım basamak
- **Bugün:**
  - Oyun alanı 1280×720, 812×375 ekrana 0,521 ölçekle sığar: 667×375 px, iki yanda 72 px boşluk kalır.
  - Istaka taşı 42 px yüksek, 31 px geniş; sıra aralığı 46 px.
  - Altta iPhone ana ekran çubuğu için 34 birim (18 px) boşluk korunuyor.
- **Tam basamak (88 birim):**
  - Istaka ve alt blok 88 birim yukarı kayar. Masa yüksekliği 396'dan 308'e iner (−%22); deste 44 birim yükselir.
  - Basamak tam boy taş taşır ve alt boşluk korunur.
  - **Bedel:** yan rakiplerin per alanı 192 birimden 104'e iner.
    - 3 per (3+3+4) 0,40'tan 0,28 ölçeğe küçülür.
    - 4 per (3+3+4+3) 0,25'e küçülür: taş 30 px'ten 19 px'e iner.
  - Kendi per alanın ve üstteki rakibin alanı aynı kalır.
- **Yarım basamak (44 birim):**
  - Masa 352'ye iner (−%11). Yan alan 148 olur; 4 pere kadar 0,40 korunur, 5 per 0,28'e iner (bugün 0,36).
  - **Bedel:** basamaktaki taşlar ekranın dibine kadar iner (720 birimin 716'sı). iPhone ana ekran çubuğunun altına girer; dokunma çakışır.
  - Bunu önlemek için taşların yarısı ıstaka içinde gizli tutulup dokununca öne getirilmeli (F5'teki yedek plan). Bu ek bir etkileşim gerektirir.
- **Ara değer (60 birim):** 4 per 0,36 ölçekte kalır, ama basamak taşları yine ana ekran çubuğu bölgesine 28 birim taşar.
- **Öneri:** tam basamak (88), yalnız basamak açıkken (F3: el 22 taşı bulunca). Masa yalnız o sırada küçülür; yan per alanı basamak açıkken sıkışır. Elin 22 taşa ne sıklıkla ulaştığı ölçülmedi.

**Durum (2026-12-06, görev chati):** kullanıcı A'yı seçti ("Tam basamak"); uygulandı, yayınlanmadı.
- **Geri alındı (2026-12-06):** görüntüleri gören kullanıcı masanın küçülmesini kabul etmedi (§39). b01768c kod olarak geri alındı (istemci + core `step`); ıstaka eski sıkıştırmalı hâline döndü. Aşağıdaki notlar ve `istaka-basamak` görüntüleri kayıt olarak duruyor; yerine §39 A eklentisi gelecek.
- **İki düzen hâli** (`layout.ts`: `LAYOUT_NORMAL` / `LAYOUT_STEP`, `applyRackStep`): basamak açıkken masa 76–384, deste 228 (sayısı destenin sağında, "İSTEK YOK" rozeti onun altında), alt atma yuvaları 328, yan koltuklar 228, yan per alanları 178–286, kendi per alanın 292–374, şerit 316–374 (şerit açıkken kendi perlerin 266–314), durum yazısı 387. Butonlar ve alttaki 34 birimlik pay aynı. Geçiş ~340 ms kayar (ıstaka tahtası yukarı, basamak altından çıkar, kısa masa dokusu belirir); azaltılmış harekette anında.
- **Istaka:** yuvalar sıklaşmaz (F1); 45 yuva (30 + basamakta 15). 22 taşta açılır; ≤21 ve basamak boşsa kapanır. Yeni taş üst sıralarda yer yoksa basamağa. Seri/Küt diz basamak açıkken önce boşluklu üç sıra dener.
- **`RackLayout.step?`** (opsiyonel; boşsa yazılmaz): istemci bildirir, sunucu süzer ve kayda yazar; eski istemci/sunucu/kayıt aynen çalışır (core testleri eklendi). El sonu "Istakayı gör" ve gizli izleme basamakta taş varsa üçüncü sırayı gösterir.
- **Ölçüm (basamak açık, §32 genişleme dahil):** 3 per (3+3+4) 0,36 · 4 per (3+3+4+3) 0,28 · 10'lu seri 0,36 · 10'lu + 1 per 0,28 · 13'lü seri 0,28 · 5 ve 6 per 0,28. Hiçbiri 0,25'in altına inmedi. Şerit açıkken: şeritteki taşlar 0,25 (normalde 0,36), destenin altına sıkışan kendi perlerin 0,22 (normaldeki gibi). Çakışma denetimi (atma yuvaları, deste, koltuk kartları, kural kartı, şerit, durum yazısı, öteki oyuncunun perleri, masa kenarı) temiz. Görüntüler `docs/ui-cila/istaka-basamak/sonra-*`.

### Paket 3 tasarım yaklaşımı ve protokol uyum notu (2026-12-06 · onaylandı, kodlandı — durum aşağıda)

**Kapsam:** Yalnız bekleme odası ("ONLINE ODA" ekranı) yeniden düzenlenir. Ana sayfadaki "ODA KUR / ODAYA KATIL" paneli aynı kalır. Oradaki Mod / Sıra / Eller seçimi, odaya taşınan ayarların ilk değeri olarak kalır.

**Öğe envanteri (E2) — bugünkü yer → yeni yer:**

| Öğe | Bugün | Yeni |
|---|---|---|
| Geri, "ONLINE ODA" başlığı, isim çipi + isim değiştir | üst şerit | aynı |
| Oda kodu + Davet Et | üst orta, 64 px | üst orta, 48 px; Davet Et aynı satırda |
| 4 koltuk kartı (avatar, isim, Hazır / bağlantı, KURUCU tacı, Takım A/B) | yatay sıra | **masa üstten** (D1): alt sen; sağ, üst, sol oyun sırasıyla (masa ekranındaki gibi). Takım modunda karşılıklı koltuklar aynı takım renginde halka taşır |
| Mod + el özeti satırı ve seçili eller listesi | koltukların altı | masanın altında **tek satır özet** (Tekli/Takım · Sıralı/Rastgele/Seçili · n el). Seçili eller listesi altında küçük yazıyla yerinde kalır |
| Kurucu ayar düğmeleri (Tekli, Takım, Sıralı, Rastgele, Eller · n) | özetin altında 5 düğme | özet satırına dokununca alttan açılan **Ayarlar** paneli (kurucuya "⚙ Ayarla" ipucu). Temel seçenekler üstte, **Gelişmiş** en altta ve kapalı |
| Hazırım + geri sayım + "Hazır: x/y · bot oynar" ipucu | alt orta | aynı yer, aynı davranış |
| Odadan Çık | sol alt | aynı |

**Koltuklar (D1–D5):**
- Boş koltuk kesik çizgili halka ve "Boş · otur" yazısıyla görünür. Dokunan oraya hemen geçer (D2).
- Dolu koltuğa dokununca küçük baloncukta **Yer iste** çıkar.
  - Karşı tarafa üstte bir kart açılır: "X seninle yer değişmek istiyor · Kabul / Reddet", 15 sn halkasıyla (D3). Cevap gelmezse ret sayılır.
  - İsteği bekleyen kişi kendi koltuğunda "İstek gönderildi…" görür.
- İkinci retten sonra o kişinin koltuğunda kilit simgesi görünür ve baloncuk "Kilitli" der. Kişi yer değiştirince kilit kalkar (D4).
- Yer değişince yalnız ilgili iki kişinin Hazırım'ı düşer (D5). Geri sayım sırasında koltuklar soluklaşır ve dokunulmaz.

**Gelişmiş el seçimi (B1–B4):** Ayarlar panelinin altında, kapalı gelir.
- **El listesi:** 15 el, 3 sütun × 5 satır kompakt satırlar halinde: "el adı  − n +". Satırlarda "TUR" yazmaz; sıra şeritten okunur.
- **OYUN SIRASI şeridi:** seçilen her el bir kutucuk olur (kısa adla, ör. "4K+3S", "Çift"). Kurucu kutucukları sürükleyerek sıralar.
  - "+" kutucuğu sona ekler; "−" o elin en sondaki kutucuğunu siler.
  - 15 kutucuk tek satıra sığar; 30'a kadar iki satır olur.
- **Toplam ve süre:** şeridin üstünde "Toplam 9 el · ~36 dk" yazar. Tahmin el başına 4 dk'lık sabitle hesaplanır.
- **Sınır:** toplam en az 1, en fazla 15 (B3). Test oyuncusunda "Sınır 15 · +" düğmesi görünür ve sınırı 30'a kadar çıkarır. Normal oyuncuda bu düğme yoktur.
- **Rastgele:** Gelişmiş açıkken kapalıdır. Düğme soluk görünür; dokununca "Gelişmişte sıra elle belirlenir" der.
- **Görünürlük:** odadakiler sırayı özet satırında görür (B4). Değişiklik herkesin Hazırım'ını sıfırlar (bugünkü kural).

**Protokol uyum notu (eski istemci ↔ yeni sunucu):**
- **Yeni istemci mesajları:** `{t:'seat', seat}` (boş koltuğa geç), `{t:'swapReq', seat}`, `{t:'swapAns', from, accept}`, test oyuncusu için `{t:'tester', token}`. Ayrıca `settings` mesajına `order?: number[]` eklenir: tekrar eden, serbest sıralı bir liste; `rules`'un yerine geçer. Eski istemcinin bunları göndermemesi sorun değildir.
- **`LobbyInfo.rules` alanı kalır** ve oynanacak sırayı tekrarlarıyla taşır. Eski istemci "Seçili n el" sayısını ve el adlarını doğru yazar.
  - Eski istemcinin el seçicisi tekrarları teke indirir.
  - Eski istemcili bir kurucu "Eller"e dokunup kaydederse gelişmiş sıra tekil ve sıralı listeye döner. Bu kabul edilebilir.
- **Yeni `LobbyInfo` alanları opsiyoneldir:** `swap?` (bekleyen istek), `locks?` (kilitli koltuklar), `maxRounds?`, `testerHost?`. Eski istemci bunları yok sayar.
- **Yer isteği:** eski istemci kendisine gelen isteği göremez; istek 15 sn sonra ret sayılır. Eski istemci yer isteyemez.
- **Koltuk değişimi:** `LobbyInfo.seats` gerçek koltuk sırasıyla ve `yourSeat` ile geldiği için, koltuk değişince eski istemci de doğru gösterir. Bunun için yeni mesaj türü gerekmez.
- **Toplam sınırı sunucuda zorlanır.** 15'ten uzun sıra yalnız kurucunun hesabı test oyuncusuysa kabul edilir. Worker/server, `tester` mesajındaki hesap jetonunu AccountDO'da kontrol eder (şifre istenmez). Doğrulanmamışsa sıra 15'te kesilir.
- **Kayıtlı ve süren oyunlar etkilenmez.** `Game` `fixedOrder` tekrarlı listeyi zaten destekliyor. Eski `rules` için `customOrder` yolu tekil ve FULL_ORDER sırasıyla kalır.

**Açık sorular:**
1. E1'deki özet "Tekli/Takım · **Kısa/Tam** · eller" diyor; arkadaş odası bugün hep Tam (15) oynuyor, Kısa seçeneği yok. Öneri: temel ayarlara **Uzunluk: Tam (15) / Kısa (5)** eklensin; Gelişmiş açıkken uzunluk şeritten gelir.
2. Koltuk düzeni için öneri "sen hep altta" (masa ekranıyla aynı). Alternatif: 1. koltuk hep altta, herkes aynı resmi görür.
3. Test oyuncusunun toplam sınırını yükseltmesi için hesap kontrolü yeterli mi, test şifresi de sorulsun mu? Öneri: yalnız hesap.
4. Tahmini süre için el başına 4 dk uygun mu?

**Uygulama durumu — Paket 3 (2026-12-06, yerelde; push ve worker dağıtımı yok):**
- **Kararlar (kullanıcı, istişare aracılığıyla):**
  - Paket 3 kodlansın: "Evet, kodlansın".
  - Uzunluk eklensin: "Evet, eklensin". Kısa, bot kısa oyunuyla aynı 5 eli oynar (`SHORT_ORDER`).
  - Koltuk düzeninde sen hep alttasın.
  - Sınırı yükseltmek için yalnız hesap kontrolü yapılır; şifre sorulmaz.
  - Süre tahmini ana menüdeki oranla yapılır: 15 el ≈ 50 dk, yani n el ≈ n·50/15 dk.
- **Protokol:**
  - Yeni istemci mesajları: `seat`, `swapReq`, `swapAns`, `tester` (hesap jetonu; sunucu AccountDO'da doğrular, şifre istemez).
  - `settings` mesajına eklenenler: `length`, `order` (serbest sıra, tekrarlı) ve `maxRounds`.
  - `LobbyInfo`'ya eklenen opsiyonel alanlar: `length`, `picked`, `order`, `maxRounds`, `testerHost`, `swaps`, `locks`.
  - `rules` oynanacak listeyi taşır: serbest sırada tekrarlarıyla, Kısa'da kısa listeyle. Eski istemci el adlarını ve sayısını doğru yazar.
- **Sunucu:**
  - Boş koltuğa geçiş isteksizdir (D2).
  - Yer isteği 15 sn sürer; cevap gelmezse ret sayılır (D3).
  - Bir oyuncunun aynı anda yalnız bir bekleyen isteği olur. İki ret o kişiye kilit koyar; kişi yer değiştirince kilit kalkar (D4).
  - Yer değişince yalnız yer değiştirenlerin Hazırım'ı düşer. Geri sayımda ve oyunda koltuk değişmez; geri sayım bekleyen istekleri ret saymadan düşürür (D5).
  - Kurucu tacı ve ıstaka dizilimi kişiyle birlikte gider.
  - İstekler ve retler oyuncu jetonuna bağlıdır, koltuk numarasına değil.
  - Toplam sınır sunucuda zorlanır: normal kurucuda 15; test hesabı doğrulanmış kurucuda 30'a kadar.
  - Kalıcı oda kaydı serbest sırayı, sınırı, retleri ve test bayrağını taşır. Bekleyen istek geri yüklemede düşer. Eski kayıtlar varsayılanlarla açılır.
- **İstemci (bekleme odası):**
  - Masa üstten görünür; sen alttasın. Boş koltukta "Boş · otur" yazar. Dolu koltuğa dokununca "Yer iste" ya da "Kilitli" çıkar.
  - Gelen istek üstte bir kartta görünür: Kabul / Reddet ve 15 sn halkası. İsteği gönderen kendi koltuğunda "İstek gönderildi…" görür.
  - Masanın altında tek satır özet ve küçük yazıyla el listesi var.
  - Kurucu "⚙ Ayarla" ile panel açar. Temel ayarlar: Mod, Sıra, Uzunluk (Tam 15 / Kısa 5), Eller.
  - Gelişmiş bölümü: 15 el 3 sütunda "− n +" ile seçilir. Altında "Toplam n el · ~m dk" ve sürüklenebilir OYUN SIRASI şeridi var.
  - Test hesabında "Sınır 15 · +" düğmesi çıkar.
  - Gelişmiş açıkken Rastgele, Uzunluk ve Eller soluk görünür; dokununca açıklama çıkar.
  - İzleyici bekleme ekranı aynı özeti ve bekleyen istekleri gösterir.
- **Sınama:**
  - Çekirdek 174 test geçti (yeni `room-seats.test.ts` 14 test). Sunucu 8 test geçti. Dört tsc temiz; istemci derlemesi başarılı.
  - Tarayıcıda yerel sunucuyla, ikinci oyuncu ham WebSocket'le denendi:
    - boş koltuğa geçiş; kurucu tacı oyuncuyla gitti
    - Yer iste → "İstek gönderildi…"
    - iki ret → kilit ve "Kilitli"
    - gelen istek kartı → Kabul → yer değişti
    - geri sayımda koltuklar soluk
    - Kısa seçiliyken Gelişmiş açılınca şerit 5 elle geldi
    - +/− ve sürükleme; oyun şeritteki sırayla başladı: [Elden, 3K, 3S, 4K+3S, 5S, Çift, Elden, Çift]
- **Görüntüler:** `docs/ui-cila/oda/`. 1280 boyutunda 1–7 numaralı görüntüler; 812×375 boyutunda `telefon-1`, `telefon-2`.
- **Açık noktalar:**
  - Telefonda (812×375) gelişmiş paneldeki − / + düğmeleri yaklaşık 18 px görünüyor; 44 px dokunma hedefinin altında. El listesi ve koltuk alt yazıları da çok küçük; bu küçüklük eski oda ekranında da vardı.
  - İlk denemede bir kez Kabul dokunuşu işlenmedi; tekrar denenince olmadı, yeniden üretilemedi.
  - 15'ten uzun oyunlarda (yalnız test hesabı) masa ekranındaki skor tablosu denenmedi.
  - Test hesabında "Sınır 15 · +" düğmesi tarayıcıda görülmedi; birim testle sınandı.
  - Şerit sürüklemesi gerçek parmakla denenmedi.
- **Telefon eki ve Kabul düzeltmesi (2026-12-06, görev chati; yayınlanmadı):**
  - **Kabul kök sebebi (yeniden üretildi):** `showRoom` her `lobby` mesajında bütün oda görünümünü, istek kartı ve düğmeleri dahil yeniden kuruyordu. Parmak Kabul'deyken güncelleme gelirse kalkış yeni düğmeye düşüyor, dokunuş sayılmıyordu (basılıyken WS oyuncusu `ready` değiştirince yer değişmedi). İkinci yol: ayarlar paneli açıkken kart panelin karartma katmanının altında kalıyordu.
  - **Düzeltme:** istek kartı ayrı katmanda (derinlik 2600, panelin üstünde). Aynı istek sürdükçe aynı Kabul/Reddet nesneleri yaşar, yalnız ad, "+n istek daha" ve halka güncellenir. Parmak basılıyken gelen oda güncellemesi parmak kalkana kadar bekletilir (en çok 1,5 sn); bu koltuk kartlarını, Hazırım'ı, Ayarla'yı ve − / + düğmelerini de korur. Aynı yarış düzeltmeden sonra 3/3 geçti.
  - **Telefon (812×375, CSS px):**
    - − / + düğmeleri: görünür 32×30, dokunma alanı 44,8×44,8 (önce 23×21). Gelişmiş ızgara 3 sütundan 5 sütun × 3 satıra geçti, oyun sırası korunur.
    - Yazılar: koltuk alt yazıları 6,8 → 10,9; "Boş · otur" 9,4 → 11,5; özet satırı 9,4 → 11,5; panel el adları 7,8 → 9,9.
    - El listesi masanın altında tek satır: "Tüm eller · 15", rastgelede eski oran metni, aksi hâlde kısa adlar + "… +N".
    - Tam liste kaybolmadı: kurucu Ayarla ile görür; diğerleri yeni "☰ Eller" düğmesi ya da özete dokunarak salt okunur "OYNANACAK ELLER" penceresini açar.
    - Kabul/Reddet dokunma alanı 73×44,8.
  - **Gerçek tıklamayla denenenler:**
    - 812×375: Kabul 4/4 (görünür düğmenin hemen dışında, halka sayarken ve araya oda güncellemesi girerken); Reddet 2/2 (ikincisi kilit koydu); − / + 5/5; boş koltuğa geçiş, Hazırım, Ayarla, Eller ve Tamam.
    - 1280×720: Kabul, Gelişmiş panel açıkken de çalıştı.
  - **Açık kalanlar:**
    - Panel açıkken gelen istek kartı panelin üst satırını 15 sn'ye kadar örtüyor; kartın erişilemez olmasına tercih edildi.
    - Panelin temel seçenek düğmeleri (~24 px), şerit kutucukları ve izleyici ekranındaki tam el listesi küçük kaldı (kapsam dışı).
    - Gerçek telefonda parmakla basılı tutma denenmedi.
  - core 196/196, server 8/8, dört tsc temiz.
  - Görüntüler `docs/ui-cila/oda/`: `telefon-once-1…3`, `telefon-sonra-1…5`, `sonra-1280-1…2`.

### Uygulama sırası (kodlayan oturum için)
*(2026-12-06 güncellendi: kullanıcı kararıyla kalıcı oda (0c) §28'in geri kalanından önce: "Evet, §28'den önce". Yayınlar toplu: "Toplu, sen saat verince". Ayrıntı §29.)*

| Paket | İçerik | Durum |
|---|---|---|
| **0a — İnceleme** | Online bozulmasının sebebi | ✅ bitti (§29) |
| **0b — Yarım işler** | §26: öğretici, Istaka menüsü, rozet bildirimi, ışık süpürmesi, süre halkası, koltuk balonları, F4 | ✅ yerelde (7 commit) |
| **1 — Kural** | C1–C3 | ✅ yerelde (7c9cfba). Seçili eller de tam oyun sırasıyla oynanır (not). |
| **2 — İzleme** | A1–A5 | ✅ yerelde (aad3d89). Worker DO deposu (oda listesi) 0c kabulünde wrangler dev ile sınandı. |
| **0c — Kalıcı oda** | RoomDO durumu depoda; dağıtımdan sonra `rejoin` aynı masaya döner; maç sırası yeniden bağlanır; süre aşımında turun kalanı hemen oynanır | ✅ yayında (7a67a9c; worker 4506f930). Ayrıntı §29 "Uygulama durumu — Paket 0c". |
| **3 — Oda** | D1–D5 · B1–B4 · E1–E2 | ✅ yerelde (yayında değil). Ayrıntı: "Uygulama durumu — Paket 3". |
| **4 — Istaka** | F1–F5 | Önce telefon ölçümü. |

## 29. Online kopmaların kök sebebi ve dağıtım kuralı (2026-12-06)

**Kök sebep (Paket 0a):**
- Cloudflare Workers Builds her GitHub push'unda worker'ı yeniden dağıtıyordu, yalnız istemci ya da doküman değişse bile. `wrangler deployments list` çıktısında sürümler push'lardan yaklaşık 1 dk sonra oluşuyordu.
- 5 Aralık akşamı muhtemelen 14–16 dağıtım yapıldı.
- Dağıtım Durable Object'leri yeniden başlatır. `RoomDO` oyunu yalnız bellekte tuttuğu için süren her oda kayboluyordu: istemcinin `rejoin`'ine "Oda bulunamadı" (fatal) dönüyordu.
- Maç sırası ve oda listesi de bellekteydi.
- İkincil sebep: sürüm el sıkışması yok, yani açık sekme eski istemciyle yeni sunucuya bağlanır. Sunucu otoriter olduğu için oyun yürür.

**Kararlar (kullanıcı, aynen):**
1. "Oda durumunu kalıcı yapma işi kodlansın mı, sırası ne olsun?" → "Evet, §28'den önce" (Paket 0c).
2. "Cloudflare'de sunucunun her push'ta dağıtılması nasıl durdurulsun?" → "İzlenen klasörler" (Workers Builds → build watch paths). Paneli kullanıcı ayarlar; kodlayan oturum Cloudflare ayarına dokunmaz.
3. "Kalıcı oda işi bitene kadar yayınlar nasıl yapılsın?" → "Toplu, sen saat verince".
   - İşler yerelde birikir.
   - Kullanıcı açıkça "şimdi yayınla" diyene kadar push ve worker dağıtımı yapılmaz.
   - Yayından önce süren oda olup olmadığına bakılır (test oyuncusu "Odaları İzle" listesi).
4. Süre aşımı: "Turun kalanını hemen oynasın". Süre bir kez dolunca sunucu o oyuncunun turunun kalanını tek seferde oynar. Oynayan oyuncunun süresi her hamlede yenilenmeye devam eder.
5. Seçenek D (sürüm el sıkışması) şimdilik yok.
6. **Karar 5 — kopup dönmek süreyi sıfırlamaz** ("Kopup dönünce sürenin 45 saniyeye sıfırlanması düzeltilsin mi?" → "Evet, düzeltilsin"):
   - Sırası olan (ya da yan taş sorusu bekleyen) insan kopup dönünce sunucudaki bitiş anı değişmez. `turnLeft` gerçek kalan süreyi taşır.
   - Başka birinin kopup dönmesi de süreyi etkilemez.
   - DO yeniden başlatmasındaki 20 sn'lik pay aynen kalır.
   - Süre kopukken dolduysa dönen oyuncuya yeni süre verilmez; turun kalanı hemen oynanır (karar 4).
   - **Uygulama (yerelde, yayında değil):**
     - `Room.turnClock`: insanın sıra bitiş anı sıra başında bir kez kurulur. Kopma ve dönüş bu anı değiştirmez; yeni sıra (koltuk ya da aşama değişimi) yeniler.
     - Kopukken bugünkü gibi 4 sn sonra bot oynar.
     - Geri yüklenen odada kayıttaki an geçerlidir.
     - Testler (`room-timeout.test.ts`, 3 yeni test; düzeltme olmadan üçü de düşüyor): 12 sn sonra dönen oyuncuda bitiş anı aynı ve `turnLeft` = kalan süre; başka koltuğun kopup dönmesi bitiş anını değiştirmiyor; süre kopukken dolunca dönüşte tur hemen ve bir kez oynanıyor.
     - `room-persist` oynak testi artık işlek olmayan taş seçiyor (20/20 geçti).

**İzlenen klasörler (2026-12-06):**
- Ayarı kullanıcı panelde yaptı. Kullanıcıya önerilen yollar: `apps/worker/*`, `packages/core/*`, `wrangler.jsonc`, `package.json`, `package-lock.json`. Panelde gerçekte girileni kodlayan oturum görmedi.
- **İlk istemci-yalnız yayında doğrulanacak:** push'tan sonra `wrangler deployments list`'te yeni worker sürümü oluşmamalı.
- **Eksik yol: `tsconfig.base.json`.** Worker derlemesi bu kökteki dosyaya da bağlı: `apps/worker/tsconfig.json` ve `packages/core/tsconfig.json` onu `extends` ediyor ve esbuild derleme hedefini oradan okur. Listeye eklenmeli.
- **`*` söz dizimi:** Cloudflare belgesi tek `*`'ın alt klasörlere (ör. `apps/worker/src/index.ts`) inip inmediğini açıkça yazmıyor; örneklerde `packages/*` "klasördeki tüm değişiklikler" anlamında kullanılıyor. Tek `*` ile yetinilir. İlk worker değişikliğinde dağıtımın gerçekten tetiklendiği de doğrulanmalı.
- **İlk sınama başarısız (2026-12-06 07:03 UTC):** yalnız istemci ve doküman içeren 7 commit'lik push (`c2d7e4c..6b5e451`) yine de yeni worker sürümü oluşturdu (b5c1e0f8, push'tan 36 sn sonra). Sunucu kodu değişmedi ama Durable Object'ler yeniden başladı. Sebep: Include listesinde varsayılan `*` satırı kalmıştı.
- **Düzeltme:** kullanıcı bildirdi: "Düzelttim". Include listesinde yalnız şu altı satır kaldı: `apps/worker/*`, `packages/core/*`, `wrangler.jsonc`, `package.json`, `package-lock.json`, `tsconfig.base.json`. Exclude boş. Panel görülmedi; ayarın tuttuğu bir sonraki yalnız-doküman push'unda doğrulanacak.
- **Cloudflare belgesine göre (Workers › Builds › Build watch paths):**
  - Varsayılan include `[*]`, exclude `[]`.
  - Önce exclude'a uyan yollar atılır. Kalanlardan biri bile include'a uyarsa derleme yapılır; hiçbiri uymazsa derleme atlanır.
  - Şu durumlarda yol eşleştirmesi hiç yapılmaz, derleme her durumda yapılır: 0 dosya değişikliği, 3000 ya da daha çok dosya, 20 ya da daha çok commit (belge "20+" diyor; 20 dahil sayılır). **Bu yüzden toplu yayın 20 commit'e ulaşırsa worker yine dağıtılır.**
  - `*` sıfır ya da daha çok karakterle eşleşir ve kuralın başında ya da sonunda olabilir. `/`'yi geçip geçmediği açık yazmıyor, ama örneklerde `project-a/*` klasörün tamamı anlamında kullanılıyor. `**` belgede yok.

### Uygulama durumu — Paket 0c: kalıcı oda (2026-12-06, yayında: 7a67a9c, worker 4506f930)

**Ne yapıldı:**
- Oda (lobi, ayarlar, hazırlar, koltuk jetonları, oyun durumu, ıstaka dizilimleri, sıra süresinin bitiş anı) RoomDO deposunda tek `room` anahtarında tutulur. Durable Object yeniden başlayınca oda kayıttan aynen kurulur; oyuncular eski jetonla aynı koltuğa döner.
- **Ne zaman yazılır:** her hamlede değil, yalnız sıra başka koltuğa geçince, el ya da oyun bitince, oyun başlarken, lobi değişince ve maç hazırlanınca. Aynı anda düşen yazmalar birleşir; değişmeyen kayıt yazılmaz. Oyun bitip herkes çıkınca kayıt silinir.
- **Yazma sayısı (ölçüm, testte):** tam oyun (15 el) ≈ 500, kısa oyun (5 el) ≈ 166 yazma. Ücretsiz plan günlük 100.000 satır yazma ile günde ≈ 185 tam ya da ≈ 550 kısa oyun.
- **En kötü kayıp:** yeniden başlatma anında süren turun içindeki hamleler (en çok bir tur). Oyuncu turun başına döner; çektiği taş desteye geri gelir ve yeniden çekince aynı taş gelir.
- **Süreler:** alarm kullanılmaz. Zamanlayıcılar kayıttaki mutlak bitiş anından kurulur. İnsanlara 20 sn yeniden bağlanma payı verilir; yeniden bağlanmak süreyi uzatmaz.
- **İstemci halkası:** `state` mesajında isteğe bağlı `turnLeft` (ms) gelir. Yalnız sunucunun süresi o sıraya aitken gönderilir. Geri dönen istemci süre halkasını yeni bir 45 sn olarak değil, kalan süreyle çizer. Eski istemci alanı yok sayar.
- **Maç sırası:** açılmış eşleşme bağlantısı koparsa istemci artan beklemeyle en çok 6 kez yeniden bağlanır ve kuyruğa yeniden girer. Bekleme süresi sıfırlanır.
- Oda listesi (Paket 2) MatchmakerDO deposunda tutulur.

**Sınama:**
- Çekirdek testleri: 160 geçti (yeni `room-persist.test.ts` 15 test). Sunucu testleri: 8 geçti. tsc temiz (core, client, worker, server).
- `wrangler dev` kabulü: iki insan + iki bot ile oyun; worker iki kez yeniden başlatıldı. Aynı el, aynı sıra, aynı el taşları ve deste; rejoin aynı kod ve koltuk; bekleyen oda aynen geri geldi; botlar ve insan hamlesi sürdü; oda listesi yeniden başlatmadan sonra korundu. `turnLeft` eki bu kabulden sonra eklendi; çekirdek testleriyle sınandı.

**Açık riskler:**
1. Kapalıyken süresi dolan el arası beklemesi, oda uyanınca hemen işler.
2. Kimse dönmezse oyun 2 saatlik süre bitene kadar donuk kalır.
3. Bağlantı değişikliği (biri kopar ya da döner) sırası olan insanın süresini yeni 45 sn'ye kurar. Bu davranış önceden de vardı.
4. Duraklayan odalar artık 2 saate kadar sürdürülebilir.
5. Büyük bir yazmanın kaç satır sayıldığı belgede yok; 1 varsayıldı.

**Yayın (2026-12-06):**
- **Onay:** kullanıcı, istişare aracılığıyla, aynen: "Şimdi yayınla". Kapsam yalnız origin/main..7a67a9c (13 commit). Komut `git push origin 7a67a9c:main`.
- **Push öncesi kontrol:** 7a67a9c ayrı worktree'de sınandı.
  - Dört tsc temiz, sunucu testleri 8/8.
  - Çekirdek testleri 160'tan 159'u ilk koşuda geçti. Düşen `room-persist` "insan eski jetonla döner ve oynar" testi rastgele taş atıyor; taş bazen işlek çıkıp geri veriliyor (yaklaşık %7–10). Bu bir test varsayımı, ürün hatası değil. Test sonradan yerelde düzeltildi.
- **Zaman çizelgesi:**
  - 07:54:30 UTC push (f509b77..7a67a9c).
  - 07:55:09 UTC worker sürümü 4506f930 kendiliğinden dağıtıldı. Worker kodu değişince izlenen klasörler dağıtımı tetikliyor; ayarın bu yönü de doğrulandı. Elle dağıtım yapılmadı.
  - 07:55:44 GitHub Pages başarılı; 07:55:54 Android derlemesi başarılı.
- **Canlı duman testi (istişare, 08:55–08:59 UTC; site sayfasından açılan WebSocket ile):**
  - Oda kuruldu (1 insan + 3 bot), oyun başladı. Hamleler ve bot perleri geldi.
  - Bağlantı kapatıldı; `rejoin` ile aynı koltuğa ve aynı ele dönüldü.
  - `leave` sonrası oda kapandı.
  - Tam oyun sırası [0..12, 14, 13]: Çift Eli 14., Elden Bitme 15. el.
  - `turnLeft` kendi sırasında kopup dönünce geliyor, ama değeri 45000. Yeniden bağlanan insanın süresi baştan 45 sn'ye kuruluyor (açık risk 3). Düzeltme kararı kullanıcıda; o gelene kadar kod yazılmaz.
- **Sınanmayanlar:**
  - Gerçek Cloudflare'de DO yeniden başlatma: sonraki worker yayınında doğrulanacak; bunun için fazladan dağıtım yapılmaz.
  - "Bekliyor" listesi ve izleme: test hesabı gerekir.
  - Oyun arayüzünde süre halkasının görünümü.

### Toplu yayın (2026-12-06, 6a012cc; worker 535b1f5a)

- **Onay:** kullanıcı, istişare aracılığıyla. Toplu yayın sözü "işler bitince hepsini birlikte yayınla"; son soru "Deste ve dokunarak açma bu hâliyle toplu yayına girsin mi?", cevap aynen: "Evet, yayınla".
- **Kapsam:** origin/main..6a012cc, 29 commit:
  - Paket 3 ve telefon düzeltmesi.
  - §29 karar 5 (süre sıfırlanmaz).
  - §30–§33.
  - Çift Eli basılı tutma ve Ç4 metni.
  - §37 renkler (b786788) ve deste (b2c72f5).
  - §36 (99b3525, 9bde877, aed683b).
  - §39 C (7eb5091).
  - Doküman ve görüntü commit'leri (§39 B3 tasarım görüntüleri dahil, kod yok).
  - b01768c (alt basamak) 646d4d2 ile geri alındı: kodda izi yok (aynı 11 dosya, simetrik satır sayıları); yalnız doküman ve görüntüleri duruyor.
- **Push öncesi:**
  - Çekirdek testleri 196/196, dört tsc temiz, istemci derlemesi temiz.
  - Canlıda test odası E59Y kuruldu (1 insan + 3 bot, site sayfasından açılan WebSocket), 3 tur oynandı.
- **Zaman çizelgesi (UTC):**
  - 14:32:04 push `git push origin 6a012cc:main` (7a67a9c..6a012cc).
  - 14:33:17 worker 535b1f5a kendiliğinden dağıtıldı. Elle dağıtım yok, Cloudflare ayarına dokunulmadı.
  - 14:33:30 Android derlemesi başarılı; 14:33:40 GitHub Pages başarılı.
- **Dağıtım sırasında açık oda (E59Y):**
  - Bağlantı dağıtımda kopmadı. Eski oda örneği eski kodla çalışmayı sürdürdü; sıra süresi aşımı (45 sn) normal işledi.
  - Bağlantıyı kendimiz kapatıp aynı token'la `rejoin`: aynı koltuk (0), aynı el (14 taş, aynı id'ler), aynı el sırası ve deste (33).
  - `turnLeft` 45000 geldi. Oda eski kodla çalıştığı için bu bekleniyordu (karar 5 öncesi davranış).
  - Gerçek Cloudflare'de DO'nun yeniden başlayıp kayıttan kurulması yine gözlenemedi: dağıtım açık bağlantılı odayı yeniden başlatmadı.
- **Yeni kodla oda (EDKM):** kendi sıramda ≈17 sn sonra kopup döndüm: `turnLeft` 27756 ms geldi, süre sıfırlanmadı (karar 5). El, sıra ve koltuk aynı. İki oda da `leave` ile kapatıldı.
- **Canlı smoke:**
  - `version.json` = `6a012cc-mxbxykh8`; menüde "v0.5 · 6a012cc".
  - Yükleme ekranı yayınlanan `index.html`'de var. Açılış ≈1 sn sürdüğü için görüntüde yakalanamadı.
  - Bekleme odası yeni düzende (masa üstten, koltuklar, Ayarla, Hazırım).
  - Online oyunda dağıtılan ve uçan kapalı taşlar yeni arka yüzle (krem çerçeve + yeşil pano).
  - Test profilinde ceza yazılmadı; çıkış protokolden `leave` ile yapıldı.
- **Canlıda denenemeyenler:**
  - §31 aynı uca en çok 2 taş (çekirdek testleriyle sınandı).
  - §39 C dokunarak açma: online elde açılabilecek dizilim çıkmadı; yerelde iki boyutta denendi.
  - Güncelleme bildiriminin kendisi: daha yeni sürüm yok; ilk gerçek sınama bir sonraki yayında.
  - Çift Eli basılı tutma ve §30 kural kartı (yerelde sınandı).
  - Telefonda gerçek dokunuş.

## 30. İstişare: okeyi yan çevirme, kural kartını kapatma ve geri açma (2026-12-06)

Kullanıcının sözü, aynen: "okeyin yan çevrilmesine gerek yok zaten işlek olamaz, ama durabilir, isteyen yan çevirir vesaire. oyun sırasında sol üst kural popup kapanabilir değil, ayrıca önceki testlerimden aşağı indirerek açmayı daha belirgin yapalım çok görünür değil"

İşaretler: ✅ karar · 🔧 hata · 📐 tasarım önerisi (istişare chatinin önerisi; kullanıcı itiraz ederse değişir).

### A. Okey ve yan çevirme

| No | Konu | Karar |
|---|---|---|
| A1 ✅ | **Okeyi yan çevirmek gerekmez** | Okey işlek olamaz; yan çevrilmesi için bir sebep yok. Özellik aynen kalır: isteyen okeyi de yan çevirir (çift dokunuş, §15 B4), oyun yorum yapmaz. Kural ya da mekanik değişikliği yok. |
| A2 ✅ | **Oyun okeyi yan çevirmeyi istemez** | Öğretici, ipucu, Öner ve hata metinlerinin hiçbiri okeyi yan çevirmeye yönlendirmez. Bugünkü kodda böyle bir adım bulunmadı (yan çevirme adımları yalnız kırmızı 4 için); görev chati metinleri bir kez tarar, varsa kaldırır, yoksa "yok" diye not düşer. |

### B. Kural kartı (masada sol üst)

Bugünkü durum (kod: `TableScene.buildRulePanel`, `RULE_CARD` 452×82): kart yalnız **yukarı kaydırınca** (24 px) ya da alt ortadaki **52×6 px tutamağa** dokununca kapanıyor (dokunma alanı 120×26 px). Öğreticide kapatma bilerek kapalı. Kapanınca 260×38 px krem bir şerit kalıyor; şeride dokununca ya da aşağı çekince kart geri açılıyor. Kullanıcı kartı kapatamadı ve şeridi yeterince görünür bulmadı.

| No | Konu | Karar |
|---|---|---|
| B1 🔧 | **Kapatma çalışıyor mu** | Önce gerçek dokunuşla (812×375 ve 1280×720) sınanır: yukarı kaydırma ve tutamağa dokunma kartı kapatıyor mu, başka bir nesne dokunuşu yutuyor mu. Bozuksa kök sebep düzeltilir; çalışıyorsa sorun bulunabilirliktir (B2). Sonuç bu bölüme yazılır. |
| B2 📐 | **Belirgin kapatma** | Kartın sağ alt köşesine belirgin bir **▴ düğmesi** (dokunma alanı en az 44×44 px; "çökme" basışı, `Button`/`pressable` diliyle). Ayrıca **karta herhangi bir yerinden dokunmak** da kapatır (şeride dokunmanın açmasıyla simetrik). Yukarı kaydırma aynen kalır. İnce gri tutamak kaldırılmaz, ▴ düğmesiyle birlikte durur ya da onun içine alınır; hangisi temizse. |
| B3 📐 | **Kapalı şerit daha görünür** | Şerit bir "sekme" gibi okunur: dokunma alanı en az 44 px yüksek, altın ince çerçeve, solda el no + kural adı, sağda altın **▾**. ▾ oku 6 sn'de bir hafifçe aşağı-yukarı kıpırdar (azaltılmış animasyonda kıpırdamaz). Dokunma ve aşağı çekme aynen açar. Şerit masadaki taşları, süre halkasını ve sol üst rakip koltuğunu örtmez; ölçü 812×375'te alınır. |
| B4 📐 | **İlk seferlik ipucu** | Kart ilk kez kapatıldığında şeridin altında bir kez küçük bir balon: "Kuralı görmek için dokun ya da aşağı çek". 3 sn sonra ya da ilk dokunuşta kaybolur; bir daha gösterilmez (yerel kayıt). |
| B5 📐 | **Yeni elde hatırlatma** | Kart kapalıyken yeni el başlarsa şerit yeni kural adıyla bir kez altın nabız atar (kart kendiliğinden açılmaz; el başı duyurusu zaten kuralı gösteriyor). Azaltılmış animasyonda yalnız metin güncellenir. |
| B6 ✅ | **Korunanlar** | Tercihin hatırlanması (`kut-rule-collapsed`), yukarı kaydırma, şeridi aşağı çekme, "Kural açık/kapalı" rozeti ve fazlalık taşı aynen kalır. Öğreticide kapatma kapalı kalır; orada ▴ düğmesi gösterilmez ve karta dokunmak kapatmaz. |

### Uygulama

- Yalnız istemci (`apps/client`); sunucu ve çekirdek değişmez. Ayrı commit.
- Sıra: süre sıfırlanması düzeltmesi (§29 karar 5) ve §28 Paket 3 ile çakışmayacak şekilde; hangisi çalışma ağacını bozmuyorsa.
- Kabul: gerçek dokunuşla 812×375 ve 1280×720; öncesi/sonrası ekran görüntüleri `docs/ui-cila/kural-karti/` altında (kart açık, şerit, ipucu balonu, öğretici). Dört tsc ve testler temiz.
- Yayın: yalnız kullanıcının "şimdi yayınla" sözüyle.
- **Durum (2026-12-06, görev chati):** uygulandı, yayınlanmadı.
  - **B1 sonucu:** eski kod gerçek dokunuşla (812×375) çalışıyordu: yukarı kaydırma ve 52×6'lık tutamağa dokunma kartı kapatıyor, başka nesne dokunuşu yutmuyor. Karta (tutamak dışında) dokunmak hiçbir şey yapmıyordu; tutamağın dokunma alanı telefonda ~63×14 px. Sorun bulunabilirlik.
  - **B2:** sağ alt köşede altın ▴ düğmesi (çap 46, dokunma alanı 88×88 → 812×375'te ~46 px; basınca çöker + titreşim). Karta herhangi bir yerden dokunmak kapatır. Yukarı kaydırma aynen. İnce gri tutamak oyunda ▴'ün içine alındı (açıklamanın 2. satırının üstüne biniyordu); öğreticide aynen duruyor. Fazlalık taşı 16 px sola alındı; açıklama genişliği değişmedi (Çift Eli açıklaması 2 satır, ölçüldü).
  - **B3:** şerit 330×44, altın çerçeve, solda "el no · kural adı" (20 px), sağda altın daire içinde ▾; dokunma alanı ekran üstünden 86 px (812×375'te ~45 px, kartın kapladığı yer kadar). ▾ 6 sn'de bir 4 px kıpırdar. Bot 2 koltuğunu ve masadaki taşları örtmüyor.
  - **B4:** ilk kapatmada şeridin altında "Kuralı görmek için dokun ya da aşağı çek" balonu; 3 sn sonra ya da ilk dokunuşta kaybolur; `kut-rule-hint` ile bir kez.
  - **B5:** kart kapalıyken el numarası değişince şerit bir kez altın nabız atar.
  - **Azaltılmış hareket:** nabız ve kıpırdama yok, yalnız metin güncellenir (ölçüldü).
  - **B6:** `kut-rule-collapsed`, şeridi aşağı çekme, rozet ve fazlalık taşı aynen; öğreticide kart kapanmıyor, ▴ yok (gerçek dokunuşla denendi).
  - **A2:** tarama sonucu yok. Öğretici, ipucu, Öner ve hata metinlerinde okeyi yan çevirmeye yönlendiren yer bulunmadı; yan çevirme adımı yalnız kırmızı 4.
  - Görüntüler: `docs/ui-cila/kural-karti/`.
  - **Düzeltme (istişare notu 1):** ▴ kartın köşesinden sarkıp "fazlalık" yazısına yaklaşıyordu. Düğme artık tamamen kartın içinde, sağ uçta dikey ortada (çap 36, dokunma alanı 84×88 → 812×375'te ~44×46 px). Bunun için kart 452'den 466'ya genişledi (Bot 2 kartına 19 birim boşluk kalıyor); fazlalık taşı açıklamanın hemen sağına alındı (ölçek 0,32). Açıklama genişliği aynı (302; Çift Eli 2 satır). Gerçek dokunuşla ▴ kapatıyor, şerit açıyor. Görüntü: `sonra-812-kart-acik.jpg` (Çift Eli açıklamasıyla).

## 31. Kural: aynı tur aynı serinin aynı ucuna en fazla 2 taş işlenir (2026-12-06)

Kaynak: test oyuncularından gelen kural düzeltmesi. Kullanıcının sözleri, aynen:
- "aynı tur aynı pere örnek olarak 3 4 5'e 6 7 8 işlenemez, 6 7 8 ya açılmalı ya da 6 7 işlenip 8 diğer el işlenebilir, kural olarak game testerlar'dan bu gelmişti, bunu düzeltelim"
- Sınır sorusuna cevabı: "başka perlere de taş işlenebilir işleme limiti yok, fakat aynı sıralı pere tek tek 3 tane  yan yana işlemek yasak, yani  3 4 5 varsayarsak 1 6 7 işlenebilir, çünkü sağa 2 sola 1 işlendi, sağ tarafa 6 7 8 işleyemem, işleme istiyorsam 8'i başka yere ya da başka tur işlemeliyim"
- İşlek cezası sorusuna ("6-7'yi işleyip 8'i aynı tur yere atarsa +50 yazılsın mı?") cevabı: "Evet, ceza yazılsın"

Bugünkü durum (`game.ts` `doAddToMeld`): kuralını açmış oyuncu aynı tur aynı pere istediği kadar taş işleyebiliyor; tek sınır §21 (o sırada dizilen 5'li seri uzatılamaz).

| No | Konu | Karar |
|---|---|---|
| K1 ✅ | **Sınır** | Bir oyuncu **aynı sırada, aynı serinin aynı ucuna en fazla 2 taş** işleyebilir. 3-4-5'e 6-7 olur; 8 o sırada o seriye işlenemez. Üçüncü taş ya başka bir pere, ya sonraki sırada işlenir, ya da taşlar ayrı per olarak dizilir (6-7-8 kendi başına seri). |
| K2 ✅ | **İki uç ayrı sayılır** | Sınır uç başınadır: aynı sırada 3-4-5'in soluna 1 taş (2), sağına 2 taş (6-7) işlenebilir. Aynı sırada bir seriye en çok 2 + 2 = 4 taş. (Kullanıcının örneğindeki "1 6 7", "sola 1, sağa 2 taş" olarak yorumlandı: istişare chatinin yorumu.) |
| K3 ✅ | **Toplam sınır yok** | Başka perlere işleme serbest; bir sırada işlenen toplam taş sayısına sınır konmadı. |
| K4 ✅ | **İşlek cezası aynen** | Sınır yüzünden o sırada işlenemeyen taş (örnekte 8) yine işlektir: yere atılırsa +50 yazılır. Oyuncu taşı elinde tutar, sonraki sırada işler. Son taş olarak ortaya vurulursa ceza yok (§25). §21'deki "o sırada işlek sayılmaz" ayrıcalığı buraya **uygulanmaz**. |
| K5 📐 | **Kapsam ayrıntıları** (istişare chatinin önerisi) | Okey de taş sayılır. Sınır kendi perine ve başkasının perine aynı uygulanır; o sırada dizilen seri için de geçerlidir (§21 ile birlikte). Okey alma (`swapJoker`) bir uca taş eklemek değildir, sayılmaz. Küt'e zaten en çok 1 taş işlenebildiği için küt etkilenmez. İşlemenin olduğu bütün ellerde geçerli (Çift Eli dahil); Elden Bitme'de işleme zaten yok. |
| K6 ✅ | **Herkes uyar** | Sunucu (çekirdek) kuralı zorlar; botlar ve "Öner" bu sınıra uygun oynar/önerir. Engellenen hamlede açık bir hata metni: ör. "Bu serinin bu ucuna bu sırada 2 taş işledin. Üçüncüyü başka pere ya da sonraki sıranda işle, ya da ayrı per diz." |

### Uygulama

- Çekirdek (`packages/core`): sıra başına, per ve uç bazında işlenen taş sayısı durumda tutulur (kalıcı oda kaydına da girer; sıra başında sıfırlanır). Sunucu değişir: worker dağıtımı gerekir.
- İstemci: hata metni; öğretici ve kural/yardım metinlerinde bu sınırla çelişen yer varsa düzeltilir (bugünkü öğretici adımları en çok 2 taş işletiyor; yine de kontrol edilir). Kural özetine bir satır eklenir.
- Kabul: birim testler (aynı uca 3. taş reddedilir; iki uca 2+2 kabul; başka pere serbest; sonraki sırada serbest; okey sayılır; `swapJoker` sayılmaz; 8'i atınca işlek cezası; son taş cezasız; bot ve Öner sınırı aşmaz; kayıttan geri yüklenen odada sayaç korunur). core + server testleri, dört tsc temiz.
- Yayın: yalnız kullanıcının "şimdi yayınla" sözüyle.
- **Durum (2026-12-06, görev chati):** uygulandı, yayınlanmadı. Çekirdek: `GameState.addsThisTurn` ("perId:start/end" sayacı, `enterAction`'da sıfırlanır, oda kaydına girer; eski kayıtta yoksa 0), `LAYOFF_END_LIMIT = 2`, `layOffSpot` / `Game.addSpot` ("şimdi işlenebilir mi, hangi uca"; §21 ve §31), `isIslek` değişmedi (engellenen 8 işlek, atılırsa +50). Uç seçilmeden işlenen okey dolu uçtan boş uca kayar; uç açıkça seçildiyse reddedilir. Botlar `addSpot` ile işler; `canFinishThisTurn` uç sayacını da sayıyor. Öner yalnız elden per önerdiği için değişmedi. Öğretici en çok 2 taş işletiyor (kırmızı 4 + 5), değişiklik yok; yalnız sıra sıfırlamasına sayaç eklendi. Kural sekmesine bir satır. İstemci: ipucu parlaması `addSpot` kullanıyor; toplu işlemede 3. taş reddedilince hata metni ekranda kalıyor. Testler: `layoff-limit.test.ts` 19 test; core 196/196, server 8/8, dört tsc temiz. Canlıda etkisi için worker dağıtımı gerekir.
- **Gerçek dokunuşla (812×375, istişare notu 2):**
  - Toplu: kırmızı 6-7-8 seçilip Bot 1'in kırmızı 3-4-5'ine dokunuldu → 6 ve 7 işlendi, 8 reddedildi. Hata metni ekranda kaldı, 8 elde seçili.
  - Tek tek: mavi 8 ve 9 Bot 2'nin 5-6-7'sine işlendi, 10 reddedildi, aynı metin.
  - Görüntüler: `docs/ui-cila/iki-tas/812-toplu-6-7-8-red.jpg`, `812-tek-tek-8-9-10-red.jpg`.

## 32. İstişare: uzun seri masadan taşmasın (2026-12-06)

Kullanıcının sözü, aynen (ekran görüntüsüyle: sol oyuncunun kırmızı 1–10 serisi koltuk kartının üstüne taşıyor): "sol tarafa zamanla 10'lu per yapılmış ve taşma var, bu durumu çözelim, kötü gözüküyor, masadan taşma olmayacak, fakat alt alta yapmak kafa karıştırabilir buna bir çözüm üret"

Kök sebep (`TableScene.layoutZone`): satır kurulurken tek bir perin alan genişliğini aşıp aşmadığına bakılmıyor; ölçek yalnız satır sayısı yüksekliğe sığıyor mu diye seçiliyor. Yan alanlar (`MELD_ZONES[1]`, `[3]`) 314 px geniş (kullanılabilir 302). 10 taşlık seri 0,40 ölçekte 384 px ediyor, ortalandığı için iki yana 41'er px taşıyor. Üst ve alt alanlar 744 px geniş; 13 taş 0,40'ta (499 px) sığıyor.

| No | Konu | Karar |
|---|---|---|
| T1 ✅ | **Masadan taşma yok** | Hiçbir per masa kenarının, koltuk kartının, destenin, atma yuvalarının ya da başka oyuncunun perlerinin üstüne binmez. Bu, seri 13 taşa çıksa da dört koltukta geçerli kesin bir sınırdır. |
| T2 ✅ | **Seri bölünmez** | Tek bir seri iki satıra bölünmez (alt alta yok); her per tek satırda, bütün olarak okunur. |
| T3 📐 | **Yan alan desteye doğru genişler** | Sol ve sağ oyuncunun per alanı, bir per sığmadığında içe doğru (desteye) genişler: sol alan x 158→~552, sağ alan ~728→1122 (deste halkasına ~20 px pay). Üst ve alt alanlarla dikey çakışma yok (yan alanlar y 178–370). |
| T4 📐 | **Dış kenara yaslama** | Yan oyuncuların satırları ortalanmaz, kendi kenarına yaslanır (sol oyuncu sola, sağ oyuncu sağa). Uzun seri böylece koltuğa doğru değil desteye doğru uzar; kısa perler de aynı hizadan başlar. |
| T5 📐 | **Yine sığmazsa birlikte küçülür** | Genişlemiş alana da sığmayan durumda o oyuncunun bütün perleri aynı ölçekte küçülür (tek ölçek; karışık boy yok). Hesap: 10–11 taş 0,36 · 12 taş 0,32 · 13 taş 0,28 (bugün 0,40). Genişlik denetimi dört alanın hepsinde yapılır. |
| T6 📐 | **Hazırlık şeridi açıkken** | Kendi perlerin yukarı sıkışınca (`MELD_ZONE_UP`, x 476–804, y 336–384) genişleyen yan alanla çakışmamalı: çakışan satırda yan alan genişlemez, gerekirse küçülür. |
| T7 ✅ | **Korunanlar** | Per sırası, Çift Eli'nde çiftlerle perlerin ayrımı (`breakAt`), işleme için dokunma/sürükleme hedefleri (çerçeveler taşlarla birlikte taşınır), okey alma, vurgu ve animasyonlar. Yerleşim değişince taşlar yeni yerine kayar (azaltılmış animasyonda doğrudan). |

Kabul: gerçek ekran görüntüleri 812×375 ve 1280×720, `docs/ui-cila/uzun-seri/`: öncesi (kullanıcının durumu) ve sonrası; sol, sağ, üst, alt koltukta 10 ve 13 taşlık seri; yanında 3–4 per daha varken; hazırlık şeridi açıkken; Çift Eli. Yalnız istemci; ayrı commit.

**Durum (2026-12-06, görev chati):** uygulandı, yayınlanmadı. `layoutZone` her ölçekte önce kendi alanı, sonra genişleyen alanı dener; en uzun per alana sığmıyorsa o ölçek atlanır (per bölünmez). Yan alanlar desteye doğru genişler (sol x1 552, sağ x0 728; şerit açıkken `MELD_ZONE_UP` üstünde kalır), satırlar kendi kenarına yaslanır (sol sola, sağ sağa, üst/alt ortada). Ölçülen: önce sol 10'lu Bot 3 kartına, sağ 13'lü Bot 1 kartına biniyordu; sonra dört koltukta 10 ve 13 taşlık seri, yanında 3–4 per, şerit açık ve çok çiftli masa masada kalıyor. Not: 812×375'te üstte 13'lü seri + 3 per tek satırda en küçük ölçeğe iniyor (okunur ama küçük). Görüntüler `docs/ui-cila/uzun-seri/` (once-*, sonra-*).

## 33. İstişare: seçim boş yere dokununca bırakılır (2026-12-06)

Kullanıcının sözü, aynen: "seçilen taşlar başka bir yere dokunduktan sonra seçili olmayı bıraksın, tek tek seçme ve toplu seçme için geçerli olsun"

| No | Konu | Karar |
|---|---|---|
| S1 ✅ | **Boş yere dokununca seçim bırakılır** | Istakada seçili taş(lar) varken seçimi kullanmayan bir yere dokunulursa seçim tümüyle bırakılır. Tek tek seçilen taşlar ve basılı tutup toplu seçilen per (§26 F) için aynı. |
| S2 📐 | **"Boş yer" nedir** | Masa çuhası, ıstaka tahtasının taş olmayan kenarları, rakip koltuk kartları ve ekranın diğer boş alanları. Dokunuş bir iş yapmıyorsa seçimi bırakır. |
| S3 📐 | **Seçimi kullanan yerler aynen çalışır** | Yerdeki per (işle), atma yeri (at), hazırlık şeridi ve per alanı (diz), başka bir ıstaka taşı (seçime ekle/çıkar), ıstakadaki boş yuva (bugünkü davranışı neyse o), Per Ekle · Yere Koy · Geri Al · Taş At · Öner · Istaka butonları. Bunlar seçimi bırakmaz; iş bitince seçim bugünkü gibi temizlenir. |
| S4 📐 | **Kendi işi olan düğmeler seçime dokunmaz** | Deste, yan taş, puan, menü, kural kartı kendi işini yapar; seçim olduğu gibi kalır. |
| S5 📐 | **Sürükleme ve çift dokunuş** | Sürükleme başlatmak ve çift dokunuşla yan çevirme bugünkü gibi. Sürükleme boşa bırakılırsa taş yerine döner; seçim bırakılmaz (dokunuş değil). |
| S6 📐 | **Öğretici** | Öğreticide de geçerli. Adım belirli bir seçim bekliyorsa kurtarma ipucu (§26 A5) oyuncuyu yeniden yönlendirir; bilgi adımlarındaki davranış (§26 düzeltmesi) bozulmaz. |

Kabul: gerçek dokunuşla 812×375 ve 1280×720: tek taş seç → çuhaya dokun → bırakıldı; toplu seç → koltuk kartına dokun → bırakıldı; seç → pere dokun → işlendi; seç → Taş At → atıldı; seç → desteye dokun → seçim durur. Yalnız istemci; ayrı commit.

**Durum (2026-12-06, görev chati):** uygulandı, yayınlanmadı. `onTablePointer`: seçim varken etkileşimsiz bir yere (çuha, kendi per alanı, boş ıstaka yeri, şerit boşluğu) dokunmak seçimi bırakır; sıra sende olmasa da. Pere dokunmak eskisi gibi işler. Koltuk kartı: seçim varken dokunuş yalnız seçimi bırakır, seçim yokken oyuncu kartını açar. Deste, atma yuvaları, düğmeler, kural kartı ve taşlar etkileşimli olduğu için seçim orada durur; sürükleme ve çift dokunuş değişmedi; öğreticinin bilgi adımında boş dokunuş yine "Devam". Gerçek tıklamayla 812×375'te beş senaryo (tek taş → çuha: bırakıldı; 3 taş → Bot 3 kartı: bırakıldı, oyuncu kartı açılmadı; siyah 3 → küt 3: işlendi; seç → deste: seçim durdu; seç → Taş At: atıldı), 1280×720'de tek ve toplu seçim + çuha/koltuk kartı ve seçimsiz koltuk kartı → oyuncu kartı açıldı.
- **Öğretici (istişare notu 2):** kısa öğretici 1280×720'de baştan sona gerçek dokunuşla geçildi. Seçimli adımlarda (yan çevir, kuralı aç, taş at, per diz, işle, okeyi al, okeyle diz, bitir) önce seçip çuhaya dokunuldu; seçim bırakıldı, adım bozulmadı, yeniden seçilince adım tamamlandı. Bilgi adımlarında boş dokunuş yine "Devam". Bir kez, işlenen per kaydığı için dokunuşum perin dışına düştü ve seçim bırakıldı; §33'ün beklenen davranışı.

## 34. İstişare: oynanabilir dağıtma, ıstakaların devrilmesi, karıştırma (2026-12-06)

Kullanıcının sözü, aynen:

"oyunda dağıtma sekansı oynanabilir olacak bu oynanabilirlik zor değil basit ve hızlı bir şekilde olacak. Taşlar üst üste 5'li bir şekilde yan yana dizilir, dağıtacak oyuncu clicker mekaniği ile tıklaya tıklaya dağıtmış olacak, dağıtan kişinin sağındaki oyuncuya yani başlayacak oyuncuya fazlalık taş verilecek ve gösterilecek, 5 saniye içinde oyuncu taşlara dokunmazsa otomatik dizilecek, bu seçenek ayarlardan kapatılabilir kişisel bir ayar olsun, sırası ona gelen kişi bu ayarı kapatmışsa taşlar her zaman otomatik dizilir,

oyun sonlarında istekalar devrilecek ve taşlar ortaya dökülecek, aralarında ters olan düz olan da olacak, burası gerçekçi olsun, diğer el için vakit geldiğinde taşlar otomatik ters dönecek ve karıştırılacak, karıştırma takip edilemez olabildiğince hızlıdır, burada taş takip etmek felan yok. Taşlar dağıtılacak konuma konulur ve taşlar dağıtılır."

İşaretler: ✅ kullanıcının kararı · 📐 istişare chatinin önerisi (kullanıcı itiraz ederse değişir) · ❓ kullanıcıya soruldu.

Temel ilke: bu sekansların hepsi **görseldir**. Eller ve deste sunucuda (çekirdekte) bugünkü gibi belirlenir; dağıtma oyunu kimin hangi taşı alacağını değiştirmez. Oyuncunun dokunuşu yalnız animasyonun temposunu sürer.

### A. El sonu: ıstakalar devrilir

| No | Konu | Karar |
|---|---|---|
| A1 ✅ | **Devrilme ve dökülme** | El bitince dört ıstaka devrilir, eldeki taşlar masanın ortasına dökülür. Taşların bir kısmı yüzü açık, bir kısmı ters düşer; dağınık ve gerçekçi görünür (rastgele açı, hafif üst üste binme). |
| A2 📐 | **El sonu ekranıyla sıra** | Sıra: bitiş hamlesi → ıstakalar devrilir (≈1 sn) → el sonu puan penceresi. Pencere ve "Istakayı gör" (el sonu dizilimi) aynen çalışır; dökülen taşlar pencerenin arkasında masada kalır. Yerdeki perler de ortadaki yığına katılır (pencere kapanırken ya da karıştırma başlarken). |
| A3 📐 | **Bilgi sızmaz** | Dökülen taşlardan yüzü açık olanlar gerçek taşlardır; el zaten bitmiş ve eller el sonu ekranında açıklandığı için gizli bilgi yoktur. Online'da rakip elleri el sonunda zaten geliyor; gelmeyen bir durum varsa o taşlar ters düşer. |

### B. Yeni el: ters dönme, karıştırma, dizme

| No | Konu | Karar |
|---|---|---|
| B1 ✅ | **Otomatik ters dönme** | Sonraki elin vakti gelince ortadaki bütün taşlar kendiliğinden ters döner. |
| B2 ✅ | **Hızlı karıştırma** | Taşlar ortada karıştırılır: olabildiğince hızlı, takip edilemez. Taş takibi diye bir oyun yok; karıştırma yalnız his verir. |
| B3 ✅ | **Dağıtma konumu** | Karışan taşlar 5'li üst üste yığınlar hâlinde yan yana dizilir (dağıtılacak konum). |
| B4 📐 | **İlk el** | Oyunun ilk elinde dökülme yok; taşlar ters yığın olarak gelir, kısa karıştırma ve dizme aynen oynar. |
| B5 📐 | **Süre bütçesi** | Ters dönme + karıştırma + dizme toplam ≈2–2,5 sn. "Animasyon: az" ayarında bu bölüm tek kısa geçişe iner (≈0,4 sn). |

### C. Oynanabilir dağıtma

| No | Konu | Karar |
|---|---|---|
| C1 ✅ | **Dağıtan kim** | Başlayacak oyuncunun solundaki (sıra yönünde bir önceki) oyuncu dağıtır; yani dağıtanın sağındaki oyuncu başlar ve fazlalık taşı o alır. |
| C2 ✅ | **Dokunarak dağıtma** | Dağıtan oyuncu yığınlara dokuna dokuna dağıtır (clicker). Basit ve hızlıdır; zorluk, isabet ya da ceza yok. |
| C3 📐 | **Bir dokunuş = bir yığın** | Her dokunuş sıradaki yığını sıradaki oyuncuya yollar: gerçek okeydeki gibi 5 + 5 + 4 (üç tur × dört oyuncu = 12 dokunuş). Ekranın/masanın herhangi bir yerine dokunmak yeter (yığını nişanlamak gerekmez); hızlı art arda dokunuş kuyruğa girer. |
| C4 ✅ | **Fazlalık taş** | Dağıtma bitince fazlalık (15.) taş başlayacak oyuncuya verilir ve herkese gösterilir (bugünkü `extraTile` gösterimi). |
| C5 ✅ | **5 saniye kuralı** | Dağıtan oyuncu 5 sn içinde dokunmazsa taşlar kendiliğinden dağıtılır. |
| C6 📐 | **5 sn'nin ayrıntısı** | Sayaç dağıtma konumu hazır olunca başlar ve her dokunuşta yenilenmez: ilk dokunuş 5 sn içinde gelmezse otomatik; başladıktan sonra 2 sn dokunulmazsa kalan otomatik tamamlanır. Dağıtmanın tamamı için üst sınır ≈10 sn. |
| C7 ✅ | **Kişisel ayar** | Ayarlarda kapatılabilir: "Taşları ben dağıtayım" (varsayılan açık). Sırası gelen oyuncu ayarı kapatmışsa taşlar her zaman otomatik dağıtılır. |
| C8 📐 | **Otomatik dağıtma** | Bot dağıtıyorsa, ayar kapalıysa ya da süre dolduysa aynı sekans kendiliğinden ve hızlı oynar (≈1,5 sn). "Animasyon: az" ayarında dağıtma tek kısa geçiştir ve oynanabilir kısım kapalı sayılır. |
| C9 📐 | **Dağıtılan taşlar** | Yığınlar oyunculara ters gider; kendi taşların ıstakana vardığında açılır ve bugünkü gibi dizilir. Kalan yığınlar ortadaki desteye toplanır, deste sayısı görünür. |
| C10 ✅ | **Online'da canlı görünüm** | Diğer oyuncular dağıtanın dokunuşlarını canlı görür: her dokunuş sunucudan herkese iletilir, yığın o anda uçar. (Soru: "Online'da diğer oyuncular dağıtanın dokunuşlarını canlı görsün mü?" Kullanıcının cevabı, aynen: "Evet, canlı görsün".) |
| C11 📐 | **Sunucu ve süre** | El başı beklemesi dağıtma süresini kapsar: sıra süresi (45 sn) dağıtma bitince başlar. Dağıtma ilerlemesi kalıcı oda kaydına yazılmaz (yazma kotası harcanmaz); sunucu yeniden başlarsa dağıtma atlanır, el doğrudan başlar. Eski istemci yeni alanları yok sayar ve bugünkü gibi başlar. |
| C12 📐 | **Öğretici ve izleyici** | Öğreticide dağıtma otomatik ve kısa (ya da hiç yok); izleyici (test oyuncusu) sekansı izler, dokunamaz. |

### D. Korunanlar ve sınırlar

- El sonu puan penceresi, "Istakayı gör", ×2/×4 damgası, rozet şeritleri, el başı kural duyurusu ve sıra halkası aynen kalır; yeni sekanslar bunların önüne/arkasına oturur, hiçbirini kaldırmaz.
- Performans: 106 taş hareket eder; telefonda akıcı kalmalı (hedef 60 kare/sn, en az 45). Gerekirse yığınlar tek nesne olarak taşınır, dökülmede taş sayısı görsel olarak sınırlanır.
- Ses ve titreşim: devrilme, karıştırma, her dağıtma dokunuşu için kısa ses + hafif titreşim (mevcut `sfx`/`HAPTIC` diliyle).

### Uygulama sırası

| Adım | İçerik | Not |
|---|---|---|
| 0 | **Tasarım yaklaşımı** (kod yok): zaman çizelgesi (her sekansın süresi), yığınların masadaki yeri (812×375 ve 1280×720 ölçüsü), dağıtma sırasında ekranda ne durur, ayar metni, sunucu mesajları taslağı. İstişare chatine rapor; kullanıcı onayından sonra kodlanır. | GORSEL.md'ye yazılır |
| 1 | El sonu devrilme + yeni el ters dönme/karıştırma/dizme + otomatik dağıtma (yalnız istemci, görsel) | Ayrı commit |
| 2 | Oynanabilir dağıtma: botlu oyunda (yerel) + kişisel ayar | Ayrı commit |
| 3 | Online: dağıtma aşaması, süre, (C10'a göre) dokunuşların iletilmesi | Sunucu değişir |

Sıra: §29 karar 5, §31, §32, Paket 4, §33, §30 ve Paket 3 telefon ekinden **sonra**. Yayın yalnız kullanıcının "şimdi yayınla" sözüyle.

**Durum Adım 0 (2026-12-06, görev chati; kod yok, onay bekleniyor):**
- Yaklaşım GORSEL.md "Dağıtma, dökülme, karıştırma" bölümünde: zaman çizelgesi, yerleşim ölçüleri, dağıtma sırasında ekran, ayar metni, sunucu mesajları taslağı.
- Durağan taslaklar `docs/ui-cila/dagitma/taslak-*`.
- Açık noktalar:
  - Dağıtma yönünün onayı.
  - Üçüncü turda (5 + 5 + 4) 5'li yığından artan 4 tek taşın ne olacağı.

## 35. Not: arkadaş ekleme ve oyun içinde emoji gelecek (2026-12-06)

Kullanıcının sözü, aynen: "not olarak arkadaş ekleme, oyun içinde emoji atma gibi özellikler de gelecek bunlar mevcut olarak kayıtta değilse kaydet"

- İkisi de kayıtta vardı: **§20 K1** (Arkadaşlar: istek → onay, çevrimiçi durumu, odaya davet) ve **§20 K3** (masada avatara dokununca hazır ifadeler, emoji ve hediye; 10 sn'de bir sınırı). §26'daki 101 Okey Plus tablosunda ikisi de "Faz 4c ile" diye geçiyor.
- Bu notla kullanıcı ikisinin de yapılacağını teyit etti. §20'deki ayrıntılar hâlâ 📐 (tasarım önerisi); sırası gelince ayrı bir istişareyle kesinleşir. Şu an iş atanmadı.

## 36. İstişare: güncelleme bildirimi ve yükleme ekranı (2026-12-06)

Kullanıcının sözü, aynen: "yeni güncelleme mevcutken aktif oyunculara elleri bitince veya ana ekrandalarken bildirim gelsin oyunu yeniden başlatma olacak, oyun tekrar yüklenip güncellenecek, bu sekans için yükleme ekranımız yok, yükleme ekranı yapalım"

Bugünkü durum: istemcide sürüm denetimi yok (§29: "sürüm el sıkışması yok, açık sekme eski istemciyle yeni sunucuya bağlanır"). Menüdeki sürüm yazısı elle yazılmış sabit ("v0.5 · deneme sürümü"). Yükleme ekranı yok: `main.ts` yazı tipleri yüklenene kadar (en çok 2,5 sn) ekran boş koyu renk kalıyor; `index.html` yalnız boş `#app` ve "telefonu yan çevir" katmanını içeriyor.

İşaretler: ✅ kullanıcının kararı · 📐 istişare chatinin önerisi (kullanıcı itiraz ederse değişir).

### A. Yeni sürümü fark etme

| No | Konu | Karar |
|---|---|---|
| A1 📐 | **Sürüm kimliği** | Her derlemeye kimlik gömülür (commit kısa kimliği + derleme zamanı). Menüdeki sürüm yazısı bundan üretilir (ör. "v0.5 · 7a67a9c"). |
| A2 📐 | **Denetim** | Derlemede site köküne küçük bir `version.json` yazılır. İstemci onu önbelleksiz çeker: açılışta, ana menüye her dönüşte, el sonunda, sekme yeniden öne gelince ve en çok 5 dakikada bir. Kimlik farklıysa "güncelleme var" durumu açılır. Bağlantı yoksa sessizce geçer. |
| A3 📐 | **Sunucu ipucu (isteğe bağlı, sonra)** | Sunucu kendi sürümünü bağlantı mesajında yollarsa istemci beklemeden `version.json`'a bakar. İlk sürümde şart değil; A2 yeterli. |
| A4 📐 | **Mobil uygulama** | Capacitor uygulamasında web dosyaları uygulamanın içine gömülü; siteyi güncellemek uygulamayı güncellemez. Uygulamada bu bildirim gösterilmez; mağaza yayını başlayınca "mağazadan güncelle" akışı ayrı istişareyle kararlaştırılır. Yükleme ekranı (C) uygulamada da geçerli. |

### B. Bildirim ve yeniden başlatma

| No | Konu | Karar |
|---|---|---|
| B1 ✅ | **Ne zaman** | Güncelleme varken bildirim yalnız **el bitince** ya da **ana ekrandayken** gelir. El oynanırken gösterilmez, oyunu bölmez. |
| B2 ✅ | **Ne yapar** | Bildirimden oyun yeniden başlatılır: oyun baştan yüklenir ve güncel sürüm açılır. |
| B3 📐 | **Biçim** | Ana menüde üstte kalıcı bir kart: "Yeni sürüm hazır" + **Güncelle** düğmesi. El sonu penceresinde aynı satır pencerenin altında. "Sonra" ile kapatılabilir; bir sonraki uygun anda (sonraki el sonu, menüye dönüş) yeniden görünür. Mevcut dil: `Button`, tokens, rozet/toast şeritleriyle çakışmaz. |
| B4 📐 | **Masadayken güncelleme** | El sonunda **Güncelle**'ye basan oyuncu yeniden yüklemeden sonra aynı odaya ve koltuğa kendiliğinden döner (kayıtlı oturum + kalıcı oda, §29). Botlu oyunda kayıtlı oyun kaldığı elden sürer. Metin bunu söyler: "Birkaç saniye sürer, masana geri dönersin." O arada sıra ona gelirse bugünkü kopma davranışı geçerli. |
| B5 📐 | **Yeni oyuna eski sürümle girilmez** | Güncelleme varken ana menüden yeni bir oyun, oda ya da maç araması başlatılırsa önce güncelleme yapılır (kendiliğinden yeniden yükleme), sonra oyuncu menüye döner. Böylece yeni oyunlar hep güncel sürümle başlar. Süren oyun zorla kesilmez. |
| B6 📐 | **Güncellendi bilgisi** | Güncellemeden sonra menüde kısa bir bildirim: "Güncellendi ✓". |

### C. Yükleme ekranı

| No | Konu | Karar |
|---|---|---|
| C1 ✅ | **Yükleme ekranı yapılır** | Açılışta ve güncelleme sonrası yeniden yüklemede boş ekran yerine yükleme ekranı görünür. |
| C2 📐 | **Anında görünür** | Ekran `index.html` içinde HTML/CSS olarak durur; betik inmeden önce görünür. Oyun hazır olunca (yazı tipleri + dokular + ilk sahne) yumuşak geçişle kaybolur. Çok hızlı açılışta yanıp sönmemesi için en az ≈300 ms görünür. |
| C3 📐 | **İçerik** | Oyunun adı/logosu, taş motifi, ilerleme çubuğu ve durum yazısı: normal açılışta "Yükleniyor…", güncellemeden gelindiyse "Güncelleniyor…". İlerleme gerçek adımlara bağlı (betik → yazı tipleri → dokular → menü); sahte dolan çubuk yok. Azaltılmış animasyonda motif sabit. |
| C4 📐 | **Takılırsa** | 10 sn içinde açılmazsa: "Bağlantını kontrol et" + **Yeniden dene** düğmesi. |
| C5 📐 | **Tasarım dili** | Koyu çuha zemini (#0a2a2e), altın yıldız/taş, Nunito (yüklenene kadar sistem yazı tipi). Güvenli alanlar (çentik, alt çubuk) ve "telefonu yan çevir" katmanı aynen çalışır. |

### D. Teknik notlar (görev chati doğrular)

- GitHub Pages `index.html`'i kısa süre önbellekte tutabilir: yeniden yükleme gerçekten yeni sürümü getirmeli (ör. adrese sürüm kimliği eklenerek). Yeniden yüklemeden sonra kimlik hâlâ eskiyse bildirim döngüye girmez; bir süre susar.
- `version.json` önbelleksiz çekilir; hata durumunda oyun aynen çalışır.
- Yeniden yüklemeden önce kaydedilmesi gerekenler (kayıtlı oyun, oturum, ıstaka dizilimi) yazılmış olmalı.
- Bu özelliğin canlıya çıktığı sürümden **önceki** açık sekmeler bildirimi alamaz (kodları yok); ilk etki bir sonraki güncellemede görülür.

### Uygulama

- Önce kısa tasarım yaklaşımı (GORSEL.md): yükleme ekranı ve iki bildirim yerinin 812×375 ve 1280×720 görüntüsü; sonra kod. Yalnız istemci + derleme betiği; sunucu değişmez (A3 hariç, o sonra).
- Kabul: gerçek tarayıcıda uçtan uca: eski derleme açıkken yeni derleme yayınlanır (yerelde iki derlemeyle benzetim) → menüde bildirim → Güncelle → yükleme ekranı → yeni sürüm; aynı akış el sonunda botlu oyunda ve online odada (aynı koltuğa dönüş); "Sonra"; B5; bağlantı yokken; yavaş ağda yükleme ekranı; 10 sn takılma. Görüntüler `docs/ui-cila/guncelleme/`.
- Yayın: yalnız kullanıcının sözüyle.

**Durum (2026-12-06, görev chati):** yayında 6a012cc (99b3525, 9bde877, aed683b). Canlıda `version.json` `6a012cc-mxbxykh8`, menüde "v0.5 · 6a012cc"; yükleme ekranı yayınlanan `index.html`'de. Bildirim akışının ilk gerçek sınaması bir sonraki yayında olacak: bu sürümden önce açık sekmelerin bildirim kodu yok. Ayrıntı §29 "Toplu yayın".

İki açık soruya istişare kararı (📐, kullanıcı kararı değil):
1. Sonuçlar ekranında (oyun sonu) güncelleme satırı **çıkmaz**. Bugünkü hâl kalır: kürsü ve ödül düğmelerine dokunulmaz, oyuncu menüye dönünce kartı görür.
2. El sonu satırında × olmaz, satır yalnız "Güncelle" ile kalır. Kodda zaten böyleydi; raporda geçen 44 px altı × menü kartındakiydi.
3. Menü kartı (istişare 📐): görünen düğmenin bir kısmına dokununca ters iş ("Sonra") olması kabul edilmez; görünen alan = dokunma alanı. Uygulama:
   - Güncelle görünür olarak sola alındı ve 128'den 116 dünya px'e daraldı. Artık 808–924 arasında, yazıyla arası 10 px.
   - Dokunma alanı görünen eniyle aynı (yükseklik 88). Solundaki kart gövdesi de Güncelle.
   - × alanı 928–1012 arasında, 84×96 dünya px (812×375'te ≈44 CSS px). Güncelle'nin görünen hiçbir pikseline binmiyor, video düğmesine (1012'den başlıyor) taşmıyor.
   - Kartın yeri, video düğmesi ve × simgesi yerinde.
   - Hit-test 812×375'te yapıldı: 805 kart gövdesi, 810–922 Güncelle, 926 boş, 930–1011 ×, 1013 video. Gerçek tıklamayla 1280×720'de ×'in sol kenarına dokununca kart kapandı.
   - Görüntüler: `docs/ui-cila/guncelleme/sonra-812-menu-karti.jpg`, `sonra-1280-menu-karti.jpg` (yenilendi).

## 37. İstişare: taş görünümü nerede görünür; ıstaka görünümü ve kişiselleştirmeler (2026-12-06)

Kullanıcının sözü, aynen: "isteka görünümü gelecek ve isteka herkes tarafından görünebilir, kişiselleştirmeler güncellenecek arttırılacak. Bir tester tarafından taş görünümünü aldığını fakat oyun içinde sadece sahip olduğu taşların o renk olduğunu belirtti ki ben de bu testi yaptım, sadece kendi istekasında mı öyle görünmeli yoksa kişisel ekranında bütün taşlar mı öyle görününüyor olmalı?"

Sorulan soru: "Satın alınan taş görünümü oyunda nerede görünsün?" Kullanıcının cevabı, aynen: "Kendi ekranında bütün taşlar (Recommended)".

İşaretler: ✅ kullanıcının kararı · 🔧 hata · 📐 istişare chatinin önerisi · 📝 ileride yapılacak, şimdi iş yok.

### A. Taş görünümü (taş teması)

| No | Konu | Karar |
|---|---|---|
| A1 ✅ | **Kendi ekranında bütün taşlar** | Oyuncunun seçtiği taş görünümü kendi ekranındaki **bütün** taşlarda geçerlidir: ıstaka, yerdeki perler (kendi ve başkalarının), atılan taşlar, fazlalık taşı, yan taş, hazırlık şeridi, sürüklenen taş, el sonu ve "Istakayı gör" pencereleri, öğretici, izleyici ekranı. Başka oyuncular bunu görmez; herkes masayı kendi görünümüyle görür. Gerekçe: görünüm sayı renklerini de değiştiriyor; aynı masada iki renk düzeni karışırsa taşlar zor okunur. |
| A2 🔧 | **Bugün yalnız kendi taşlarında görünüyor** | Test oyuncusu ve kullanıcı aynı şeyi gördü: satın alınan görünüm oyunda yalnız oyuncunun kendi taşlarında çıkıyor. Kodda (`textures.ts` `createTextures`) görünüm bütün `tile-*` dokularına tek yerden uygulanıyor gibi; yani beklenen zaten A1. Görev chati gerçek ekranda yeniden üretir, hangi taşların klasik kaldığını ve kök sebebi bulur (ör. ayrı doku/anlık görüntü kullanan bir çizim yolu, doku yenilenmeden kalan sahne, online ile botlu oyun farkı), düzeltir. |
| A3 📐 | **Taş arkası** | Taş arkası deseni de aynı kurala uyar: kendi ekranında desteyi ve kapalı taşları kendi seçtiğin desenle görürsün. |

### B. Istaka görünümü ve kişiselleştirmeler (ileride)

| No | Konu | Karar |
|---|---|---|
| B1 📝 | **Istaka görünümü gelecek** | Istaka için satın alınabilir görünümler eklenecek (§10'daki kozmetik listesinde ıstaka zaten var). |
| B2 ✅ | **Istakayı herkes görür** | Taş görünümünün tersine, ıstaka görünümü herkese görünür: gösteriş kozmetiğidir. |
| B3 📐 | **Nerede görünür** | Başkalarının ıstakası oyun sırasında ekranda durmadığı için görünür yerler: el sonundaki "Istakayı gör", izleyici görünümü, profil kartı, §34'teki el sonu devrilme sekansı (devrilen ıstakalar kendi görünümüyle), koltuk kartında küçük bir ıstaka simgesi. Kesin liste ıstaka görünümü istişaresinde belirlenir. |
| B4 📝 | **Kişiselleştirmeler artırılacak** | Mevcut kozmetikler (taş görünümü, masa çuhası, taş arkası, avatar çerçevesi) güncellenecek ve çeşitleri artırılacak. Kapsam ve fiyatlar ayrı istişareyle. |
| B5 📐 | **Genel kural** | Okunurluğu etkileyen kozmetik (taş yüzü, çuha rengi) kişinin kendi ekranında kalır; kimlik/gösteriş kozmetiği (ıstaka, çerçeve, avatar, hediye, ifade) herkese görünür. Yeni kozmetikler bu ayrıma göre sınıflanır. |

### Uygulama

- Şimdi yalnız A2 (hata araştırma + düzeltme) ve A1'in kabulü: iki farklı taş görünümüyle, botlu ve online oyunda, 812×375 ve 1280×720 görüntüleri (`docs/ui-cila/tas-gorunumu/`): ıstaka, kendi perlerin, rakip perleri, atılan taşlar, el sonu, "Istakayı gör", izleyici. Hepsi seçili görünümde olmalı. Yalnız istemci; ayrı commit.
- B bölümü için şimdi iş yok.

**Durum A2 (2026-12-06, görev chati):** kod tarafında görünüm zaten bütün taşlara uygulanıyordu. Gece, Gül, Lale ve Saray; botlu ve online oyunda ıstaka, perler, atılan taşlar, yan taş kartı, fazlalık, el sonu ve "Istakayı gör"de çıktı. Kök sebep görsel: Lale, Saray, Türk Kahvesi, Çini, Mermer ve Buz'un yüz rengi klasikle neredeyse aynıydı, kimliği ince köşe desenleri taşıyordu. Per ve atılan taş boyunda (0,28–0,36 ölçek, telefonda ≈20 CSS px) desen ≈2 px'e iniyor ve görünmüyor; fark yalnız büyük ıstaka taşlarında seçiliyordu. Düzeltme (`textures.ts` `TILE_STYLES`): bu altı temaya küçük boyda da seçilen yüz tonu ve kenar (gövde + çizgi) rengi verildi. Desenler aynen duruyor, biraz koyulaştı. Lale tereyağı yüz ve kırmızı kenar, Saray lacivert kenar ve altın çerçeve, Türk Kahvesi sütlü kahve yüz, Çini koyu mavi kenar, Mermer gri kenar ve belirgin damar, Buz buz mavisi yüz. Klasik, Gece, Altın, Gül, Zümrüt ve Yakut değişmedi. Mağaza önizlemeleri aynı değerlerden çizildiği için onlar da değişti. Taş arkası (A3) zaten tek doku: deste, kapalı taşlar ve koltuk simgeleri seçilen desenle çiziliyor. Görüntüler `docs/ui-cila/tas-gorunumu/`: `karsilastirma-*` (bugün/öneri, gerçek oyun ölçekleri), `once-*`, `sonra-*`. Gerçek ekranda denenmeyen: izleyici ekranı (aynı dokuyu kullanıyor).

**Durum A deste (2026-12-06, görev chati):** kullanıcının asıl şikâyeti ortadaki kapalı taşlardı: taş arkası yalnız taş arkası kozmetiğiyle çiziliyordu, alınan taş görünümü desteye, uçan/çekilen kapalı taşlara ve koltuk simgelerine hiç yansımıyordu. Düzeltme (`textures.ts` `drawTileBack`): taş arkası artık iki kozmetikten birlikte çizilir. Gövde (kalınlık şeridi, dış çerçeve, kenar çizgisi) seçili taş görünümünden, içteki pano ve desen taş arkası kozmetiğinden gelir. Taş görünümü değişince mağazadaki taş arkası önizlemeleri de yeniden çizilir. Not: Klasik görünümde de deste değişir (krem çerçeve + seçili arka pano), yani her oyuncu yeni desteyi görür. Görüntüler `docs/ui-cila/tas-gorunumu/`: `deste-812-bugun-oneri.jpg`, `deste-1280-bugun-oneri.jpg` (Klasik, Gece, Gül, Lale × Çini arka; Gece × Sultan arka; deste 0,5, uçan taş 0,28, açık taş 0,5, koltuk simgesi 0,18) ve `deste-1280-klasik-oyun.jpg` (botlu gerçek oyun). Gerçek ekranda denenmeyen: online oyun ve izleyici (aynı dokuyu kullanıyor), Klasik dışındaki görünümlerin gerçek oyunda desteyi (yalnız karşılaştırma sahnesinde).

## 38. İstişare: uyarılar için tek ana tasarım (2026-12-06)

Kullanıcının sözü, aynen: "oyun sırasında uyarıları gösteren metin alanını sevmedim, uyarılar için bir ana tasarım ayarlanmalı ve daha okunaklı olmalı, bu ana ekran için de geçerli örnek olarak ceza aldığımızda karşımıza çıkan metin"

Bugünkü durum (kod):
- **Masada:** uyarı için ayrı bir alan yok. `TableScene.showError` masa ile ıstaka arasındaki küçük sarı durum şeridini ("Per diz · taş seçip pere dokunarak işle · taş at") 2,6 sn boyunca hata metnine çevirip sallıyor; 26 ayrı yerden çağrılıyor. Yönlendirme metni ile uyarı aynı küçük kutuyu paylaşıyor.
- **Ana menü, lobi, profil:** `showBubble` ile küçük renkli balon (60'tan fazla çağrı; ör. "Maçtan çıkış cezası: −… KP · … dk online oyun yok"). Yeri ve boyu çağrıya göre değişiyor.
- Ayrıca koltuk balonları (rakip hamleleri) ve rozet şeritleri var; bunlar uyarı değil, bu kararın dışında.

İşaretler: ✅ kullanıcının kararı · 📐 istişare chatinin önerisi (kullanıcı görüntüleri görünce kesinleşir).

| No | Konu | Karar |
|---|---|---|
| U1 ✅ | **Tek ana tasarım** | Oyundaki ve ana ekrandaki bütün uyarılar tek bir bileşenle, aynı görünüm ve davranışla gösterilir. |
| U2 ✅ | **Daha okunaklı** | Uyarı metni bugünkünden belirgin biçimde büyük ve net olur; telefonda (812×375) rahat okunur. |
| U3 📐 | **Uyarı kartı** | Koyu zeminli, kalın çerçeveli kart: solda simge, yanında en çok iki satır metin. Yazı telefonda en az ≈13 px (1280 ölçeğinde ≈25). Zeminle metin arasında yüksek karşıtlık; renk yalnız çerçeve ve simgede. |
| U4 📐 | **Dört tür** | **Uyarı** (yapılamayan hamle, "Sıranı bekle"): turuncu-kırmızı, ünlem · **Ceza** (puan ya da KP kaybı, online yasağı): kırmızı, kaybedilen miktar büyük ve önde ("−100 KP", "+50 ceza") · **Bilgi**: nötr · **Başarı**: yeşil. Tür metinden değil çağrıdan belirlenir. |
| U5 📐 | **Yeri** | Masada: ıstakanın hemen üstünde, masanın alt orta bölümünde; yönlendirme şeridinden ayrı ve onun üstünde. Taşları ve butonları örtmez; düzeni kaydırmaz. Menü, lobi ve profilde: üst ortada, başlığın altında sabit bir yer. Her ekranda aynı yerde çıkar. |
| U6 📐 | **Davranış** | Kısa girişle gelir (uyarıda hafif sallanma), metnin uzunluğuna göre 2,5–5 sn kalır, dokununca kapanır. Aynı anda tek uyarı: yenisi eskisinin yerini alır; aynı uyarı yinelenirse süre uzar. Ses ve titreşim bugünkü gibi. Azaltılmış animasyonda yalnız belirme/solma. Öğreticide karartmanın üstünde kalır. |
| U7 📐 | **Yönlendirme şeridi ayrı kalır** | Sıra yönlendirmesi ("Per diz · … · taş at") kendi şeridinde kalır, artık hata metnine dönüşmez. Şeridin yazısı da aynı okunaklılık ölçüsüne çıkarılır. |
| U8 📐 | **Metinler** | Mevcut uyarı metinleri gözden geçirilir: kısa, ne olduğunu ve ne yapılacağını söyleyen tek cümle; iki satırı geçmez. Anlam değişmez, hiçbir uyarı kaldırılmaz. |
| U9 📐 | **Kapsam** | `showError` ve uyarı/ceza/bilgi amaçlı `showBubble` çağrıları yeni bileşene taşınır. Koltuk balonları, rozet şeritleri, el başı kural duyurusu, öğretici kutusu ve onay pencereleri bu kararın dışında; görünümleri değişmez. |

### Uygulama

- **Önce tasarım (kod yok):** GORSEL.md'ye "Uyarı bileşeni" bölümü ve gerçek ekranda iki seçenekli görüntü (812×375 ve 1280×720): masada uyarı ("Sıranı bekle"), masada ceza (+50 işlek), ana menüde çıkış cezası, lobide bilgi. Her seçenek için bugünküyle yan yana. İstişare chatine rapor; kullanıcı seçince kodlanır.
- **Sonra kod:** `apps/client/src/ui/` altında tek bileşen; çağrılar taşınır; ayrı commit. Yalnız istemci.
- Kabul: gerçek dokunuşla iki boyutta dört tür; uzun metin (iki satır); art arda uyarılar; öğretici; azaltılmış animasyon. Görüntüler `docs/ui-cila/uyari/`.
- Toplu yayına dahil değil; kullanıcı görüntüleri görüp karar verecek.
- **Durum tasarım (2026-12-06, görev chati; kod yok, seçim bekleniyor):**
  - Görüntüler `docs/ui-cila/uyari/{812,1280}-{masa-uyari,masa-ceza,menu-ceza,lobi-bilgi}.jpg` (her biri Bugün | A | B). Yaklaşım GORSEL.md "Uyarı bileşeni" bölümünde.
  - A koyu kart (öneri), B krem kart (kural kartı malzemesi).
  - Açık noktalar:
    - U5: masada iki satırlık kart kendi per alanının altını kısa süre örtüyor; boş yer yok.
    - Lobi onayları ("Link kopyalandı") düğmenin yanında mı kalsın?
- **§38 ✅ kodlandı (2026-12-06, görev chati; kullanıcı seçimi "A: koyu kart"):**
  - Tek bileşen: `apps/client/src/ui/notice.ts` (`showNotice(sahne, tür, metin, { place, amount, at })`).
    - Görünüm: koyu kart, tür renginde çerçeve ve simge, yazı 25 (telefonda ≈13 px), en çok iki satır.
    - Dört tür: uyarı, ceza (miktar önde büyük), bilgi, başarı.
  - Yer:
    - Masada kartın alt kenarı yönlendirme şeridinin hemen üstünde. Kendi per alanının altını 2,5–5 sn örtebilir (kabul edildi).
    - Menü, lobi ve profilde üst çubuğun hemen altında.
    - Lobide "Link kopyalandı / Paylaşıldı / Kod: …" düğmenin yanında, aynı görünümün küçüğüyle.
  - Davranış (U6):
    - 200 ms giriş; uyarı ve cezada hafif sallanma.
    - Süre metne göre 2,5–5 sn; dokununca kapanır.
    - Aynı anda tek uyarı. Yenisi eskisinin yerini alır, ama eskisi en az 1,1 sn görünür; arada gelen sıraya girer, hiçbiri kaybolmaz.
    - Aynı uyarı yinelenirse süre uzar.
    - Sürükleme sürerken kart dokunuşu yutmaz: kartın altına taş bırakmak çalışır.
    - Animasyon az: yalnız belirme ve solma.
    - Öğreticide karartmanın ve öğretici kutusunun üstünde.
    - Başarılı hamle yalnız "uyarı" türünü kaldırır; aynı hamlenin cezası kalır.
  - U7: yönlendirme şeridi artık hata metnine dönüşmüyor; yazısı 17'den 25'e, yüksekliği 32'den 40'a çıktı. "Öner 2/3" notu şeritte kaldı.
  - Taşınanlar:
    - `showError`'ın bütün çağrıları ve sunucu hata metni.
    - Bana gelen cezalar ayrı kartla çıkıyor:
      - İşlek: "+50 · İşlek taş geri geldi · ortadan 1 taş daha aldın".
      - Okeyim alınınca "+N".
      - El sonunda "Elinde okey kaldı +50".
      - Bunların ıstaka kenarında ayrıca süzülen "+50"si kalktı; koltuk kırmızı yanması duruyor.
    - Masadaki diğer bildirimler: yan taş isteği kapandı, görev tamamlandı, masa ücreti, pot, iade, "Güncellendi", maç bozuldu.
    - Menünün 20, lobinin 11 (+ sunucu hatası, "Oda kodu 4 karakter olmalı"), profilin 4 balonu ve `rename.ts`, `tester.ts`.
  - Rakip koltuk balonları ("İSTEDİ!", "Per dizdi", rakibin işlek cezası…), rozet şeritleri, el başı kural sekansı ve onay pencereleri değişmedi (U9).
  - U8: metinlerin anlamı değişmedi. Birkaç tanesinde yalnız sondaki nokta ya da "✓" düştü (simge zaten tür gösteriyor). En uzun masa uyarısı (işlek uyarısı) iki satıra sığıyor.
  - Denendi (gerçek dokunuş):
    - 812×375 ve 1280×720:
      - İşlek cezası (taş seç → Taş At).
      - "Taş atmak için sıranı bekle" (sıra dışında taşı atma yuvasına sürükleme).
      - Menüde çıkış cezası (registry yolu, sunucusuz).
      - Lobide "Kod: TEST" onayı ve "En fazla 15 el" (sahte oda verisi, sunucusuz).
    - Yalnız 812'de:
      - Menüde "1.400 KP daha gerekli".
      - Uyarı yinelenince tek kart.
      - Karta dokununca kapanma.
      - Kartın altına taş bırakma.
      - İki satırlık uzun metin.
      - Öğretici.
      - Animasyon az.
  - Görüntüler: `docs/ui-cila/uyari/sonra-{812,1280}-{masa-uyari,masa-ceza,menu-ceza,lobi-onay,lobi-uyari}.jpg` ve `sonra-812-{masa-uzun-iki-satir,masa-kartin-altina-birakma,ogretici,menu-uyari}.jpg`.
  - Denenmedi: çevrimiçi masa bildirimleri (ücret, pot, iade, maç bozuldu); profil ve mağaza balonları (aynı bileşen, gerçek yoldan açılmadı).

## 39. İstişare: alt basamak yerine ıstaka eklentisi; masa küçülmez; sürükleyince dokunarak "Kuralı Aç" (2026-12-06)

Paket 4'ün (b01768c: tam basamak, masa 396→308) görüntülerini gören kullanıcının sözleri, aynen:
- "aslında 3. şerit yerine bir eklenti takmak gibi yapalım daha gerçekçi dursun, bu eklenti  elimizde fazla taş varken takılacak ve görselde sonradan eklendiği belli olan bir bölge olacak, masanın küçülmesi iyi değil, eklenti istekanın üstüne katman olarak gelebilir."
- "büyütme küçültme yapmak yere koyulan taşları aşırı küçültüyor, zaten oyunda boyutsal olarak sorun var aşırı küçültmek iyi değil"
- Deste rozetinin sağ rakibin serisine değmesi sorusuna: "Değmesin, düzeltilsin (Recommended)"
- "kuralı aç butonu illa yandan basılmasın sürükleyip bırakan oyuncu için kolaylık olması açısından sürükleyip bıraktığı anda tekrar bir kere tıklayarak kuralı aç onaylayabilsin."

İşaretler: ✅ kullanıcının kararı · 📐 istişare chatinin önerisi.

### A. Istaka eklentisi (§28 F ve Paket 4'ün yerine)

| No | Konu | Karar |
|---|---|---|
| A1 ✅ | **Masa küçülmez** | Fazla taş için masa alçaltılmaz, yere konan taşlar bunun için küçültülmez. b01768c'deki "masa 396→308" düzeni bu hâliyle kabul edilmedi ve yayınlanmaz. |
| A2 ✅ | **Üçüncü sıra yerine eklenti** | Fazla taşlar için ıstakaya bir **eklenti** takılır: yalnız elde fazla taş varken görünür ve görselde **sonradan takıldığı belli** olan ayrı bir parçadır (gerçek bir ıstakaya eklenen uzatma gibi). |
| A3 ✅ | **Katman olabilir** | Eklenti ıstakanın üstüne katman olarak gelebilir; kendine ayrı yer açmak için başka şeyi küçültmek gerekmez. |
| A4 📐 | **Korunacak davranışlar** | Paket 4'te çalışan her şey eklentide de çalışır: 22. taşta açılma, ≤21 ve boşken kapanma, çekilen taşın oraya düşmesi, seçme, sürükleme, yan çevirme, basılı tutup per kaldırma, Seri/Küt diz, "Kendi dizilimim", el sonu "Istakayı gör", izleyici, `RackLayout.step` (protokol aynen kalabilir). Sıkıştırma geri gelmez. |
| A5 📐 | **Tasarım soruları (önce görüntü)** | Eklentinin yeri ve biçimi için 2–3 seçenek gerçek ekranda gösterilir, ör.: (a) ıstakanın üst kenarına takılan, masanın alt kenarına hafif binen dar raf · (b) ıstakanın içinde iki sıranın önüne/arasına binen yarım boy raf (taşların üst yarısı görünür, dokununca öne gelir) · (c) ıstakanın yanına (butonlara doğru) takılan kısa uzatma. Her seçenekte: kaç taş alır, hangi şeyi örter, iPhone alt çubuğu, hazırlık şeridi ve durum yazısıyla ilişkisi. Farklı ahşap/metal tutturma gibi "sonradan takılmış" görünümü. |
| A6 ✅ | **Deste rozeti** | Deste sayacı ve "İSTEK YOK" rozeti hiçbir durumda bir perin kenarına değmez (§32 T1). Masa küçülmediğinde rozet eski yerinde kalır; yine de denetlenir. |

**Durum A tasarım (2026-12-06, görev chati; §43 varsayımıyla; kod yok, seçim bekleniyor):**
- Görüntüler `docs/ui-cila/istaka-eklentisi/`:
  - `secenekler-{812,1280}.jpg`: Bugün | A | B | C; elde 26 taş, yerde kendi 3 perim.
  - `secenekler-812-serit.jpg`: açmadan önce, şerit açık.
  - `1280-C-secili.jpg`: eklentideki taşa dokununca.
- Yaklaşım GORSEL.md "Istaka eklentisi" bölümünde. Prototip tarayıcıda canlı sahnenin üstüne çizildi; kod değişmedi.
- Seçenekler:
  - **A geniş üst raf:** 10 yuva, taş tam görünür. Kendi per alanının sol yarısını ve açmadan önce şeridin "HAZIRLIK" sekmesini örtüyor.
  - **B kısa sağ raf:** fazla taş kadar, sağa yaslı. Kendi per alanının sağ ucunu ve şeritteki hazırlık perlerini örtüyor.
  - **C arka ray (öneri):** 15 yuvalık yükseltilmiş arka sıra, ayrı ahşap ve pirinç kelepçeli. Taşın üst yarısı (sayı) görünür, dokununca öne çıkar. Masanın yalnız alt ≈30 birimini örtüyor; kendi perlerim ve şerit açık kalıyor.
- Üçünde de ortak:
  - Taş ıstakadaki boyda, masa küçülmez.
  - 22. taşta açılır, ≤21 ve boşken kapanır.
  - Protokol aynen (30'dan sonraki yuvalar).
  - iPhone alt boşluğu değişmez.
- B2 alt sınır önerisi: yerdeki taş 0,34'ün altına inmesin (telefonda ≈18 px; bugün 0,14 ≈ 7,6 px). Basamaklar 0,40 / 0,37 / 0,34. Sığmayan durum için satır ekleme, alanı genişletme ya da kaydırma ayrı istişarede. Ölçüm tablosu GORSEL.md'de.
- Açık noktalar:
  - C'de fazla taş 9'u geçince durum yazısının yeri (rayın üstü ya da kısa süre yukarı).
  - A1 "masa küçülmez" ile birlikte, eklenti açıkken masanın alt ≈30 biriminin örtülmesi kabul mü?

**Durum §39 A kod ✅ (2026-12-06, görev chati; seçenek C "arka ray"; kodlama onayı, push yok):**
- Kullanıcı kararları: "C: arka ray (Recommended)" · alt sınır için "Şimdilik dokunma" (B2'nin 0,34 sınırı uygulanmadı, `ZONE_SCALES` aynen). İstişare kararları: fazla taş çoğalınca durum yazısı rayın üstünde durur; alt ≈30 birimin örtülmesi A1 ile uyumlu.
- Ne yapıldı:
  - Istakanın arkasına koyu ahşap ray (pirinç kelepçe, vida başları, köşede "EK +N"). Taşlar ıstaka boyunda (0,56), 1. sıranın arkasında: üst kısımları (sayı) görünür, alt uçları 1. sıranın arkasında. Masa, deste, koltuklar, per alanları yerinden oynamaz.
  - 22. taşta takılır (ıstakanın arkasından yükselir); taş 21'e inip ray boşalınca sökülür, üstünde taş varken sökülmez.
  - Raydaki taşa dokununca 18 birim öne/yukarı çıkar, altın çerçeve alır, 1. sıranın ve durum yazısının önüne geçer. Yan çevrilen taş rayda üst kenara hizalanır (tam görünür).
  - Sürükleme raydan ıstakaya, ıstakadan raya ve ray içinde çalışır. Çekilen taş ıstakada yer yoksa raya düşer.
  - Seri/Küt diz: önce ıstakanın iki sırası boşluklu, kalanı raya. Rayda taşlar boşluksuz ve sola yaslı (rayda yalnız üst yarı göründüğü için; sağda durum yazısına yer kalır). "Kendi dizilimim" rayı da geri getirir.
  - Durum yazısı ray açıkken raydaki son taşın sağına kayar; sığmazsa sağa yaslanır ve rayın üstünde durur.
  - Protokol: Paket 4'ün `RackLayout.step` alanı geri geldi (b01768c'den; masa alçaltma ve iki düzen hâli hariç): istemci rayı yollar, sunucu süzer ve kayda yazar; eski istemci/sunucu/kayıt aynen çalışır. El sonu "Istakayı gör" ve izleyici raydaki taşları üçüncü sıra olarak gösterir. Sıkıştırma (yuva sıklaşması) yok.
- Denendi (gerçek sürükleme ve dokunuşla, 1280×720 ve 812×375): raydan ıstakaya ve ıstakadan raya sürükleme, raydaki taşı seçip atma, 21 taşta ray doluyken açık kalma, son taş alınınca kapanma, desteden çekip 22. taşta açılma, ıstaka doluyken çekilen taşın raya düşmesi, Istaka → Seri diz / Küt diz / Kendi dizilimim, rayda yan çevirme (1280), açmadan önce şerit ile ray birlikte (812). "Istakayı gör" penceresi kodla açılarak bakıldı. tsc temiz; vitest 21 dosya / 206 test geçti.
- Görüntüler `docs/ui-cila/istaka-eklentisi/sonra-{1280,812}-*.jpg`.
- Denenmeyen: çevrim içi masa (dizilimin sunucuya gitmesi yalnız testlerle), izleyici ekranı, raydaki taşta basılı tutup per kaldırma (araçta basılı tutma yok; kod yolu ıstakadakiyle aynı), öğretici.
- Not: uzun durum yazısı (ör. "Yan taşı almadın · diğerlerine soruluyor…") raydaki taşların bir kısmını kısa süre örtüyor (`sonra-1280-5`, `sonra-812-5`); karar gereği yazı rayın üstünde.

**Durum §39 C düzeltmesi kod ✅ (2026-12-07, görev chati; push yok):** istişare: "durum yazısı hiçbir ray taşının sayısını örtmez; sığmazsa ray taşlarının üst kenarının üstüne çıkar (ince, masanın alt kenarına binebilir, per alanı taşlarını örtmez), uzun geçici yazılar da; dizme önce ıstakanın iki sırasını doldurur, gerekirse boşluklar azalır, raya yalnız sığmayanlar".
- **Dizme (Seri/Küt diz ve otomatik dizilim):**
  - ≤30 taşta ray boş kalır.
  - Önce boşluklu ve grupları bölmeden. Sığmazsa boşluklar artan yuva kadar kullanılır, önce baştaki gruplar (perler) ayrılır.
  - 30'u aşan elde ıstaka boşluksuz dolar, kalanı rayda sola yaslı.
  - Önceki "önce ıstaka boşluklu, kalanı raya" adımı kalktı.
- **Durum yazısı:**
  - Raydaki son taşın sağına sığıyorsa orada, normal boyda (bugünkü gibi).
  - Sığmıyorsa ince hâl: yükseklik 32, yazı 22 (gerekirse 20; telefonda ≈10 px'ten küçük olmaz). Ray taşlarının üst kenarının 2 birim üstüne çıkar.
  - Yer seçimi: per alanındaki ve şeritteki taşları, şerit/yerdeki hazırlık etiketlerini, "+ yeni per" yuvasını, iki atma yuvasını ve "EK +N" etiketini örtmeyen, ortaya en yakın yer. Ray üstünde yer yoksa 8'er birim yukarı denenir, en çok destenin altına kadar.
  - Öner notu gibi geçici yazılar da aynı yoldan geçer.
- **Görüntüler** `docs/ui-cila/istaka-eklentisi/duzeltme-{812,1280}-*.jpg`:
  - `1-seri-diz-27-tas-hepsi-istakada`: ray boş.
  - `2-uzun-yazi-ray-ustu`: 40 taş, rayda 10; en uzun yazı ray taşlarının üstünde.
  - `3-uzun-yazi-perler-varken`: yerde 4 per varken aynı yazı perlerin üstünde.
  - `4-kisa-yazi-ray-sagi`: kısa yazı rayın sağında.
  - `5-seri-diz-33-tas`: ıstaka dolu, rayda 3.
- **Test:** tsc temiz (client). Tarayıcıda 812×375 ve 1280×720'de konsoldan kurulan ellerle (27, 33, 40 taş; yerde 4 per; Seri ve Küt diz) bakıldı. İstemcide birim testi yok.
- **Denenmedi:** gerçek oyunda uzun yazının kendiliğinden çıktığı an (yazı konsoldan verildi), açmadan önce şerit ile ince yazı birlikte, öğretici, izleyici.
- **Gözlem (değiştirilmedi):**
  - Ray 22 taşta takıldığı için ≤30 taşta ray boş ama görünür ("EK +0").
  - Yerde tek sıra per varken perlerin alt ucu ray taşlarının ve "EK +N" etiketinin arkasında birkaç birim kalıyor (§39 A'dan beri; `duzeltme-1280-3`).

**Durum §39 C gözlemleri kod ✅ (2026-12-07, görev chati; commit acd9d73, push yok):**
- **1. "EK +0" yok:**
  - Ray yalnız üstünde taş varken görünür. Böylece ≤30 taşta ray hiç çıkmaz.
  - El 22+ taşken bir taş sürüklenirken ray bırakma yeri olarak belirir ve etiketi yazılmaz. Taş raya bırakılırsa kalır ("EK +1"); bırakılmazsa geri çekilir.
  - Ray taşı geri ıstakaya sürüklenip ray boşalınca da çekilir.
- **2. Perler raya girmez:**
  - Ray görünürken kendi per alanın `MELD_ZONE_RAIL` (y 350–438). Yükseklik 88 (önce 90): perler küçülmez, tek sırada 0,40 ölçek aynen.
  - Tek sıra perin alt ucu 423'te kalıyor; ray taşlarının üstü ≈442. Sürükle-bırak hedefi iki alanı da kabul eder.
  - Ray yokken alan bugünkü yerinde. Şerit açıkken (`MELD_ZONE_UP`) değişiklik yok.
- **Denendi (812×375):**
  - 27 taşta ray yok.
  - Gerçek sürüklemeyle: taşı raya bırakınca ray açıldı ("EK +1"); geri ıstakaya sürükleyince ray çekildi; masaya bırakılan taşta ray açılmadı ya da geri çekildi.
  - Sürükleme sürerken rayın görünmesi sahne olayıyla tutularak çekildi.
  - 33 taş ve yerde 4 perde perler rayın üstünde; durum yazısı ray taşlarının sağında.
  - tsc temiz.
- **Görüntüler** `docs/ui-cila/istaka-eklentisi/gozlem-812-{1-27-tas-ray-yok,2-surklerken-ray-belirir,3-ray-acik-perler-yukarida,4-acik-nokta-yazi-yer-bulamiyor}.jpg`.
- **Açık nokta (📐):** rayda çok taş (ör. 10), yerde ıstaka boyu perler ve uzun yazı aynı anda olunca ince yazıya örtmeden yer kalmıyor (`gozlem-812-4`). Perler artık ray üstündeki şeridi dolduruyor; yazı perlerin alt ucuna ≈15 birim biniyor (sayılara değil). Bu, açtıktan sonra elde 31+ taş olmasını gerektiriyor; çok nadir. Seçenekler:
  - (a) Bu durumda yazı ray taşlarının sağında, ıstaka ile butonlar arasına taşarak durur (sağdaki "AT" yazısına biner).
  - (b) Yazı yalnız bu durumda kısalır (ör. "Per diz · işle · taş at").
  - (c) Bugünkü gibi kalır.

### B. Genel ilke: yerdeki taşlar aşırı küçülmez

| No | Konu | Karar |
|---|---|---|
| B1 ✅ | **Aşırı küçültme yok** | Yere konan taşları aşırı küçülten çözümler kabul edilmez; oyunda boyut zaten sorun. |
| B2 📐 | **Ölçüm ve alt sınır** | Görev chati bugünkü en küçük ölçekleri raporlar (dört alan, tipik ve en kötü durum, 812×375'te taşın piksel boyu). İstişarede bir alt sınır belirlenir (öneri: telefonda taş genişliği ≈18 px'in altına inmesin; bugün 0,14 ölçek ≈ 9 px'e kadar iniyor). Sığmayan durumlar için küçültme dışı çözümler (alanı genişletme, satır ekleme, kaydırma) ayrı istişarede. §32'deki küçülme basamağı (T5) bu ilkeye göre yeniden değerlendirilir. |
| B3 ✅ | **Hazırlık şeridi açıkken kendi perlerin küçülmez (birinci adım)** | Kullanıcıya soru: "Hazırlık şeridi açıkken kendi perlerin küçülmesin işini görev chatine vereyim mi?" Cevap, aynen: "Evet, ver". Bugün şerit açılınca kendi perlerin `MELD_ZONE_UP`'a sıkışıyor (telefonda taş eni ≈12 px, 5+ perde ≈8 px). Bunun yerine perler kendi alanında (`MELD_ZONES[0]`) aynı boyutta kalır, şerit üstlerine biner, altta kalan perler soluk görünür. Şerit kapanınca eski hâline döner. Şerit açıkken kendi perine taş işleme (sürükleyip bırakma) çalışmaya devam eder; şeridin altında kalan pere işlemenin yolu tasarımda çözülür ve gösterilir. Önce tasarım: 812×375 ve 1280×720'de öncesi/sonrası görüntü (az perli ve 5+ perli durum), görüntü onayından önce kod yayına girmez. Asgari taş boyutu sınırı (ikinci adım) kapsam dışı, eklenti tasarımıyla birlikte ele alınır. |

**Durum B3 tasarım (2026-12-06, görev chati; kod yok, görüntü onayı bekleniyor):** görüntüler `docs/ui-cila/hazirlik-seridi/` altında. `once-*` bugünü, `oneri-*` geçici bir prototipten alınan gerçek ekranı gösteriyor (prototip commit edilmedi). Hepsi 812×375 ve 1280×720'de, 2 perli (`az-per`) ve 7 perli (`cok-per`) hâlde; bir de `oneri-812-surukle.jpg` (taş sürüklerken).

Öneri:
- **Yer ve boyut:** şerit açılınca kendi perlerin yerinden ve boyundan oynamaz. `MELD_ZONES[0]`'da, şerit kapalıyken hangi ölçekteyse o ölçekte kalır. 2 perde 0,40 ölçek (bugün şerit açıkken ≈0,28). 7 perde alanın kendi ölçeği geçerli; asgari boyut ikinci adımın işi.
- **Soluk görünüm:** şerit dolgusu 0,94 yerine 0,72 saydamlıkta. Alttaki perler soluk ama okunur görünür.
- **Hazırlıktaki perler:** şeritte ortaya değil sola, "HAZIRLIK" sekmesinin yanına dizilir. Az perde altta kalan perlerle çakışmaz; çok perde yalnız soldaki birkaç perin üstüne biner.
- **Şeridin altındaki pere işleme (sürükleme):** taş sürüklenirken şerit neredeyse tamamen saydamlaşır (0,15), hazırlıktaki taşlar %45'e iner ve kendi perlerin netleşir. Taşın işlenebileceği per altın çerçeveyle işaretlenir. Bırakınca bugünkü kural geçerli: taş altındaki pere uyuyorsa işlenir, uymuyorsa hazırlığa eklenir. Sürükleme bitince şerit eski hâline döner.
- **Dokunarak işleme:** taş seçiliyken şeridin altındaki pere dokunulursa önce işleme denenir (taş o pere uyuyorsa işlenir). §39 C'nin "şeride dokun = Kuralı Aç/Yere Koy" kuralı bundan sonra gelir. Böylece çalışan işleme yolu kaybolmaz.
- **Şerit kapanınca:** her şey bugünkü hâline döner.

İstişare kararları (📐):
1. Taş yalnız seçiliyken (sürüklemeden) de şerit saydamlaşır. İlk hâli "ancak seçili taş kendi perlerinden birine işlenebiliyorsa" idi; aşağıdaki düzeltmeyle koşul kalktı.
2. Sürüklerken 0,15 uygun. 0,72 fazla koyuydu: 7 perli telefonda alttaki sayılar zor seçiliyordu.

**Güncelleme (görev chati):**
- Şerit dolgusu 0,52'ye indi. 812×375'te 7 perde de alttaki perlerin sayıları okunuyor; hazırlıktaki taşlar çerçeveli ve tam parlak, net ayrışıyor.
- `oneri-812-az-per.jpg` ve `oneri-812-cok-per.jpg` yenilendi. Taş seçiliyken hâli `oneri-812-secili.jpg`: seçili sarı 7 sarı 3-6 serisine uyuyor, şerit saydamlaştı.
- Not: `oneri-812-surukle.jpg`'deki altın çerçeve yalnız ipucu açıkken (öğretici) çıkar. Gerçek oyunda işlenebilir per parlamaz, bugünkü kural.
- **Çakışma (raporlandı):** karar 1'deki "yalnız işlenebiliyorsa" koşulu, gerçek oyunda ipucu sayılır. Şeridin saydamlaşması seçili taşın işlenebilir olduğunu ele verir; oysa gerçek oyunda işlenebilir taş parlamıyor ve işlek taş atınca uyarı gelmiyor. Seçenekler:
  - (a) Tek taş seçiliyken her zaman saydamlaşsın (öneri).
  - (b) Yalnız öğretici ve ipucu açıkken koşullu, gerçek oyunda her zaman.
  - (c) Koşullu kalsın (ipucu olarak kabul).
- **Karar düzeltmesi (istişare 📐):** seçenek (a). Tek taş seçiliyken şerit her zaman saydamlaşır, taşın işlenip işlenemeyeceğine bakılmaz; gerçek oyunda ipucu verilmez. 0,52 kabul. Kullanıcının görüntü onayı gelmeden kod yazılmaz.

**Durum B3 kod ✅ (2026-12-06, görev chati; kullanıcı: "Evet, kodlansın"; yayın onayı değil, push yok):**
- `layout.ts`: `MELD_ZONE_UP` kalktı. Şerit açıkken kendi perlerin `MELD_ZONES[0]`'da aynı yer ve boyda kalır, şerit üstlerine biner.
- `TableScene.ts`:
  - Şerit dolgusu ayrı bir katmanda. Altında kendi perin varsa 0,52, yoksa 0,94 (bugünkü gibi).
  - Taş sürüklenirken ya da tek taş seçiliyken (koşulsuz, seçenek a) şerit 0,15'e, hazırlıktaki taşlar %45'e iner. Bırakınca ya da seçim kalkınca geri döner.
  - Hazırlıktaki perler şeritte sola dizilir.
  - Gerçek oyunda altın çerçeve ya da ipucu yok.
  - Taş seçiliyken şeridin altındaki pere dokunulursa önce işleme denenir; uymazsa §39 C ("şeride dokun = Kuralı Aç/Yere Koy") geçerli.
  - Sürükleyip bırakmada görünen hazırlık grubu altındaki perden önce gelir: hazırlık çerçevesine bırakılan taş hazırlığa eklenir, perin açıkta kalan kısmına bırakılan taş işlenir.
  - Şerit kapalıyken bugünkü davranış.
- Denendi (gerçek sürükleme ve tıklama):
  - 812×375: sarı 7 şerit altındaki sarı 3-6'ya sürüklendi, işlendi. Sarı 2 seçilip seriye dokunuldu, başa işlendi, hazırlık bozulmadı. Uymayan kırmızı 6 seçiliyken boş şeride dokunuldu, §39 C ile per yere kondu. 7 perde hazırlık çerçevesine bırakılan taş hazırlığa eklendi (alttaki per değişmedi), serinin açık kısmına bırakılan işlendi.
  - 1280×720: sürüklemeyle ve seçip dokunarak sarı 7 işlendi (3-4-5-6-7). Seçiliyken şerit 0,15, hazırlık 0,45; işlemeden sonra 0,52'ye döndü.
  - `tsc` (client) temiz, core testleri 196/196.
- Görüntüler `docs/ui-cila/hazirlik-seridi/sonra-*`: 812 ve 1280'de `az-per`, `cok-per`, `secili`; 812'de `surukle`.
- Denenmedi: gerçek telefonda dokunma; çok oyunculu oda (davranış yalnız istemcide); öğretici ipucu açıkken sürükleme görünümü.

### C. Sürükleyip bıraktıktan sonra dokunarak "Kuralı Aç"

| No | Konu | Karar |
|---|---|---|
| C1 ✅ | **Yerinde onay** | Perlerini sürükleyip bırakarak hazırlayan oyuncu, kuralı açmak için yandaki "Kuralı Aç" butonuna gitmek zorunda kalmaz: bıraktığı yere **bir kez daha dokunarak** kuralı açmayı onaylar. |
| C2 📐 | **Ayrıntı** | Hazırlıktaki perler kuralı açmaya yetiyorsa hazırlık şeridinde/perlerin üstünde belirgin bir "Kuralı Aç ✓ · dokun" işareti çıkar; şeride ya da hazırlıktaki pere dokunmak, butona basmakla aynı işi yapar. Yetmiyorsa işaret çıkmaz, dokunuş bugünkü gibi davranır (per geri alınır/seçilir; bugünkü davranış neyse korunur ve çakışma raporlanır). Yanlışlıkla açmayı önlemek için bırakma hareketinin kendisi onay sayılmaz; ayrı bir dokunuş gerekir. |
| C3 ✅ | **Buton kalır** | Yandaki "Kuralı Aç" butonu aynen kalır; ikisi de çalışır. Öğreticide butonla açma adımı bozulmaz. |

### Uygulama

- A: önce tasarım (2–3 seçenek, gerçek ekran, 812×375 ve 1280×720), kullanıcı seçince kod. b01768c yayınlanmaz: toplu yayından çıkarılır (geri alınır ya da eklenti hâline dönüştürülene kadar dışarıda tutulur).
- B2: yalnız ölçüm ve rapor.
- C: küçük istemci işi; ayrı commit; gerçek dokunuşla iki boyutta.

**Durum C (2026-12-06, görev chati):** yerelde, toplu yayına girecek.

Ne değişti:
- Hazırlıktaki perler şu an yere inebiliyorsa hazırlık şeridinin sol üst köşesinde kırmızı "AÇILMADI" yerine büyük yeşil bir işaret çıkıyor. İşaret butonun etiketini taşıyor: "Kuralı Aç ✓ · dokun", "Çiftleri Aç ✓ · dokun" ya da "Yere Koy ✓ · dokun".
- Bu durumda şeride ya da hazırlıktaki bir pere dokunmak butona basmakla aynı işi yapıyor.
- Durum yazısı da "Perlerin hazır · şeride dokun ya da "Kuralı Aç"a bas" oluyor. Açılmamış hâldeki yazı artık butonun gerçek etiketini kullanıyor (Çift Eli'nde "Çiftleri Aç").

Bırakma neden onay sayılmaz:
- Bugünkü sürükle-bırak kısayolu (`autoLay`) aynen duruyor. Perler kuralı tam karşılayınca bırakır bırakmaz iniyor.
- Dokunuşa gerek kalan durumlar şunlar:
  - Öner'in hazırladığı perler.
  - "Per Ekle" ile hazırlanan perler.
  - Çift Eli açılışı: bırakınca kendiliğinden açılmaz.
  - Açtıktan sonra kendiliğinden inmeyen perler.

Çakışma (raporlandı):
- Yetmiyorsa dokunuş bugünkü gibi davranıyor: hazırlıktaki pere dokununca o per ıstakaya geri dönüyor.
- Yetiyorsa pere dokunmak artık açıyor. O anda hazırlığı geri almak için "Geri Al" butonu kullanılıyor.

Buton ve öğretici:
- "Kuralı Aç" butonu aynen duruyor.
- Öğretici adımları durumla ilerlediği için (ör. `opened`) iki yol da adımı geçiyor.
- Öğreticinin gösterim bölümünde (`stageOnly`) işaret ve dokunuş kapalı.

Denendi (gerçek tıklama ve sürükleme):
- 812×375, Çift Eli: 5. çiftin iki taşı tek tek şeride bırakıldı, açılmadı. İşaret çıktı, şeridin boş yerine dokununca 5 çift açıldı.
- 1280×720, 3'lü Küt: Öner hazırladı, işaret çıktı. Hazırlıktaki pere dokununca kural açıldı.
- Yetmeyen hazırlık (iki taş): şeride dokunmak bir şey yapmadı, pere dokunmak peri geri aldı.

Görüntüler `docs/ui-cila/dokunarak-ac/`.

Denenmeyenler:
- Telefonda gerçek parmak dokunuşu (fare tıklamasıyla denendi).
- Açtıktan sonra "Yere Koy ✓ · dokun".
- Online oda.

## 40. İstişare: el başında kural ortada görünür, sol üste kayar, sonra kendiliğinden kapanır (2026-12-06)

Kullanıcının sözü, aynen: "kural tam ortada gözüküp sol üste doğru smooth kaysın, orada bir bildirim olduğu belli olsun, kural göze çarpmayabiliyor, oradaki kaydırmayı bilmeyen biri kuralın ne olduğunu unutabilir, anlık olarak 1-2 saniye hızlıca kural gösterilip sol üst alana kaysın, isteyen görüntü kalabalık oluyor diye indirir isteyen açar, kayıp gittikten sonra biraz bekleyip otomatik olarak kapalı konuma geçsin"

İşaretler: ✅ kullanıcının kararı · 📐 istişare chatinin önerisi.

| No | Konu | Karar |
|---|---|---|
| R1 ✅ | **Ortada göster** | Her el başında o elin kuralı ekranın tam ortasında 1–2 sn, hızlıca ve belirgin biçimde gösterilir. |
| R2 ✅ | **Sol üste kay** | Sonra yumuşak bir hareketle sol üstteki kural kartının yerine kayar; kuralın orada durduğu ve oraya bakılabileceği belli olur. |
| R3 ✅ | **Kendiliğinden kapan** | Kart sol üste oturduktan sonra biraz bekler ve kendiliğinden kapalı konuma (şerit, §30 B3) geçer. |
| R4 ✅ | **Oyuncu serbest** | İsteyen kartı açar, isteyen indirir (§30'daki ▴, karta dokunma, şeride dokunma/aşağı çekme aynen). |
| R5 📐 | **Süreler** | Ortada ≈1,5 sn · kayma ≈450 ms · sol üstte açık ≈4 sn · sonra şeride kapanış. Ortadayken dokunmak beklemeyi keser ve kaymayı başlatır. "Animasyon: az" ayarında ortada kısa belirme, kayma yok, kart doğrudan yerinde. |
| R6 📐 | **Elle açılan kart** | Oyuncu kartı el sırasında kendisi açarsa kart o el boyunca açık kalır (kendiliğinden kapanmaz); yeni elde R1–R3 yeniden oynar. Eski "tercih hatırlanır" kaydı (`kut-rule-collapsed`) bu akışla gereksizleşiyorsa kaldırılır; değilse "hep açık kalsın" tercihi olarak korunur. Hangisi olduğu tasarım notunda yazılır. |
| R7 📐 | **Mevcut el başı duyurusuyla birleşir** | Bugün el başında bir kural duyurusu varsa ikisi tek sekans olur (iki ayrı duyuru üst üste gelmez). Ortadaki gösterim kartın büyük hâli gibi görünür: el no, kural adı, açıklama, fazlalık taşı; kayarken karta dönüşür. |
| R8 📐 | **Çakışmalar** | Ortadaki gösterim sırasında oyun durmaz ama ilk hamle beklemesi (el başı beklemesi) içinde kalır; §34 dağıtma sekansı gelince dağıtmadan sonra oynar. Öğreticide kart kapanmaz (§30 B6); orada yalnız R1–R2 oynar. İzleyicide de aynı. |

Uygulama: yalnız istemci; önce kısa yaklaşım notu ve 812×375 / 1280×720'de üç kare görüntü (ortada, kayarken, kapanmış şerit), sonra kod; gerçek dokunuşla deneme; ayrı commit. Görüntüler `docs/ui-cila/kural-karti/el-basi-*`.

**Durum §40 tasarım (2026-12-06, görev chati; kod yok, görüntü onayı bekleniyor):**
- Görüntüler geçici bir prototipten alınan gerçek ekran. Prototip commit edilmedi.
- Dosyalar: `docs/ui-cila/kural-karti/el-basi-{812,1280}-{1-ortada,2-kayarken,3-yerinde,4-serit}.jpg`.

Bugün: el başında ekranı enine kesen koyu bir bant soldan girer, 2,5 sn durur (rastgele modda 3,3 sn) ve sağa çıkar. Kural kartı ise kayıtlı tercihe göre açık ya da şerit hâlinde durur. İkisi birbirinden ayrı.

Öneri: bant kalkar; sekans tek bir nesneyle oynar (R7). Ortadaki büyük gösterim, sol üstteki kural kartının 1,7 kat büyütülmüş hâlidir. Kayarken küçülerek kartın yerine oturur. Ayrı bir şey kaybolup yenisi belirmez, göz kartı izler.
1. **Ortada** (`1-ortada`):
   - Kart 240 ms'de hafif büyüyerek belirir, ≈1,5 sn durur. Masa %50 kararır.
   - 812×375'te kart ≈410 px geniş; kural adı ≈20 px, açıklama ≈12 px. Bugünkü kartta açıklama ≈7 px.
   - Altında "Başlayan: X" yazar; bu bilgi bugün bantta. Banttaki "Açarken sadece kural iner · fazlalıklar sonraki sırada" notu aynı satıra eklenir; kart kayarken bu satır söner.
   - ▴ düğmesi bu sırada gizlidir.
2. **Kayarken** (`2-kayarken`): 450 ms, yumuşak hızlanıp yavaşlama. Kart küçülerek sol üste gider; karartma 260 ms'de söner.
3. **Yerinde** (`3-yerinde`): kart oturunca çevresinde iki kez altın parıltı yanar (≈0,9 sn); "orada bildirim var" işareti budur. ▴ belirir.
4. **Şerit** (`4-serit`):
   - ≈4 sn sonra kart §30'daki animasyonla şeride kapanır ve şerit bir kez altın nabız atar (§30 B5'teki nabız).
   - Kart ilk kez kendiliğinden kapandığında §30 B4 ipucu balonu da çıkar ("Kuralı görmek için dokun ya da aşağı çek"; bir kez).

Süreler ve davranış:
- **Süre:** ortada gösterim + kayma ≈2,2 sn. Çevrimdışı el başı beklemesi 2,6 sn, çevrimiçi 3,5 sn; ikisine de sığar (R8). Kart sol üste oturduğunda oyun başlamış ya da başlamak üzere olur.
- **Rastgele mod:**
  - Çark ortadaki kartın adında döner (≈1,75 sn; bugün bantta da böyle).
  - Kurala oturduktan sonra 1,2 sn durur, sonra kayar.
  - Toplam ≈3,4 sn; rastgele modun beklemesine (3,4 sn) sığar.
- **Dokunma (R5):**
  - Ortadayken karta ya da ekrana dokunmak beklemeyi keser ve kaymayı başlatır.
  - Kart yerindeyken bugünkü gibi davranır: karta ya da ▴'e dokunmak hemen kapatır. Dokunulmazsa 4 sn sonra kendiliğinden kapanır.
  - Oyuncu kartı el içinde kendisi açarsa o el boyunca açık kalır; yeni elde sekans yeniden oynar.
- **Animasyon: az:**
  - Ortada 1,2 sn kart belirir; büyüme ve kayma yok.
  - Sonra kart doğrudan sol üstte görünür; parıltı ve nabız yok.
  - 4 sn sonra animasyonsuz şeride geçer.
- **Öğretici ve izleyici:** yalnız 1–3 oynar, kart açık kalır (R8, §30 B6).
- **§34:** dağıtma sekansı gelince bu sekans dağıtmadan sonra oynar.

**Açık nokta (R6 ile §30 B6 çakışıyor):** §30 B6 ✅ "tercihin hatırlanması (`kut-rule-collapsed`) aynen kalır" diyor. Yeni akışta kart zaten her elde kendiliğinden kapanıyor; bu kayıt yalnız "el başında kapalı başla" işine yarıyordu ve o işi artık R3 görüyor. Seçenekler:
- (a) Kayıt kalkar (öneri).
- (b) Kayıt "kural kartı hep açık kalsın" tercihine dönüşür: kart elle açılınca bu hatırlanır, sonraki ellerde kendiliğinden kapanmaz.

Kullanıcı kararı gerekir.

Prototipte denenmeyenler: ortadayken dokunarak atlama, "Animasyon: az", rastgele mod, öğretici. Bunlar tasarım olarak yazıldı, kodla birlikte denenecek.

**§40 ✅ kodlandı (2026-12-06, görev chati; kullanıcı onayı: "Evet, kodlansın"; açık nokta (a) ✅, kayıt kalktı):**
- Enine koyu bant kalktı (`showRoundBanner` silindi). Sekans sol üstteki kural kartının kendisiyle oynar: ortada 1,7 kat, ≈1,5 sn → 450 ms kayma → iki kez altın parıltı → ≈4 sn sonra şeride kapanma + şerit nabzı (ilk kapanışta §30 B4 ipucu balonu).
- "Başlayan: X" ve "Açarken sadece kural iner · fazlalıklar sonraki sırada" notu kartın altındaki satırda; rastgele modda başına "Rastgele mod · " gelir.
- Ortadayken karta ya da ekrana dokunmak beklemeyi keser. Rastgele modda çark dönerken dokunulursa çark oturunca hemen kayar.
- El içinde kart elle açılırsa o el açık kalır; yeni elde sekans yeniden oynar ve kendiliğinden kapanır.
- `kut-rule-collapsed` kaydı kalktı; eski kayıt açılışta silinir.
- Animasyon az: ortada 1,2 sn, büyüme/kayma/parıltı/nabız yok, kart doğrudan yerinde, 4 sn sonra animasyonsuz şerit.
- Öğretici: sekans oynar, kart açık kalır (kapanmaz).
- İzleyici: izleyici ekranında (SpectateScene) kural kartı ya da bant yok; bu sekans orada uygulanmaz.
- El başı bekleme süreleri değişmedi (çevrimdışı 2,6 / 3,4 sn, çevrimiçi 3,5 sn).
- Denendi (gerçek oyun, 812×375 ve 1280×720): gerçek dokunuşla atlama, rastgele mod (dokunarak atlama dahil), öğretici, animasyon az, elle açınca açık kalma.
- Görüntüler: `docs/ui-cila/kural-karti/el-basi-sonra-{812,1280}-{1-ortada,2-kayarken,3-yerinde,4-serit,5-rastgele-donerken,7-ogretici-ortada,8-ogretici-acik}.jpg`, `el-basi-sonra-812-6-rastgele-ortada.jpg`, `el-basi-sonra-1280-6-rastgele-dokununca-yerinde.jpg`.
- Denenmedi: çevrimiçi (sunucuyla) el başı; dağıtma sekansı (§34) henüz yok.

## 41. Not: yalnız kurucuya özel test oyuncusu listesi (arkadaş eklemeden sonra) (2026-12-06)

Kullanıcının sözü, aynen: "arkadaş ekleme vesaire geldikten sonra sadece bana özel kimlerin tester olduğuna dair bilgileri görebileceğim bir alan göster, tester olanlar isimleri değiştiğinde de isimleri bana güncel olarak gösterilir. Tester sayısı artarsa haberim olacak"

| No | Konu | Karar |
|---|---|---|
| N1 ✅ | **Yalnız kurucuya özel alan** | Kimlerin test oyuncusu olduğunu gösteren bir alan yapılacak; yalnız kullanıcı (oyunun sahibi) görebilir. |
| N2 ✅ | **Güncel adlar** | Test oyuncusu adını değiştirirse listede güncel adı görünür. |
| N3 ✅ | **Yeni test oyuncusu haberi** | Test oyuncusu sayısı artınca kullanıcı haberdar edilir. |
| N4 ✅ | **Zamanı** | Arkadaş ekleme ve benzeri özelliklerden (§20 K1, §35) sonra. Şimdi iş atanmadı. |
| N5 📐 | **Sırası gelince netleşecekler** (istişare chatinin notu) | Sahip yetkisi sunucuda doğrulanmalı (yalnız istemcide gizlemek yetmez; bugünkü test oyuncusu şifresinden ayrı bir sahip yetkisi). Liste hesaba bağlı olmalı (ad değil hesap kimliği), ad her açılışta sunucudan okunur. Haber biçimi: oyun içi rozet/bildirim mi, uygulama dışı bildirim mi. Listede başka neler görünsün (katılma tarihi, son görülme, oynadığı oyun sayısı). |

## 42. Çift Eli'nde basılı tutup çift kaldırma (2026-12-06)

Kullanıcının görev chatine doğrudan yazdığı söz, aynen: "çift elinde de basılı tutma mekaniği olsun, çift taşlar sadece çift elinde basılı tutularak seçilebilir"

Toplu yayına girsin mi sorusuna kullanıcının cevabı, aynen: "Evet, o da girsin (Recommended)".

| No | Konu | Karar |
|---|---|---|
| Ç1 ✅ | **Çift kalkar** | Çift Eli'nde ıstakada bir taşa basılı tutunca, sol ya da sağ komşusuyla çift oluyorsa (okey dahil) iki taş birlikte kalkar. Sürüklenip hazırlık şeridine bırakılabilir ya da bırakınca seçili kalır ("Çift Ekle"). |
| Ç2 ✅ | **Yalnız Çift Eli'nde** | Öteki ellerde basılı tutmak 2 taş kaldırmaz; 3+ taşlık seri/küt kaldırma aynen kalır. |
| Ç3 📐 | **Seçim kuralı** | İki yan da çiftse okeysiz olan, ikisi de okeysizse soldaki kalkar. Yanında çift yoksa eskisi gibi seri/küt aranır. |
| Ç4 📐 | **Metinler** | Kısayol/öğretici/kural metnine tek cümle: "Çift Eli'nde basılı tutunca yan yana duran çift kalkar." |

Durum: Ç1–Ç3 yerelde 963afc0; 812×375'te denendi. Ç4 ve 1280×720 denemesi yapılacak.

**Durum Ç4 (2026-12-06, görev chati):** cümle iki yere eklendi: uzun öğreticinin "2 · Çift Eli" kartı ve "Nasıl Oynanır → Kural & İşleme" sayfası (basılı tutup per kaldırma da aynı maddede ilk kez yazıldı). Kurallar sayfası 1280×720'de taşmadan sığıyor. 1280×720 denemesi de yapıldı (botlu Çift Eli, ıstakada yan yana duran çiftin taşına basılı tutma): yalnız o iki taş kalktı. Yapılmayan: öğretici kartının görüntüsü.

## 43. İstişare: hazırlık şeridi kalkar; hazırlanan perler yerde, çevresinde alanla bekler (2026-12-06)

Kullanıcı §39 B3'ün kodlanmış görüntülerini gördükten sonra (aynen): "hazırlık şeridi hoş durmuyor, yere koyulan taşın çevresinde bir alan oluşsun ve tekrar tıklamak gerektiği belli olsun, hazırlık şeridine gerek yok gibi"

| # | Karar | Durum |
|---|---|---|
| H1 | Yere koyulan taş için hazırlık şeridi kullanılmaz (H2–H3). Şerit tümden kalkmaz: kullanıcı hemen ardından (aynen) "hazırlık şeridi başka şartlarda devam edecek" dedi. Şart soruldu, cevap (aynen): "henüz el açılmamışken olabilir, şimdilik böyle kalsın, test edeceğiz". Yani: oyuncu elini (kuralı) açmadan önce şerit bugünkü gibi sürer; el açıldıktan sonra yere koyulan taşlar şeride değil H2–H3 alanına gider. Kullanıcı test edip tekrar değerlendirecek. | ✅ |
| H2 | Hazırlanan (henüz açılmamış) perler doğrudan yerde, oyuncunun kendi per alanında, inecekleri yerde ve boyda durur. | ✅ |
| H3 | Hazırlanan perlerin çevresinde ayrı bir alan (çerçeve/parıltı) oluşur; bunların henüz açılmadığı ve onay için bir kez daha dokunmak gerektiği açıkça belli olur. | ✅ |
| H4 | Onay: bu alana tek dokunuş = "Kuralı Aç / Çiftleri Aç / Yere Koy" (§39 C sürer). Buton yerinde kalır. | 📐 |
| H5 | Perler henüz kuralı karşılamıyorsa alan farklı görünür (ör. kesik çizgi, soluk) ve neyin eksik olduğu durum yazısında söylenir; dokunuş onaylamaz. | 📐 |
| H6 | Çalışan hiçbir yol kaybolmaz: sürükleyip masaya bırakarak hazırlama, Öner, Per Ekle, Geri Al, hazırlıktaki peri ıstakaya geri alma, kendi/başkasının perine işleme, atma yuvaları. Şeridin sağladığı "bırakma hedefi" işlevi kendi per alanına taşınır. | 📐 |
| H7 | Diğer oyuncular hazırlanan perleri görmez (bugünkü gibi; yalnız kendi ekranında). | 📐 |
| H8 | §39 B3 kodu (69d2ebc) yayınlanmaz; yeni tasarım onun yerini alır. B3'ün amacı (kendi perlerin küçülmemesi) H2 ile zaten sağlanır. | 📐 |
| H9 | Önce tasarım: 812 ve 1280'de gerçek ekran görüntüsüyle 2 seçenek (alanın görünümü ve "dokun" işareti); az perli, çok perli (yer daralınca) ve henüz yetmeyen hazırlık durumları. Onaydan önce kod ve yayın yok. | 📐 |

Açık nokta (tasarımda gösterilecek): bugün perler kuralı tam karşılayınca bırakılır bırakılmaz iniyor; kullanıcının "tekrar tıklamak gerektiği belli olsun" sözü bununla çelişebilir. İki davranış da görüntüyle sunulup kullanıcıya sorulacak.

**Durum §43 tasarım (2026-12-06, görev chati; kod yok, seçim bekleniyor):**
- **Kapsam:** yalnız el açıldıktan sonrası.
  - El açılmadan önce şerit canlıdaki gibi çalışır.
  - §39 B3 kodu (69d2ebc) cfe5163 ile geri alındı. Açmadan önce kendi perin olmadığı için canlıdaki hâl yetiyor; en az kod bu. B3'ün belgeleri ve görüntüleri yerinde.
- **Görüntüler:**
  - `docs/ui-cila/yerde-hazirlik/secenekler-{812,1280}.jpg`: satırlar A ve B; sütunlar az per, çok per (yer daralınca), henüz per değil (2 taş), taş sürüklerken.
  - Tek tek kareler: `oneri-*`.
  - Geçici bir prototipten gerçek ekran; prototip commit edilmedi.
- **Ortak:**
  - Hazırlanan per kendi per alanında, yerdeki perlerin hemen sağında, aynı ölçekte durur. Yer daralınca hepsi birlikte küçülür (bugünkü kural). Taşlar 4 birim yukarıda ve tam parlak.
  - Taş sürüklerken alanın sonunda kesik altın "+ yeni per" yuvası çıkar. Şeridin bırakma hedefi işi buraya geçer (H6).
  - Alana dokunmak = Yere Koy (§39 C); buton yerinde kalır.
  - Durum yazısı: "Perlerin hazır · perine dokun ya da "Yere Koy"a bas". Per geçersizken bugünkü yazı kalır.
- **A:** her hazırlanan perin çevresinde parlayan altın alan, üstünde altın "Yere Koy · dokun" etiketi. Geçersizse kesik kırmızı çerçeve ve kırmızı "Per olmadı · en az 3 taş" etiketi (bugünkü gibi yanıp söner).
- **B:** bütün hazırlanan perler tek koyu ortak alanda, yeşil çerçeveyle; sol üstte yeşil sekme "✓ Yere Koy · dokun". Geçersizse gri kesik çerçeve ve gri sekme.
- **Öneri: A.**
  - Her perin kendisi işaretli; çok perde de hangi perin inmediği okunuyor.
  - B'nin ortak alanı 1280×720'de 7 perde sağdaki "AT" yuvasına değiyor.
- **Açık nokta (kullanıcıya):**
  - (1) Bugünkü davranış: el açıldıktan sonra geçerli per bırakılır bırakılmaz iner. Alan ve "dokun" işareti yalnız henüz per olmayan grupta görünür ("henüz per değil" sütunu).
  - (2) Her zaman dokunuş: geçerli per de alanda bekler, dokununca iner (az per ve çok per sütunları).
- **Denendi:** 812×375'te A'da alana gerçek dokunuşla per indi.
- **Kodla birlikte denenecek:** B'de ortak alana dokunuş; yuvaya gerçek sürükleyip bırakma; öğretici; H6 yollarının hepsi. Prototipte bu yollar değişmedi, yalnız çizim yeri değişti.

**Durum §43 kod ✅ (2026-12-06, görev chati):** kullanıcı kararı "A: altın alan" ve "Her zaman dokunuş ister".
- **Kapsam:** yalnız el açıldıktan sonra. El açılmadan önce şerit ve bırakınca kendiliğinden açılma aynen; işleme değişmedi. Elden Bitme'de yere per dizilmez (aynen).
- **Davranış:**
  - Hazırlanan per kendi per alanında, yerdeki perlerin hemen sağında, aynı boyda; 4 birim yukarıda ve tam parlak. Yer daralınca hepsi birlikte küçülür.
  - Geçerli per kendiliğinden inmez: alanda bekler. Alana, perin taşlarına ya da üstündeki altın "Yere Koy · dokun" etiketine dokunmak ya da "Yere Koy"a basmak indirir.
  - Geçerli ve inebilir: parlayan (nabız) altın alan ve altın etiket. Geçersiz: kesik kırmızı çerçeve ve "Per olmadı · en az 3 taş" (yanıp söner). Geçerli ama şu an inemez (sıra sende değil / kuralı bu sırada açtın): soluk altın çerçeve, küçük "YERE İNMEDİ".
  - Taş sürüklerken son perin sağında kesik altın "+ yeni per" yuvası; buraya bırakmak yeni per açar, bir perin üstüne bırakmak o pere ekler. Alan doluysa yuva çıkmaz ve perler yerinden oynamaz; alanın boş yerine bırakmak bugünkü kuralla yeni per açar (son grup eksikse ona eklenir).
  - Seçili taş varken etiket dokunuşu sayılmaz (etiket bir perin üstüne binebilir; işleme önce gelir).
  - Öğretici: el açıkken per dizme adımlarının metnine "altın alana dokun" eklendi; ışık "Yere Koy"u gösterir.
- **Denendi (gerçek sürükleme/dokunuş):**
  - 1280: alana sürükleme, pere ekleme, alana dokunarak indirme, dokunarak işleme, Öner (iki per), Geri Al, Yere Koy düğmesi, Per Ekle, geçersiz grubu dokunarak ıstakaya geri alma.
  - 812: aynı sürükleme yolu, etikete dokunarak indirme, kalabalık alan (7 per + hazırlanan), "+ yeni per" yuvasına bırakma, sürükleyerek işleme, atma yuvasına bırakınca "PERLER YERE İNMEDİ" penceresi, açmadan önce şerit ve bırakınca açılma, öğretici (Bölüm 10 "Okeyle diz": yerde bekledi, dokununca indi, adım ilerledi).
- **Görüntüler:** `docs/ui-cila/yerde-hazirlik/sonra-1280-*.jpg` (hazır, sürüklerken yeni per, geçersiz, Öner iki per) ve `sonra-812-*.jpg` (hazır, sürüklerken yeni per, geçersiz iki grup, çok per, öğretici, atma uyarısı, açmadan önce şerit). Sürüklerken karelerinde taş, sürükleme hâli konsoldan kurularak tutuldu; aynı yuvaya gerçek bırakma ayrıca denendi.
- **Denenmedi:** çevrim içi masa (hazırlık yalnız istemcide, sunucu değişmedi); Çift Eli el açıldıktan sonra.

## 44. İstişare: dağıtma sekansı taslağına kullanıcı düzeltmeleri (§34 eki) (2026-12-06)

Kullanıcı §34 Adım 0 taslağını gördü (aynen): "güzel gözüküyor ana oyun dağıtma ile ilgili olmadığı için olabildiğince hızlı bitirilmeli, tıklamayı ise masaya veya herhangi bir yere tıklamak sayılabilsin (başka bir panel açıksa değil, örnek olarak ayarlara tıklamak da tıklama tetiklememeli, bunu hesaba katalım) tıklayış hızlıca dağıtsın fakat 12 tıklama çok gibi ilk tıklayışta 4 kişiye 10 taş, 2. tıklamada herkese 4 taş verilecek, fazla taş da başlayacak kişide olacak, o kişi 15 taş ile başlar, kırpılan taşlardan kalanı ortaya çekilecek taş olarak konulur, orta taşlar istekaların arkasında görünür durur ve ortadaki taş azaldıkça ekleme yapılır, fakat ekleme en üste koyulmaz, ortadaki taş en üstte kalacak biçimde konulur."

| # | Karar | Durum |
|---|---|---|
| D1 | Taslak genel olarak onaylandı ("güzel gözüküyor"). | ✅ |
| D2 | Sekansın tamamı olabildiğince hızlı biter; ana oyun dağıtma değildir. Taslaktaki süreler aşağı çekilir. | ✅ |
| D3 | Dağıtma 12 değil 2 dokunuş: 1. dokunuşta 4 oyuncuya 10'ar taş, 2. dokunuşta herkese 4'er taş. Fazlalık taş başlayana gider; başlayan 15 taşla başlar. (§34 C'deki "her dokunuş bir yığın, 5+5+4" bunun yerine geçti.) | ✅ |
| D4 | Dokunuş: masaya ya da ekranda herhangi bir yere dokunmak sayılır. Başka bir panel açıkken sayılmaz; ayarlar gibi bir düğmeye/menüye dokunmak da dağıtmayı tetiklemez. | ✅ |
| D5 | Dağıtımdan artan taşlar ortaya, çekilecek taş olarak konur. | ✅ |
| D6 | Ortaya sığmayan/bekleyen taş yığınları ıstakaların arkasında görünür durur; ortadaki taş azaldıkça oradan ortaya ekleme yapılır. | ✅ |
| D7 | Ekleme en üste konmaz; ortadaki mevcut taş en üstte kalacak biçimde alta eklenir. | ✅ |
| D8 | D6'nın yerleşimi (yığınlar tam nerede, kaçar taş, ortada kaç taş görünür, hangi eşikte ekleme yapılır) tasarımda gösterilir. İstişare okuması: gerçek okeydeki gibi beşli yığınlar oyuncuların ıstakalarının arkasında/önünde masada bekler; ortada küçük bir yığın durur; azalınca bekleyen bir yığın kayıp alttan girer. Hepsi görseldir; çekilen taş sunucuda belirlenir, sayı göstergesi (kalan taş) aynen kalır. | 📐 |
| D9 | 5 sn dokunmazsa otomatik dağıtma ve "Taşları ben dağıtayım" ayarı aynen (§34). İki dokunuş arası bekleme kısa tutulur (öneri 2 sn). | 📐 |

**Durum (2026-12-06), tasarım güncellendi (kod yok):** D2–D12 `docs/GORSEL.md` "Dağıtma, dökülme, karıştırma" 7. bölümde. Görüntüler `docs/ui-cila/dagitma/guncel-{812,1280}-{1-hazir,2-ilk-dokunus,3-yerlesim,4-ekleme}.jpg`. D8: ortada 9 taşlık küçük yığın (bir beşli + 4 tek), kalan 8 beşli oyuncu başına 2 yığın koltukların dış tarafında; ortada ≤2 taş kalınca sıradaki yığın alttan girer. D9: hazırda 5 sn, dokunuşlar arası 2 sn, otomatik toplam ≈2 sn. D4: sahne düzeyinde dokunma; düğmeye dokunmak ve açık panel sayılmaz. Açık: dağıtma yönü (§34 açık nokta). Uygulama için onay bekliyor.

**§44 ek (2026-12-06), kullanıcı dağıtma sırasını netleştirdi (aynen):** "taş dağıtmada sıra sıra dağıtılacağı için tek tıklayışta bütün herkese 5 taş (yandakine fazlalık taşı direkt verilir ve gösterilir) ardından tekrar sıra sıra herkese 5 taş, daha sonraki tıklamada 4'erli sekans olacak, bittikten sonra oyun başlanılabilir olacak"

| # | Karar | Durum |
|---|---|---|
| D10 | Taşlar oyunculara sıra sıra, beşli yığınlar hâlinde gider (aynı anda değil). | ✅ |
| D11 | 1. dokunuş: sırayla herkese 5 taş; fazlalık taş bu turda doğrudan başlayana (dağıtanın yanındaki) verilir ve gösterilir; ardından dokunuş beklemeden yine sırayla herkese 5 taş. | ✅ (ikinci beşlinin aynı dokunuşta gelmesi istişare okuması; D3 "ilk tıklayışta 10 taş" ile tutarlı) |
| D12 | 2. dokunuş: sırayla herkese 4 taş. Bitince oyun başlayabilir (ardından §40 kural sekansı, sıra süresi ondan sonra). | ✅ |

**Durum §34/§44 kod ✅ (2026-12-06, görev chati; yayın ayrı onayla):**
- **Akış:** el sonunda ıstakalar devrilir, taşlar ortaya dökülür (≈%55'i yüzü açık, en çok 64 taş). Yeni elde dökülenler ters döner, toplanır, karışır, 22 yere (21 beşli + 1 tek) dizilir (≈1,5 sn; ilk elde dökülme yok). Dağıtan bensem: "Dağıtma sırası sende · ekrana dokun", 5 sn halkası ve altında "2 dokunuş: önce 10'ar taş, sonra 4'er". 1. dokunuş: sırayla herkese 5 (başlayandan, sıra yönünde), fazlalık başlayana (yüzü 0,25 sn büyük açık), yine sırayla 5. 2. dokunuş: sırayla 4. Artanlar: ortada 9 taş (deste, sayı 49), 8 beşli ıstakaların arkasında. Ortada ≤2 taş kalınca sıradaki beşli (başlayanınkilerden başlayıp) alttan girer. Sonra §40 kural sekansı; sıra süresi ondan sonra.
- **Yön (§34 açık nokta):** istişarenin verdiği gibi: başlayan dağıtanın sıra yönündeki sonraki koltuğu (dağıtanın sağı), dağıtma başlayandan sıra yönünde.
- **Dokunuş (D4):** sahnede dokunup kaldırmak sayılır; masa, ıstaka, deste ve atık yerleri dahil. Düğme, menü, uyarı kartı, açık pencere ve sürükleme sayılmaz.
- **Süreler (D9):** hazırda 5 sn, iki dokunuş arası 2 sn; dokunulmazsa kalan kendiliğinden. Otomatik dağıtma ≈2 sn. Dağıtmada oyun düğmeleri soluk ve kapalı, yönlendirme şeridi ve sıra halkası gizli, kural kartı şeritte (rastgele modda "Kural seçiliyor…").
- **Ayar (C7):** Ayarlar'da "Taşları ben dağıtayım: Açık/Kapalı", alt yazı "Kapalıysa sıra sana gelince taşlar kendiliğinden dağıtılır." "Animasyon: az" açıkken anahtar soluk, "Animasyon azken dağıtma otomatik"; dağıtma tek 0,3 sn geçiş.
- **Sunucu (C10, C11):**
  - Yeni istemci katılınca `dealPref` bildirir; dağıtan `dealTap` yollar (en az 80 ms arayla, yalnız dağıtandan).
  - `state.deal` (dağıtan, başlayan, adım 0–2, otomatik mi, kalan süre) herkese canlı gider.
  - Dağıtma sürerken botlar oynamaz; dağıtma bitince el başı beklemesi dağıtmanın ekrandaki sonu + 3,5 sn.
  - Dağıtan bot, bağlı değil ya da ayarı kapalıysa hemen otomatik. Dağıtanın bağlantısı koparsa kalan otomatik.
  - Dağıtma kayda yazılmaz; geri yüklenen oda dağıtmayı atlar.
  - **Geri uyum:** masada dağıtmayı bilen istemci yoksa sunucu eskisi gibi davranır. Eski istemcinin dağıtma sürerken yaptığı hamle dağıtmayı bitirir ve geçerli olur. Yeni istemci eski sunucuda (alan gelmez) kısa otomatik dağıtma oynar (≈2 sn, botların 3,5 sn beklemesinden önce biter).
- **Yerel oyun:** aynı durum makinesi (`packages/core/src/deal.ts`) `LocalController` içinde. Öğretici ve önizlemede dağıtma yok; kayıttan dönüşte ilk el dağıtılmaz, sonrakiler dağıtılır.
- **Görüntüler** `docs/ui-cila/dagitma/kod-{812,1280}-*.jpg`:
  - `1-hazir`, `2-ilk-dokunus`, `3-ara`, `4-ikinci-dokunus`;
  - `5-kural-sekansi`, `6-yerlesim`, `7-ekleme`;
  - `8-el-sonu-dokulme`, `9-karistirma`, `10-bot-dagitiyor`;
  - `812-11-ayar`.
- **Test:**
  - core/sunucu: `packages/core/test/deal.test.ts`, 12 test (durum makinesi; eski istemci; iki dokunuş; dağıtan olmayanın dokunuşu; 5 sn ve 2 sn otomatik; ayar kapalı ve `all`; bot dağıtan; kopma; eski istemcinin hamlesi; kayıt). Toplam 21 dosya / 210 test geçti, tsc temiz (core, client, server, worker).
  - Tarayıcıda yerel: elle iki dokunuş (gerçek tıklamayla), otomatik, ikinci el (dökülme → karıştırma → elle dağıtma), ekleme, ayar aç/kapa, "Animasyon: az".
  - Tarayıcıda online (yerel Node sunucusu): elle iki dokunuş sunucuya gidip herkese yayınlandı; dokunulmayınca 6,5 sn'de otomatik; eski sunucu taklidi (dealPref gitmeden) kısa otomatik.
- **Denenmedi:** gerçek telefonda akıcılık (60/45 kare hedefi), Cloudflare worker'da canlı oda, iki gerçek insanla online (diğer oyuncunun ekranı), izleyici ekranı (izleyici dağıtmayı görmez, el bugünkü gibi görünür), öğretici.
- **Açık nokta:** izleyici (test oyuncusu) ekranında dağıtma sekansı yok (§34 C12 "izleyici sekansı izler"); istenirse ayrı iş.

## 45. İstişare: oda kurmada Gelişmiş'te el sınırı hem artar hem azalır (2026-12-06)

Kullanıcı (aynen): "oda kurmada gelişmiş seçenekte sınır sadece arttırılıyor azaltılmıyor, +5 +1 arttırma ve azaltma koyalım"

Bugün: test oyuncusunun Gelişmiş panelindeki "Sınır N · +" düğmesi yalnız +5 artırır (`maxRounds`, üst sınır `ORDER_MAX_TESTER`); azaltma yok.

| # | Karar | Durum |
|---|---|---|
| L1 | Sınır dört düğmeyle ayarlanır: −5, −1, +1, +5. Ortada "Sınır N" yazar. | ✅ |
| L2 | Üst sınır bugünkü gibi `ORDER_MAX_TESTER`; alt sınır 15 (herkesin varsayılanı). Sınıra dayanınca ilgili düğme soluk olur, basılırsa uyarı kartı çıkar. | 📐 |
| L3 | Sınır, seçili el sayısının altına indirilemez: önce el çıkarılır. Basılırsa uyarı: "Önce el sayısını azalt (N el seçili)". Seçim kendiliğinden kırpılmaz. | 📐 |
| L4 | Telefonda her düğmenin dokunma alanı ≥44 px; panelde başka hiçbir şey yer değiştirmez ya da kaybolmaz ("Toplam … el · ~… dk", "OYUN SIRASI" yerinde). Sığmıyorsa görüntüyle iki yerleşim önerilir. | 📐 |
| L5 | Sunucu `maxRounds`'un azaltılmasını ve ±1 adımı kabul etmeli (bugünkü doğrulama kontrol edilir; gerekirse sunucu da değişir, testle). Test oyuncusu olmayanlarda değişiklik yok. | 📐 |

**Durum §45 (2026-12-07): sunucu ✅, yerleşim seçimi bekleniyor (L4).**
- **L5 sunucu:** değişiklik gerekmedi. Oda ayarı `maxRounds`'u test oyuncusu için 15–30 arasında kırpıyor; azaltmayı ve 1'lik adımı zaten kabul ediyor, sıra listesi de sınıra göre kırpılıyor. Bunu sabitleyen test eklendi (`room-seats.test.ts`, "§45"). Worker dağıtımı gerekmez.
- **L4 yer sorunu:** "Toplam … el" satırında dikeyde yalnız 40 dünya pikseli boş (812×375'te ~21 px). Orada ≥44 px dokunma alanlı dört düğme sığmıyor. İki yerleşim denendi (görüntüler `docs/ui-cila/sinir-dugmeleri/`; bugünkü hâli `812-0-bugun.jpg`):
  - **A. Gelişmiş satırında:** −5 −1 "Sınır N" +1 +5, "Gelişmiş · açık" düğmesinin sağında (`812-A-…`, `1280-A-…`). Düğmeler 76×50, dokunma alanı 86×86 (~45 px); temel düğmelerle çakışmasın diye dokunma alanı aşağı kaydırılır (grid başlığına kadar 92 dünya px boş). "Sınır N"in altında küçük "en az 17 · en çok 30". Toplam satırında "Sınır 20 el" düz yazı olarak kalır. Bedeli: test oyuncusunda o satırdaki "Kapatınca temel ayarlar geçerli olur" ipucu görünmez (test oyuncusu olmayanlarda değişmez). Sınırda soluk düğme ve uyarı: `812-A-sinirda-uyari.jpg` (uyarı üstte değil düğmenin altında küçük kart; üstteki yerde düğmeleri örtüyordu).
  - **C. Açılır kart:** toplam satırındaki düğme yerinde kalır ("Sınır 20 · değiştir"); dokununca üstünde ok uçlu bir kart açılır: −5 −1 "Sınır N" +1 +5, düğmeler 86×76 (`812-C-…`, `1280-C-…`). Panelde hiçbir şey yer değiştirmez. Bedeli: kartı açan düğme bugünkü gibi 40 dünya px (~21 px) yüksek kalır, ≥44 kuralını karşılamaz; bir dokunuş fazla.
  - Öneri: **A** (her şey tek dokunuşta, tüm hedefler ≥44 px). Seçim gelene dek kod yazılmadı.

**Durum §45 kod ✅ (2026-12-07, istişare kararı: A; uyarı düğmelerin altında küçük kart; ipucu kaybolmaz).**

Yerleşim:
- Test kurucusunda Gelişmiş açıkken "Gelişmiş · açık" düğmesinin sağında: −5 −1 "Sınır N" +1 +5.
- "Sınır N"in altında küçük "en az L · en çok 30" satırı var.
- Görünür düğme 76×50. Dokunma alanı 86×86 (812×375'te ≈ 45 CSS px); temel düğmelere binmesin diye 9 birim aşağı kayık. Bunun için `Button.setHitSize`'a isteğe bağlı `dy` eklendi.
- Test oyuncusu olmayanlarda hiçbir şey değişmedi.

Kurallar:
- Alt sınır 15 ya da seçili el sayısı, hangisi büyükse. Seçim kırpılmaz. Üst sınır 30.
- Adım sınırı aşacaksa sınırda durur: 19'da −5 → 17 (17 el seçiliyken); 27'de +5 → 30.
- Sınıra dayanan düğme soluktur. Basılırsa düğmenin altında küçük uyarı kartı çıkar:
  - "Önce el sayısını azalt (N el seçili)";
  - seçim 15 ya da daha azsa "En az 15 el";
  - üstte "En fazla 30 el".
- Art arda dokunuşlar sunucu cevabını beklemeden üst üste eklenir: yerel taslak, sıra şeridindeki gibi. 30'da iki kez −5 → 20 gider. Taslak olmasa ikisi de 25 yollardı.

İpucu: "Kapatınca temel ayarlar geçerli olur" test kurucusunda kaybolmaz, toplam satırının sağına geçti. Eski "Sınır N · +" düğmesinin yeri burası. "OYUN SIRASI" ve "Toplam … el" yerinde kaldı.

Sunucu: değişiklik yok (f96bdae'deki test). Worker dağıtımı gerekmez.

Denendi (812×375 ve 1280×720, gerçek dokunuşla):
- 20 → −1 → 19; −5 → 17 (düğmenin altına yakın dokunuşla, kaydırılmış alan); −1 → soluk + "Önce el sayısını azalt (17 el seçili)".
- Bir el çıkarılınca (16) −1 tekrar çalıştı.
- +5'lerle 30'a çıktı; +1 → soluk + "En fazla 30 el".
- 1280'de 30 → −5, −5 → 20 (taslak birikti) → −1 → 19 → +1 → 20.
- Yerel sunucu bu profili test oyuncusu tanımadığı için kurucu bayrağı ve sunucu cevabı tarayıcıda taklit edildi (lobi mesajı 250 ms gecikmeyle). Sunucu tarafı core testiyle doğrulandı.

Not (otomasyon): aynı karede art arda gelen sentetik dokunuşlarda ikinci dokunuş, yeniden çizilen panelin altına düşebiliyor (Phaser yeni düğmeleri bir sonraki karede dokunuşa açar). Bu yüzden bir kez koltuk değişti. Bu bugünkü ± düğmeleri için de aynı. İnsan dokunuşları kareler arası geldiği için görülmedi.

Görüntüler: `docs/ui-cila/sinir-dugmeleri/kod-*`.

Denenmedi: gerçek test oyuncusu hesabıyla canlı sunucu; telefon cihazı.

**Durum §45 koruma (2026-12-07, görev chati; f764be0 + düzeltme bc31fc6, yayınlanmadı):** yukarıdaki otomasyon notundaki geçiş kapatıldı.
- Panel her yeniden çizildiğinde (± düğmeleri, el seçimi vb.) panelin altına görünmez tam ekran bir engel konur. Engel yeni düğmeler dokunuşa açılana dek (sonraki karenin başı) açık kalır, sonra kapanır. O arada gelen dokunuş alttaki koltuklara ve düğmelere geçmez.
- İlk sürümde (f764be0) engel panel açık kaldıkça açıktı ve panelin dışına dokunup kapatmayı da yutuyordu. bc31fc6 ile engel yalnız o ara için açık; dışarı dokununca kapanma geri geldi.
- Denendi (yerel sunucu, bekleme odası, kurucu):
  - Panel açıkken engel kapalı, en üstteki nesne karartma.
  - Yeniden çizimle aynı karede en üstteki nesne engel; iki kare sonra engel kapalı, karartma yine en üstte.
  - Panelin dışına gerçek tıklama paneli kapattı; engel de kalktı.
- Denenmedi: telefonda gerçek hızlı ± basışı. Tarayıcı paneli küçük (278×272) olduğundan görüntü alınmadı; yukarıdakiler sahnenin dokunma testiyle ölçüldü.

## 46. İstişare: maçtan çıkış cezası uyarısı, online oyun düğmesinde sayaca dönüşür (2026-12-06)

Kullanıcı (§38 koyu kart uyarılarını gördükten sonra, aynen): "örnek olarak maç çıkış cezası gösterilince maç arama butonunun üstünde veya bir yerinde smooth dikdörtgen bir biçime dönüşerek sayaç olacak"

| # | Karar | Durum |
|---|---|---|
| S1 | Menüde maçtan çıkış cezası kartı ("−100 KP · 1 dk online oyuna giremezsin") gösterildikten sonra kaybolmaz; yumuşak bir geçişle küçülüp dikdörtgen bir sayaca dönüşür. | ✅ |
| S2 | Sayaç maç arama (ONLINE OYNA) düğmesinin üstünde ya da hemen yanında durur ve kalan süreyi geri sayar. | ✅ (tam yer tasarımda) |
| S3 | Süre bitince sayaç yumuşakça kaybolur, düğme normale döner. Sayaç sürerken düğmeye basılırsa bugünkü gibi girilmez; sayaç kısa bir sallanmayla dikkat çeker (ayrı uyarı kartı açmaya gerek kalmaz). | 📐 |
| S4 | Menüye ceza sürerken dönülürse (ya da uygulama yeniden açılırsa) kart animasyonu olmadan doğrudan sayaç görünür. | 📐 |
| S5 | "Örnek olarak": aynı kalıp (uyarı kartı → kalıcı küçük gösterge) süreli başka durumlar için de kullanılabilir olsun; bileşen buna göre yazılır. Bugün bilinen tek süreli durum çıkış cezası; başkaları kullanıcıya sorulmadan eklenmez. | 📐 |
| S6 | Önce tasarım: 812 ve 1280'de üç kare (kart, dönüşürken, sayaç) ve 2 yer seçeneği (düğmenin üstünde şerit / düğmenin içinde). Düğmenin yeri, boyu ve çevresindeki hiçbir şey kaymaz. "Animasyon az"da dönüşüm yok, doğrudan sayaç. | 📐 |

**Durum §46 (2026-12-07): tasarım ✅, seçim bekleniyor; kod yazılmadı.** Görüntüler `docs/ui-cila/ceza-sayaci/` (her seçenek için 812 ve 1280'de 1-kart, 2-dönüşürken, 3-sayaç). Kareler menünün üstüne geçici çizimle hazırlandı; profil değiştirilmedi.
- **Ortak akış:**
  - Kart bugünkü yerde, bugünkü metinle çıkar ("−100 KP · Maçtan çıkış cezası · 1 dk online oyun yok"). Düğme o anda kilitli görünüme geçer (gri, kilit simgesi).
  - Kartın normal süresi (~2,5 sn) dolunca kapanmaz. Çerçevesi ~450 ms'de yumuşakça küçülüp sayacın yerine kayar: konum, boy ve köşe yuvarlaklığı birlikte değişir. Kartın yazısı ilk yarıda söner, sayaç yazısı ikinci yarıda belirir. İnişte hafif bir "oturma" (1,04 → 1).
  - "Animasyon az"da dönüşüm yok, sayaç doğrudan belirir. Menüye ceza sürerken dönülünce de kart yok, doğrudan sayaç (S4).
  - Süre bitince sayaç ~250 ms'de söner, düğme yeşil "ONLINE OYNA"ya döner (S3).
  - Bileşen genel yazılır (S5): uyarı kartı + bitiş anı + hedef dikdörtgen + her saniye yazı. Bugün yalnız çıkış cezası kullanır.
- **A. Düğmenin üstünde şerit** (`*-A-*`): 300×48 koyu şerit, kırmızı çerçeve, "🔒 Online · 00:58" (26 px). Düğmenin üst kenarına 12 px biner; "KURAL OKEY" etiketiyle düğme arasındaki boşluğa oturur. Düğme gri ve kilitli, yazısı "ONLINE OYNA" kalır. Bu sürede düğmenin üstündeki alt yazı görünmez. 812'de şerit "KURAL OKEY" etiketine değecek kadar yakın; yazı ~13,5 px.
- **B. Düğmenin içinde** (`*-B-*`): düğme yerinde ve boyunda kalır, gri çerçevesi görünür. İçine 330×72 koyu dikdörtgen oturur: "🔒 00:58" (34 px, 812'de ~17,7 px). Düğmenin üstündeki alt yazı bugünkü gibi kalır: "Maçtan çıkış cezası · ayrıntı için dokun". Bugün de geri sayım düğmenin içinde yazıyor ("CEZA 00:58"); B bunun kart dönüşümlü hâli.
- **Öneri: B.** Daha büyük ve okunur, logonun altını kalabalıklaştırmaz, bugünkü alışkanlığı sürdürür.
- **Açık nokta:** bugün kilitliyken düğmeye basınca ceza ayrıntı penceresi açılıyor. S3 ise "sayaç sallanır, ayrı kart yok" diyor. Önerim: basınca sayaç sallanır ve ayrıntı penceresi bugünkü gibi açılır, özellik kaybolmasın. Alternatif: yalnız sallanır, ayrıntı penceresi kalkar.

**Durum §46 kod (2026-12-07, görev chati): A uygulandı, yayınlanmadı.** S3 düzeltilmiş hâliyle: basınca şerit sallanır ve ayrıntı penceresi bugünkü gibi açılır.
- **Bileşen (S5):** `apps/client/src/ui/timedStrip.ts` `TimedStrip`. Girdi: kalan süre, hedef dikdörtgen, her saniyenin yazısı, simge, renk, isteğe bağlı kart, dokunma ve bitiş. Kart verilirse bugünkü uyarı kartı bugünkü süresince görünür, sonra `takeNotice` (`notice.ts`, yeni) kartı uyarı yuvasından alır ve 450 ms'de şeride dönüşür. Kart dokunularak kapatıldıysa şerit doğrudan belirir. Bugün yalnız menüdeki çıkış cezası kullanıyor.
- **Menü (A):**
  - Şerit 300×44, merkezi (640, 280); üst kenarı 258, "KURAL OKEY" etiketinin alt kenarı 253. 812'de aralarında ≈2,6 CSS px boşluk var, değmiyor. Tasarımdaki 48 yükseklik bu yüzden 44 oldu.
  - Yazı 26 px (812'de ≈13,5 CSS px). Düğmenin, etiketin ve logonun yeri ve boyu değişmedi. Şerit sürerken düğmenin üstündeki alt yazı gizli, süre bitince geri gelir.
  - Menü açılışında şerit, oyna alanıyla birlikte 600 ms'de kendi solmasıyla gelir.
- **Dokunma:** düğmeye ya da şeride dokununca şerit ±6 px sallanır ve ceza ayrıntısı açılır. Dokunuşta şeridin yazısı hemen tazelenir; şerit ile ayrıntıdaki süre aynı (ör. "15:12" / "15 dk 12 sn"). Dönüşüm sürerken dokunulursa ayrıntı açılır, şerit yolundan sapmaz.
- **Süre bitince:** şerit 250 ms'de söner, düğme yeşil "ONLINE OYNA"ya döner, alt yazı geri gelir.
- **"Animasyon az":** kart bugünkü gibi görünür ve kapanır, şerit doğrudan belirir, dönüşüm yok.
- **Denendi** (812×375 ve 1280×720, gerçek tıklamayla):
  - menüye ceza sürerken dönüş (S4, yeniden yükleme);
  - kart → dönüşüm → şerit;
  - düğmeye dokunma; şeride dokunma (1280); dönüşüm sırasında dokunma (1280);
  - sürenin bitişi (812); "Animasyon az" (812).
- **Görüntüler** `docs/ui-cila/ceza-sayaci/`:
  - 812: `kod-812-{1-dogrudan-serit, 2-dokununca-sallanir-ayrinti, 3-kart, 4-donusurken, 5-serit, 6-sure-bitti, 7-animasyon-az}`
  - 1280: `kod-1280-{1-dogrudan-serit, 2-kart, 3-donusurken, 4-serit, 5-dokununca-sallanir-ayrinti}`
  - Dönüşürken kareleri tween yarıda durdurularak alındı.
- **Denenmedi:**
  - Gerçek bir online maçtan çıkıp cezayla menüye dönüş. Ceza, aynı kayıt (`leavePenalty`) ve profildeki kilit süresiyle kurularak denendi.
  - Telefonda gerçek akış.
- **Gözlem:** dönüşümün ortasında çerçeve ~200 ms logo ve etiketin üstünden geçiyor (kart üstte, şerit altta olduğu için).

## 47. Hata: dokunarak yere inme, "Öner'den sonra istemediğimi dokunup geri al" yolunu bozdu (2026-12-06)

Kullanıcı canlıda (6a012cc, §39 C) denedi (aynen): "dokunarak yere inme oyunu bozmuş gibi, önceden öner diyip istemediklerimi geri almak için dokunurdum, şimdi boş yere önerdekilerin hepsini yere koymuş oldum"

| # | Madde | Durum |
|---|---|---|
| G1 | Kök sebep: §39 C'de perler yetiyorken hazırlıktaki pere ya da şeridin boş yerine dokunmak "Kuralı Aç / Yere Koy" sayılıyor; eskiden pere dokunmak o peri ıstakaya geri alırdı. Görev chati çakışmayı raporlamıştı, istişare bunu kullanıcıya yazdı ama sonuç oyunu bozuyor: istenmeyen perler geri dönüşsüz yere iniyor. | 🔧 |
| G2 | Eski yol geri gelir: hazırlıktaki bir perin taşlarına dokunmak her durumda o peri ıstakaya geri alır (Öner, Per Ekle ve sürükleyerek hazırlananlar için aynı). | 🔧 (kullanıcı onayı bekleniyor) |
| G3 | Şeridin/alanın boş yerine dokunmak hiçbir şey indirmez. | 🔧 |
| G4 | Dokunarak onay yalnız açıkça düğme gibi görünen etiketle olur ("Kuralı Aç ✓ · dokun" / "Yere Koy · dokun" işareti; ≥44 px dokunma alanı) ya da sağdaki butonla. Böylece §39 C'nin amacı (bıraktıktan sonra yakında tek dokunuşla onay) korunur. | 📐 (kullanıcıya soruldu) |
| G5 | Aynı kural §43 A'ya (el açıldıktan sonra altın alan, henüz yayınlanmadı) da uygulanır: taşlara dokunmak geri alır, etikete dokunmak indirir. §43'ün yayını bu düzeltmeye kadar bekler. | 📐 |

**§47 kullanıcı kararı (2026-12-06):** soru "Pere dokunmak geri alsın, yere indirme yalnız etiket ve butonla mı olsun?" → cevap (aynen): "Dokunarak inmeyi kaldır". G4 düşer.

| # | Karar | Durum |
|---|---|---|
| G6 | Dokunarak yere indirme tümden kalkar (§39 C geri alınır): ne şeride, ne pere, ne etikete dokunmak per indirir. Yere indirme yalnız sağdaki butonla ("Kuralı Aç / Çiftleri Aç / Yere Koy") ve bugünkü sürükle-bırak kısayoluyla (el açılmadan önce kural tam karşılanınca bırakınca iner) olur. | ✅ |
| G7 | Hazırlıktaki perin taşlarına dokunmak her durumda o peri ıstakaya geri alır (eski yol); boş yere dokunmak hiçbir şey indirmez. | ✅ |
| G8 | §43 A (el açıldıktan sonra altın alan) kalır ama dokunuşla inmez: per alanda bekler, etiket tıklanamaz bir yönlendirmeye döner ("Yere Koy'a bas"), buton yanıp sönerek gösterilir. Kullanıcının §43'teki "Her zaman dokunuş ister" cevabı bu kararla "her zaman onay ister, onay butonla" olarak okunur; kullanıcıya açıkça yazıldı. | 📐 |
| G9 | Durum yazıları ve öğretici metinlerinden "dokun" ifadeleri çıkar. | 📐 |

**Durum §47 kod ✅ (2026-12-07, görev chati; commit 33598e0, push yok):**
- **Kaldırılan (G6):** şeride, hazırlık alanına, hazırlıktaki pere ve etikete dokunarak indirme. İndirme yalnız sağdaki butonla ("Kuralı Aç / Çiftleri Aç / Yere Koy") ve el açılmadan önceki sürükle-bırak kısayoluyla olur (kural tam karşılanınca bırakınca iner; bugünkü gibi).
- **Geri gelen (G7):** hazırlıktaki perin taşına dokunmak her durumda o peri ıstakaya geri alır. Öner, Per Ekle ve sürükleyerek hazırlananlar için de aynı. Boş yere dokunmak hiçbir şey indirmez; seçili taş varsa yalnız seçimi bırakır (§33).
- **Etiket (G8):**
  - Şeritte: perler yetiyorsa yeşil 'Hazır · "Kuralı Aç"a bas' (Çift Eli'nde "Çiftleri Aç"). Yetmiyorsa bugünkü kırmızı "AÇILMADI".
  - Yerde (§43 altın alan): altın '"Yere Koy"a bas'.
  - İkisi de tıklanamaz. Buton yanıp söner.
- **Metinler (G9):**
  - Durum yazısı: 'Perlerin hazır · "…"a bas'.
  - Öğretici, beş adım: "altın alana dokun" yerine "Yere Koy'a bas". Öğreticinin "Şimdi bas" ışığı zaten butondaydı.
  - "taş seçip pere dokunarak işle" yazısı kaldı: işleme dokunuşla çalışmaya devam ediyor, yere indirme değil.
- **Denendi (gerçek tıklamayla):**
  - 812×375, 3'lü Küt:
    - Öner küt'ü hazırladı, sarı 3-4-5 Per Ekle ile eklendi.
    - Şeridin boş yerine dokunuldu: hiçbir şey inmedi. Sarı pere dokunuldu: ıstakaya döndü.
    - Kalan hazır küt'ün etiketine ve boş şeride dokunuldu: inmedi. Küt'e dokunuldu: geri döndü.
    - Öner, sonra "Kuralı Aç" butonu: açıldı.
  - El açıldıktan sonra (yeni sıra konsoldan kuruldu): Per Ekle ile altın alan geldi. Etikete, alan kenarına, boş yere dokunuldu: inmedi. Pere dokunuldu: geri döndü. Yeniden Per Ekle, "Yere Koy": indi.
  - 1280×720, Çift Eli: Öner 5 çifti hazırladı. Etikete ve boş şeride dokunuldu: inmedi. Bir çifte dokunuldu: geri döndü (4 çift, "AÇILMADI"). Öner, "Çiftleri Aç": açıldı.
  - 1280×720, öğretici ("Okeyle per, son taşla bit" bölümü): metin yeni. Etikete dokunuldu: inmedi. "Yere Koy": indi, öğretici sonraki adıma geçti.
- **Test:** 22 dosya / 218 test geçti (`--testTimeout=60000`; tarayıcı açıkken bot simülasyonları 5 sn sınırını aşıyordu, mantık değişmedi), tsc temiz (core, client, server, worker).
- **Görüntüler** `docs/ui-cila/dokunarak-inme-kalkti/`:
  - `812-{1-oner-hazir-butona-bas,2-istenmeyen-pere-dokununca-geri,3-butonla-acildi,4-actiktan-sonra-yere-koya-bas,5-actiktan-sonra-pere-dokununca-geri}.jpg`
  - `1280-{1-cift-eli-hazir-butona-bas,2-cift-eli-cifte-dokununca-geri,3-ogretici-yere-koya-bas}.jpg`
- **Denenmedi:** online masa (istemci içi değişiklik, protokol aynı), sürükle-bırak kısayolunun yeniden denenmesi (kod yolu değişmedi).

## 48. İstişare: arka plan karartması her zaman yerinde belirir (fade); kayarak gelmez (2026-12-07)

Kullanıcı (aynen): "ayarla tıkladıktan sonra alt pencereden çıkan ayarlar penceresi ile arka plan yukarı doğru çıkıyor, arka plan efektleri fade in olsun, aşağıdan sağdan soldan gelmesi kötü duruyor. Bunu oyun yapım sürecinin ana odağı da yap, arka plan gölgelendirmeyi böyle yapalım"

| # | Karar | Durum |
|---|---|---|
| F1 | Hata: bekleme odasında "Ayarla"ya basınca alttan çıkan Ayarlar paneliyle birlikte arka plan karartması da aşağıdan yukarı kayıyor. Karartma kaymaz; yerinde, saydamlıktan belirir (fade in), kapanırken söner (fade out). Panel kendi hareketini (alttan çıkma) korur. | ✅ 🔧 |
| F2 | Genel kural (bütün oyun, kalıcı tasarım ilkesi): arka plan karartması/gölgelendirmesi ve benzeri arka plan efektleri hiçbir ekranda aşağıdan, sağdan ya da soldan kayarak gelmez; her zaman tam ekran yerinde durur ve yalnız saydamlığı değişir. Yeni yazılan her pencere, panel, kart ve sekans bu kurala uyar. | ✅ |
| F3 | Tarama: bütün sahnelerdeki (menü, bekleme odası, masa, profil, mağaza, el sonu, sonuçlar, öğretici, izleyici, onay pencereleri, yükleme/güncelleme) karartma ve arka plan efektleri listelenir; kayan ya da ölçeklenerek gelenler F2'ye çevrilir. Karartma içerikle aynı kapsayıcıda olduğu için kayıyorsa ayrı katmana alınır. | 📐 |
| F4 | Tek ortak yardımcı (ör. `ui/backdrop`): süre ≈180–220 ms giriş, ≈150 ms çıkış; "Animasyon: az"da anında. Karartma dokunuşu yutma davranışı (dışına dokununca kapanma vb.) bugünkü gibi kalır. | 📐 |
| F5 | İlke GORSEL.md'ye "Arka plan karartması" başlığıyla yazılır; sonraki tasarım raporlarında kontrol maddesi olur. | 📐 |

**Durum §48 (2026-12-07): F1–F5 kod ✅.**
- **Yardımcı (F4):** `ui/backdrop.ts`.
  - `sheetIn`/`sheetOut`: karartma yerinde belirir ve söner, panel iç kapsayıcıda kayar.
  - `backdropIn`/`backdropOut`: ayrı katmandaki karartmalar için.
  - Giriş 200 ms, çıkış 150 ms; "Animasyon: az"da anında.
- **Tarama (F3), karartması kayan iki yer bulundu ve çevrildi:**
  1. Bekleme odası "Ayarla" paneli (F1). Karartma panelle birlikte 260 birim kayıyordu. Şimdi yerinde belirip sönüyor; panel alttan çıkıp aşağı iniyor (açılış 220 ms, kapanış 150 ms).
  2. Menü "Botlarla Oyna" penceresi. Karartma pencereyle birlikte 60 birim kayıyordu. Şimdi yerinde beliriyor; kapanışta da 150 ms'de sönüyor (önce anında yok oluyordu).
- **Tarama, uyumlu bulunanlar (değişmedi ya da yalnız süre birleşti):**
  - `popIn` ile açılan bütün pencereler (karartma zaten yalnız solarak geliyordu):
    - menü: ayarlar, hediye kodu, hesap silme, online türü, maç bulundu, devam, deneyim, Küt teklifi, öğretici seçimi;
    - lobi: eller ve kural seçimi;
    - profil: rozet;
    - masa: onay, el sonu, sonuçlar, puanlar, menü, oyuncu (`openOverlay`);
    - ödül ve test oyuncusu pencereleri.
  - Yalnız saydamlıkla gelenler: lobi "Sunucuya bağlanılıyor", menü "Nasıl oynanır", masa ıstaka görünümü, öğretici kartları, §40 kural kartı karartması, okey kutlaması. Öğreticinin spot karartması yerinde ve anında görünür (kaymaz).
  - Profil satın alma sayfası zaten ayrıydı (karartma solar, sayfa kayar); süreleri yardımcıya bağlandı (200/150).
  - Karartması olmayan hareketli parçalar kapsam dışı: §34 dağıtma, masadaki "İSTE/PAS" kartı (karartmasız), güncelleme kartı, ödül şeridi, öğretici kutusu.
- **Not:** `popIn` pencerelerinin çoğu kapanırken anında yok oluyor (kayma yok). Hepsine 150 ms sönme eklemek ayrı bir değişiklik; istenirse yapılır.
- **Denendi:** 812×375 ve 1280×720'de gerçek dokunuşla.
  - "Ayarla" açıldı; açılış yavaşlatılıp yarı açıkken çekildi. Karartmaya dokununca kapandı.
  - "Botlarla Oyna" açıldı ve karartmaya dokununca kapandı.
  - "Önce" kareleri eski davranışın aynı anının taklidi: kapsayıcı aynı mesafede kaydırıldı.
- **Görüntüler:** `docs/ui-cila/karartma/`.
- **Denenmedi:** "Animasyon: az" açıkken; telefon cihazında.

**Durum §48 kapanış sönmesi (2026-12-07, görev chati; 68c2869, yayınlanmadı):** yukarıdaki nottaki ayrı değişiklik yapıldı.
- `popOut` (`ui/text.ts`): kapanış başlar başlamaz pencerenin dokunuşları kapanır (ikinci basış işlenmez), pencere karartmasıyla birlikte 150 ms'de yerinde söner, sonra kaldırılır. "Animasyon: az"da anında kalkar.
- Bağlananlar:
  - menü: ayarlar, online türü, yarım oyun, deneyim, kısa öğretici, öğretici seçimi, nasıl oynanır, geri tuşu, maç bulundu;
  - lobi: oynanacak eller, el seçici;
  - profil: rozet ayrıntısı;
  - masa: `closeOverlay` (onay, el sonu, sonuçlar, puanlar, menü, oyuncu);
  - test aracı paneli, günlük ödül.
- "Maç bulundu" güncellenip yeniden çizilirken eskisi sönmeden hemen kalkar (üst üste iki pencere görünmesin).
- Denendi (yerel): pencere kapanışta yerinde sönüp kalktı; "Animasyon: az"da anında kalktı.
- Denenmedi: telefonda; görüntü alınmadı (tarayıcı paneli küçük).

## 49. Hata: kasma sonrası atılan taş atma yuvasının yanında büyük hâlde havada kaldı (2026-12-07)

Kullanıcı ekran görüntüsüyle bildirdi (aynen): "bir kasma sonucunda atılan taş bu şekilde havada kaldı sonraki turlarda düzeldi, sebebi ne olabilir, kasma sonrasında ve sunucu bağlantısı ile ilgili mi"

Görüntüde: kendi atma yuvasında (sağ alt, "AT") önceki atılan mavi 9 duruyor; hemen soluna binmiş, ıstaka boyunda (yuvadaki taştan büyük) bir mavi 4 var. Masa "Gül" görünümünde, karşıda Bot Ayla, deste 32. Sonraki turlarda kendiliğinden düzelmiş.

| # | Madde | Durum |
|---|---|---|
| K1 | Kök sebep bulunacak. İstişarenin ilk okuması (doğrulanmadı): taş atma yuvasına bırakıldıktan sonra sürüklenen/uçan taş görseli yuvadaki yerine ve boyuna geçmeden kaldı; kasma sırasında geçiş (tween) yarıda kesildi ya da durum güncellemesi geçiş bitmeden gelip eski görseli sahipsiz bıraktı. Çevrimiçiyse sunucu cevabının gecikmesi de aynı sonucu verebilir. | 🔧 |
| K2 | Yeniden üretme denemeleri: atma sırasında kare düşürme (CPU kısma), sekmeyi arka plana alıp dönme, çevrimiçi odada bağlantıyı kısa kesip dönme, atma animasyonu sürerken ikinci durum mesajı. | 📐 |
| K3 | Düzeltme ilkesi: her durum güncellemesinde masadaki taş görselleri durumla eşitlenir; sahipsiz kalan (elde de, yerde de, atıkta da olmayan) görsel yok edilir; yarım kalan geçiş hedefine oturtulur. | 📐 |

**Durum §49 (2026-12-07, görev chati; b57bb85, yayınlanmadı): kök sebep bulundu ve düzeltildi.**
- **Kök sebep (K1), koddan doğrulandı.** Yalnız çevrimiçi masada olur; kasma ya da gecikme pencereyi genişletir.
  1. Oyuncu taşı atar. İstemci durumu değiştirmez, sunucunun onayını bekler; taş görseli ıstakada kalır.
  2. Onay gelmeden oyuncu aynı taşı yeniden sürüklemeye başlar.
  3. Onay gelir, taş ıstakadan atma yuvasına geçer. Masa çizimi (`TileLayer.sync`) sürüklenen taşı "sürükleniyor" diye atlar. Phaser'da taşın dokunulabilirliği kapanınca sürükleme sessizce düşer, sürükleme bitti olayı gelmez. Bu yüzden "sürükleniyor" işareti hiç temizlenmez.
  4. Taş parmağın son yerinde, ıstaka boyunda (1,12×) kalır. Görüntüdeki gibi atma yuvasının yanına biner.
  5. Taş atma yığınının görünen kısmından çıkınca ya da biri alınca kendiliğinden düzelir ("sonraki turlarda düzeldi").
  - Botlu (çevrimdışı) oyunda olmaz: orada atış durumu anında değiştirir, aynı taşı yeniden sürükleme fırsatı kalmaz.
- **Düzeltme (K3):**
  - Masa çizimi: elde olmayan bir taşın "sürükleniyor" işareti temizlenir, taş hedefine (yuvaya, kendi boyunda) gider.
  - Her durum güncellemesinde: sürüklenen taşlardan biri elden çıktıysa sürükleme iptal edilir (grup sürükleme, ray, basılı tutma odağı dahil). Elde kalan taşların sürüklemesi düzgünce bitirilir.
  - İptal edilmiş sürüklemenin geç gelen hareket ve bırakma olayları işlenmez.
- **Denendi (yerel istemci):**
  - Taş sürüklenirken atılmış gibi durum güncellemesi verildi. Taş yuvaya, yuva boyunda (0,44×) indi; havada kalmadı.
  - Normal sürükle-bırak atış çalışıyor.
  - Tip denetimi temiz.
- **Denenmedi:**
  - Gerçek gecikmeli çevrimiçi masada yeniden üretme (K2: kare düşürme, sekme değiştirme, bağlantı kesme).
  - Birden çok taşlı grup sürüklemede elden çıkma.

## 50. Test oyuncusu: iptal hatası ve test araçları alanı (2026-12-07)

Kullanıcı (aynen): "tester şifresi girerken iptal basınca şifre yanlış hatası veriyor, zaten iptal bastım şifreyi girmedim. Tester alanına daha çok eklenti olsun, kendine sıraya girme cezası ekle, sıra cezasını kaldır, görevleri resetle gibi birçok seçenek olmalı, test edilebilecek sistemleri yönetebilelim"

| # | Karar | Durum |
|---|---|---|
| T1 | Hata: test oyuncusu şifresi sorulurken İptal'e basınca "şifre yanlış" uyarısı çıkıyor. İptal (ve boş bırakıp kapatma) hiçbir uyarı göstermez, hiçbir istek göndermez. | ✅ 🔧 |
| T2 | Test oyuncusu alanına "Test araçları" eklenir: test edilebilecek sistemleri oradan yönetiriz. Kullanıcının saydıkları: kendine sıraya girme (maçtan çıkış) cezası ekle, sıra cezasını kaldır, görevleri sıfırla. | ✅ |
| T3 | İstişarenin önerdiği ek araçlar (kullanıcı "gibi birçok seçenek" dedi; liste tasarımda gösterilip onaylatılır): KP ekle/çıkar ve sıfırla; günlük/haftalık görev ilerlemesini tamamlanmış yap; rozetleri sıfırla; kozmetik sahipliğini sıfırla / hepsini aç; öğretici ve ilk ipuçlarını (§30 B4 vb.) sıfırla; günlük ödül/video ödülü sayaçlarını sıfırla; "yeni sürüm hazır" kartını elle göster; uyarı kartı türlerini elle göster; botlu oyunda eli/kuralı seç (belirli ele atla), elde 22+ taş kur (ray testi), dağıtan ben olayım; çevrimiçi odada bağlantıyı kes/geri bağlan; yerel kaydı tümden sıfırla (onaylı). | ✅ |
| T4 | Güvenlik: araçlar yalnız test oyuncusu yetkisi açık hesapta görünür ve yalnız o hesabın kendi verisini etkiler; başka oyuncuyu, ortak odayı ya da başkasının bakiyesini değiştiren araç yok. Sunucuda tutulan değerler (KP, ceza vb. hangileri sunucudaysa) için sunucu test yetkisini kendisi doğrular; istemciye güvenilmez. Şifre hiçbir yere yazılmaz, görev chati şifreyi bilmez. | ✅ |
| T5 | Geri dönüşü olmayan araçlar (sıfırlamalar) onay ister; her araç ne yaptığını uyarı kartıyla (başarı türü) bildirir. | ✅ |
| T6 | Önce tasarım: aracın nerede duracağı (profil → test oyuncusu bölümü) ve liste düzeni 812 ve 1280'de görüntüyle; hangi değerlerin yerelde, hangilerinin sunucuda tutulduğu tabloyla. Onaydan sonra kod. T1 düzeltmesi beklemeden yapılır. | ✅ |

**Durum §50 T1 (2026-12-07, görev chati; 49ebaad, yayınlanmadı): ✅.**
- Sebep: şifre sorusu iptal ile yanlış şifreyi ayırmıyordu; ikisi de "olmadı" dönüyordu.
- Şimdi İptal, boş bırakıp kapatma ve Esc uyarısız kapanır; şifre denetlenmez. "Şifre yanlış" yalnız yanlış şifrede çıkar.
- Denendi (yerel, test bayrağı geçici açılarak): İptal ve boş gönderme uyarı vermedi; yanlış şifre "Şifre yanlış" dedi. Doğru şifre denenmedi (şifre görev chatinde yok); o yol değişmedi.
- T2–T6 tasarımı sırada; kod yazılmadı.

**Durum §50 T2–T6 tasarım (2026-12-07, görev chati): 📐 onay bekleniyor; kod yazılmadı.**

Görüntüler `docs/ui-cila/test-araclari/`, her biri 812 ve 1280:
- `0-bugun`: bugünkü pencere;
- `1-cezalar` … `6-oyun`: altı sekmenin taslağı;
- `7-onay`: sıfırlama onayı.

Taslak menünün üstüne geçici kodla çizildi, profil değiştirilmedi.

Yer:
- Giriş noktası bugünkü gibi kalır: Ayarlar'ın sol altındaki test düğmesi, sonra şifre. Profil sayfasına taşımadım; orada test bölümü yok, Ayarlar'daki giriş kaybolmasın.
- Yeni: masa menüsüne de aynı test düğmesi eklenir (yalnız test oyuncusunda). "Oyun" sekmesindeki araçlar masada çalışır.

Düzen:
- 460×470'lik pencere, 1180×664'lük sekmeli pencereye dönüşür.
- Solda altı sekme: Cezalar, Hesap, Görevler, Öğretici, Ekranlar, Oyun.
- Sağda sekmenin araçları; her sekmede en çok 5 satır, kaydırma yok.
- Her satırda başlık, bir iki satır açıklama, varsa şimdiki değer ("Kilit yok", "12.400 KP", "2/5 izlendi") ve sağda düğmeler.
- Bugünkü üç araç (+100.000 KP, Rozet Aç, Odaları Gizlice İzle) ve "İsim değiştirme sınırsız" notu yerinde: Hesap ve Oyun sekmelerinde.

Dokunma alanları (812×375'te 1 CSS px ≈ 1,92 dünya px):
- Sekmeler 232×78 görünür; dokunma alanı 232×92, ≈48 CSS px.
- Satır düğmeleri 64 yüksekliğinde görünür; dokunma alanı satır boyu 94, ≈49 CSS px. En dar düğme 86 genişlikte, ≈45 CSS px.

Yazılar (812'de):
- Satır başlığı 22 (≈11,5 CSS px).
- Açıklama 15 (≈7,8 CSS px). Bugünkü penceredeki notla aynı boy ama telefonda küçük. İstenirse 17'ye çıkar; o zaman bazı açıklamalar tek satıra iner.

Sekmeler ve araçlar (T2 kullanıcının istedikleri, T3 önerilenler):

| Sekme | Araç | Ne yapar |
|---|---|---|
| Cezalar | Ceza muafiyeti: Açık / Kapalı | Bugün test oyuncusu hiç ceza almıyor (kod `tester` ise cezayı atlıyor). Kapatınca normal oyuncu gibi cezalanır. Kendine ceza verebilmek için gerekli (T2). |
| Cezalar | Kendine çıkış cezası ver: 1 dk / 5 dk / 10 dk | Gerçek basamaklar: −100 / −250 / −500 KP ve kilit. Menüde §46 kartı ve şeridi gerçek akışla çıkar (T2). |
| Cezalar | Kısa ceza: 15 sn | KP kesilmez. Şeridin süre bitişini hızlı denemek için. |
| Cezalar | Cezayı kaldır | Kilit ve ceza basamağı sıfırlanır (T2). |
| Cezalar | İlk el hakkını yenile | İlk elden cezasız çıkış hakkı (60 dk kuralı) geri gelir. |
| Hesap | Küt Puanı: +100.000 (bugünkü) / +1.000 / −1.000 / 0 | Bakiye. |
| Hesap | Rozetler: Rozet Aç (bugünkü) / Sıfırla | |
| Hesap | Kozmetikler: Hepsini aç / Sıfırla | Sıfırlayınca ücretsiz olanlar kalır, takılı olan ücretsize döner. |
| Hesap | Seviye: +1 seviye | XP eklenir. |
| Hesap | Yerel kaydı tümden sıfırla | İki adımlı onay; açık nokta 2'ye bakın. |
| Görevler | Görevleri sıfırla: Günlük / Haftalık | (T2) |
| Görevler | Görevleri tamamla: Günlük / Haftalık | Hepsi "ödülü al" durumuna gelir. |
| Görevler | Günlük ödül: Yenile / Seri +1 | |
| Görevler | Video ödülleri: Sıfırla | Bugünkü sayaç. |
| Görevler | Çay parası: Yenile | |
| Öğretici | Uzun öğretici ilerlemesi: Sıfırla | |
| Öğretici | İlk açılış: Sıfırla | Deneyim sorusu ve "Nasıl oynanır" yeniden çıkar. |
| Öğretici | Masa ipuçları: Sıfırla | Kural ipucu vb. |
| Öğretici | Deneyim: Değiştir | Bugünkü pencereyi açar. |
| Ekranlar | "Yeni sürüm hazır" kartı: Göster | |
| Ekranlar | Uyarı kartları: Başarı / Uyarı / Ceza | |
| Ekranlar | Ödül gösterimi: Göster | |
| Ekranlar | Maçtan çıkış kartı → sayaç: Göster | Ceza verilmez, yalnız görünüm. |
| Oyun | Odaları gizlice izle | Bugünkü araç. |
| Oyun | Belirli ele atla | Yalnız botlu oyun. |
| Oyun | Elde 22 taş kur | Yalnız botlu oyun; ray testi. |
| Oyun | Dağıtan ben olayım | Yalnız botlu oyun. |
| Oyun | Bağlantıyı kes: 5 sn | Yalnız online odada; kendi bağlantını koparır, kendiliğinden döner. |

Menüde açılınca Oyun sekmesinin masa araçları soluk görünür ve "masada çalışır" notu çıkar (`6-oyun`).

Kurallar:
- **T5:** sıfırlamalar `7-onay`daki gibi onay ister ("Geri alınamaz"). Her araç sonucu başarı türü uyarı kartıyla bildirir (ör. "Test: 1 dk ceza verildi · −100 KP").
- **T4:**
  - Araçlar yalnız `tester` profilinde ve şifre açıldıktan sonra görünür.
  - Online'da yalnız kendi bağlantını koparır. Ortak odanın durumunu, başka oyuncuyu ya da sırayı değiştiren araç yok. Botlu oyun araçları yalnız LocalController'da çalışır.

Nerede tutuluyor (T6):

| Değer | Nerede | Sunucu denetler mi | Sunucu değişikliği |
|---|---|---|---|
| KP, XP/seviye, rozetler, kozmetikler, görevler, günlük ödül, video sayacı, çay parası, çıkış cezası (`leaves`), isim hakları, uzun öğretici ilerlemesi, deneyim | Cihaz: `kut-profile`. Hesap varsa bütün profil bulut yedeğine gider (AccountDO `/v1/profile`, rev ile). | Hayır. Sunucu profili yalnız saklar; içeriğine bakmaz. Online kilidi de yalnız istemcide denetleniyor. | Gerekmez |
| Öğretici bitti, "Nasıl oynanır" görüldü, masa ipuçları (`kut-tutorial-done`, `kut-seen-howto`, `kut-rule-hint`) | Yalnız cihaz, yedeklenmez | – | Gerekmez |
| "Yeni sürüm hazır" bayrağı (`kut-update`) | Yalnız cihaz | – | Gerekmez |
| Test oyuncusu yetkisi | Sunucu: AccountDO'daki hediye kodu kaydı. Profilde de `tester` işareti var. | Evet: oda izleme listesi, izleme ve oda el sınırı için | Gerekmez |
| Test şifresi | Hiçbir yerde yazılı değil; core'da yalnız özeti var, oturumda bellekte tutulur | Evet (izleme) | Gerekmez |
| Odaları izle | Sunucu: MatchmakerDO listesi + RoomDO izleme | Evet (yetki + şifre) | Gerekmez (bugün var) |
| Bağlantıyı kes | İstemci soketi kapatır; sunucunun bugünkü yeniden bağlanma yolu kullanılır | – | Gerekmez |
| Botlu oyun araçları | Yalnız istemci (LocalController) | – | Gerekmez |

Sunucu değişikliği gerektiren araç yok; worker dağıtımı gerekmez.

T4'teki "sunucudaki değerler için sunucu test yetkisini kendisi doğrular" maddesi bugün hiçbir değere uymuyor: KP ve ceza dahil hepsi istemcide tutuluyor. Bu araçlar, istemcinin zaten yapabildiğinden fazlasını açmıyor. KP ya da ceza ileride sunucuya taşınırsa bu araçlar da sunucu yetki denetimine bağlanmalı.

Açık noktalar:
1. **Ceza muafiyeti** varsayılanı bugünkü gibi "Açık" mı kalsın? Kapatınca test oyuncusu gerçek maçta da cezalanır. Öneri: varsayılan Açık; "Kendine ceza ver" muafiyetten bağımsız çalışır.
2. **"Yerel kaydı tümden sıfırla"** bulut yedeği açıkken ne yapsın?
   - (a) Yalnız cihazı sıfırlar. Yedek bir sonraki açılışta geri yükleyebilir; yeni oyuncu deneyimi denenemez.
   - (b) Yedeği de boş profille ezer. Test yetkisi hediye koduyla geri gelir, KP ve ilerleme gider.
   - Öneri: (b), iki adımlı onayla. Bugünkü "Hesabı Sil"den farkı: hesap kimliği kalır.
3. **Masa menüsüne test düğmesi** eklensin mi? Oyun sekmesi için gerekli. Öneri: evet, yalnız test oyuncusunda.
4. **Açıklama yazısı** 15'te mi kalsın, 17'ye mi çıksın?

**§50 kararları (2026-12-07):**
- Kullanıcı, istişare aracılığıyla, aynen:
  - "Evet, kodlansın"
  - Yerel kaydı sıfırla için: "Yedeği de sıfırla" (iki adımlı onayla)
  - Masa menüsüne test düğmesi için: "Evet, eklensin"
  - Açıklama yazısı için: "Büyüt" (15 → 17)
- İstişare kararı: ceza muafiyeti varsayılanı Açık; "kendine ceza ver" muafiyetten bağımsız. ✅

**Durum §50 T2–T6 kod (2026-12-07, görev chati; e71a142, yayınlanmadı): ✅.**
- **Pencere (`ui/tester.ts`):**
  - Taslaktaki sekmeli düzen: 1180×664, 6 sekme, satır başına en çok 5 araç.
  - Açıklama 17 px. Satırların hepsi sığdı; iki satıra inenler de kartın içinde kaldı.
  - Sekme dokunma alanı 232×92, satır düğmeleri satır boyu 94 (812'de ≈48–49 CSS px). Kapat düğmesinin alanı 86×86.
  - Son açılan sekme hatırlanıyor. Kilit süresi gibi değerler saniyede bir tazeleniyor.
  - Karartma §48'e uyuyor (popIn ve popOut).
- **Bugünkü üç araç yerinde:** +100.000 KP (Hesap), Rozet Aç (Hesap), Odaları Gizlice İzle (Oyun).
- **Taslaktan iki küçük fark:**
  - "Elde 22 taş kur" satırı "Elde 22+ taş kur" oldu: "22 taş" ve "31 taş" düğmeleri. 22 taş ıstakanın 30 yuvasına sığıyor; boş ray §39 C gereği görünmüyor. Ray ancak 31 taşta dolu görünüyor.
  - "Odaları izle" masada soluk ("Menüde çalışır"); izleme sahnesi masayı kapatırdı.
- **Cezalar:**
  - Muafiyet profilde `testerPenalties` alanıyla tutuluyor; varsayılan açık.
  - Kapalıyken test oyuncusu gerçek maçtan çıkışta normal ceza alıyor. Masadaki çıkış onayındaki "Test oyuncususun… ceza almazsın" yazısı da buna uyuyor.
  - "Kendine ceza" (1/5/10 dk, gerçek basamak ve KP) ile "Kısa ceza 15 sn" `leaves.selfTest` işaretiyle muafiyetten bağımsız işliyor.
  - Menüde ceza verilince menü yeniden açılıyor, kart §46'daki gibi şeride dönüşüyor. Masada yalnız kart çıkıyor.
- **Hesap:** "0" ve sıfırlamalar onaylı. "Yerel kaydı tümden sıfırla" iki onay istiyor; sonra cihazı ve bulut yedeğini boş profille yazıp oyunu yeniden açıyor. Hesap kimliği kalıyor.
- **Ekranlar:**
  - "Yeni sürüm hazır" kartı gerçek sürüm denetimi olmadan gösteriliyor.
  - "Kart → sayaç" 15 sn'lik bir görünüm; profil yazılmıyor.
- **Masa menüsü:** test düğmesi yalnız test oyuncusunda, panelin sol altında (Ayarlar'dakiyle aynı, dokunma alanı 86×70). Ses, Oyuna Dön ve Maçtan Çık yerinde.
- **Masa araçları:**
  - Botlu oyunda: sonraki elin kuralı, elde 22/31 taş, dağıtan ben. Dağıtan ben açıkken her yeni elde başlayan sağdaki koltuk olur ve fazlalık taş ona geçer. Hepsi yalnız istemcideki yerel denetleyicide çalışıyor.
  - Online masada: "Bağlantıyı kes 5 sn". Yalnız kendi soketin kapanıyor; arada gönderilen mesaj bağlantıyı erken açmıyor; süre bitince aynı koltuğa jetonla dönülüyor.
- **Sunucu ve worker değişikliği yok** (client dışında dosya değişmedi).
- **Denendi** (yerel, 812 ve 1280 görüntüleri `docs/ui-cila/test-araclari/kod-*`):
  - Muafiyet açılıp kapandı.
  - 1 dk ceza: −100 KP, 59 sn kilit, şerit göründü. "Kaldır" ile kilit sıfırlandı, şerit söndü.
  - 15 sn ceza: kart, şerit ve süre bitişi.
  - Hesap: +1.000 / −1.000.
  - Görevler: günlük görevler 0/3'ten 3/3'e tamamlandı (alınabilir 3). Onaylı sıfırlama 0/3'e döndü.
  - Günlük ödül yeniden alınabilir oldu; video sayacı sıfırlandı.
  - Menüde soluk araca basınca "Masada çalışır" kartı çıktı.
  - Botlu masada:
    - el 31 taşa çıktı, ray dolu ("EK +1");
    - sonraki el Çift Eli seçildi;
    - dağıtan ben açıldı; el bitince El 2 Çift Eli oldu, başlayan Bot 1, dağıtan sen, dokunarak dağıtma.
    - El sonu bunu denemek için konsoldan zorlandı.
  - Lobide (yerel sunucu) 3 sn kesme: kapalı → bağlanıyor → açık, aynı oda ve jeton.
  - Tip denetimi temiz.
  - Şifre bende olmadığı için pencere konsoldan, menüdeki ve masadaki düğmenin verdiği ayarlarla açıldı. Düğmeden şifre yolu denenmedi.
- **Denenmedi:**
  - Yerel kaydı tümden sıfırlama (geri dönüşsüz; bulut yedeğine yazar).
  - Online masada (oyun sürerken) bağlantı kesme; yalnız lobide denendi.
  - Kozmetik ve rozet sıfırlama.
  - Öğretici sıfırlamaları.
  - "+1 seviye".
  - Güncelleme kartı.
  - Telefonda gerçek dokunuş.

## Yayın notları: 2df41c4 ve 279a108 (2026-12-07)

**Yayın 2df41c4 (istişare yayınladı; canlı v0.5 · 2df41c4).**
- **İçerik:**
  - §34/§44 dağıtma sekansı (çekirdek, sunucu, istemci);
  - §38 ortak uyarı kartı;
  - §39 A–C ıstaka eklentisi (ray);
  - §40 el başı kural kartı;
  - §43 A el açıldıktan sonra yerde hazırlık (altın alan);
  - §47 dokunarak yere inme kaldırıldı.
- **Doğrulanan** (istişare, canlı, 800×600 çerçeve, botlu oyun):
  - Yükleme ekranı ve çubuğu; menüde sürüm etiketi.
  - Botlarla Oyna, dağıtma sekansı:
    - karıştırma;
    - "DAĞITAN" ve "BAŞLAR · +1" etiketleri;
    - gösterilen fazlalık taş;
    - "Bot 3 dağıtıyor";
    - sonunda 15 taş, kalan desteler ıstaka yanlarında, orta deste 49.
  - Öner'den sonra pere dokununca per ıstakaya döndü. Şeridin boş yerine dokunmak bir şey yapmadı. "Kuralı Aç" düğmesiyle açıldı.
  - Konsolda hata yok.
- **Doğrulanmayan:**
  - Kural kartının ortadan sol üste kayışı (beklerken kaçtı).
  - Online dağıtma (dokunarak ve otomatik).
  - Eski sekmede güncelleme kartı.
  - Eski istemci ile yeni sunucu (T6PC odası).
  - Açtıktan sonra altın alan; ray (30'dan fazla taş); el sonu dökülmesi.
  - Gerçek telefon dokunuşu.
  - Görev chati canlı denemeleri yapamadı: tarayıcı paneli 278×272 ve eski sekme gizli.

**Yayın 279a108 (kullanıcı onayı aynen "Evet, yayınla"; push istişare).**
- **İçerik (2df41c4..279a108, 16 commit):**
  - §45 A el sınırı −5 −1 +1 +5 (test kurucusu) ve Ayarlar paneli yeniden çizilirken dokunuş engeli;
  - §46 A çıkış cezası kartı şerit sayaca dönüşür;
  - §48 karartma yerinde belirir ve popIn pencereleri kapanırken 150 ms'de söner;
  - §49 sürüklenirken elden çıkan taş havada kalmaz;
  - §50 T1 test şifresinde İptal uyarı vermez;
  - belge commit'leri.
- **Yayın:**
  - `git ls-remote` main = 279a108.
  - version.json = 279a108-mxcnbkfg (builtAt 2026-12-07T02:23:12Z).
  - Worker da yeniden dağıtıldı: a3917a0a (02:23:14Z). İzlenen yoldaki `packages/core` test dosyası tetikledi; işlev değişikliği yok. Elle dağıtım yapılmadı.
- **Doğrulanan** (istişare, canlı):
  - Menüde v0.5 · 279a108.
  - Konsol hatasız.
  - Yarım kalan oyun kartı geliyor.
- **Doğrulanmayan** (canlıda):
  - §48 sönme: ekran görüntüsüyle ölçülemedi; yerelde doğrulandı.
  - §45 düğmeleri: test hesabı gerekir.
  - §46 ceza sayacı.
  - §49 gecikmeli online masa.
  - §50 T1.
  - Gerçek telefon.
- **Gözlem (🔧 adayı, inceleniyor):** "Yarım kalan oyun" kartında Sonra'ya basıp ~1 sn içinde Ayarlar'a basınca Ayarlar açıldı, Günlük Ödül penceresi hemen onun üstüne açıldı.

## 51. Hata: Öner, okeyi yerine koyduğu taşın sırasında göstermiyor (2026-12-07)

🔧 **Kullanıcı bildirimi (aynen):** "okey ile önerirken tam olarak yerine koymayabiliyor örnek olarak yan yana 5 + 7 + okey diziyor, 5 6 7 dizmek istiyor, görüntüde yanlışlık var, yapmak istediği şeyi göstermiyor"

**Ne oluyor:** Öner bir seriyi okeyle tamamlarken (5 · okey · 7) hazırlanan peri "5 · 7 · okey" sırasıyla gösteriyor. Per geçerli, ama oyuncu okeyin hangi taşın yerine geçtiğini göremiyor; öneri ne yapmak istediğini anlatmıyor.

**İstişarenin koddan gördüğü (doğrulanacak):** `TableScene.suggest()` çekirdekten gelen perleri (`findContractOptions`, `findMeldPlans`, `findGreedyMelds`, `findPairs`) geldiği sırayla `staged`'e yazıyor; bulucular okeyi büyük olasılıkla perin sonuna ekliyor. Gösterim sırası düzeltilmiyor.

✅ **Kararlar**
- **O1.** Seride okey, yerine geçtiği sayının sırasında durur: 5 · okey · 7. Boşluk yoksa (5 · 6 + okey) okey üst uca gider; üst uç yoksa (12 · 13 + okey) alt uca. İki okey de aynı kuralla yerleşir.
- **O2.** Aynı sayı perinde (7 · 7 + okey) okey sonda kalır.
- **O3.** Kural her yerde aynı: Öner'in hazırladığı per, oyuncunun elle hazırladığı per, yere inmiş perler, el sonu ekranı, izleyici. Biri farklıysa o da düzeltilir.
- **O4.** Yalnız sıralama değişir; hangi perin önerildiği, puan ve geçerlilik değişmez. Sunucu perin sırasını saklıyorsa ve değişiklik sunucu gerektiriyorsa kod yazmadan istişareye dön.

**İstenen:** kök sebebi doğrula, O3'teki yerlerin hangilerinde sorun olduğunu listele, düzelt, çekirdeğe test ekle (5·okey·7, 5·6+okey, 12·13+okey, iki okey, 1'li uç), 812 görüntüsüyle rapor ver.

**Durum §51 (kod):** ✅ düzeltildi.
- **Kök sebep (doğrulandı):** bulucular (`seriCandidates`, `candidatesContaining` → `findContractOptions`, `findMeldPlans`, `findFullPartition`) okeyi perin sonuna ekliyor. Yere inen per `asSeri`/`asKut`/`asCift` ile yeniden sıralandığı için yerde sıra doğruydu; ama henüz inmemiş gruplar ekranda geldiği sırayla çiziliyordu.
- **Sorunlu yerler:** Öner'in hazırladığı per (şeritte ve §43 ile yerde), oyuncunun elle hazırladığı per (bırakma/seçme sırasıyla görünüyordu), Elden Bitme'de Öner'in ıstaka dizilimi.
- **Sorunsuz yerler:** yere inmiş perler, el sonu, izleyici (hepsi perin oyundaki sırasını gösterir), işleme (`withTile`) ve okey alma.
- **Düzeltme:** çekirdekte `displayOrder(tiles, cift)`: grubun yere indiğinde alacağı sıra (`asCift`/`asSeri`/`asKut`; per değilse olduğu gibi). Masada hazırlanan perler bu sırayla çizilir (kural açılışında grubun yorumu kuralla eşleşir); Elden Bitme önerisi ıstakaya bu sırayla dizilir. Yalnız gösterim: `staged` içeriği, önerilen per, puan, geçerlilik değişmez. Sunucu değişikliği yok.
- **Test:** `packages/core/test/display-order.test.ts` (10 test: 5·okey·7, 5·6+okey, 12·13+okey, iki okey, 1'li uç, küt/çift, eksik grup, kök sebep); çekirdek 221/221.
- **Görüntüler:** `docs/ui-cila/okey-sira/` (812 ve 1280): `okey-0-once` (eski: 5·7·okey), `okey-1-kural-oner`, `okey-2-acikken-oner` (okey·12·13 ve 5·6·okey), `okey-3-yerde`, `okey-4-elle` (7·okey·5 bırakıldı → 5·okey·7), `okey-5-elden-bitme`.

## 52. İstişare: ıstaka eklentisi (ray) açıkken soldaki oyuncunun attığı taşla üst üste binme (2026-12-07)

✅ **Kullanıcı (aynen):** "açılan ek alanda solumuzdaki oyuncunun attığı taş üste biniyor ve görüntü olarak kötü gözüküyor, atılan taşın olduğu kısım daha saydam gözüksün ya da bunun bir çaresini bul, görselde üst üste binmeler vesaire azaltılmalı"

**Ne oluyor:** ray (§39 C, y 350–438) açılınca masanın sol alt köşesindeki atma yuvası (soldaki oyuncunun attığı, bizim alabileceğimiz taş) rayla aynı yere düşüyor; taş rayın/ray taşlarının üstüne biniyor.

📐 **İlke (kalıcı):** ekranda üst üste binme azaltılır. Bir alan açılınca altında kalan şeyler ya kenara çekilir ya da açılan alan onlara yer bırakır; iki katman aynı yerde okunmaz hâlde durmaz.

📐 **Tasarım seçenekleri (görüntü istenir, kod değil):**
- **R1 — yuva yukarı çekilir (istişarenin önerisi):** ray görünürken sol alt (ve gerekiyorsa sağ alt) atma yuvası rayın üstüne kayar; perler için `MELD_ZONE_RAIL` ne yapıyorsa aynısı. Taş hep tam görünür ve alınabilir kalır.
- **R2 — ray yer bırakır:** ray sol uçtan atma yuvası kadar kısa başlar; yuva yerinde kalır.
- **R3 — saydamlık (kullanıcının ilk fikri):** rayın atma yuvası altındaki kısmı saydamlaşır, atılan taş net görünür.

**Şartlar**
- Soldaki oyuncunun attığı taş her durumda tam okunur ve dokunarak/sürükleyerek alınabilir; dokunma alanı küçülmez.
- Ray taşları sürüklenirken atma yuvasıyla karışmaz (yanlış yere bırakma olmaz).
- Ray kapalıyken hiçbir şey değişmez; hiçbir özellik kalkmaz.
- Aynı taramada rayla çakışan başka ne varsa (durum yazısı, kendi atma yuvası, sıra göstergesi, deste yığınları) listelenir.
- 812 ve 1280 görüntüsü: bugünkü hâl + R1, R2, R3; ray 31 ve 40 taşla.

**Durum §52 (tasarım, kod yok):** görüntüler `docs/ui-cila/ray-cakisma/` (812 ve 1280; ray 31 taş = 1 ray taşı, 40 taş = 10 ray taşı; aynı el).
- `ray-0-bugun-31/40`: soldaki atılan taş (DISCARD_POS[3] 206,416; taş y≈384–448, ölçek 0,44) rayın üst kenarına (y 440) ve ray taşlarının üst ucuna (≈441) biner. 40 taşta 2. ve 3. ray taşının ("10", "3") sayı köşesini örter; taş derinliği 300, ray taşları 160–175 olduğu için atılan taş hep üstte.
- `ray-1-r1-yuva-yukari-31/40` (R1): ray görünürken yuva y 416 → 400 (yalnız 16 birim; çerçeve 365–431, taş ≈368–432). Rayla arada ≈9 birim boşluk; dokunma alanı (70×86) aynı boyda ve ray taşlarına değmez. Not: yuva çerçevesinin üst kenarı soldaki oyuncunun per alanına (MELD_ZONES[3], y1 370) 5 birim girer; o alan dolarsa en alt per ile yuva birbirine değebilir. Ray açıkken o alanın alt kenarını 362'ye çekmek bunu kapatır (perler ≈%5 küçülür).
- `ray-2-r2-ray-kisa-31/40` (R2): ray x 16 → 250'den başlar; ray taşları 5. sütundan (x 264) başlar. Bedeli: ray 15 yerine 11 yuva (toplam 41). 40 taşa yetiyor ama ray, ıstakanın sol 4 sütununu kapsamıyor; ray taşları alt sıradaki taşlarla aynı sütunda başlamaz (A1'deki "ıstakanın arkasına takılan ray" görüntüsü bozulur).
- `ray-3-r3-saydam-31/40` (R3): rayın yuva altındaki kısmı (x 168–244) ve oradaki ray taşları saydam (0,42). Atılan taş net, ama oyuncunun kendi 2 ray taşı soluk ve okunmaz hâle gelir; üst üste binme kalkmaz, yalnız gizlenir (§52 ilkesine ters).
- **Görev chatinin önerisi:** R1. Taş ve dokunma alanı tam kalır, ray ve ıstaka hiç değişmez, yalnız yuva 16 birim kayar (ray açılırken ray ile aynı sürede).

**Aynı taramada rayla çakışan başka şeyler**
1. **Hazırlık şeridi (en büyüğü):** `ray-4-serit-ve-secili-40`. Kural açılmadan hazırlanan perlerin şeridi (STRIP y 388–462) ray açıkken rayın arkasında kalır: şeridin alt 22 birimi, "HAZIRLIK" rozetinin alt yarısı ve hazırlanan taşların alt yarısı görünmez (taşlar rayın arkasında). Öneri: ray açıkken şerit 22 birim yukarı (y 366–440), aynı R1 / MELD_ZONE_RAIL mantığıyla; yan rakip per alanlarına 4 birim değer.
2. **Soldaki yuvanın dokunma alanı:** 70×86 bölge (y 373–459, derinlik 400) 2. ve 3. ray taşının üst 18 birimini örter. Ölçüldü: (190,449) ve (220,449) noktasında en üstteki nesne yuva bölgesi, ray taşı değil. Oraya dokunmak ray taşını seçmek yerine atılan taşları açar ya da (sıran sendeyken) yan taşı alır. R1 bunu da çözer (bölge y 357–443).
3. **Seçili ray taşı:** seçilince 18 birim kalkar (üst ≈423) ve 2.–3. sütunda soldaki atılan taşa biner (aynı görüntü). R1'de (yuva y 400, taşın alt ucu ≈432) seçili 2.–3. sütun taşı atılan taşın alt ucuna yine ≈9 birim değer. Bunu da kapatmak için yuva y ≈388 olmalı (taş ≈356–420); o zaman yuva çerçevesi soldaki oyuncunun per alanına 17 birim girer ve ray açıkken o alanın alt kenarı ≈350'ye çekilmeli (perler ≈%10 küçülür). Seçim kısa süreli olduğu için görev chatinin önerisi y 400; karar istişarenin.
4. **Durum yazısı:** ray açıkken ince hâliyle ray taşlarının üstüne çıkar (§39 C); ray ve per alanıyla çakışmaz, ama hazırlık şeridi açıkken şeridin üst kenarına biner (`ray-4`, "Perlerin hazır" yazısı şeridin üstünde). Şerit yukarı kayarsa yazının yeri yeniden ayarlanmalı.
5. **"EK +N" etiketi:** rayın sağ üstünde, masanın alt kenarına biner (tasarım gereği, §39 C); başka şeyle çakışmaz.
6. **Çakışmayanlar:** kendi atma yuvan ve "AT" (x 1048–1100; ray 932'de biter), sağ alttaki deste yığını, sağ düğmeler, Bot 3 kartı, orta deste, el açıkken per alanı (MELD_ZONE_RAIL zaten yukarıda).

✅ **Kararlar (kullanıcı, istişare aracılığıyla):**
- Soldaki atılan taşın raya binmesi → **"Yuva tam yukarı"**: ray açılınca atma yuvası rayın tamamen üstüne çıkar; seçili ray taşı bile değmez; bedeli soldaki oyuncunun per alanı ray açıkken biraz kısalır (y≈388 / per alanının alt kenarı ≈350).
- Hazırlık şeridi rayın arkasında kalıyor → **"Evet, şerit de kaysın"**: ray açıkken şerit rayın üstüne kayar, durum yazısı ona göre yerleşir.
- Şartlar: ray kapalıyken hiçbir konum değişmez; geçiş yumuşak; atılan taşın dokunma alanı küçülmez ve ray taşlarının dokunuşunu örtmez; sürüklerken ray açılıp kapanınca yuva/şerit titremez; sağ alt yuva ve diğer çakışmayanlar yerinde; sunucu değişikliği yok.

**Durum §52 (kod, 3eab140):** ✅
- **Ne zaman:** rayda taş varken (rayın görünür olduğu her an değil): taş sürüklenirken ray bırakma yeri olarak belirip kaybolduğunda hiçbir şey kaymaz; taş raya bırakılınca bir kez kayar. Ray kapalıyken bütün konumlar eski hâlinde (ölçüldü: 15 taşta atılan taş 383–449, dokunma 373–459, şerit 388).
- **Soldaki yuva:** y 416 → 388. Atılan taş 355–421 (ikinci taş 4 birim yukarıda), çerçeve 353–419. Seçili (18 kalkan) ray taşının üst kenarı 424 → arada 3 birim; değmez.
- **Dokunma alanı:** 70×86 aynı boy; merkez 380 → 337–423. Ray taşlarının üst kenarına (2. ve 3. sütun, y 444) dokunmak artık ray taşını buluyor (önce yuva bölgesiydi); seçili taşın üst kenarında da ray taşı. Yuvanın ortası ve üstü (y 340, 388) yuva bölgesi.
- **Soldaki per alanı:** alt kenar 370 → 350 (çerçevenin üstü 353); arka plandaki soluk alan da kısalır.
- **Hazırlık şeridi:** 22 birim yukarı, 366–440 (alt kenarı rayın üst kenarında). Hazırlanan taşlar 375–427, tam görünür; "HAZIRLIK" rozeti ve etiketi şeritle birlikte kayar. Bırakma yeri de şeritle birlikte. Şerit görünürken sağdaki oyuncunun per alanı 362'de biter (şeride değmez); ray kullanılmıyorsa ya da şerit yoksa 370.
- **Durum yazısı:** ince hâlde yer ararken şeridi de çakışmaz yerler arasında sayar; gerekirse destenin yanına kadar çıkar (40 taş + şeritte destenin solunda, 315–341).
- **Geçiş:** yerleşim (taş hedefleri, bırakma yerleri, durum yazısının yeri) son hâle göre hesaplanır; taşlar kendi hedeflerine kayar. Yuva çerçevesi, parlaması, dokunma alanı, şerit zemini, çerçeveleri ve etiketleri rayın takılma süresiyle (DUR.slow + 90) aynı sürede kayar; ara değer görüldü (0,76'da çerçeve −21).
- **Değişmeyenler:** kendi atma yuvan ve "AT", sağ alttaki deste yığını, düğmeler, ray ve ıstaka, el açıkken per alanı (MELD_ZONE_RAIL).
- **Görüntüler** (`docs/ui-cila/ray-cakisma/`, 812 ve 1280): `kod-ray-31`, `kod-ray-40`, `kod-ray-40-secili` (2. sütundaki ray taşı seçili), `kod-ray-40-serit` (kural açılmadan hazırlanan per + durum yazısı).
- **Denenmedi:** online masa, telefon; seçili taşın yuvaya değmediği 812 dışındaki oranlarda (1280 aynı dünya koordinatı).

## 53. İstişare: online maç aramada tür düğmelerinin yanında bilgi (i) düğmesi (2026-12-07)

✅ **Kullanıcı (aynen):** "online maç aratmada tür seçerken butonların yanında mini info button işareti olsun, orada hangi ellerin oynanacağı daha detaylı gözüksün."

📐 **İstişare çerçevesi (görüntü istenir, kod değil)**
- **B1.** Online oyun türü seçimindeki her tür düğmesinin yanında küçük bir "i" işareti olur. Tür düğmesinin kendisi bugünkü gibi çalışır (seçer); "i" ayrı bir dokunuştur, türü seçmez.
- **B2.** "i"ye basınca o türde oynanacak eller sırasıyla ve ayrıntılı görünür: el numarası, kuralın adı, kısa açıklaması (kural kartındaki metinle aynı kaynak — elle ikinci bir liste yazılmaz), el sayısı ve tahmini süre.
- **B3.** "i" işareti küçük görünebilir ama dokunma alanı ≥44 CSS px; tür düğmesinin dokunma alanıyla çakışmaz.
- **B4.** Bilgi penceresi §48'e uyar (karartma yerinde solar), dışına dokununca ve × ile kapanır; liste uzunsa kaydırılır, 812'de okunur yazı boyu.
- **B5.** Hiçbir şey kalkmaz ya da yer değiştirmez; tür düğmelerinin boyu ancak gerekiyorsa ve en az kadar daralır. Üst üste binme olmaz (§52 ilkesi).
- **B6.** Aynı bilgi başka yerde de işe yarıyorsa (Botlarla Oyna, Arkadaşla oda kurma) listelenir ama bu işin kapsamı yalnız online tür seçimi; genişletme ayrı karar.

**İstenen:** bugünkü tür seçimi ekranı + "i" yerleşimi için 2 seçenek (düğmenin içinde sağ köşe / düğmenin dışında yanında) + açılmış bilgi penceresi; 812 ve 1280. Türlerin ve el listelerinin koddaki kaynağı raporda yazılsın.

**Durum §53 (tasarım):** görüntüler `docs/ui-cila/tur-bilgi/` (812 ve 1280).
- `tur-0-bugun`: bugünkü "ONLINE MAÇ" penceresi (`MenuScene.showOnlinePicker`): 2×2 tür düğmesi (320×76, merkezler x 470/810, y 207/299; sütun arası 20, satır arası 16 birim), masa seçimi, Maç Ara.
- `tur-1-a-icinde` (+ `-dokunma`, mor = "i" 86×86, yeşil = tür düğmesinin kalan alanı): "i" düğmenin içinde sağda (daire r 17, 812'de ≈18 px görünür). Düğmelerin yeri ve boyu hiç değişmez; tür düğmesinin dokunma alanı sağdan 86 birim daralır (234×76), "i" alanı ayrı. Bedeli: "Sadece Elden Bitme" adı "i" alanına kadar uzanır (sığar ama sıkışık; ad 18 px'e inmeli ya da "i" alanı 80'e daralır); düğmedeki soluk çini yıldızının üstüne biner (bu düğmelerde yıldız kapatılmalı).
- `tur-2-b-yaninda` (+ `-dokunma`): "i" düğmenin dışında, sağında (daire r 20, 812'de ≈21 px). Tür düğmeleri 320 → 272 birim daralır ve 8 birim sola kayar (merkezler 410/784); "i" alanları 86×86 (merkez x 589/963), panelin içinde. Yazılar sığar, hiçbir şey üst üste binmez, alanlar ayrık. Bedeli: tür düğmeleri daralır (B5'in izin verdiği "gerektiği kadar").
- **Görev chatinin önerisi:** B (yanında). Çakışma ve sıkışma yok; "i"nin ayrı bir dokunuş olduğu daha açık. A seçilirse ad yazısı küçülür ve yıldız kalkar.
- `tur-3-bilgi-kisa`, `tur-4-bilgi-tam-ust` / `-alt` (kaydırılmış), `tur-5-bilgi-cift`: açılmış bilgi penceresi. Başlık türün adı; alt satır "N el · ~süre · eller bu sırayla oynanır"; her satırda el numarası (özel eller altın), kuralın adı (22 px) ve kural kartındaki açıklama (18 px, gerekirse 2 satır). İçerik kısa ise pencere içeriğe göre küçülür; Tam Maç'ta (15 el) liste kayar, sağda kaydırma çubuğu ve altta solma. Karartma 0,45 ve yerinde solar (§48; seçim penceresinin üstünde ikinci karartma), × (dokunma 86) ve dışına dokunma kapatır.
- **Tahmini süre:** Kısa ~15 dk ve Tam ~50 dk bugünkü `PREF_INFO` metninden; "Sadece Elden Bitme" ve "Sadece Çift Eli" için bugün süre yazmıyor, görüntüde ~12 dk (el başına ≈3 dk tahmini) — istişarenin onayı gerekir.

**Koddaki kaynaklar**
- Türler: `packages/core/src/match.ts` → `MatchPref`, `MATCH_PREFS`, `prefGameOptions(pref)` (oda bu ayarla açılır; sunucu `apps/server/src/server.ts` ve worker `apps/worker/src/index.ts` `prepareMatch` aynı işlevi kullanır, sıralı "classic").
- El sırası: `prefGameOptions` → Kısa: `SHORT_ORDER` (5 el: 3'lü Küt, 3'lü Seri, 4'lü Küt + 3'lü Seri, 5'li Seri, Çift Eli); Tam: `FULL_ORDER` (13 normal el kolaydan zora, sonra Çift Eli, Elden Bitme); Elden: `fixedOrder [13,13,13,13]`; Çift: `[14,14,14,14]` (`packages/core/src/contracts.ts`).
- Kural adı ve açıklaması: `CONTRACTS[i].name` / `.description` (`contracts.ts`), kural kartıyla aynı kaynak. Pencere bu listeyi `prefGameOptions` + `SHORT_ORDER`/`FULL_ORDER`'dan üretir; ikinci liste yazılmaz.
- Düğme metinleri: `apps/client/src/scenes/MenuScene.ts` `PREF_INFO` (ad, "5 el · ~15 dk" vb. elle yazılmış; el sayısı koddan türetilebilir).
- **B6 (başka yerler, kapsam dışı):** Botlarla Oyna (Kısa/Tam/Özel + Sıralı/Rastgele; rastgelede liste önceden bilinmez, yalnız oranlar) ve Arkadaşla oda kurma (aynı seçenekler) aynı pencereden yararlanabilir.

**Kararlar §53 (kullanıcı, istişare aracılığıyla, aynen):**
- ✅ "i" işareti nerede dursun? → "B: düğmenin yanında".
- ✅ Elden Bitme ve Çift Eli'nde tahmini süre? → "\"~12 dk\" yazsın" ("~" kalır).
- ✅ Bu hâliyle kodlansın mı? → "Evet, kodlansın".
- Koşullar: "i" türü seçmez; dokunma ≥44 CSS px ve tür düğmesinden ayrı; pencere §48'e uyar; liste CONTRACTS'tan üretilir (ikinci liste yok); gerekenden fazla bir şey kalkmaz ya da yer değiştirmez; kapsam yalnız online tür seçimi (Botlarla / Arkadaşla değil); sunucu değişikliği yok.

**Durum §53 (kod):** `apps/client/src/scenes/MenuScene.ts`; görüntüler `docs/ui-cila/tur-bilgi/kod-tur-*` (812 ve 1280).
- **Tür düğmeleri** (`showOnlinePicker`): 320 → 272 birim; merkezler x 410 / 784, y aynı (207 / 299). İkon, ad ve açıklama düğmenin soluna göre yerleşir (ikon +32, yazılar +60); yazılar ve boyları aynı.
- **"i" düğmesi:** daire r 20, merkez x 589 / 963 (y −1). Dokunma alanı 86×86 (812'de ≈45 CSS px): x 546–632 ve 920–1006, panel 260–1020 içinde. Tür düğmesi alanı 274–546 ve 648–920, yani "i" alanıyla bitişik, çakışmıyor. Basınca kısa koyulaşma (`pressable`). Türü seçmez: "i"ye dokununca seçili tür değişmedi.
- **Bilgi penceresi** (`showPrefInfo`):
  - Liste `prefGameOptions(pref)` → `fixedOrder` / `SHORT_ORDER` / `FULL_ORDER` ile, ad ve açıklama `CONTRACTS`'tan; odanın açıldığı ayarla aynı kaynak.
  - Süre `PREF_INFO.time`: Kısa ~15 dk, Tam ~50 dk, Elden ve Çift ~12 dk. Tür düğmelerindeki metinler değişmedi.
  - Pencere 900 birim. Başlık türün adı (büyük harf); alt satır "N el · ~süre · eller bu sırayla oynanır" (19). Satırda numara (özel eller altın), ad (22), açıklama (18, gerekirse 2 satır).
  - Kısa: panel y 125–611. Elden ve Çift: 164–573. Tam: 40–696, liste 548 birim, 600 birim kayar.
  - Tam'da sürükleme ve fare tekerleği; uçlarda kenetlenir. Sağda kaydırma çubuğu; altta solma, sona gelince gizlenir.
  - Karartma 0,45, yerinde solar (`popIn` / `popOut`, §48).
  - Kapanış: × (dokunma 86×86), dışına dokunma, Android geri tuşu (önce bilgi, sonra seçim). Seçim penceresi kapanırsa bilgi de kapanır. Pencerenin ve listenin içine dokunmak kapatmaz.
- **Sınanan** (yerel, tarayıcıda, olay benzetimiyle):
  - nokta nokta dokunma testi (545 → tür, 547 → "i", 633 → panel; sağ sütunda da aynı);
  - "i" seçimi değiştirmez;
  - dört pencere; Tam'da 200 birim sürükleme, bırakınca durma, tekerlekle sona kenetlenme;
  - beş kapanış yolu;
  - `tsc` temiz.
- **Sınanmayan:** gerçek fare ya da parmakla dokunuş ve sürükleme (olaylar koddan verildi); telefon; online maç arama akışının kendisi (değişmedi).
- ~~**Not:** bilgi penceresi seçim penceresinin üstünde açılır. Kısa'da ve özel türlerde alttaki "ONLINE MAÇ" başlığı karartmanın arkasında yarı görünür (görüntü `kod-tur-bilgi-kisa`); tasarımdaki gibi.~~ Düzeltildi (aşağıda).
- **Düzeltme (istişare isteği):**
  - Sorun: iki başlık rozeti ve iki × üst üste görünüyordu; yanlış ×'e basma riski vardı (§52 ilkesi).
  - Çözüm: bilgi açılınca seçim penceresinin içeriği (panel, "ONLINE MAÇ" rozeti, ×, düğmeler) 150 ms'de söner ve gizlenir; seçim penceresinin karartması yerinde kalır (§48). Bilgi kapanınca (×, dışına dokunma, geri tuşu) içerik 180 ms'de geri gelir. "Animasyon: az"da anında.
  - Seçili tür ve masa aynen kalır: Tam + Esnaf seçiliyken dört türün bilgisi açılıp kapatıldı, seçim değişmedi.
  - Bilgi açıkken arkadaki seçim × noktasında (1010, 89) isabet listesinde yalnız iki karartma var; × yok (gizli nesne dokunuş almaz). Rozet noktasında da durum aynı. Bilgi kapalıyken aynı nokta seçim ×'ine isabet eder.
  - Görüntüler yenilendi: `kod-tur-bilgi-kisa`, `-tam-ust`, `-tam-alt`, `-elden`, `-cift` (812 ve 1280).

## Yayın notu: d07021f (2026-12-07)

**Yayın d07021f (istişare yayınladı; kullanıcı "Evet, yayınla").**
- **İçerik (279a108'den sonra):**
  - 95a4a12: §50 test araçları tasarımı (belge ve görüntüler);
  - cf79448: 2df41c4 ve 279a108 yayın notları;
  - 66b0b3a: menüde açılıştaki otomatik pencereler (Günlük Ödül vb.) açık bir pencerenin üstüne açılmaz;
  - e71a142: §50 test araçları sekmeli pencere ve masa menüsünde test düğmesi;
  - d07021f: §50 belge ve 28 görüntü.
  - Yalnız istemci değişti; sunucu ve worker değişikliği yok.
- **Doğrulanan** (istişare, canlı):
  - `git ls-remote` main = d07021f; version.json = d07021f-mxcrif98 (builtAt 2026-12-07T04:20:30Z);
  - yükleme ekranı ve menü açılıyor; konsolda hata yok.
- **Doğrulanmayan:**
  - canlıda test araçları penceresinin kendisi (şifre gerekir); yerelde konsoldan aynı ayarlarla açıldı ve denendi (§50 durum notu);
  - Günlük Ödül bekleme düzeltmesi (66b0b3a) canlıda; yerelde Ayarlar açıkken beklediği görüldü;
  - telefon;
  - worker dağıtımı (yalnız istemci değiştiği için beklenmiyor, bakılmadı).
- **Sonra gelenler:** d135066 (§51 okey sırası) ve d32823b (test düğmesi boyu) d32823b yayınında canlıya çıktı (aşağıda).

## Yayın notu: d32823b (2026-12-07)

**Yayın d32823b (istişare yayınladı; kullanıcı "Evet, yayınla").**
- **İçerik (d07021f'den sonra):**
  - d135066: §51 Öner ve hazırlanan perlerde okey yerine geçtiği taşın sırasında (çekirdekte `displayOrder` + 10 test; masada hazırlanan perler ve Elden Bitme önerisinin ıstaka dizilimi). `packages/core` değişti ama yalnız yeni bir işlev eklendi; sunucu ve worker kodunda değişiklik yok, oyun kuralları ve mesajlar aynı.
  - d32823b: masa menüsündeki test düğmesi "Test" yazılı ve büyük (812'de görünen ≈73×28, dokunma ≈78×48 CSS px); panel yalnız test oyuncusunda 20 birim aşağı uzar.
- **Doğrulanan** (istişare, canlı):
  - `git ls-remote` main = d32823b; version.json = d32823b-mxcti1od (builtAt 2026-12-07T05:16:12Z);
  - menü açılıyor; konsolda hata yok;
  - worker da d32823b'de (packages/core değiştiği için yeniden dağıtıldı).
- **Doğrulanan** (görev chati, yerel, yayından önce): okeyli Öner (5 · okey · 7, okey · 12 · 13, 5 · 6 · okey), elle hazırlanan per, yere inince aynı sıra, Elden Bitme önerisi; test düğmesi ölçüleri ve diğer menü düğmelerinin yeri (§51 ve §50 durum notları).
- **Doğrulanmayan (canlıda):**
  - okeyli Öner sırası (okeyli el denk gelmedi);
  - Test düğmesi (şifre gerekir);
  - telefon; online.

## Yayın notu: 0d78479 (2026-12-07)

**Yayın 0d78479 (istişare yayınladı; kullanıcı "Evet, yayınla").**
- **İçerik (d32823b'den sonra):**
  - 3eab140: §52 ray kullanılırken soldaki atma yuvası, dokunma alanı ve hazırlık şeridi rayın üstüne çıkar (`TableScene.ts`, `layout.ts` `RAIL_LIFT`). Ray kapalıyken yerler değişmez.
  - Doküman ve görüntü commit'leri: debbf48 (§52 tasarım, d07021f notu), ce9b422 (§52 ölçü düzeltmesi), 63f60d6 (d32823b notu), b40d4f5 (§53 tasarım, kod yok), 0d78479 (§52 kararlar ve kod durumu).
  - Yalnız istemci değişti; sunucu, worker ve `packages/core` değişikliği yok.
- **Doğrulanan** (istişare, canlı): `git ls-remote` main = 0d78479; version.json = 0d78479-mxcxipzw (builtAt 2026-12-07T07:08:42Z).
- **Doğrulanan** (görev chati, yerel, yayından önce): 15 / 31 / 40 taşta yuva, dokunma alanı ve şerit ölçüleri; seçili ray taşıyla 3 birim boşluk; sürüklerken kayma olmaması (§52 kod durumu).
- **Doğrulanmayan (canlıda):**
  - ray açıkken yuva ve şerit kayması (31+ taş gerekir);
  - telefon; online;
  - worker dağıtımı (yalnız istemci değiştiği için beklenmiyor, bakılmadı).
- **Gözlem (istişare, iş değil):** hazırlık şeridi açıkken sarı durum yazısı, şerit etiketinin hemen üstünde aynı cümleyi tekrar ediyor. Ayrı karar bekler; kodda değişiklik yapılmadı.
- **Sonra gelenler:** 23a6b57 (§53 kod) ve 91240a0 (§53 düzeltme) 91240a0 yayınında canlıya çıktı (aşağıda).

## Yayın notu: 91240a0 (2026-12-07)

**Yayın 91240a0 (istişare yayınladı; kullanıcı "Evet, yayınla").**
- **İçerik (0d78479'dan sonra):**
  - 23a6b57: §53 online tür seçiminde "i" düğmesi ve tür bilgisi penceresi;
  - f93399e: 0d78479 yayın notu;
  - 91240a0: §53 düzeltme (bilgi açıkken seçim penceresi söner, kapanınca geri gelir).
  - Yalnız istemci değişti (`MenuScene.ts`); sunucu, worker ve `packages/core` değişikliği yok.
- **Doğrulanan** (istişare, canlı, gerçek fare tıklamasıyla, 800×600 çerçeve):
  - `git ls-remote` main = 91240a0; version.json = 91240a0-mxdb1gm0;
  - Online Maç penceresinde dört "i" görünüyor;
  - Tam Maç "i"sine tıklayınca bilgi açıldı, seçili tür Kısa kaldı, arkadaki seçim penceresi görünmüyor;
  - fare tekerleğiyle liste kaydı (5 → 11);
  - dışına tıklayınca bilgi kapandı; seçim penceresi Kısa + Çaylak seçili geri geldi;
  - konsolda hata yok;
  - yarım kalan oyun kartında Sonra → Günlük Ödül normal sırayla açıldı.
- **Doğrulanan** (görev chati, yerel, yayından önce, olaylar koddan verildi): dokunma alanlarının sınırları, dört türün penceresi, kaydırma kenetlenmesi, beş kapanış yolu (geri tuşu dahil), bilgi açıkken arkadaki ×'in dokunuş almaması, seçili tür ve masanın korunması (§53 kod durumu ve düzeltme notu).
- **Doğrulanmayan (canlıda):**
  - telefon ve parmakla dokunuş;
  - geri tuşu;
  - Kısa, Elden ve Çift türlerinin penceresi;
  - ray (31+ taş);
  - worker (yalnız istemci değiştiği için beklenmiyor, bakılmadı).

## Yayın notu: d380acb ve f2ec417 (2026-12-07)

**d380acb (istişare yayınladı; yalnız belge).** 91240a0 yayın notu. Amaç GitHub CDN önbelleğini temizlemekti: özel alan adı kaldırıldıktan sonra sıkıştırılmış (gzip/br) sürümde eski 301 yönlendirmesi önbellekte kalmıştı (Age 1027; tarayıcılar kuralokey.com 404'e gidiyordu). Yayından sonra ls-remote main = d380acb, version.json = d380acb-mxdfd1dq, tarayıcıda 200, oyun açıldı, konsol hatasız. İşlev değişikliği yok.

**f2ec417 (istişare yayınladı; kullanıcı "Evet, yayınla").**
- **İçerik (d380acb'den sonra):** 923da10 ve aecc07d (ISTISARE §54, §55), 2af9227 (K1–K7 tasarım), d69026c (§55 Öner sıra dışı), e7d1add (K1 etiket/durum yazısı), 7e6bfd6 (K2 "i" bilgisi), c7148f3 (K3 ceza kartı dönüşümü), e13d795 (K4 izleyici kural kartı), 96dbc45 (ISTISARE), 462b96a / 2babf1f / ffb78c1 / 34bbccb (K8–K11 tasarım paketleri, kod yok), 7b3a89b (§55 ek: rozet kayması), f2ec417 (K8 görüntü düzeltmesi).
  - Yalnız istemci yayında. K8 Faz A commit'leri (7e17a11 ve sonrası) yayında değil.
- **Doğrulanan** (istişare, canlı, thorehan.github.io, gerçek fare): ls-remote main = f2ec417; version.json = f2ec417-mxdfsjc0; menü açılıyor, konsol hatasız; Botlarla Oyna'da "Uzunluk" yanındaki "i" görünüyor, basınca "TAM · SIRALI · 15 el · ~50 dk" penceresi açıldı, arkadaki pencere söndü, dışına tıklayınca kapandı ve Botlarla Oyna seçimleriyle geri geldi.
- **Doğrulanmayan (canlıda):** §55 Öner sıra dışı, K1 şerit yazısı, K3 ceza dönüşümü, K4 izleyici kartı, Oda Kur / Oda Ayarları "i", rozet kayması, telefon, online.

## 54. Kalan işlerin sırası (2026-12-07)

✅ **Kullanıcı (aynen), kalanlar listesi üzerine:** "devam edelim, bitirelim"

📐 **İstişarenin kurduğu sıra** (her UI işi önce görüntü; kod ve yayın ayrı onay ister; "bitirelim" tek tek işlerin tasarım/yayın onayı yerine geçmez):

**Dalga 1 — küçük işler (tasarım görüntüsü, sonra kod)**
- **K1. Hazırlık şeridinde tekrar eden yazı:** şerit açıkken sarı durum yazısı şerit etiketiyle aynı cümleyi söylüyor. Öneri: şerit görünürken durum yazısı aynı cümleyi tekrar etmez (ya etiket ya durum yazısı kalır); hiçbir bilgi kaybolmaz.
- **K2. Tür bilgisi (i) Botlarla Oyna ve Arkadaşla oda kurmada (§53 B6):** sıralı seçimde aynı pencere; rastgele sırada "hangi eller çıkabilir" listesi.
- **K3. Ceza sayacı yolu (§46):** çerçevenin logonun üstünden geçmeyen daha kısa yolu; bugünkü hâlle yan yana.
- **K4. İzleyici ekranı:** kural sekansı (§40) ve dağıtma (§34/§44) izleyicide nasıl görünüyor; eksikse öneri.

**Dalga 2 — durum raporu (kod yok)**
- **K5. §26 Paket 5:** içinde ne kaldı, ne yapıldı; kalanların listesi.
- **K6. `kuralokey.com` açılmıyor:** yalnız okuyarak teşhis (DNS sorguları); Cloudflare ayarına dokunulmaz. Kullanıcının panelde yapacağı adımlar yazılır.
- **K7. Mobil uygulama güncelleme akışı:** bugün mobil paket var mı, yoksa neye bağlı; yapılacaksa ne gerekir.

**Dalga 3 — büyük özellikler (önce tasarım istişaresi, kullanıcı kararları, sonra kod)**
- **K8. Arkadaşlar (§20 K1, §35):** istek → onay, çevrimiçi durumu, odaya davet. Tasarım paketi: ekranlar, akış, sunucu veri modeli, Workers Free sınırlarına etkisi, kötüye kullanım sınırları.
- **K9. Masada emoji / hazır ifade (§20 K3, §35).**
- **K10. Yalnız sahibe özel test oyuncusu listesi (§41):** K8'den sonra.
- **K11. Istaka görünümü ve kozmetiklerin artırılması (§37 B):** liste, fiyat, nerede görünür.

**Dokunulmayan:** yerdeki perlerde en küçük taş boyu (kullanıcı: "Şimdilik dokunma").

**Durum §54 Dalga 1 (tasarım görüntüleri, kod yok):** görüntüler `docs/ui-cila/kalanlar/` (812 ve 1280).

- **K1. Hazırlık şeridinde tekrar eden yazı** (`TableScene.ts`: şerit etiketi ≈satır 3396, durum yazısı ≈3840):
  - **Bugün** (`k1-0-bugun-hazir`, `-acilmadi`):
    - Perler hazırken şerit etiketi "Hazır · "Kuralı Aç"a bas" (yeşil, 19 px, 242×30). Altındaki durum yazısı "Perlerin hazır · "Kuralı Aç"a bas" (385 birim) aynı cümle.
    - Hazır değilken etiket "AÇILMADI", yazı "Henüz açmadın — kural açılmadı · "Kuralı Aç"a bas" (617 birim). Bu bir yarı tekrar.
    - Açmış oyuncuda aynısı "YERE İNMEDİ" / "Dizdiğin perler yere inmedi · "Yere Koy"a bas" (görüntülenmedi).
    - Yeşil etiket yanıp söndüğü için görüntüde soluk yakalandı.
  - **A — etiket durumu, yazı yapılacak işi söyler** (`k1-a-*`):
    - Etiket yalnız durum: "HAZIR" (yeşil, 15 px, 68×23); "AÇILMADI" ve "YERE İNMEDİ" aynı kalır.
    - Durum yazısı yalnız iş: '"Kuralı Aç"a bas' (201 birim).
    - Bilgi kaybı yok: "açılmadı / hazır" etikette, "neye basılacak" yazıda.
  - **B — etiket her şeyi söyler, yazı şerit yokmuş gibi** (`k1-b-*`):
    - Etiket bugünkü gibi kalır.
    - Durum yazısı şerit yokken göstereceği satıra döner (ör. "Sadece kuralı aç (3'lü Küt) ya da taş at", 470 birim).
    - Bedeli: perler hazırken "Sadece kuralı aç" başka bir iş söylüyormuş gibi okunur.
  - **Görev chatinin önerisi:** A. Durum yazısı oyunun her yerinde "ne yapmalı" satırı olarak kalır; etiket kısalır ve şeridin üst kenarında daha az yer kaplar.
  - Yerdeki hazırlıkta (§43) etiket '"Yere Koy"a bas' ve yazı "Perlerin hazır · …" de aynı tekrarı yapıyor; A orada da uygulanır (görüntülenmedi).
- **K2. Tür bilgisi (i) Botlarla Oyna ve Arkadaşla'da:**
  - **Botlarla Oyna** (`showBotSheet`; bugün `k2-bot-0-bugun`):
    - **A** (`k2-bot-a`, `-dokunma`): "Uzunluk" satırının etiket sütununa yeni "i" (r 20, merkez 393, 282). Dokunma 86×86 (x 350–436): etiket 334'te biter, Kısa düğmesi 441'de başlar; çakışma yok.
    - **B** (`k2-bot-b`, `-dokunma`): ipucu satırının sonundaki bugünkü kitap düğmesi (897, 427) yerinde kalır, simgesi "i" olur ve kural kitabı yerine yeni pencereyi açar.
      - Bu düğmenin bugünkü dokunma alanı 36×36 (812'de ≈19 CSS px), §53 ölçüsünün altında.
      - Üstündeki Rastgele düğmesi yüzünden ancak ≈86×70'e büyür (turuncu kutu).
    - **Öneri:** A. Kitap düğmesi kurallara gitmeye devam eder; "i" yeni ve ≥44 CSS px.
  - **Pencere:**
    - Sıralı: §53 penceresi; başlık seçime göre (`k2-bilgi-kisa-sirali`: "KISA · SIRALI"). Özel Eller `SPECIAL_ORDER` (4 el, ~12 dk); süreler `renderOrder`'daki 15 / 50 / 12 dk.
    - **Rastgele** (`k2-bilgi-rastgele-ust` / `-alt`): 15 elin hepsi listelenir. Numara dairesinde çekilme oranı (%9 … %5, `RANDOM_WEIGHTS`, toplam 100). Alt satır "5 el · ~15 dk · her el bu listeden çekilir · aynı el art arda gelmez, en çok 2 kez" (`RANDOM_MAX_REPEAT`); liste kayar.
  - **Arkadaşla — Oda Kur kartı** (`LobbyScene.showHome`; bugün `k2-oda-0-bugun`; `k2-oda-a`, `-dokunma`):
    - "i" kartın sağ üstünde (r 18, merkez 578, 140). Dokunma 86×86 (535–621 × 97–183); orada dokunulabilir bir şey yok, alan yalnız alt yazının ucuna görsel olarak değiyor.
    - Pencere seçili SIRA ve ELLER'e göre açılır (Tüm eller = Tam 15; Seçili = seçilen liste; Rastgele = oran listesi). Kartta uzunluk seçimi yok; Kısa odada seçiliyor.
    - Satır etiketlerinin (MOD / SIRA / ELLER) yanına 86 birimlik alan sığmıyor: düğmelerle çakışır.
  - **Arkadaşla — Oda Ayarları** (`renderSheet`; bugün `k2-ayar-0-bugun`; `k2-ayar-a`, `-dokunma`):
    - "i" Tamam'ın solunda (r 18, merkez 1000, 604). Dokunma 86×86 (957–1043 × 569–655): Tamam 1050'de başlar, Seç… 569'da biter; değiyor, çakışmıyor.
    - Gelişmiş açıkken pencere elle kurulan sırayı listeler.
  - **Bugün zaten var:** odada "Tüm eller · 15" yazısına dokununca "OYNANACAK ELLER" penceresi açılıyor (`k2-odada-0-eller-bugun`; yalnız adlar, 3 sütun). Kalkmaz. İstenirse ayrı kararla açıklamalı §53 satırlarına geçebilir.
- **K3. Ceza sayacı yolu (§46)** (`k3-yan-yana` = üç satır × 5 kare: kart, %25, %50, %75, şerit; tek kareler `k3-*`):
  - **Geometri:** kart merkezi (640, 111) uyarı yuvasında; şerit (640, 280) 300×44. Logo taşları y 98–213, "KURAL OKEY" etiketi 227–247.
  - İkisi de x 640'ta olduğu için düz yol logonun içinden geçmek zorunda. Bugün çerçeve logonun üstünden geçiyor (derinlik 4501 > logo 0); ≈%50–75 karelerinde etiketin üstünde.
  - **A — arkadan:** aynı yol ve 450 ms; çerçeve logonun ve etiketin arkasından geçer. Yol kısalmaz.
  - **B — yerinde (yol yok):** kart üstte yerinde daralıp ≈180 ms'de söner; şerit kendi yerinde 0,92 → 1,03 → 1 ölçek ve solmayla belirir (toplam ≈450 ms). Çerçeve hiçbir şeyin üstünden geçmez.
  - **Öneri:** B: en kısa, çakışma yok. Kartın kendisi (1. kare) logonun üst kenarını bugün de örtüyor; bu uyarı yuvasının yeri, değişmiyor.
- **K4. İzleyici ekranı** (`SpectateScene.ts`):
  - **Bugün** (`k4-izleyici-0-el-basi`, `-0-oyun`): her sunucu mesajında dört panel yeniden çizilir; başlıkta "GİZLİ İZLEME · kod" ve "El 1/5 · 3'lü Küt · ortada N taş".
    - §40 kural sekansı yok: el değişince yalnız başlık satırı değişiyor.
    - §34/§44 dağıtma yok: sunucu izleyiciye `view` + `events` + `racks` gönderiyor (`room.ts` `sendSpectator`); dağıtma bilgisi (`dealInfoFor`) yalnız oyunculara gidiyor. `SpectateScene` `events`'i de kullanmıyor. İzleyici el başında elleri dağıtılmış görüyor.
  - **Öneri 1** (`k4-oneri-1-kural-karti`, yalnız istemci): `roundIndex` değişince ortada ≈2,5 sn kural kartı; sonra başlığa küçülür. Kartta "EL x / y · uzunluk · sıra", ad, açıklama, kimin dağıttığı ve ilk sıra.
  - **Öneri 2** (`k4-oneri-2-dagitma`): başlıkta "DAĞITILIYOR · Bot 3 dağıtıyor · 32 / 57" şeridi. Sunucunun izleyici mesajına dağıtma bilgisini eklemesi gerekir: sunucu ve worker değişikliği, ayrı onay.
  - **Not:** görüntüler yerel oyun durumu `render`'a verilerek alındı. Gerçek gizli izleme test şifresi gerektirdiği için denenmedi. Masadaki karşılaştırma karesi `k4-masa-kural-karti`.

**Durum §54 Dalga 2 (rapor, kod yok):**

- **K5. §26 Paket 5:**
  - Tanım: ISTISARE satır 667, "5 — İçerik | H (çekim modu + şablonlar) | Kod işi yalnız çekim modu". Yani bölüm H "Instagram: içerik ve üretim" (641–658).
  - Yapılacaklar (hepsi açık):
    - a hesap; b marka şablonu; c ses seçimi;
    - d çekim modu;
    - e ilk 9 video; f takvim; g müzik; h yapay zekâ sesi etiket kuralı; i reklam (mağaza bağlantısı olmadan yok); j ölçüm.
  - Durum:
    - a–c ve e–j kod dışı işler; depoda hiçbir kayıt yok (depo dışında yapılıp yapılmadığı bilinmiyor).
    - d kısmen: §50 test araçlarındaki "Belirli ele atla" ve "Elde N+ taş kur" (`tester.ts`, `controller.ts`; e71a142, 49ebaad) hazır el kurmanın bir parçası. Belirli taşlarla sahne kurma, temiz kayıt görünümü (arayüzü gizleme) ve 9:16 dikey kadraj çerçevesi yok.
  - Kalanlar:
    - çekim modu temiz görünüm (UI, önce görüntü);
    - 9:16 çerçeve (UI, önce görüntü);
    - hazır sahne kurma (test aracı, önce tasarım);
    - içerik işleri kullanıcının.
- **K6. `kuralokey.com` açılmıyor** (yalnız okundu; wrangler çalıştırılmadı, Cloudflare'e dokunulmadı):
  - **Bulgular:**
    - NS `elma` / `scott.ns.cloudflare.com` (yetki devri doğru); SOA var (bölge etkin).
    - Kök alan adında A / AAAA / CNAME / TXT kaydı yok (yanıt boş). `www` NXDOMAIN.
    - `api.kuralokey.com` A 172.67.164.131 / 104.21.15.218, https 200 (worker özel alan adı çalışıyor).
    - `curl` kök ve www: "Could not resolve host".
  - **Depo:** `wrangler.jsonc` route yalnız `api.kuralokey.com`. `ALLOWED_ORIGINS` zaten `https://kuralokey.com` içeriyor. CNAME dosyası yok. `docs/ALAN_ADI.md`: kök alan adı "sonra, mağaza adımında" diye bırakılmış.
  - **Teşhis:** kök alan adı ve www için hiç DNS kaydı yok; alan adı hiçbir siteye bağlanmamış. GitHub Pages'te özel alan adı da büyük olasılıkla boş.
  - **Kullanıcının adımları (oyun GitHub Pages'ten kuralokey.com'da açılsın istenirse):**
    1. Cloudflare → kuralokey.com → DNS → Records → Add record. Dört A kaydı: `@` → 185.199.108.153, .109.153, .110.153, .111.153. İstenirse dört AAAA: 2606:50c0:8000::153 … 8003::153. Bir CNAME: `www` → thorehan.github.io. Hepsi "DNS only" (gri bulut). IP'ler GitHub Pages belgesinden doğrulanmalı.
    2. GitHub → depo → Settings → Pages → Custom domain: `kuralokey.com` → Save. DNS doğrulanınca "Enforce HTTPS".
    3. İsteğe bağlı: sertifika çıktıktan sonra kayıtlar turuncu buluta (proxied) alınır, SSL/TLS "Full".
  - **Alternatif:** kökte yalnız gizlilik / destek sayfaları worker'dan sunulur (`wrangler.jsonc`'ye kök route). Bu, Pages ile aynı anda olmaz; worker değişikliği gerekir.
  - **Depoda gerekenler:** `vite` `base: './'` değişmez. `public/CNAME` isteğe bağlı (`public/` bugün git'te değil). www kullanılacaksa `ALLOWED_ORIGINS`'e `https://www.kuralokey.com` eklenir.
  - **Belirsiz:** Pages ayarı ve panelde yayılmamış kayıt panelden görülmedi.
  - **Güncelleme 2026-12-07 (istişare ölçtü, görev chati not düştü; ayarlara dokunulmadı):**
    - Kullanıcı GitHub Pages'te Custom domain = `kuralokey.com` girdi. DNS kayıtları girilene kadar `thorehan.github.io/kut-americano/` → 301 → `http://kuralokey.com/` ve alan adı çözülmüyordu: canlı site bir süre açılmadı.
    - Kullanıcı DNS kayıtlarını girdi. 1.1.1.1 ve 8.8.8.8'de `kuralokey.com` ve `www` Cloudflare proxy IP'lerine çözülüyor (turuncu bulut). `https://kuralokey.com/` 200, `version.json` = `91240a0-mxdb1gm0`; `www` → 301 → kök.
    - Bu makinenin ISS çözücüsü eski "kayıt yok" cevabını önbellekte tutuyor; yerel tarayıcıdan bir süre açılmayabilir.
    - **Canlı adres artık `https://kuralokey.com/`** (github.io oraya yönleniyor). `ALLOWED_ORIGINS` bunu zaten içeriyor, `vite` `base: './'`.
    - Doğrulanmayan: yeni adreste tarayıcıda oyun ve online bağlantı.
- **K7. Mobil paket ve güncelleme:**
  - **Bugün:** Capacitor 8 Android projesi var (`apps/client/capacitor.config.ts` `com.kuralokey.app`, `apps/client/android/`); iOS yok.
    - `.github/workflows/android.yml` main'e her istemci ya da core push'unda debug APK üretir (artifact `kut-android-apk`, 14 gün).
    - İmzalı AAB yalnız `KUT_KEYSTORE_BASE64` gizli değişkeni varsa üretilir (`kut-android-aab`). Tanımlı mı, buradan bilinmiyor (`gh` yok).
    - Play'e ya da Release'e otomatik yükleme yok. versionCode = çalıştırma numarası, versionName 0.6.0.
  - **Güncelleme:**
    - Web dosyaları APK'nin içine gömülü: `server.url` yok, canlı güncelleme eklentisi yok.
    - `update.ts:40` `enabled = !isNative && PROD`: uygulamada güncelleme denetimi çalışmaz.
    - Web yayını telefondaki uygulamayı güncellemez; yeni APK / AAB kurulmalı.
    - Sunucu ortak: protokol değişirse eski uygulama bozulabilir (sürüm uyumu denetimine bakılmadı).
    - §36 A4 (≈satır 1547): "mağazadan güncelle" akışı mağaza yayınında ayrı istişare.
  - **Gerekenler:**
    - Kullanıcı: Play Console hesabı (kişisel, tek sefer ücret); yükleme anahtarı + 4 GitHub gizli değişkeni; AAB'yi kapalı teste yükleme; 12 test kullanıcısıyla 14 gün (§13 adım 7); mağaza formları; marka araması.
    - Kod tarafı: gizlilik / KVKK / şartlar sayfaları (yok); mağaza görselleri ve metinleri; hesap silme; sürüm uyumu ya da zorunlu güncelleme kartı; isteğe bağlı Play'e otomatik yükleme.
  - **Güncelleme seçenekleri (karar):**
    1. Her sürümde mağazaya AAB.
    2. Sunucudan "en düşük desteklenen sürüm" + Play'e yönlendiren kart.
    3. Canlı güncelleme ya da `server.url` (çevrimdışı ve mağaza riski).
  - `docs/MOBIL.md` bayat: ikon ve açılış ekranı 49e5a21'de eklenmiş.

**✅ Kullanıcı kararları §54 Dalga 1 (istişare iletti, aynen):**
- ✅ **K1:** "A: etiket durum, yazı iş" (yerdeki hazırlıkta da aynı).
- ✅ **K2:** "Evet, görüntüdeki gibi" ("i" Botlarla'da "Uzunluk" satırında, Oda Kur kartının sağ üstünde, Oda Ayarları'nda Tamam'ın solunda; sıralıda eller sırayla, rastgelede çıkma oranlarıyla; mevcut düğmeler yerinde).
- ✅ **K3:** "B: yerinde dönüşüm".
- ✅ **K4:** "Yalnız kural kartı" (yalnız istemci; dağıtma şeridi ve sunucu değişikliği yok).
- ✅ İstişare: odadaki "OYNANACAK ELLER" penceresi olduğu gibi kalır; kitap düğmesi kurallara gitmeye devam eder; K6 / K7 kod istemez.

**Durum §54 Dalga 1 (kod):** görüntüler `docs/ui-cila/kalanlar/*-kod-k*` (812 ve 1280).
- **K1** (e7d1add, `TableScene.ts`):
  - Şerit etiketi yalnız durum: HAZIR / AÇILMADI / YERE İNMEDİ. Yerdeki hazırlık etiketi HAZIR.
  - Sarı durum yazısı yalnız iş: '"Kuralı Aç"a bas', '"Yere Koy"a bas' (Çift Eli'nde düğme adı da doğru gelir).
  - Ölçü (yerel bot masası): etiket "HAZIR" 68×23; durum yazısı kutusu 201×29 (önceden 385 geniş).
  - Görüntüler: `kod-k1-1-hazir`, `-2-acilmadi`, `-3-yerde-hazir`, `-4-yerde-per-olmadi`.
- **K2** (7e6bfd6; yeni `ui/handsInfo.ts`, `MenuScene.ts`, `LobbyScene.ts`):
  - §53 penceresi ortak modüle taşındı; online tür seçimi aynı modülü kullanır (görünüş aynı, `kod-k2-0-online-regresyon`).
  - Rastgelede 15 elin hepsi, dairede oran (%9 … %5); alt satır "N el · ~dk · her el bu listeden çekilir · aynı el art arda gelmez, en çok 2 kez".
  - Botlarla Oyna: "i" (393, 282), r 20. Dokunma 86×86 (350–436); "Uzunluk" etiketi 334'te biter, Kısa düğmesi 441'de başlar. Başlık "KISA · SIRALI" / "KISA · RASTGELE" / "ÖZEL ELLER · SIRALI" / "TAM · SIRALI".
  - Oda Kur kartı: "i" (578, 140), r 18; dokunma 535–621 × 97–183, altında en yakın düğme (Takım) 237'de başlar. Pencere SIRA ve ELLER seçimine göre (Tam · Sıralı / Tam · Rastgele / Seçili Eller); kart ve "ONLINE ODA" başlığı pencere açıkken söner.
  - Oda Ayarları: "i" (1000, ay), r 18. Dokunma 86×86, 8 birim aşağıda (957–1043 × ay−35…ay+51): üstteki ELLER düğmeleri ay−35'te biter (değer, binmez), Tamam 1050'de başlar. Gelişmiş açıksa elle kurulan sıra ("GELİŞMİŞ"). Lobi güncellemesiyle yeniden çizilen panel pencere açıkken gizli kalır (denendi).
  - Geri tuşu önce pencereyi kapatır.
- **K3** (c7148f3, `ui/timedStrip.ts`):
  - Kart yerinde daralır (scaleX 0,4, scaleY 0,85) ve 180 ms'de söner. Şerit kendi yerinde 110 ms'de başlar: saydamdan, 0,92 → 1,03 (240 ms) → 1 (100 ms); toplam ≈ 450 ms.
  - Hiçbir şey yol almaz; logo ve "KURAL OKEY" etiketinin üstünden geçen çerçeve yok. "Animasyon: az" değişmedi.
  - Kareler 0 / 112 / 225 / 338 / 450 ms: `kod-k3-0…4`, `kod-k3-yan-yana`.
- **K4** (e13d795, `SpectateScene.ts`):
  - roundIndex değişince ortada kart (600 geniş): "EL x / y · KISA · SIRALI", ad (40 px), açıklama, "X dağıttı · ilk sıra Y". ≈2,5 sn sonra başlıktaki el satırına küçülerek gider; dokununca hemen gider.
  - Kart panellerin dışında: her sunucu mesajındaki yeniden çizim silmez, aynı elde yeniden çıkmaz (denendi).
  - Görüntüler: `kod-k4-1-kart`, `-2-kuculuyor`, `-3-baslik` (`-0-belirir` ilk kare, kart henüz saydam).
- **Denendi:** yerel tarayıcıda (812 ve 1280 görüntü), yerel oyun sunucusuyla Arkadaşla oda; `tsc` temiz.
- **Denenmedi:** telefon ve gerçek dokunuş; "Animasyon: az" (K3, K4, pencere); gerçek gizli izleme (test şifresi gerekir; görüntüler yerel oyun durumu `render`'a verilerek alındı, bu yüzden kartta "Sen" adı geçiyor).

**Durum §54 Dalga 3 — K8 Arkadaşlar (tasarım paketi, kod yok):** görüntüler `docs/ui-cila/arkadaslar/` (812 ve 1280). Görüntüler oyunun kendi parçalarıyla menünün ve odanın üstüne geçici çizildi (depoya kod yazılmadı). Arkadaş adları örnek.

- **Bugün ne var (kaynak):**
  - Hesap anonim: `k` + 19 harf kimlik ve gizli anahtar, her hesap bir `AccountDO` (`core/account.ts`). Profil istemcinin yazdığı JSON (en çok 64 KB).
  - Menüde gösterilen "K-XXXX" yalnız kimliğin ilk 4 harfi; aramaya yetmez.
  - Oda bir `RoomDO`; katılma mesajı hesap kimliği taşımıyor (yalnız ad, avatar, `PlayerCard`). Odada "Davet Et" bağlantı paylaşıyor.
  - Çevrimiçi durumu tutan bir yer yok.
- **Ekranlar:**
  1. `k8-1-menu-sekme`: alt çubukta 6. sekme "Arkadaşlar"; bekleyen istek ve çağrı sayısı kırmızı rozette. Çubuk 664 → 792 genişler (244–1036); yan kartlara değmez. Bugünkü 5 sekme yerinde.
  2. `k8-2-liste`: ARKADAŞLAR penceresi, üç sekme: Arkadaşlar · İstekler · Ekle (sekme dokunma alanı 250×86).
     - Önce çevrimiçi olanlar. Satır 84 yüksek: avatar ve durum noktası (yeşil çevrimiçi, sarı oyunda, gri çevrimdışı), ad, seviye, durum ("Oyunda · Tam maç · El 7/15", "Son görülme 2 sa önce").
     - Satırda "Profil" (180×86) ve "⋯" (86×86). "⋯" altında: Profil, Arkadaşlıktan çıkar, Engelle.
  3. `k8-3-istekler`: gelen istekler (Kabul / Reddet / "⋯" → Engelle), gönderdiklerin (Geri çek). İstek 14 gün sonra kendiliğinden düşer.
  4. `k8-4-ekle`: "Senin arkadaş kodun" (8 harf, örn. K7Q2 · M9XA) ile Paylaş / Kopyala; altında arkadaşının kodu ve İstek Gönder. Kod kutusuna dokununca bugünkü yazı penceresi (`promptText`) açılır.
  5. `k8-5-cagri`: çağrı alan oyuncu, menüde kart: "Ayşe seni odasına çağırıyor · Tekli · Kısa · 2/4 kişi · 9:42", Katıl ve ×.
     - Kart logonun üstünde değil: Botlarla Oyna yazısıyla alt çubuk arasındaki boşlukta (y 498–586); yan kartlara ve çubuğa değmez.
  6. `k8-7-oda-bugun` → `k8-8-odadan-cagir`: bekleme odasında arkadaş listesi "oda" kipinde açılır. Çevrimiçi olanda "Çağır", oyunda / çevrimdışı olanda yalnız yazı.
     - Bugünkü "Davet Et" (bağlantı paylaşma) kalkmaz. Öneri: Davet Et'e basınca küçük seçim, "Arkadaşını çağır" / "Bağlantıyı paylaş".
  7. `k8-6-oyuncu-karti`: odada / masada bir oyuncunun kartı. Seviye, rozet, oyun, galibiyet (bugünkü `PlayerCard`); Arkadaş Ekle, Engelle.
  8. `k8-9-arkadas-karti`: arkadaşın kartı: "Arkadaşın · tarihten beri", Odama Çağır, "⋯ Diğer".
- **Akış:**
  - **Ekleme:** A kodu yazar (ya da masada kartından Arkadaş Ekle) → B'nin İstekler sekmesine düşer, sekmede rozet → B Kabul → ikisinin listesine eklenir.
    - Reddette A'ya bildirim gitmez; A'nın listesinde "Bekliyor" 14 gün sonra düşer.
    - Engellenen kişiden istek ve çağrı gelmez; o kişiye hiçbir şey söylenmez.
  - **Çevrimiçi:** uygulama açıkken (görünürken) tek, hafif bir bağlantı (aşağıda PresenceDO). Arkadaşın durumu anında güncellenir. Uygulama arka plana gidince çevrimdışı.
  - **Çağrı:** odadaki oyuncu "Çağır" → çevrimiçi arkadaşa kart.
    - Arkadaş menüdeyse ya da Arkadaşla ekranındaysa hemen görür. Oyundaysa kart oyun bitince çıkar (10 dk içindeyse).
    - Katıl → bugünkü "kodla katıl" yolu. Oda dolduysa ya da oyun başladıysa "Oda doldu" uyarısı.
  - **Hesap silme:** silinen hesap arkadaşlarının listesinden de düşer.
- **Sunucu veri modeli (öneri):**
  - `AccountDO` kaydına (profilin dışında, sunucunun yönettiği) `social` alanı:
    - `friends: { id, since }[]` (≤100)
    - `incoming: { from, at, via: 'kod' | 'masa' }[]` (≤100; dolarsa en eski düşer)
    - `outgoing: { to, at }[]` (≤50)
    - `blocked: string[]` (≤500)
    - `code` (arkadaş kodu)
    - `sent: { day, n }` (günlük istek sayacı)
    - `codeFails: { count, since }` (yanlış kod denemeleri)
    - `card: { name, avatar, color, level, badges, games, wins }`: profil yazılınca sunucunun kopyaladığı herkese açık özet.
  - Arkadaş satırındaki ad ve avatar: listeye eklerken alınan kopya. Arkadaş çevrimiçiyse PresenceDO'daki güncel kart kullanılır (her listeyi açışta 100 hesaba tek tek sorulmaz).
  - **Kod dizini:** kod başına küçük bir kayıt (`ACCOUNTS.idFromName('code:K7Q2M9XA')` → `{ id }`). 8 harf, 32 harfli alfabe (≈10¹² olasılık). "Kodu yenile" eski kaydı siler.
  - **PresenceDO (yeni, tek):**
    - İstemci uygulama açıkken `/presence` WebSocket'i açar. Sunucu hesap jetonunu bir kez doğrular (AccountDO).
    - Bağlantı hesap kimliği etiketiyle kabul edilir (Hibernation API: `acceptWebSocket(ws, [id])`); durum (menüde / odada / oyunda) bağlantının ekinde.
    - Çevrimiçi mi = o etiketle açık bağlantı var mı. Depoya yazma yok.
    - Çağrılar bu nesnenin belleğinde ve bağlantı eklerinde, 10 dk. Kalıcı değil; bilerek.
    - Sayı büyürse kimliğe göre parçalara bölünür (`presence:0..N`).
  - **Uç noktalar:**
    - `POST /v1/friends/request { code }`
    - `POST /v1/friends/respond { from, accept }`
    - `POST /v1/friends/remove { id }`, `POST /v1/friends/block { id }`
    - `GET /v1/friends` (liste + istekler)
    - `POST /v1/friends/code` (yenile)
    - Çağrı ve durum PresenceDO bağlantısında: `{t:'invite', to, room}`, `{t:'status', where}`.
  - İki hesabı birden değiştiren işler (kabul, çıkarma, engelleme) önce işlemi yapanın kaydına yazar, sonra diğerine RPC ile. İkinci yazma başarısızsa bir sonraki `GET /v1/friends`'te onarılır (karşı tarafta olmayan arkadaşlık "bekliyor"a döner).
  - **Masadan ekleme:** oda koltuğun hesap kimliğini bilmeli.
    - Katılma mesajına jeton eklenir; RoomDO katılışta bir kez doğrular (katılış başına +1 DO isteği).
    - Kimlikler istemcilere gönderilmez; istek odanın üzerinden "koltuk 3" diye yapılır.
    - Protokol değişikliği: eski uygulamada masadan ekleme görünmez, gerisi çalışır.
  - **Yerel Node sunucusu** aynı mantığı kullanır: yeni `core/social.ts` saf mantık ve testleri, hesap gibi.
- **Workers Free etkisi:**
  - Sınırlar (Cloudflare belgeleri, 00:00 UTC'de sıfırlanır):
    - Workers: 100.000 istek/gün.
    - Durable Objects: 100.000 istek/gün (HTTP, RPC ve WebSocket mesajları dahil), 13.000 GB-sn süre, 5 milyon satır okuma, 100.000 satır yazma, toplam 5 GB.
    - Bir sınır aşılırsa o türdeki işlemler hata verir.
  - Tahmin (oyuncu başına günde, uygulama ≈30 dk açık):
    - PresenceDO: bağlanma 1–3, durum değişimi ≈4, liste açma ≈5, çağrı ≈1 → ≈15 DO isteği.
    - Arkadaş işlemleri ≈2 (×2 hesap) → ≈4 DO isteği, ≈4 satır yazma.
    - Worker isteği ≈8.
  - **500 günlük oyuncu:** ≈10.000 DO isteği (sınırın %10'u), ≈2.000 satır yazma (%2), Worker ≈4.000 (%4).
  - **2.000 günlük oyuncu:** ≈40.000 DO isteği (%40).
  - Asıl yük oyunun kendisi: oyundaki her WebSocket mesajı bir DO isteği. Bugünkü oyun trafiği ölçülmedi; Cloudflare panelinde görülür (panele dokunulmadı).
  - Süre (GB-sn): Hibernation API ile bekleyen bağlantı süre yazmaz; yalnız mesaj işlenirken. Standart `accept()` kullanılırsa bağlantı boyunca süre yazar, bu yüzden kullanılmamalı.
  - Sonuç: test döneminde Free yeter. Yayında zaten kararlaştırılan ücretli plana geçilir. Arkadaşlar oyuna göre küçük bir pay ekler.
  - Doğrulanmayan: bağlantıyı canlı tutma mesajlarının (`setWebSocketAutoResponse`) isteğe sayılıp sayılmadığı.
- **Kötüye kullanım sınırları (öneri):**
  - Günde en çok 20 istek; bekleyen giden en çok 50; arkadaş en çok 100.
  - Yanlış kod: saatte 10 deneme, sonra 1 saat kilit (kod tahmini olmasın).
  - Aynı kişiye reddedildikten sonra 30 gün yeni istek gitmez (gönderen bunu bilmez, "Bekliyor" görünür).
  - Çağrı yalnız arkadaşa; aynı arkadaşa 2 dk'da bir, saatte en çok 30; çağrı 10 dk geçerli. Ayarlarda "Çağrı alma" ve "Çevrimiçi durumumu gizle".
  - Engelleme her şeyi keser (istek, çağrı, masadan ekleme); arkadaşlıktan da çıkarır.
  - İstek gönderebilmek için hesap en az 1 oyun bitirmiş olmalı (bedava hesaplarla toplu istek olmasın).
  - Serbest yazı yok (sohbet yok); görünen tek yazı bugünkü oyuncu adı.
  - Hesap kimliği istemcilere gitmez; kodu bilmek yalnız istek göndermeye yarar.
- **Bölünme (öneri):**
  - **Faz A:** kodla ekleme, istek / kabul / ret / engelle, liste, çevrimiçi durum, odadan çağrı ve çağrı kartı, alt çubuk sekmesi.
  - **Faz B:** masadan ekleme (oda protokolü), oyuncu kartı, "son birlikte oynadıkların".
  - **Faz C:** K10, yalnız sahibe özel test oyuncusu listesi (sahip yetkisi sunucuda; aynı `card` kopyasıyla güncel adlar).
  - Hepsi sunucu ve worker değişikliği. Yeni Durable Object sınıfı için `wrangler.jsonc`'ye `v4` göçü (`new_sqlite_classes: ["PresenceDO"]`) ve yayın gerekir: kullanıcı onayı.
- **❓ Kullanıcı kararları:**
  1. Giriş: alt çubukta 6. sekme "Arkadaşlar" (öneri) / profil kartında / Arkadaşla kartında.
  2. Ekleme yolu: 8 harfli arkadaş kodu + paylaşım bağlantısı (öneri) / yalnız bağlantı.
  3. Masadan ekleme ilk sürümde mi (öneri: Faz B; oda protokolü değişir)?
  4. Reddedilen istek gönderene söylensin mi (öneri: hayır)?
  5. Çevrimiçi durumu arkadaşlara varsayılan açık + Ayarlar'da gizle (öneri) / varsayılan kapalı.
  6. Oyundayken gelen çağrı: oyun bitince gösterilir (öneri) / hiç gösterilmez / masada küçük işaret.
  7. Arkadaşın odasına çağrısız "Katıl": yok (öneri) / var.
  8. Sayılar: 100 arkadaş, günde 20 istek, çağrı 2 dk'da bir, 10 dk geçerli. Onay ya da değişiklik.
  9. İstek için en az 1 bitmiş oyun şartı: evet (öneri) / hayır.
  10. Odadaki "Davet Et": küçük seçim, "Arkadaşını çağır" / "Bağlantıyı paylaş" (öneri) / ayrı "Çağır" düğmesi.

**Durum §54 K8 Faz A (kod, 2026-12-07; yayın yok):** commit'ler 7e17a11 (çekirdek), a57c392 (sunucu + Worker), 475f62f ve f6508ca (ekler), a6cd980 (istemci). Görüntüler `docs/ui-cila/arkadaslar/{812,1280}-k8a-*.jpg`.
- **Ne geldi:**
  - Alt çubukta 2. sırada "Arkadaşlar"; mevcut 5 sekme aynı sırada.
  - Pencere: Arkadaşlar · İstekler · Ekle. Kodla istek, kabul / ret / geri çek, arkadaşlıktan çık, engelle (onaylı). 8 harfli kod + `?arkadas=KOD` bağlantısı.
  - Çevrimiçi durum: menüde / bekleme odasında / oyunda / çevrimdışı.
  - Menüde çağrı kartı: Katıl → odaya katılır. Oyundayken gelen çağrı masada gösterilmez; menüye dönünce, süresi dolmadıysa çıkar.
  - Odada "Davet Et" → "Arkadaşını çağır" / "Bağlantıyı paylaş".
- **Sunucu:** bütün sınırlar sunucuda: 100 arkadaş, günde 20 istek, giden en çok 50, yanlış kodda 10 deneme / 1 saat kilit, ret sonrası 30 gün sessiz, en az 1 bitmiş oyun (test oyuncusu muaf), çağrı aynı arkadaşa 2 dk'da bir, saatte 30, 10 dk geçerli. İstemcilere hesap kimliği gitmez; yalnız arkadaşlık başına rastgele `ref`.
- **Worker:** `wrangler.jsonc`'de `PRESENCE` bağı ve `v4` göçü (`new_sqlite_classes: ["PresenceDO"]`) kodda hazır. PresenceDO tek ve küresel; Hibernation API, durum bağlantı ekinde, `ping`→`pong` otomatik yanıt. **wrangler çalıştırılmadı, dağıtım yok;** yayın kullanıcı onayıyla istişare push'unda.
- **Bağlantıyı canlı tutma ve istek sayısı (Cloudflare belgesi):**
  - Bağlantıyı açmak 1 istek.
  - Gelen WebSocket mesajları 20:1 oranıyla isteğe sayılır; giden mesajlar ücretsiz.
  - Otomatik yanıt (`setWebSocketAutoResponse`) nesneyi uyandırmaz ve süre yazmaz. **Belgede isteğe sayılıp sayılmadığı yazmıyor.**
  - En kötü durumda (sayılırsa): istemci 50 sn'de bir ping atar, kişi başı saatte 72 mesaj ≈ 3,6 istek. Gün boyu açık 100 kişi ≈ 8.600 istek/gün (Free 100.000).
  - Uygulama arka plana gidince bağlantı kapanır.
- **Uyum (ölçüldü):**
  - **Eski istemci + yeni sunucu:** protokol değişmedi; eski akışlar sunucu testlerinde geçiyor. Eski istemcide Arkadaşlar arayüzü yok; `card` göndermediği için kodu bilinse de ona gelen istekte kartı boş görünür, yeni istemciye geçince dolar. Profil yedeği aynen çalışıyor.
  - **Yeni istemci + eski sunucu** (f2ec417 ayrı worktree'de çalıştırıldı):
    - `/v1/friends` 404 → pencerede "Arkadaşlar yakında".
    - `/presence` hiç denenmiyor.
    - "Davet Et" eskisi gibi doğrudan paylaşım.
    - Profil `PUT` (fazla `card` alanıyla) 200.
    - Konsolda istisna yok; yalnız tarayıcının 404 kaydı.
- **Yerel testte bulunup düzeltilenler:**
  - Çağrı sınırı yeniden bağlanınca sıfırlanıyordu → hesaba bağlandı.
  - Yerel Node sunucusu `/presence` (ve öteden beri `/mm`) bağlantılarını 60 sn'de kesiyordu → canlılık denetimi düzeltildi; Worker etkilenmez.
  - "⋯" menüsü her satırda aynı yerde açılıyordu → düzeltildi.
  - Çağrı kartı başlığı Katıl'a, bildirim dipnota biniyordu → düzeltildi (§52).
- **Sapma:** "Çevrimiçi görün" ve "Çağrı al" anahtarları Ayarlar yerine Arkadaşlar → Ekle sekmesinde. Sebep: Ayarlar sayfası dolu; ekleme düzeni bozardı. İstenirse Ayarlar'a taşınır.
- **Denenmeyen:**
  - Worker çalışma zamanı (yalnız tsc; wrangler yasak).
  - Gerçek telefon.
  - Süresi dolmuş çağrının menüde hiç çıkmaması: kodda süzülüyor, 10 dk beklenmedi. Süre sunucu saatine göre; telefon saati çok kaymışsa erken ya da geç düşebilir.
  - Engeli kaldırma arayüzü (Faz A'da yok).
  - Oyuncu kartı ve masadan ekleme (Faz B).
- **Not (§58 ile ilgili):**
  - Paylaşım bağlantısı o anki adresle kurulur (`location.origin`).
  - Arkadaşlık hesaba bağlı. Alan adı değişip oyuncu yeni hesapla açılırsa arkadaşları da görünmez; §57 hesap taşıma çözülünce birlikte gelir.

**Durum §54 Dalga 3 — K9 Masada hazır ifade / emoji (tasarım paketi, kod yok):** görüntüler `docs/ui-cila/ifadeler/` (812 ve 1280). Masa yerel bot oyunu. Balonlar masanın bugünkü koltuk balonu (`bubble`) ile gerçekten çizildi; düğme, tepsi ve kart geçici çizim.

- **Bugün:** masada oyuncular arası ifade yok. Her koltuğun tek balon yeri var ("İSTEDİ! +1", "Per dizdi"…). Yenisi gelince eskisi kısa sürede çekilir, ikisi üst üste binmez (`BUBBLE_MIN_MS`). Ben: destenin altında (640, 382).
- **Ekranlar:**
  1. `k9-1-dugme`: puan düğmesinin solunda "😊" düğmesi (1022, 40; 54×54, dokunma 86×86 = 979–1065). Puan düğmesi 1070'te başlar; Bot 2'nin attığı taşlar 912'de biter.
  2. `k9-2-tepsi`: düğmenin altında açılan tepsi (696–1268 × 78–470; karartma yok, masa görünür). Sekmeler İfade / Hediye.
     - 6 emoji: 😄 😂 😮 😢 😤 🍵 (dokunma 86×86).
     - 6 hazır söz: Selam! 👋 · Bol şans 🍀 · Tebrikler! 👏 · Güzel hamle 👍 · Hadi ama! ⏳ · Eyvah! 😅 (dokunma 186×86).
     - Seçince tepsi kapanır; dışına dokunmak da kapatır. Tepsi açıkken sağdaki koltuk kartının üstünde durur (geçici).
  3. `k9-3-balon-rakip`: gelen ifade gönderenin koltuk balonunda çıkar (krem zemin; oyun olaylarının renkli balonlarından ayrılır), ≈2,5 sn.
     - Aynı yer ve aynı sıra kuralı: oyun balonuyla çakışınca sıraya girer, üst üste binmez.
  4. `k9-4-balon-ben`: benim ifadem bugünkü "ben" balon yerinde (destenin altı).
  5. `k9-5-sustur`: koltuk kartına dokununca oyuncu kartı, "İfadelerini sustur" (yalnız benim ekranımda, o oyun boyunca) ve Arkadaş Ekle (K8 Faz B).
  6. `k9-6-hediye`: Hediye sekmesi (çay, kahve, gül, lokum; KP fiyatları örnek). Önerim Faz B, aşağıda.
- **Akış:**
  - Düğme → tepsi → seç → istemci `{t:'emote', id}` gönderir.
  - Oda kimliği ve sırayı denetleyip herkese `{t:'emote', seat, id}` yayar. Gönderen de aynı mesajla balonunu görür; sunucunun reddettiği ifade görünmez.
  - Ayarlar'da "İfadeleri göster" (açık / kapalı): kapalıysa düğme de gizlenir, gelen ifadeler gösterilmez.
  - "Animasyon: az"da balon yerinde belirir ve söner.
- **Sunucu:**
  - `core`'da sabit liste `EMOTES` (kimlik → yazı). Yalnız listedeki kimlikler; serbest yazı yok, denetim gerekmez.
  - `RoomDO`: koltuk başına sınır, 10 sn'de en çok 3 ifade (fazlası sessizce düşer; istemci de düğmeyi o süre soluk gösterir).
  - Bekleme odasında da çalışır. İzleyiciye de gider.
  - Eski uygulama bilinmeyen mesajı yok sayar (`controller.ts` yalnız `state` / `error` dinliyor). Eski sunucu `emote`'u yok sayar.
- **Botlar (karar):** botlar seyrek tepki verebilir (el bitince "Tebrikler! 👏", okeyle bitene "😮"; oyun başına en çok 2). Öneri: online masadaki botlarda evet; bot masasında düğme yok.
- **Workers Free etkisi:**
  - Her gönderilen ifade 1 gelen WebSocket mesajı = 1 DO isteği; yayın (giden mesaj) istek sayılmaz.
  - Oyuncu başına oyunda ≈10 ifade varsayımıyla 4 kişilik oyun ≈40 istek. Oyunun kendi mesajlarının yanında küçük.
  - Depo yazması yok.
- **Kötüye kullanım:** sabit liste (hakaret yazılamaz); hız sınırı sunucuda; tek kişiyi susturma; hepsini kapatma. Hesap kimliği gerekmez.
- **Hediye (öneri: Faz B, K8 Faz B'den sonra):**
  - Bugün KP ve profil istemcide; "aldığı hediyeler" sayacı alanın profiline sunucuda yazılmalı. Bunun için odanın koltuk hesap kimliğini bilmesi gerekir (K8 Faz B'deki jetonlu katılma).
  - Alana KP gitmez (§D5).
  - Gerçek parayla hediye paketleri (§D4) ödeme altyapısı ister: ayrı istişare.
- **❓ Kullanıcı kararları:**
  1. Düğme yeri: puan düğmesinin solunda (öneri) / koltuk kartına dokununca / ıstaka yanında.
  2. Liste: 6 emoji + 6 söz (öneri). Değiştirmek ya da eklemek istediğin söz var mı?
  3. Hız sınırı: 10 sn'de 3 (öneri) / §20'deki "10 sn'de bir".
  4. Bot tepkisi: online odadaki botlarda seyrek (öneri) / hiç.
  5. Bot masasında ifade düğmesi: yok (öneri) / var.
  6. Hediye: Faz B (öneri) / ifadelerle birlikte.
  7. Sustur: yalnız o oyun (öneri) / kalıcı (hesaba bağlı, K8 gerekir).

**Durum K9 — kod (görev chati, 2026-12-07; yerel, yayın yok):** 735fc54 (core), 59e5762 (istemci). Görüntüler `docs/ui-cila/ifadeler/{812,1280}-k9k-1…8`.
- **Uygulanan kararlar:**
  - Sabit 6 emoji + 6 söz; serbest yazı yok.
  - Koltuk başına 10 sn'de 3. Sunucuda sessizce düşer; istemcide düğme soluk, tepside "N sn bekle".
  - Online odadaki botlar seyrek ifade verir: oyun başında biri selam, biri eli bitirince bitirmeyen bir bot yarı yarıya tebrik. Bot başına oyunda en çok 2.
  - Düğme taslaktaki yerde (1022, 40). Bot masasında da var; oradaki botlar aynı seyrek kuralla tepki verir.
  - Sustur yalnız o oyun.
  - Hediye yok (Faz B).
- **Sunucu (core `Room`, Node sunucusu ve RoomDO ortak):**
  - `{t:'emote', id}` → herkese `{t:'emote', seat, id}`. seat alıcının görünüm sırasıyla; gönderen de kendini 0 görür. Gizli izleyiciye gerçek sırayla gider.
  - Bekleme odasında da yayılır.
  - Kayda yazılmaz; dispose bekleyen bot ifadelerini temizler.
- **İstemci:**
  - Tepsi karartmasız, dışına dokununca kapanır; pencere açılınca da kapanır.
  - Gelen ifade koltuk balonunda, krem zeminde. Oyun balonuyla aynı sıra kuralı, üst üste binmez.
  - Tek emoji 28 px; hazır söz 17 px.
  - Oyuncu kartında "İfadeleri sustur / aç".
  - Ayarlar'da Hediye Kodu satırının sağında "İfadeler: Açık/Kapalı" (Hediye Kodu yerinde, yarım genişlik). Kapalıysa düğme gizli, gelenler görünmez.
- **Uyum:** eski istemci `emote` mesajını yok sayar (yalnız state/error/cancelled dinliyor); eski sunucu `emote`u yok sayar (bilinmeyen mesaj `handle`'da düşer). Yeni istemci eski sunucuda düğmeyi gösterir ama ifade dönmez: yayın sırası önce sunucu.
- **Workers Free:** gönderilen her ifade 1 DO isteği; bot ifadesi istek değil (sunucu içi zamanlayıcı). Depo yazması yok.
- **Testler:** core 248/248 (yeni `emotes.test.ts` 8). İstemci tsc temiz.
- **Tarayıcıda denenenler:**
  - Bot masası: tepsi; gerçek dokunuşla "Selam! 👋"; dört koltukta balon; sustur ve susturulanın görünmemesi; Ayarlar.
  - Yerel Node sunucusunda online oda: kendi ifadem sunucudan döndü; ham WebSocket ile oyun başında bot selamı (`emote:1:hi`) geldi.
- **Yapılmadı / denenmedi:**
  - Bekleme odası (Online Oda) ekranında ifade düğmesi ve balonu yok; sunucu orada da yayıyor, ekranı ayrı iş.
  - İzleyici ekranı gelen ifadeyi göstermiyor.
  - İki gerçek oyunculu online deneme yapılmadı (tek tarayıcı).
  - Worker (RoomDO) yerelde çalıştırılmadı; kod ortak `Room`'da.
- **Not:** sol koltuğun balonu bugünkü yerinde, koltuğun üstündeki atılan taş yığınına biraz biniyor; oyun balonları da aynı yerde çıkıyor (bugünkü davranış).

**Durum §54 Dalga 3 — K10 Yalnız sahibe özel test oyuncusu listesi (§41; tasarım paketi, kod yok):** görüntüler `docs/ui-cila/test-oyunculari/` (812 ve 1280). Liste geçici çizim; haber kartı oyunun gerçek uyarı kartı. Adlar örnek. Sekme adları (Cezalar / Profil / Masa) temsilîdir; bugünkü sekmeler aynen kalır.

- **Bugün:**
  - Test oyuncusu yetkisi hesap kaydında: hediye kodunun özeti `redeemed`'de (`isTesterRecord`). Profilde de `tester` işareti var.
  - Hesaplar ayrı Durable Object'ler; test oyuncularını listeleyen bir dizin yok, "kimler test oyuncusu" sorulamıyor.
  - "Sahip" diye bir yetki yok (§41 N5).
- **Ekranlar:**
  1. `k10-1-haber`: sahip uygulamayı açınca, yeni test oyuncusu varsa menüde bugünkü uyarı kartı: "Yeni test oyuncusu: Ayşe, Mehmet K. · toplam 5". Günde bir kez, yalnız yeni varsa.
  2. `k10-2-liste`: TEST ARAÇLARI'nda yalnız sahibe görünen sekme "Test Oyuncuları · 5", yeni sayısı rozette.
     - Satır 80 yüksek: avatar, güncel ad (değiştiyse altında "eski adı"), YENİ etiketi (sahip görene kadar).
     - Sütunlar: kısa kimlik (K-XXXX), katıldığı gün, son görülme, oyun sayısı.
     - Bugünkü sekmeler ve araçlar yerinde.
- **Sunucu (öneri):**
  - **Sahip yetkisi:** worker'da gizli değişken `OWNER_IDS` (hesap kimlikleri, virgülle). Depoya yazılmaz; kullanıcı Cloudflare panelinden ya da `wrangler secret put` ile girer.
    - Sunucu isteğin jetonundaki kimliği bu listeyle karşılaştırır. İstemcide gizlemek tek başına yetmez (§41 N5).
    - Sahip olmayana `403`; sekme hiç çizilmez.
  - **Dizin:** yeni sınıf ve göç gerekmesin diye mevcut tek `MatchmakerDO('global')` deposunda `tester:<id>` → `{ name, prevName, joinedAt, seenAt, games }`.
    - Ayrı bir `TesterIndexDO` daha temiz olur ama `v4` göçü ister.
  - **Yazma anları:**
    - Test kodu kabul edilince AccountDO dizine ekler (`joinedAt`).
    - Test oyuncusunun profili yazılınca: ad değiştiyse hemen, değilse en çok saatte bir `seenAt` / `games`.
  - **Geçmiş:** bugünkü test oyuncuları dizinde yok. Profilini bir sonraki eşitlemesinde kendiliğinden eklenir (o güne kadar "katıldı" yerine "ilk görülme").
    - Hiç açmayan eski test oyuncusu görünmez. Kullanıcı isterse kimlikleri bir kerelik elle eklenir.
  - **Yeni sayısı:** sahibin hesap kaydında `ownerSeenAt`. `GET /v1/owner/testers` → `{ testers, newSince }`; sekme açılınca `ownerSeenAt` güncellenir.
  - **Uç nokta:** `GET /v1/owner/testers` (yalnız sahip). Uygulama açılışında bir kez çağrılır (yalnız `OWNER_IDS`'teki hesap için anlamlı; diğerleri `403` alır ve bir daha sormaz).
- **Workers Free etkisi:** sahip açılışında 1 istek. Test oyuncusu profil yazışında +1 RPC, saatte en çok 1 satır yazma. Önemsiz.
- **Gizlilik:** listede yalnız ad, kısa kimlik, tarih ve sayılar. Jeton, gizli anahtar, test şifresi ya da hediye kodu yok. Kod ve şifre depoya girmez.
- **Sıra:** §41 N4'e göre K8'den sonra. Teknik olarak K8'e bağlı değil (adı profilden okur); K8'in `card` kopyası gelince oradan okur.
- **❓ Kullanıcı kararları:**
  1. Sahip yetkisi: `OWNER_IDS` gizli değişkeni (öneri; senin hesap kimliğini bir kez panelde girmen gerekir) / ayrıca test şifresi de sorulsun.
  2. Yer: TEST ARAÇLARI'nda sahip sekmesi (öneri) / ayrı menü düğmesi.
  3. Haber: uygulama açılışında kart + sekmede rozet (öneri). Uygulama dışı bildirim (e-posta / push) yok.
  4. Sütunlar: ad, eski ad, kısa kimlik, katıldı, son görülme, oyun (öneri). Eklenecek var mı (seviye, KP, cihaz)?
  5. Listeden test yetkisini kaldırma düğmesi: şimdilik yok (öneri) / olsun.
  6. Eski test oyuncuları: açınca kendiliğinden eklensin (öneri) / kimlikleri elle ekleyelim.

**Durum §54 Dalga 3 — K11 Istaka görünümü ve kozmetiklerin artırılması (§37 B; tasarım paketi, kod yok):** görüntüler `docs/ui-cila/istaka-kozmetik/` (812 ve 1280). Mağaza, masa, "Istakayı gör" ve oyuncu kartı gerçek ekranlar; ıstaka çizimleri ve 5'li alt sekme geçici çizim. Rakip ıstakaları örnek (botlara verildi).

- **Bugün:**
  - Istaka tek doku: `textures.ts` `rack` (ceviz degrade, damar çizgileri, iki raf). Yalnız kendi masanda görünüyor.
  - "Istakayı gör" (`TableScene.showRackView`) ve izleyici (`SpectateScene`) başkasının ıstakasını sabit kahverengi kutularla çiziyor; oyuncu kartında ıstaka yok.
  - Mağaza 4 alt sekme (Taşlar 12, Masa 9, Taş Arkası 9, Çerçeve 9), sayfa başına 4 kart.
  - **Kimlik kozmetikleri bugün başkasına gitmiyor:** çerçeve yalnız kendi ekranında; rakip kartları `frame-yok` çiziliyor. Sunucuya yalnız `avatar`, `color` ve `card` (seviye/rozet/oyun/galibiyet) gidiyor. B2/B5'in "herkes görür"ü için bu yol açılmalı.
- **Liste ve fiyat (öneri, §11 ekonomisiyle aynı aralık):**

  | No | Ad | Fiyat | Görünüş |
  |---|---|---|---|
  | 1 | Ceviz | ücretsiz (bugünkü) | koyu ceviz, ince damar |
  | 2 | Meşe | 800 KP | açık bal rengi ahşap |
  | 3 | Kiraz | 1.000 KP | kızıl ahşap |
  | 4 | Kahvehane | 1.200 KP | yeşil boyalı, kenarları aşınmış |
  | 5 | Abanoz | 1.600 KP | siyah ahşap, altın çizgi ve raf kenarı |
  | 6 | Çini Kakma | 2.000 KP | ceviz, üst kenarda çini şerit |
  | 7 | Sedef Kakma | 2.500 KP | koyu ceviz, üst kenarda sedef baklava |
  | 8 | Dövme Bakır | 2.800 KP | bakır, dövme izleri |
  | 9 | Altın Varak | Şampiyon II rozeti (10 oyun birinci) | altın, varak pulları |

  - Rozet sırası diğerleriyle uyumlu: Yakut taş Şampiyon I, Taç çerçeve Şampiyon III.
  - Gerçek parayla özel ıstaka (§11 gelir 3) şimdi yok; Faz 4'te.
- **Ekranlar:**
  1. `k11-0-bugun-magaza`: bugünkü mağaza (karşılaştırma).
  2. `k11-1-magaza`, `k11-2-magaza-sayfa2`: alt sekme satırına 5. sekme **Istaka** (5 × 150 genişlik; dokunma alanı 150×86, kartlara değmez). İlk haftada "YENİ" rozeti.
     - Kart bugünkü kartın aynısı. Önizleme: iki raflı küçük ıstaka üstünde 8 taş, sol üstte **"Herkes görür"** etiketi. Satın alma, onay sayfası ve "Kullan" bugünkü akış.
  3. `k11-3-masa`: kendi ıstakan seçtiğin görünümde (örnek Sedef Kakma). Taşlar ıstakanın çoğunu örter; gövde rengi, üst bant ve raflar arada görünür.
     - Rakip koltuk kartında arka taşların oturduğu **küçük ıstaka şeridi** (60×14), o oyuncunun ıstakası. Yeni öğe eklemiyor, var olan arka taşların altına giriyor: üst üste binme yok.
  4. `k11-4-istakayi-gor`: el sonu "Istakayı gör" penceresinde tahta o oyuncunun ıstakası (örnek Abanoz); alt yazıya "· ıstaka: Abanoz". İzleyici ekranı aynı tahtayı kullanır.
  5. `k11-5-oyuncu-karti`: masada oyuncu kartına bir satır: "ISTAKA · [küçük ıstaka] · Abanoz". Kart 70 uzar, diğer satırlar yerinde.
  6. `k11-6-tum-istakalar`: 9 görünüm yan yana, taşlarla.
- **Nerede görünür (B3 kesin liste önerisi):**
  - Kendi masan (her zaman, kendi seçimin).
  - Herkese: el sonu "Istakayı gör", izleyici ekranı, masadaki oyuncu kartı, rakip koltuk kartındaki şerit.
  - Şimdilik yok: §34 devrilme sekansı. Bugün rakip ıstakası çizilmiyor, taşlar koltuktan dökülüyor; oraya ıstaka eklemek ayrı bir animasyon işi (📝). Lobi koltuk listesi de şimdilik yok (kalabalık).
  - B5: ıstaka kimlik kozmetiği. Taş yüzü ve çuha kendi ekranında kalır (A1).
- **Sunucu ve veri (öneri; çekirdek + sunucu + worker, istişare onayı gerekir):**
  - `PlayerCard`'a seçimli iki alan: `rack?: string`, `frame?: string`. Çerçeve de B5 gereği aynı yoldan herkese gider; bugün eksik olan bu.
  - `cleanCard` yalnız katalogdaki kimlikleri kabul eder (çekirdekte `RACK_IDS` / `FRAME_IDS`); bilinmeyen değer düşer, Ceviz/Sade çizilir.
  - Yeni mesaj yok: alanlar bugünkü `create` / `join` / maç bulma `card`'ıyla gider, `state`'te oyuncuyla döner. Eski istemci alanı yok sayar.
  - **Sıra:** önce sunucu/worker (bugünkü `cleanCard` bilinmeyen alanı siler, istemci önce çıkarsa kimse görmez), sonra istemci.
  - **Doğrulama sınırı:** KP ve sahip olunan temalar cihazda (§22). Değiştirilmiş bir istemci almadığı ıstakayı gösterebilir. Oyun avantajı yok; tam koruma KP sunucuya taşınınca.
- **Workers Free etkisi:** ek istek yok. `card` başına ≈40 bayt, mesaj sayısı aynı. Önemsiz.
- **Botlar:** online maçta bot koltukları için öneri: botlar katalogdan rastgele ıstaka (koltuğa sabit). Mağazanın vitrini olur. Alternatif: hep Ceviz.
- **İstemci işi (onaydan sonra):** `ThemeKind`'e `rack`, profilde `rackTheme` (bugün `themeSlot` bilinmeyen türü `frame`'e yazıyor, ayrılmalı). `textures.ts`'de `RACK_STYLES` ve `drawRack(stil, boy)`. `TableScene` `rack` dokusu, `showRackView`, `showPlayerCard`, `SeatView` şeridi, `SpectateScene`. Mağaza 5. sekme. Profil sekmesindeki "Çerçeve ve taş arkası desenleri Mağaza'da" yazısına ıstaka eklenir.
- **B4 (kişiselleştirmeleri artırma):** bu paketle mağaza 39'dan 48 öğeye çıkar. Diğer türlere yeni öğe (sezonluk/bayram temaları, §11 pazarlama) ayrı paket; şimdi yok.
- **❓ Kullanıcı kararları:**
  1. Liste: 9 ıstaka (öneri) / çıkarılacak ya da eklenecek var mı?
  2. Fiyatlar: 800–2.800 KP + Altın Varak rozetle (öneri) / farklı aralık.
  3. Nerede görünür: kendi masan + Istakayı gör + izleyici + oyuncu kartı + koltuk şeridi (öneri). Devrilme sekansı ve lobi şimdilik yok.
  4. Çerçeve de aynı işle herkese görünsün (öneri; B5 ile uyumlu) / yalnız ıstaka.
  5. Botların ıstakası: katalogdan rastgele (öneri) / hep Ceviz.
  6. Mağaza etiketi: ıstaka kartlarında "Herkes görür" (öneri). Taş ve masa kartlarına "Yalnız sende" de eklensin mi?

## 55. Hata: kuralı açıp taş attıktan sonra, sıra beklenirken Öner "bu sırada açtın" hatası veriyor (2026-12-07)

🔧 **Kullanıcı (aynen):** "kilit açıldıktan sonra sıradaki tur için taş attığımda öner butonu hâla bu tur açtın diğer tur açabilirsin hatası veriyor, zaten sıra bende değil, taşları yere inemem sadece müsait mi diye kontrol ediyorum"

**Ne oluyor:** oyuncu kuralı açar, taş atar, sıra geçer. Sırasını beklerken Öner'e basınca "Kuralı bu sırada açtın — fazlalıklar sonraki sıranda iner." hatası çıkıyor. Oysa oyuncu yalnız bir sonraki sırada ne dizebileceğine bakmak istiyor.

**İstişarenin koddan gördüğü (doğrulanacak):** `openedThisTurn` bayrağı oyuncunun bir sonraki sırası başlayınca sıfırlanıyor (`game.ts` 483/512), taş atınca değil. `TableScene.suggest()` ve `suggestOptions()` yalnız bayrağa bakıyor, sıranın kimde olduğuna bakmıyor; bu yüzden sıra başkasındayken de hata veriyor.

✅ **Kararlar**
- **Ö1.** Sıra oyuncuda değilken Öner, kuralı o tur açmış olsa bile, bir sonraki sırada dizilebilecek perleri gösterir (hazırlar); hata vermez. Öner'in sıra dışında bugün yaptığı ne ise (hazırlama, "Öneri 1/2" notu) aynen o olur.
- **Ö2.** Hata yalnız gerçekten geçerli olduğu anda kalır: sıra oyuncudayken, kuralı o sırada açmışsa ve henüz taş atmamışsa.
- **Ö3.** Kural değişmez: açılan sırada fazlalık inmez; sunucu denetimi aynen kalır. Yalnız istemcideki Öner koşulu değişir. Çekirdek bayrağın sıfırlanma zamanı değiştirilecekse (botlar ve sunucu da okuyor) kod yazmadan istişareye dön.
- **Ö4.** Aynı kökten başka yerler taranır: Çift Eli'nde açtıktan sonra Öner, durum yazısı, "Yere Koy" düğmesinin sıra dışındaki hâli, elle hazırlama (`TableScene` 2662: sıra dışında hazırlamayı engelliyor mu?). Sıra dışında yanlış mesaj veren her yer listelenir ve düzeltilir.

**İstenen:** yerelde yeniden üret (aç → at → sıra başkasında → Öner), düzelt, botlu masada dene (normal ve Çift Eli), 812 görüntüsü, rapor. Öncelikli: §54 Dalga 1'den önce.

**Durum §55 (kod):** `apps/client/src/scenes/TableScene.ts`; görüntüler `docs/ui-cila/oner-sira/` (812 ve 1280).
- **Kök sebep doğrulandı:**
  - `openedThisTurn` oyuncunun bir sonraki sırası başlayınca sıfırlanıyor (`game.ts` `enterAction`); taş atınca sıfırlanmıyor.
  - `suggest()` ve `suggestOptions()` yalnız bu bayrağa bakıyordu.
  - Çift Eli'nde aynı kök başka bir yanlış mesaj da veriyordu: açtıktan sonra hem sırada hem sıra dışında "Şu an açılabilecek bir dizilim yok."
- **Düzeltme:**
  - Yeni `openedNow()`: bayrak açık ve sıra oyuncuda, aşama `action` (taş atılmamış).
  - Öner'deki üç koşul buna bağlandı (normal ve Çift Eli). Sıra dışında ya da sıranın çekme aşamasında Öner, bir sonraki sırada dizilebilecekleri hazırlar (Ö1).
  - Hata yalnız sırada, açtıktan sonra ve taş atmadan çıkar (Ö2). Normal elde mesaj aynı; Çift Eli'nde "Çiftleri bu sırada açtın — diğer perler sonraki sıranda iner."
  - Çekirdek, sunucu ve kural değişmedi (Ö3).
- **Ö4 tarama** (sıra dışında `openedThisTurn` okuyan yerler):
  - Değişmeyenler: `autoLay`, `layReady`, `tryDiscard` (sorma kutusu), durum yazısı (sıra sendeyken dalı) ve Yere Koy düğmesi. Hepsi zaten `myAction` ile korunuyor; sıra dışında etkileri yok.
  - **Elle hazırlama** tutarsızdı: sıra dışında "Per Ekle" ve Öner hazırlıyor, ama sürükleyerek hazırlama engelleniyordu. Çok taşta "Per dizmek için sıranı bekle." çıkıyordu, tek taş sessizce yok sayılıyordu.
    - Artık sürükleyerek hazırlama da sıra dışında olur; yere indirme yine yalnız sırada (`autoLay` `myAction` ister).
    - Dağıtma sürerken: "Dağıtma bitince dizebilirsin."
  - Sıra dışında bir perin üstüne tek taş bırakılınca artık çok taşla aynı mesaj çıkar: "İşlemek için sıranı bekle." Önceden ses vermiyordu. Pere uymayan taş kendi alanında hazırlığa düşer; bu bugün de böyle.
  - `canAddToMelds` mesajı ("Kuralı bu sırada açtın — işleme sonraki sırada.") yalnız sırada çağrılıyor; doğru.
- **Denendi** (yerel, botlu masa, olaylar koddan verildi):
  - **Normal** (Kısa, 3'lü Küt):
    - Öner → kural hazırlanır → Kuralı Aç. Sırada Öner hata verir (`oner-1`).
    - Taş at → sıra Bot 1'de → Öner hatasız r2-r3-r4 serisini hazırlar (`oner-2`).
    - Sıra gelir, hazırlık durur (`oner-3`). Ortadan çek → "Perlerin hazır · "Yere Koy"a bas" (`oner-4`) → seri yere indi.
    - Sıra dışında iki taş sürükle → hazırlandı; tek taş → hazırlandı; hata yok (`oner-5`).
  - **Çift Eli** (Kısa 5. el):
    - Öner → 5 çift → aç. Sırada Öner yeni mesajı verir (`oner-6`).
    - Taş at → sıra başkasında → Öner hatasız y6-y7-y8 serisini hazırlar (`oner-7`).
  - `tsc` temiz.
- **Denenmedi:** online oda (sunucu aynı; değişiklik yalnız istemcide), telefon ve gerçek dokunuş.
- **Gözlem (iş değil):** açtıktan hemen sonra geçici "KURALI AÇTI!" rozeti, hazırlanan perin "YERE İNMEDİ" etiketinin üstüne biniyor (`oner-2`; rozet birkaç saniye sonra kayboluyor).
- **Durum rozet çakışması (kod, 2026-12-07):** `TableScene.myBubbleSpot` / `nudgeMyBubble`, `SeatView.showBubble` (`pick`). Kendi balonum (KURALI AÇTI!, Per dizdi, OKEYİ ALDI! vb.) önce bugünkü yerde (640, 382) denenir. Masadaki taşlara, "YERE İNMEDİ" / "Per olmadı" etiketlerine, "+ yeni per" yuvasına, atma yuvalarına ya da durum yazısına binecekse aynı satırda boş yere çıkar (520, 760, 400, 880, 290, 990 sırasıyla). Balon açıkken altına per hazırlanırsa 160 ms'de yana kayar. Hiç boş yer yoksa bugünkü yerde kalır. Rakip balonları değişmedi.
  - Denenen (botlu masa, `oner-2` senaryosu): açılışta balon 777'nin soluna (x 520) çıktı; sıra dışında Öner 2-3-4'ü hazırlayınca 400'e kaydı, etiket ve taşlarla kesişen alan 0. Boş masada balon 640'ta kaldı. Rakip balonu çalışıyor. Görüntü `docs/ui-cila/rozet-cakisma/` (812 ve 1280).
  - Denenmeyen: online masa, per satırı tamamen dolu durum (o zaman bugünkü yer).

## 56. Gizlilik: oyun şimdilik herkese açık olmasın; telif ve yapımcı adı (2026-12-07)

✅ **Kullanıcı (aynen):** "şu an insanların bu oyunu görüp fikir veya oyun çalmasını istemiyorum, sadece linke sahip olanlar mı girebiliyor? bir game studio ismimiz yok, telif ve firma olarak ne yazacağız, benim kişisel yaptığım oyun olacağı için stüdyo ismi kurmadım, bu konuda napalım, funday morning olarak yapmacayağım bir oyun, bu kişisel bir oyun."

**İstişarenin ölçtüğü (2026-12-07)**
- **Site:** `https://kuralokey.com` herkese açık; adresi bilen ya da bulan herkes girer. Giriş kapısı yok. `robots.txt` Cloudflare'in hazır dosyası; arama motorlarını engellemiyor. `index.html`'de `noindex` yok.
- **Depo:** `github.com/Thorehan/kut-americano` **herkese açık** (GitHub API: `visibility: public`, 0 çatal, 1 yıldız). Bütün kaynak kod, `docs/ISTISARE.md` (tasarım kararları, gelir modeli) ve geçmiş herkese okunur. Asıl açıklık bu.
- **Lisans:** depoda LICENSE dosyası yok → hukuken "tüm hakları saklıdır"; ama okunmasını engellemez.
- **Yapımcı adı:** kodda telif satırı ya da stüdyo adı yok. Uygulama kimliği `com.kuralokey.app`, adı "Küt".

📐 **Seçenekler (kullanıcı kararı)**
- **G1. Arama motorlarından gizle (küçük, hemen):** `noindex` etiketi + `robots.txt` Disallow. Adresi bilen yine girer.
- **G2. Depoyu gizli yap:** kaynak ve belgeler kapanır. Bedeli: ücretsiz GitHub hesabında gizli depoda GitHub Pages çalışmaz. Çözüm: istemciyi Cloudflare'den yayınlamak (ücretsiz; gizli depoyla çalışır) → sonra depo gizlenir. Worker dağıtımı zaten Cloudflare'de.
- **G3. Giriş kapısı:** (a) Cloudflare Access — yalnız izin verilen e-postalar siteyi açabilir (ücretsiz katman 50 kişi; kart isteyebilir, doğrulanacak); (b) oyun içi davet kodu — sunucu, kodu olmayan hesabı oyuna almaz (istemci yine indirilebilir).
- **Not:** istemci kodu tarayıcıya indiği için tam gizlilik yalnız G3a ile olur; G2 kaynak ve belgeleri, G1 yalnız aramayı kapatır.

📐 **Telif ve yapımcı adı (istişare görüşü; hukuki danışmanlık değildir)**
- Şirket ya da stüdyo adı şart değil; kişisel oyun gerçek kişi adına yayınlanabilir. Telif eser yaratılınca kendiliğinden doğar.
- Oyunda ve mağazada: "© 2026 <ad soyad ya da seçilen yapımcı adı>. Tüm hakları saklıdır." Funday Morning adı hiçbir yerde geçmez.
- Google Play bireysel hesapta geliştirici adı görünür; para kazanılan uygulamada Google ek kimlik/adres bilgisi gösterebilir (mağaza adımında doğrulanacak).
- İsim koruması için asıl araç marka tescili ("Küt: Kural Okey", TÜRKPATENT); telif adı korumaz.
- Sahiplik kanıtı: git geçmişi + istenirse noter/e-tespit ya da zaman damgası.

**Durum §56 — RAPOR 1 (görev chati, 2026-12-07; kod yok, hiçbir ayara dokunulmadı):** Belge kaynakları Cloudflare ve GitHub'ın resmi belgeleri (2026-12-07'de okundu). Belgede yazmayanlar "belgede yok" diye işaretli.

- **(a) G1 — aramadan gizle:**
  - `apps/client/index.html` `<head>`'e `<meta name="robots" content="noindex, nofollow">`. GitHub Pages'te de çalışan tek yol bu.
  - **robots.txt bugün işe yaramaz:** proje sitesi `thorehan.github.io/kut-americano/` altında; arama motorları robots.txt'yi yalnız alanın kökünde (`thorehan.github.io/robots.txt`) okur, o da kullanıcının ayrı `thorehan.github.io` deposuna ait. GitHub Pages özel başlık (`X-Robots-Tag`) da koyamıyor (belgede yalnız Enterprise Server için var).
  - Kendi alan adında (G2'den sonra) robots.txt ve başlık çalışır. Yeri: Vite `apps/client/public/` klasörünü olduğu gibi siteye kopyalar. Bu klasör bugün git'te değil (yalnız yerel `art/`, 27 MB); robots.txt eklenirse **yalnız o dosya** commit'lenir. Ya da G2'deki `_headers` ile `X-Robots-Tag: noindex`.
  - **Dikkat:** `Disallow: /` ile `noindex` birlikte konmaz. Tarama yasaklanırsa arama motoru `noindex`'i göremez ve önceden dizine girmiş sayfa kalabilir. Önce yalnız `noindex`; dizinden düşünce istenirse `Disallow`.
  - kuralokey.com'daki robots.txt Cloudflare'in "managed robots.txt"i: yalnız yapay zekâ tarayıcılarını engeller (GPTBot, ClaudeBot, CCBot vb.), **arama motorlarını engellemez**.
  - G1 asıl açıklığı kapatmaz: kaynak kod ve ISTISARE depoda herkese açık.
- **(b) G2 — depoyu gizli yapmak:**
  - **GitHub Free'de gizli depodan Pages yayını yok.** GitHub Pro'da var (belge: plan karşılaştırması). Pro'da da site herkese açık kalır; yalnız kaynak gizlenir.
  - **⚠ §58 sorunu G2'de de var:** istemci Cloudflare'e taşınırsa adres değişir (`thorehan.github.io` → `kuralokey.com`). Tarayıcıdaki profil ve hesap jetonu adrese bağlı olduğundan bütün oyuncular yine sıfır hesapla açar. Bu yüzden iki yol var:
    - **G2-A (önerim, kısa vade):** GitHub Pro'ya geç → depoyu gizli yap → Pages aynı adresten yayınlamaya devam eder. Adres değişmez, hesap kaybı yok, iş akışları aynen çalışır. Bedeli: aylık ücret (fiyat GitHub panelinde doğrulanacak). Gizli depoda GitHub Actions dakikaları sınırlıdır; Android derlemesi her push'ta çalıştığı için dakika sayılır (Free/Pro dakika sınırı belgeden doğrulanmadı).
    - **G2-B (ücretsiz, §57'den sonra):** istemci ikinci bir Cloudflare Worker olarak static assets ile yayınlanır, kuralokey.com'a bağlanır. Ancak §57 hesap taşıma (kullanıcı adı + parola ya da taşıma kodu) yayınlanıp oyuncular hesaplarını bağladıktan **sonra**.
  - **G2-B planı:**
    - **Seçim: Workers static assets** (Cloudflare yeni projeler için Pages yerine bunu öneriyor). Statik dosya istekleri **ücretsiz ve sınırsız**; Free'de sürüm başına 20.000 dosya, dosya başına 25 MiB. `_headers` destekleniyor (`X-Robots-Tag` buradan).
    - **Yapı:** aynı depodan ikinci Worker (ör. `kut-web`).
      - `apps/client/wrangler.jsonc`: `assets.directory` = `./dist`, `not_found_handling` = `"404-page"` (oyun tek sayfa, yönlendirme yok).
      - Workers Builds aynı depoya ikinci kez bağlanır; her Worker'ın kendi kök klasörü ve yapılandırması olur (belge: advanced setups).
      - Derleme `npm ci && npm run build` (depo kökünde; çalışma alanları gerekli), `VITE_SERVER_URL` derleme değişkeni.
      - Free: ayda 3.000 derleme dakikası, aynı anda 1 derleme.
      - Mevcut oyun Worker'ı (`kut-americano`, `api.kuralokey.com`) değişmez.
    - **Gizli depo:** Workers Builds'in gizli depoyla çalıştığı belgede açıkça yazmıyor. Cloudflare GitHub uygulaması "erişebildiğin depolar" ile çalışıyor; gizli depoya izin verilince görünmesi beklenir. Erişim kalkarsa yeni derleme durur, yayındaki kalır.
    - **`pages.yml`:** depoda `.github/workflows/deploy.yml`. G2-B'de silinmez; tetikleyici `workflow_dispatch`'e çekilir (yedek). Adres yerleşince kaldırılır. `npm test` adımı Workers Builds komutuna eklenir.
    - **DNS:** kuralokey.com bugün GitHub Pages'e bakan kayıtlar taşıyor. Worker'a "Custom Domain" eklenirken o ad üzerinde CNAME varsa eklenemez (belge); önce eski kayıt silinir. Kısa bir boşluk olabilir (kesinti süresi belgede yok).
    - **Kesintisiz geçiş:** önce `kut-web` workers.dev'de ya da `oyun.kuralokey.com` gibi alt adda denenir (workers.dev Türkiye'de engelli olduğundan alt ad önerilir). Sonra kök ada geçilir; eski Pages adresi bir süre açık kalır.
    - **Android:** etkilenmez. Uygulama web dosyalarını içinde taşır (`capacitor://localhost` / `https://localhost`), sunucusu `api.kuralokey.com`. `android.yml` GitHub Actions'ta çalışmaya devam eder. Gizli depoda dakika sayılır.
    - **`ALLOWED_ORIGINS`:** kuralokey.com zaten listede; alt ad ya da workers.dev denenirse eklenmeli (wrangler.jsonc, sunucu yayını).
    - **Kullanıcı adımları (G2-B, sırayla):**
      1. §57 hesap taşıma yayında ve duyuruldu.
      2. Cloudflare → Workers → Create → depoyu seç → kök klasör / derleme / dağıtım komutu → değişkenler.
      3. Alt adla dene.
      4. Pages özel alan adı ayarının boş olduğunu doğrula; kuralokey.com'daki eski Pages DNS kayıtlarını sil.
      5. `kut-web` → Domains & Routes → Custom Domain: `kuralokey.com`.
      6. Oyunda doğrula.
      7. GitHub'da depoyu Private yap.
      8. Pages iş akışını kapat.
- **(c) G3 — giriş kapısı:**
  - **Cloudflare Access (Zero Trust Free):**
    - **Kart istenir:** "Free plan seçilse de bu adım gerekir, ücret alınmaz" (belge).
    - **Kişi sınırı belgede bulunamadı:** bilinen "50 kişi" eski bir fatura sayfasından; doğrulanmadı.
    - **WebSocket'i kırar:** Worker düzeyindeki Access "WebSocket bağlantılarını desteklemiyor", yükseltme isteği 403 alır (belge). `api.kuralokey.com` korunursa online oyun ve mobil uygulama çalışmaz.
    - Doğru kurulum: Access **yalnız site adına** (kuralokey.com) uygulanır, `api.kuralokey.com` açık kalır. Bu Cloudflare'de bir alanda (zone) olmayı ister. GitHub Pages adresinde (thorehan.github.io) Access uygulanamaz → önce G2-B.
    - **Mobil uygulama:** Access'ten etkilenmez (dosyalar uygulamanın içinde). Uygulamaya servis jetonu gömmek önerilmez (APK'dan çıkarılır).
  - **Oyun içi davet kodu (G3b):**
    - Mevcut hediye kodu altyapısı kullanılabilir: `REDEEM_CODES` + hesap başına `redeemed` + yanlış denemede kilit (8 deneme / 1 saat).
    - Yeni ödül `access: true`; sunucu oda kurma, katılma ve eşleşmeyi kodu olmayan hesaba kapatır. Test oyuncuları kendiliğinden geçer.
    - **Sınırı:** yalnız online korunur. Botlu oyun tamamen istemcide çalışır, site açık olduğu sürece herkes oynar ve görür. Gerçek gizlilik ancak Access (site) + gizli depo ile olur.
- **(d) Git geçmişi taraması** (254 commit, bütün dallar, eklenen satırlar):
  - Taranan desenler: OpenAI/GitHub/AWS anahtarı, özel anahtar bloğu, Bearer jetonu, JWT, parola ataması, e-posta, telefon, keystore dosyası, hediye/test kodu biçimi.
  - **Anahtar, parola, jeton, e-posta, telefon bulunmadı.** Commit yazar e-postaları GitHub'ın `noreply` adresi. Keystore yalnız `.gitignore` ve `android.yml` içinde adı geçiyor (f4d1f45); dosya hiç commit'lenmemiş. `.env.local` git dışı (OpenAI anahtarı orada, `tools/gen-art.mjs` okuyor).
  - **⚠ Bulgu — test oyuncusu kodu:** `packages/core/src/redeem.ts` (commit 658881b) kodun **tuzsuz SHA-256 özetini** tutuyor. Kodun biçimi (önek + 8 harf/rakam) bilindiğinden olası kod sayısı küçük; herkese açık depoda bu özet, ekran kartıyla çevrimdışı kaba denemeye açık (sunucudaki 8 deneme kilidi buna engel değil). Değer burada yazılmadı.
    - **Öneri:** depo gizlenince yeni test kodu çıkarılsın. Özeti depoda değil, Worker gizli değişkeninde tutulsun (HMAC, gizli anahtarla). Eski özet yalnız "mevcut test oyuncusunu tanıma" için kalsın, yeni kullanımı kapatılsın. Böylece mevcut test oyuncuları yetkisini kaybetmez. Kod değişikliği ayrı onay.
- **Telif satırı yeri (öneri; metni kullanıcı seçer):**
  - Ayarlar penceresinin en altında, sürüm kimliğinin yanında tek satır: "© 2026 … · v0.5".
  - İkinci yer yükleme ekranının altı (küçük, soluk).
  - Menüde sağ alttaki sürüm yazısına eklenmesi önerilmez (kalabalık).
  - Mağaza açıklamasında ayrıca.

## 57. İstişare: giriş sistemi — kullanıcı adı, parola, parolamı unuttum (2026-12-07)

✅ **Kullanıcı (aynen):** "Ayrıca login sistemini artık getirmeye başlayalım, kullanıcı adı ve parola, parolamı unuttum seçenekleri gibi seçenekler yavaştan oturmaya başlasın, testerlar'ın mevcut hesapların silinmesi hoş olmaz"

✅ **Kesin şartlar**
- **L1.** Kullanıcı adı + parola ile giriş; "parolamı unuttum" yolu.
- **L2.** Mevcut hesaplar (test oyuncuları dahil) **silinmez**: bugünkü hesap, sahibine kullanıcı adı ve parola tanımlatılarak aynen devam eder (KP, rozet, kozmetik, test yetkisi, ileride arkadaşlar).
- **L3.** Aşama aşama gelir ("yavaştan oturmaya başlasın"); bir günde zorunlu duvar olmaz.

📐 **Tasarım paketi istenir (kod yok)**
- Bugünkü hesap modeli raporu: hesap kimliği nasıl doğuyor, cihazda ne tutuluyor, AccountDO'da ne var, bulut yedeği nasıl çalışıyor, cihaz değişince ne oluyor.
- Öneri: akışlar (ilk kez gelen / mevcut hesabını koruyan / başka cihazdan giren / çıkış), ekranlar 812 ve 1280, misafir oynama kalır mı, kullanıcı adı kuralları (benzersizlik, uzunluk, uygunsuz ad), görünen ad ile kullanıcı adı ayrımı.
- Güvenlik: parola yalnız sunucuda, tuzlu ve yavaş özetle (Workers WebCrypto PBKDF2 ya da eşdeğeri; parametreler belgeden), düz parola hiçbir yere yazılmaz/loglanmaz; deneme sınırı ve kilit; oturum jetonu (süre, iptal, "tüm cihazlardan çık"); kullanıcı adı var/yok sızdırmama.
- "Parolamı unuttum" seçenekleri, bedelleriyle: (a) e-posta ile sıfırlama — e-posta toplamak (KVKK, gizlilik metni) ve gönderim servisi gerekir (hangi servis, ücretsiz sınır); (b) kayıt sırasında verilen kurtarma kodu — e-posta gerekmez, kodu kaybeden hesabı kaybeder; (c) ikisi birlikte, e-posta isteğe bağlı.
- K8 Arkadaşlar ile ilişki: arkadaşlık hesap kimliğine bağlı; giriş sistemi aynı AccountDO'ya kimlik bilgisi ekler. Faz A kodunu etkileyen bir şey varsa hemen bildirilir.
- Aşamalar önerisi, Workers Free etkisi, eski/yeni istemci-sunucu uyumu, kullanıcıya sorulacak kararlar (öneriyle).

## 58. Bulgu: alan adı değişince oyuncular sıfırdan hesapla açıyor (2026-12-07)

🔧 **İstişarenin canlıda gördüğü (kuralokey.com, gerçek tarayıcı):**
- Oyun yeni adreste açılıyor, konsol hatasız; "Arkadaşla → Oda Kur" ile sunucuda oda kuruldu (J947) → online bağlantı yeni adresten çalışıyor.
- **Ama hesap sıfır:** aynı tarayıcıda eski adreste "Oyuncu 715 · 2.225 KP" olan profil, yeni adreste "Oyuncu 278 · 0 KP" ve "HOŞ GELDİN" penceresiyle açıldı.
- **Sebep:** profil, hesap kimliği ve jetonu tarayıcıda site adresine göre saklanır (`kut-profile` vb.). `thorehan.github.io` ile `kuralokey.com` ayrı adres sayılır; yeni adres eski kaydı göremez. Eski adres artık yeni adrese yönlendiği için eski kayıt tarayıcıda duruyor ama ulaşılamıyor.
- **Etki:** bugün oyunu açan her mevcut oyuncu ve test oyuncusu puanını, rozetlerini, kozmetiklerini ve test yetkisini kaybetmiş görünür. Veri silinmedi; eski adres geri gelirse geri gelir.

📐 **İstişare önerisi**
- **H1. Şimdi geri al:** GitHub → Settings → Pages → Custom domain → Remove. Eski adres yeniden çalışır, hesaplar geri gelir. (Kullanıcı adımı.)
- **H2. Alan adına geçiş, hesap taşıma hazır olunca yapılır:** §57 giriş sistemi eski adreste yayınlanır ("hesabını koru": kullanıcı adı + parola) → oyuncular hesaplarını bağlar → sonra alan adı değişir, yeni adreste giriş yapıp hesaplarını bulurlar. Geçişten önce oyun içinde duyuru.
- **H3.** §57 paketine eklenecek: adres değişiminde hesap taşıma akışı; giriş yapmamış oyuncu için yedek yol var mı (ör. eski adreste tek seferlik taşıma kodu).
- Aynı sorun G2'de (istemciyi Cloudflare'den yayınlama) adres değişirse yeniden çıkar; plan buna göre yapılır.

- **Durum (2026-12-07):**
  - Kullanıcı GitHub Pages özel alan adını kaldırdı; canlı adres yeniden `https://thorehan.github.io/kut-americano/`.
  - Kullanıcı kendi cihazında hesabının yerinde olduğunu doğruladı ("evet yerinde sorun yok").
  - **Ders:** GitHub Pages özel alan adı değişince CDN'de eski 301 yönlendirmesi önbellekte kalabilir (sıkıştırılmış sürümde); yeni bir yayın önbelleği temizler (d380acb).

**Durum §57 + §58 — RAPOR 2 (görev chati, 2026-12-07; kod yok, hiçbir ayara dokunulmadı):** Giriş sistemi tasarım paketi + adres değişiminde hesap taşıma. Ekran taslakları oyunun kendi UI parçalarıyla menünün üstüne geçici çizildi (repoda kod yok): `docs/ui-cila/giris/{812,1280}-l-1…l-8`. Belge kaynakları Cloudflare/OWASP/Resend resmi sayfaları (2026-12-07'de okundu); belgede olmayan "ölçülecek" diye işaretli.

**1. Bugünkü hesap modeli (koddan: `packages/core/src/account.ts`, `apps/client/src/account.ts`, `apps/worker/src/index.ts`)**
- İlk açılışta istemci `POST /v1/account` → sunucu rastgele kimlik (`k` + 19 karakter) ve 40 karakterlik gizli anahtar üretir. Her hesap bir AccountDO (kimlik adıyla); DO anahtarın yalnız SHA-256 özetini saklar.
- Cihazda (tarayıcının o adres için localStorage'ı): `kut-account` = {id, token = "id.anahtar", rev, dirty}; `kut-profile` = KP, seviye, rozetler, kozmetikler, ayarlar.
- AccountDO'da: anahtar özeti, profil kopyası (≤64 KB), rev, oluşturma/güncelleme zamanı, test yetkisi (hediye kodu kullanımı), K8 herkese açık kart + arkadaşlıklar.
- Bulut yedeği: açılışta `GET /v1/profile` (buluttaki rev daha yeniyse onu alır); profil değişince `PUT /v1/profile {profile, baseRev, card}`; sunucu daha yeniyse 409 → buluttaki alınır.
- Cihaz/adres değişince: yeni yer kendi yeni hesabını açar; eskisine ulaşmanın yolu yok. Sunucu 401 verirse (hesap silinmiş/anahtar geçersiz) istemci **sessizce yeni hesap açar** ve yerel ilerlemeyi ona yazar (aşağıda 12. maddede önemli).

**2. §58 doğrulama (istenen 1)**
- **Evet:** kimlik ve jeton yalnız tarayıcının o adres için localStorage'ında. Buluttaki yedek sunucuda duruyor ama ona giden tek anahtar o jeton.
- **Bugün yeni adresten eski hesabı geri almanın oyun içinde yolu yok** (giriş, taşıma kodu, dışa aktarma yok). Teknik olarak eski adreste geliştirici araçlarından `kut-account` kopyalanıp yeni adrese yapıştırılabilir; oyunculara önerilemez.
- Eski adres yeni adrese yönlenirse (301) o adresin localStorage'ını okuyacak sayfa kalmaz → taşıma **yönlendirmeden önce, eski adreste** yapılmalı. Yeni adresin eski adresi gizli çerçeveyle (iframe) okuması da çalışmaz: tarayıcılar üçüncü taraf çerçevenin depolamasını ayırıyor (storage partitioning).

**3. Önerilen model**
- **Misafir oynama kalır** (kayıt duvarı yok, L3). "Hesabını Koru" = mevcut AccountDO'ya kullanıcı adı + parola **eklenir**; kimlik değişmez → KP, rozet, kozmetik, test yetkisi, arkadaşlar aynen kalır (L2). Hiçbir hesap silinmez, hiçbir şey taşınmaz.
- **Kullanıcı adı** (giriş için): 3–16, `a–z 0–9 _`, büyük/küçük harf duyarsız, benzersiz; ayrılmış ad listesi (admin, kut, destek…) + uygunsuz ad süzgeci (§61 ile aynı süzgeç). Türkçe harf yok önerisi: başka klavyede/cihazda giriş kolay, "ı/i" karışmaz.
- **Görünen ad (oyun adı) ayrı kalır** (Türkçe harfli, değişebilir). §61 oyun adını benzersiz yapınca "tek ad" da mümkün; önerim **ayrı**: kullanıcı adı kimseye görünmez (hedefli parola denemesi zorlaşır), oyun adı değişince giriş adı değişmez. (Karar K-2.)
- **Ad dizini:** yeni tek bir dizin DO'su (öneri adı `NamesDO`, SQLite): normalize kullanıcı adı → hesap kimliği. §61'in oyun adı dizini aynı DO'da ikinci tablo olabilir; ad alma/bırakma tek DO içinde tek adım (yarış yok).

**4. Akışlar**
- **A. İlk kez gelen:** bugünkü gibi misafir başlar. HOŞ GELDİN'in altında tek satır "Hesabım var · Giriş yap" (l-7) — başka cihazda hesabı olan buradan girer. Duvar yok.
- **B. Hesabını koruyan:** Ayarlar → hesap satırı "Misafir hesap · K-7Q2M · bulut yedeği açık ✓" + [Hesabını Koru] [Giriş Yap] (l-1) → HESABINI KORU (l-2: kullanıcı adı canlı denetim "uygun ✓", parola en az 8, tekrar) → Kaydet → KURTARMA KODUN (l-3) bir kez gösterilir, "Kodu kaydettim" ile kapanır → Ayarlar'da satır "kerem_07 · korumalı ✓ · [Hesap]" olur.
- **C. Başka cihazdan giren:** Ayarlar → Giriş Yap ya da HOŞ GELDİN satırı → GİRİŞ YAP (l-4). Bu cihazda ilerlemesi olan misafir hesap varsa önce sorulur: "Bu cihazdaki misafir ilerleme (Oyuncu 278 · 120 KP) bırakılacak" — **birleştirme yok** (KP cihazda tutulduğu için birleştirme sahte KP kapısı olur; ayrıca karmaşık). İlerlemesiz misafir sorulmadan bırakılır. Giriş sonrası buluttaki profil indirilir.
- **D. Çıkış:** HESAP (l-6) → "Bu Cihazdan Çık": bu cihazın oturumu sunucuda silinir, yerel profil temizlenir, oyun misafir olarak yeniden başlar. **Korumasız hesapta çıkış düğmesi yok** (çıkış = hesabı kaybetmek); bugünkü "Hesabı Sil" ayrı ve olduğu gibi kalır.
- **E. Bütün cihazlardan çık** (l-6): bu cihaz hariç tüm oturumlar silinir. Parola değişince ve parola sıfırlanınca da otomatik.
- **F. Parolamı unuttum** (l-5): kullanıcı adı + kurtarma kodu + yeni parola → "Parolayı Yenile"; eski kod geçersiz olur, yeni kurtarma kodu gösterilir (l-3 tekrar), tüm oturumlar kapanır. Alttaki "Kodum yok · e-postama bağlantı gönder" satırı yalnız ileride (c) seçilir ve e-posta eklenmişse görünür.
- **Hatırlatma** (korumasız, ilerlemesi olan hesaplar): menüde kapatılabilir kart (l-8 benzeri) yalnız belirli anlarda — test yetkisi alınınca, ilk arkadaş eklenince, adres değişimi duyurusunda. Israrcı değil; kapatılınca 7 gün görünmez.

**5. Güvenlik**
- **Parola yalnız sunucuda:** HTTPS ile gelir, yalnız AccountDO içinde özetlenir; saklanan {alg, iterasyon, 16 bayt rastgele tuz, özet}. Düz parola hiçbir yere yazılmaz; istek gövdeleri ve hata mesajları loglanmaz (bugün de gövde loglanmıyor; kodda ayrıca denetlenecek).
- **Özet:** WebCrypto PBKDF2-HMAC-SHA256 (Workers'ta argon2/bcrypt yok). OWASP PBKDF2-SHA256 için 600.000 iterasyon öneriyor; Workers'ta PBKDF2 **100.000 iterasyonla sınırlı** (belgede yazmıyor; workerd'de bilinen sınır, kodlarken ölçülecek). Öneri: 100.000 + Worker sırrıyla "biber" (pepper: özet ayrıca gizli bir anahtarla HMAC'lenir; DO verisi sızsa bile çevrimdışı deneme işe yaramaz). İterasyon kayıtta saklandığı için ileride girişte sessizce yükseltilebilir.
- **CPU riski:** Workers Free'de istek başına CPU sınırı 10 ms. 100.000 PBKDF2 tek istekte büyük olasılıkla 10 ms'yi aşar (ölçülecek; tahmin değil, ölçüm yapılmadan yayın yok). Paid'de sınır yüksek. Bkz. K-7.
- **Deneme sınırı ve kilit:** hesap başına 5 yanlış → 15 dk kilit, tekrarında 1 sa, sonra 24 sa; başarılı giriş sayacı sıfırlar. IP başına dakikada 10 giriş/kurtarma denemesi (Worker'da, dizin DO'sunda sayaç). Kurtarma kodu denemesi aynı sayaçlara tabi.
- **Kullanıcı adı sızdırmama:** girişte tek mesaj "Kullanıcı adı ya da parola yanlış"; olmayan ad için de sahte özet hesaplanır (süre eşit), olmayan ada da sahte kilit sayacı işler. Kayıtta "bu ad alınmış" demek zorunlu (her oyunda böyle); ad denetimi hız sınırlı (yazarken 500 ms bekleme + IP başına dakikada 30).
- **Oturum jetonu:** her girişte yeni rastgele oturum (sunucuda yalnız SHA-256 özeti + cihaz etiketi "Android · Chrome" + oluşturma + son görülme). Süre: **180 gün kayan** (kullanıldıkça uzar, 180 gün kullanılmazsa düşer). Hesap ekranında "2 cihazda giriş açık". Bugünkü misafir anahtarı o hesabın "ilk cihaz" oturumu sayılır (geriye uyum).
- **Kurtarma kodu:** 16 karakter (karışan harfler yok: 0/O, 1/I yok), 80 bit; yalnız özeti saklanır (yüksek rastgelelikte SHA-256 yeter); tek kullanımlık.
- Parola değişimi mevcut parolayı ister. Hesabı Sil korumalı hesapta parola ister.

**6. "Parolamı unuttum" seçenekleri ve bedelleri**
- **(a) E-posta ile sıfırlama:** e-posta toplanır → KVKK aydınlatma metni + gizlilik politikası + silme yolu gerekir. Gönderim: Cloudflare Email Service Free'de **yalnız doğrulanmış adreslere** gönderir (oyunculara gönderemez); Paid'de ayda 3.000 dahil, sonrası 1.000 e-posta 0,35 $. Resend ücretsiz: günde 100, ayda 3.000; alan adı DNS doğrulaması ister (kullanıcı adımı, alan adı gerekir). Ayrıca e-posta doğrulama ekranı, spam klasörü sorunları, tek kullanımlık 30 dk bağlantı.
- **(b) Kurtarma kodu:** maliyet 0, kişisel veri yok, dış servis yok. Risk: parolayı unutup kodu da kaybeden hesabı kaybeder — bugün cihazı kaybeden de kaybediyor, yani bugünden kötü değil.
- **(c) İkisi:** kod zorunlu, e-posta isteğe bağlı sonradan eklenir.
- **Öneri: şimdi (b);** e-posta alanı veri modelinde yer tutsun, (c) ileride Faz 3 olarak açılabilsin.

**7. K8 Arkadaşlar ile ilişki**
- Arkadaşlık AccountDO kimliğine bağlı; giriş aynı kimliğe kimlik bilgisi ekler → arkadaşlıklar, kart, davetler aynen kalır. **Faz A kodunu etkileyen bir şey yok.**
- Giriş yapılan ikinci cihaz aynı kimliği kullanır; PresenceHub çok soketli hesabı zaten destekliyor (475f62f). Kodlanacak tek ek: oturumu silinen cihazın açık presence soketi kapatılır (hello'da jeton doğrulanıyor; iptalde soket kesilir).
- §61 (adla ekleme, benzersiz ad) ile ortak parça: ad dizini DO'su ve uygunsuz ad süzgeci. §61 raporu bununla birlikte tasarlanırsa tek iş olur.

**8. §58 adres değişiminde hesap taşıma (H2/H3, istenen 2)**
- **Önkoşul:** eski adres taşıma bitene kadar **yönlendirmesiz açık** kalır (taşıma eski adresin localStorage'ından okunur).
- **Adım 1:** giriş sistemi (Faz 1) eski adreste yayınlanır.
- **Adım 2:** eski adreste menü kartı (l-8): "Oyunun adresi değişecek: hesabını koru · [Koru]" — yalnız korumasız ve ilerlemesi olan hesaplara; tarih belli olunca karta tarih yazılır.
- **Adım 3:** yeni adres açılır; eski adres bir süre (öneri 4 hafta) açık kalır ve yönlendirme yerine kart gösterir: korumalıysa "Yeni adrese geç" (yeni adreste giriş yapar), değilse önce "Koru".
- **Adım 4:** ancak sonra eski adres yeni adrese yönlenir.
- **Giriş yapmamış oyuncu için yedek yol (H3) — tek seferlik taşıma bağlantısı:** eski adreste "Yeni adrese taşı" düğmesi sunucudan 10 dk geçerli, tek kullanımlık kod alır ve yeni adresi `…/#tasi=KOD` ile açar (adresin # sonrası sunucuya/loglara gitmez). Yeni adres kodu sunucuda yeni bir oturuma çevirir; kullanıcı adı/parola gerekmez. Risk: bağlantıyı başkasına iletirse hesabı verir → 10 dk + tek kullanım + "bu bağlantıyı kimseyle paylaşma" yazısı. Öneri: Faz 2'de olsun (K-6).
- **G2 maddesi (istenen):** istemci ileride Cloudflare'den yayınlanırsa (G2) ya da mobil uygulama çıkarsa adres yine değişir → **aynı sorun yeniden çıkar**; bu taşıma planı ve giriş sistemi her ikisini de çözer. Kural önerisi: "adres değişimi ancak giriş sistemi yayındayken ve 4 haftalık taşıma süresiyle yapılır." Mobil uygulama (ayrı depolama) için de oyuncu giriş yaparak hesabını bulur.

**9. HOŞ GELDİN / KISA ÖĞRETİCİ üst üste binmesi (istenen 3)**
- **Sebep (koddan):** `MenuScene.showExperience` içinde seçim yapılınca `close()` → `popOut` başlar (pencere 150 ms'de solar) ve aynı anda `showKutOffer()` çağrılır; KISA ÖĞRETİCİ `popIn` ile hemen açılır → iki pencere ~150 ms üst üste görünür ("Küt biliyorum" seçiminde).
- **Düzeltme (tek satır, içerik/sıra değişmez):** yeni pencere eskisi tamamen kapanınca açılır: `popOut(this, c, () => this.showKutOffer())` (popOut zaten `onDone` alıyor; hareket azaltılmışsa anında çağırıyor). Kullanıcı kararı verildi ("Evet, düzeltilsin"); atanınca ayrı commit.

**10. Aşamalar**
- **Faz 1 (sunucu → istemci):** dizin DO'su; AccountDO'ya kimlik alanları (kullanıcı adı, parola özeti, kurtarma kodu özeti, oturumlar, kilit sayaçları); uçlar `POST /v1/auth/protect`, `/v1/auth/login`, `/v1/auth/recover`, `/v1/auth/logout {all?}`, `/v1/auth/password`, `/v1/auth/recovery-code`, `GET /v1/auth/me`; yerel Node sunucusunda aynı core işlevleri (bellek içi). İstemci: l-1…l-7. Testler: core birim testleri (özet, kilit, sızdırmazlık, oturum iptali) + yerelde uçtan uca.
- **Faz 2 (§58 taşıma):** l-8 kartı, duyuru, tek seferlik taşıma bağlantısı, eski adres kartı; sonra adres geçişi.
- **Faz 3 (isteğe bağlı):** e-posta (c).

**11. Workers Free etkisi**
- Yeni bir SQLite DO sınıfı (Free'de var; wrangler.jsonc'a yeni göç etiketi — dağıtım otomatik derlemeyle, elle wrangler yok).
- İstek sayısı: giriş/koruma seyrek; ad denetimi yazarken bekletmeli → günlük sınıra etkisi küçük.
- Depolama: hesap başına <1 KB ek.
- **Asıl risk CPU:** PBKDF2 (5. madde). Ölçüm Faz 1'in ilk adımı.

**12. Eski/yeni istemci-sunucu uyumu**
- **Eski istemci + yeni sunucu:** eski uçlar aynen; misafir anahtarı geçerli kalır; korumalı hesap eski istemcide de oynar.
- **Dikkat:** "Bütün cihazlardan çık" eski istemcili bir cihazın anahtarını iptal ederse, o cihaz 401 alır ve bugünkü davranışla **sessizce yeni misafir hesap açıp yerel ilerlemeyi ona kopyalar** (test yetkisi ve arkadaşlar o kopyada olmaz; asıl hesap sağlam kalır). Yeni istemci 401'de `{reason: 'signedOut'}` görünce yeni hesap açmaz, "Oturum kapandı · Giriş yap" gösterir. Eski istemciler güncelleme bildirimiyle (§36) hızla yenilendiği için risk kısa süreli.
- **Yeni istemci + eski sunucu:** `/v1/auth/*` 404 → hesap düğmeleri görünmez, misafir olarak bugünkü gibi çalışır. Yine de sıra: önce sunucu, sonra istemci.

**13. Kullanıcıya sorulacak kararlar (öneriyle)**
- **K-1** Parolamı unuttum: **(b) kurtarma kodu şimdi** (öneri) / (a) e-posta / (c) ikisi.
- **K-2** Kullanıcı adı ile oyun adı: **ayrı** (öneri) / tek ad (§61 benzersiz adla birleşir).
- **K-3** Kullanıcı adı karakterleri: **a–z 0–9 _, 3–16** (öneri) / Türkçe harfler de.
- **K-4** Başka cihazda girişte misafir ilerleme: **bırakılır, birleşmez** (öneri) / birleştir.
- **K-5** Oturum süresi: **180 gün kayan** (öneri) / 30 gün / süresiz.
- **K-6** Tek seferlik taşıma bağlantısı Faz 2'de: **evet** (öneri) / hayır, yalnız kullanıcı adı + parola.
- **K-7** Yayın zamanı: PBKDF2 ölçümü Free'de 10 ms'yi aşarsa **Faz 1 Paid plana geçişle birlikte yayınlanır** (öneri; iterasyonu güvensiz düşürmek yok) / ölçüm ne derse desin Free'de dene.
- **K-8** Hatırlatma kartı: **yalnız belirli anlarda, kapatılınca 7 gün yok** (öneri) / hiç / her açılışta.

**Taslak ekranlar (812 ve 1280):** l-1 Ayarlar hesap satırı · l-2 Hesabını Koru · l-3 Kurtarma Kodun · l-4 Giriş Yap · l-5 Parolamı Unuttum · l-6 Hesap · l-7 HOŞ GELDİN altında giriş satırı · l-8 adres değişimi kartı. Dokunma alanları ≥86 dünya px; yazılar kutulara sığıyor, üst üste binme yok (l-2'deki "aynı ✓" ilk çekimde göz simgesinin altındaydı, düzeltildi). Parola kutusundaki "göster" simgesi taslakta geçici olarak küre; kodda göz simgesi çizilecek.

**Durum §57 — EK RAPOR: e-posta ile kurtarma (görev chati, 2026-12-07; kod yok, hiçbir ayara dokunulmadı):** K-1 "E-posta ile" kararına göre. Kurtarma kodu kalktı: l-3 ekranı ve Hesap'taki "Yeni Kurtarma Kodu" düğmesi yok. Taslaklar oyunun UI parçalarıyla menünün üstüne geçici çizildi (repoda kod yok): `docs/ui-cila/eposta/{812,1280}-e-1…e-7`. Belge kaynakları Cloudflare ve Resend'in resmi sayfaları (2026-12-07'de okundu). Belgede olmayan "belgede yok" diye işaretli.

**1. E-posta ne zaman istenir, zorunlu mu**
- **Misafirden hiç istenmez.** Misafir oyun bugünkü gibi sürer (L3).
- **Hesabını Koru'da zorunlu** (e-1). Tek kurtarma yolu e-posta; e-postasız korunan hesap parolayı unutunca kaybolur. Bu, korumanın amacına ters.
- Sıra: kullanıcı adı → e-posta → parola (iki kez) → "Devam · Kodu Gönder" → **e-posta doğrulanınca** hesap korunur (e-2). Doğrulanmadan çıkılırsa hiçbir şey değişmez; misafir hesap aynen kalır.
- **Bir e-posta en çok 3 hesapta** (aile tek adres kullanabilir). "Bu e-posta başka hesapta" demek gerekmez → adres varlığı sızmaz.
- Kayıtta e-postanın yanında kısa metin: yalnız kurtarma ve güvenlik bildirimi için; reklam yok; hesap silinince silinir. Altında "Aydınlatma metni" bağlantısı.

**2. Doğrulama: bağlantı mı, 6 haneli kod mu → öneri KOD**
- **Kod (öneri):** oyun penceresinden çıkılmaz, aynı pencerede yazılır. Kod, e-postayı başka cihazda (telefonda) açan için de çalışır. İleride mobil uygulamada da aynı ekran işler. Adres değişse de (§58) bozulmaz. Adreste jeton taşınmaz (tarayıcı geçmişi ve önizleme botları açamaz).
- **Bağlantı:** tek dokunuş, ama yeni sekmede açılır. Oyun başka adreste ya da uygulamadaysa yanlış yere gider (localStorage ayrı; §58'deki sorun). E-posta tarayıcılarındaki bağlantı önizleyicileri tek kullanımlık bağlantıyı "harcayabilir".
- **Kod kuralları:**
  - 6 rakam, 15 dk geçerli, 5 yanlış denemede geçersiz;
  - "Tekrar gönder" 60 sn sonra; hesap başına saatte 3, günde 10 gönderim;
  - IP başına saatte 10 gönderim;
  - sunucuda yalnız özeti tutulur.
- Konu satırında da kod yazar ("Doğrulama kodun: 482916"). Telefon bildiriminden okunur, e-postayı açmak gerekmez (e-7).

**3. Yanlış adres**
- **Yazım hatası:** doğrulama zaten yakalar (kod gelmez). e-2'de "Adresi değiştir" düğmesi var. Ayrıca yaygın alan adlarında yazım ipucu: "gmial.com" yazılınca "gmail.com mu?" (e-6, yalnız ipucu, zorlamaz).
- **Doğrulanmamış adrese sıfırlama kodu gitmez.** Doğrulanmış ama sonra erişimi kaybedilmiş adres: oyuncu hâlâ girişliyse Hesap → E-postayı Değiştir. Girişli değilse ve adrese de ulaşamıyorsa hesabı kurtarmanın yolu yok (bugün cihazı kaybedenle aynı). Destek yolu ayrı karar; bu raporda önerilmiyor.

**4. Ekranlar (812 ve 1280)**
- **e-1 Hesabını Koru:** kullanıcı adı ("uygun ✓"), e-posta, parola + tekrar yan yana, kısa açıklama, "Aydınlatma metni", "Devam · Kodu Gönder".
- **e-2 E-postanı Doğrula:** 6 kutu, "Doğrula", "Tekrar gönder · 42 sn" (sayaç bitene kadar kapalı), "Adresi değiştir".
- **e-3 Parolamı Unuttum (1/2):** kullanıcı adı → "Kod Gönder". Altında "Kullanıcı adımı da unuttum": e-posta yazılır, o adrese bağlı kullanıcı adları e-postayla gönderilir. Ekranda her durumda aynı cümle çıkar.
- **e-4 Parolamı Unuttum (2/2):** tek cümle "Bu hesapta doğrulanmış bir e-posta varsa 6 haneli kod gönderdik". Kullanıcı adı ya da e-posta varlığı sızmaz; maskeli adres de gösterilmez, çünkü o da varlığı ele verir. Kod + yeni parola (iki kez) → "Parolayı Yenile". Bütün oturumlar kapanır.
- **e-5 Hesap:** "k•••••••@gmail.com · doğrulandı ✓". "Yeni Kurtarma Kodu" yerine "E-postayı Değiştir". Diğer düğmeler l-6'daki gibi.
- **e-6 E-postayı Değiştir:** mevcut parola + yeni adres → "Yeni Adrese Kod Gönder". Kod doğrulanana kadar eski adres geçerli. Değişince eski adrese "e-postan değişti; sen değilsen…" bildirimi gider.
- **e-7 Gelen e-posta örneği:** gönderen "Küt: Kural Okey <hesap@kuralokey.com>"; konu kodu içerir; "kimseyle paylaşma"; "zorunlu bildirim, reklam değil"; aydınlatma metni bağlantısı.
- Dokunma alanları ≥86 dünya px. Yazılar kutulara sığıyor, üst üste binme yok.

**5. Sunucuda saklama**
- AccountDO: `email` (küçük harfe çevrilmiş), `emailVerified`, bekleyen kod özeti + süre + deneme sayısı, gönderim sayaçları.
- Ad dizini (§61 ile aynı yapı): `mail:<HMAC(e-posta, Worker sırrı)>` → en çok 3 hesap kimliği. Dizinde düz adres yok. "Kullanıcı adımı unuttum" ve 3 hesap sınırı bununla çalışır.
- Hesabı Sil: e-posta, dizin kaydı ve bekleyen kodlar birlikte silinir.
- Loglara e-posta adresi ve kod yazılmaz.

**6. Gönderim servisi (belgeden)**
- **Cloudflare Email Service · Email Sending — öneri**
  - **Durum: beta** ("Email Sending Beta"). GA tarihi belgede yok.
  - **Free:** yalnız hesapta doğrulanmış hedef adreslere gönderir. Oyunculara gönderemez, yani bizim için kullanılamaz.
  - **Paid:** ayda 3.000 e-posta dahil, sonrası 1.000 e-posta 0,35 $. Hesap başına, aylık.
  - **Sınırlar:** yeni hesaplar "temkinli günlük kota" ile başlar ve zamanla artar; sayı belgede yok. Aşılınca bağlama hata kodu `E_DAILY_LIMIT_EXCEEDED`. Hız sınırı sayısı belgede yok. E-posta başına en çok 50 alıcı.
  - **Şart:** alan adı Cloudflare DNS'inde olmalı. Panel kayıtları kendisi ekler: `cf-bounce` alt alanına MX + SPF, DKIM (anahtarları Cloudflare yönetir), DMARC kaydı yoksa `_dmarc` `p=reject`.
  - **Neden öneri:** K-7 ölçümü zaten Faz 1'i Paid'e bağlıyor; bu servis ek hesap ve ek veri işleyen istemez. Kod tarafı Worker'a tek bağlama (`send_email`).
- **Resend — yedek**
  - **Ücretsiz plan:** günde 100, ayda 3.000 e-posta, 3 alan adı.
  - **Pro:** ayda 20 $ (50.000 e-posta).
  - Göndermek için doğrulanmış alan adı şart. DKIM + SPF kayıtları (TXT ve MX/CNAME) elle eklenir, DMARC doğrulamadan sonra. CNAME eklenirse Cloudflare'in turuncu bulutu (proxy) kapalı olmalı. Doğrulama çoğu zaman 15 dk, en çok 72 sa.
  - **Artısı:** Workers Free'de de çalışır. **Eksisi:** ayrı bir yurt dışı veri işleyen ve API anahtarı (Worker sırrı); günde 100 sınırı büyürse yetmez.
- **Kullanıcı adımları (Cloudflare, öneri) — şimdi DEĞİL, Faz 1 yayınında:**
  1. Workers Paid plana geç (K-7 ile aynı adım).
  2. Panel → Compute → Email Service → Email Sending → "Onboard Domain".
  3. Alan adını seç (kuralokey.com; DNS'i Cloudflare'de olmalı, panelde görülür) → kayıtları gözden geçir → "Done". DNS 5–15 dk'da oturur.
  4. Gönderen adresine karar ver (öneri `hesap@kuralokey.com`). Sonrası kod tarafı: `wrangler.jsonc`'a `send_email` bağlaması; dağıtım otomatik derlemeyle.
  - Not: alan adı başka bir iş için e-posta göndermiyorsa `p=reject` DMARC sorun değil. Gönderiyorsa (ör. Google Workspace) adım 3'ten önce söylenmeli.
- **Resend seçilirse:** hesap aç → Domains → Add Domain (öneri alt alan: `posta.kuralokey.com`) → Records sekmesindeki kayıtları Cloudflare DNS'e ekle (proxy kapalı) → doğrulanmasını bekle → API anahtarı oluştur, Worker sırrı olarak ekle (değeri bana değil panele).

**7. KVKK asgari gerekleri — kesin olanlar / belirsiz olanlar**
- **Kesin (KVKK'nın genel kuralları):**
  - Veri toplanırken **aydınlatma** yapılır (md. 10): veri sorumlusu kim, amaç (hesap kurtarma ve güvenlik bildirimi), hukuki sebep, kime aktarılır (e-posta gönderim servisi), toplama yolu, ilgili kişinin hakları (md. 11) ve başvuru yolu. Kayıt ekranında bağlantı + oyunda ayrı sayfa (öneri `kuralokey.com/gizlilik` ve oyun içi Ayarlar → Gizlilik).
  - **Amaçla sınırlı ve ölçülü:** yalnız kurtarma ve güvenlik bildirimi; reklam/pazarlama e-postası yok. Pazarlama olmadığı için ticari elektronik ileti izni/İYS gerekmez (işlemsel bildirim).
  - **Saklama:** hesap durdukça; Hesabı Sil ile hemen silinir. Doğrulanmamış adresler 7 gün sonra silinir.
  - **Güvenlik:** dizinde düz adres yok (HMAC), loglarda yok, erişim yalnız sunucuda.
  - **Silme/düzeltme hakkı:** Hesabı Sil ve E-postayı Değiştir zaten karşılar; ayrıca bir başvuru e-posta adresi yazılır.
- **Belirsiz (hukukçuya sorulmalı; tahmin etmiyorum):**
  - **Yurt dışına aktarım (md. 9, 2024 değişikliği):** Cloudflare/Resend sunucuları yurt dışında. Standart sözleşme + Kurum'a bildirim gerekip gerekmediği ve nasıl yapılacağı.
  - **VERBİS** kaydından muafiyet: bireysel geliştirici ve küçük ölçek için eşikler.
  - **Hukuki sebep:** "sözleşmenin ifası" yeter mi, açık rıza gerekir mi (öneri: rıza kutusu koymamak, aydınlatmayla yetinmek; doğrulanmalı).
  - **Reşit olmayan oyuncular:** yaş sorulmuyor; veli izni gerekip gerekmediği.
  - Veri sorumlusu olarak kimin adı yazılacak (kişi mi, şirket mi). Bu §56'daki "yapımcı adı" kararına bağlı.

**8. Faz etkisi**
- **Faz 1 = Paid ile yayın** (iki sebep: PBKDF2 ölçümü ve oyunculara e-posta gönderimi). Faz 1 içeriği:
  - Hesabını Koru (kullanıcı adı + e-posta + parola + kod doğrulama), Giriş Yap;
  - Parolamı Unuttum (kod), Kullanıcı adımı unuttum;
  - Hesap (Parola / E-posta değiştir, çıkışlar, Hesabı Sil);
  - aydınlatma metni.
- **Çıkanlar:** kurtarma kodu (l-3, "Yeni Kurtarma Kodu", l-5'teki kod alanı). RAPOR 2'deki Faz 3 (isteğe bağlı e-posta) Faz 1'in içine girdi, ayrı faz kalmadı.
- **Faz 2 aynen:** §58 adres taşıma (l-8, tek seferlik bağlantı K-6).
- **Ek uçlar:**
  - `POST /v1/auth/protect` iki adımlı (başlat → `verify {code}`);
  - `/v1/auth/forgot {username}` → `/v1/auth/reset {username, code, password}`;
  - `/v1/auth/remind {email}`;
  - `/v1/auth/email {password, email}` → `verify`.
  - Yerel Node sunucusu e-posta göndermez; geliştirme kipinde sabit bir test kodu kabul eder (gerçek kodlar hiçbir yerde loglanmaz).
- **Boyut tahmini (kod yazılmadı):** core'a kod üret/doğrula/sayaç (~150 satır + test); Worker uçları ve gönderim (~200); istemci 6 ekran (~450).
- **Workers etkisi:** her gönderim bir istek + bir e-posta. Ayda 3.000 dahil kota küçük oyunda yeter (korunan hesap sayısı × birkaç). Aşarsa 1.000'i 0,35 $.

**9. Kararlar (öneriyle)**
- **E-1** E-posta: **Hesabını Koru'da zorunlu, misafirden istenmez** (öneri) / isteğe bağlı (unutanı kurtaramayız).
- **E-2** Doğrulama: **6 haneli kod** (öneri) / bağlantı.
- **E-3** Servis: **Cloudflare Email Sending (Paid ile)** (öneri; beta) / Resend ücretsiz.
- **E-4** Bir e-posta: **en çok 3 hesap** (öneri) / tek hesap (varlık sızar: "bu e-posta kullanılıyor").
- **E-5** "Kullanıcı adımı unuttum" (adları e-postayla hatırlatma): **evet** (öneri) / hayır.
- **E-6** Aydınlatma metni ve yurt dışı aktarım: **yayından önce hukukçuya sorulsun** (öneri) / metni ben yazayım, sorulmasın.

## 59. Hata: Çift Eli'nde açtıktan sonra "4 · 4 · okey" kütü yere inmedi; Öner okeyi kullanmıyor (2026-12-07)

🔧 **Kullanıcı (aynen):** "test olarak çift elinde nedense 4 4 okey ile 4'lü küt per açamadım, öneri olarak çift koyuyordu, son eldi ve okey elimde kaldı ceza yedim."

**Bilinen:** Çift Eli, son el; oyuncu (açmış durumda olduğu anlaşılıyor) iki 4 ve okeyle küt dizmek istedi, inmedi. Öner yalnız çift önerdi. Okey elde kaldı, el sonunda cezası yazıldı.

**İstişarenin koddan gördüğü (doğrulanacak):** `TableScene.suggest()` Çift Eli'nde açtıktan sonra okeyleri bilerek dışarıda bırakıyor (`real = hand.filter(!joker)`, `findGreedyMelds(rest, 0)`); yani Öner okeyli per hiç önermez. Elle dizmenin neden reddedildiği koddan belli değil.

**Araştırılacak (kod yazmadan önce rapor)**
- Çift Eli'nde açtıktan sonra okeyli küt/seri/çift kurala göre geçerli mi (ISTISARE'deki Çift Eli kuralları + `game.ts` doğrulaması)? İki 4 aynı renkteyse küt zaten olmaz (küt farklı renk ister) — bu durumda oyuncuya neden olmadığı söylendi mi?
- Yeniden üret: açmış oyuncu, elde farklı renk 4 · 4 · okey → hazırla → Yere Koy. Aynı renk 4 · 4 · okey ile de dene. Reddediliyorsa hangi mesajla, hangi katmanda (istemci hazırlığı / çekirdek / sunucu)?
- Öner neden okeyi dışarıda bırakıyor (bilinçli karar mı — hangi bölüm)?

📐 **İstişare görüşü (kararlar rapordan sonra kesinleşir)**
- **Ç1.** Kural okeyli pere izin veriyorsa: elle dizme çalışmalı (hata ise düzeltilir) ve Öner, okeyi elde bırakmak yerine kullanan seçeneği de göstermeli.
- **Ç2.** Kural izin vermiyorsa: red mesajı sebebi açıkça söylemeli ("Kütte renkler farklı olmalı" gibi), sessiz ya da genel hata olmamalı.
- **Ç3.** Elde okey varken ve el bitmek üzereyken oyuncu uyarılmalı mı (okey elde kalırsa ceza) — öneri raporda.

**Durum §59 (rapor ve düzeltme, 2026-12-07):** commit b174a88. Kural değişmedi. Görüntüler `docs/ui-cila/cift-okey/` (812 ve 1280).
- **Kural (ISTISARE G1 + `game.ts`):** Çift Eli'nde açtıktan sonraki sıralarda çift, seri ve küt dizilir; okey her birinde kullanılabilir (`asCift ?? asSeri ?? asKut`). Küt aynı sayı ve **farklı renk** ister.
- **Yeniden üretildi (çekirdek, açmış oyuncu, Çift Eli):**
  - farklı renk 4 · 4 · okey → 3'lü küt olarak iniyor (hata yok);
  - aynı renk 4 · 4 · okey → küt değil; red **çekirdekte** (sunucuda da aynı çekirdek), mesaj genel: "Geçersiz per: çift, seri ya da küt olmalı.";
  - elde yalnız bu 3 taş kaldıysa: "Elinin hepsini yere indiremezsin…" (bitiş son taşı ortaya vurarak olur).
  - İstemcide hazırlanan grup aynı renkte iki 4 ise etiket yalnız "Per olmadı" diyordu; düğme yine basılabiliyordu, basınca çekirdeğin genel mesajı çıkıyordu.
- **Kullanıcının durumu (en olası):** Öner'in [4, 4] çiftini önermesi iki 4'ün aynı renk olduğunu gösterir (Öner yalnız aynı renk + aynı sayıyı çift sayar). Yani 4 · 4 · okey kurala göre küt değildi; sebep söylenmediği için hata gibi göründü.
- **Öner neden okeyi dışarıda bırakıyor:** bilinçli karar, d7fa148 (G9 dönemi): Çift Eli'nde açtıktan sonra Öner gerçek taşlarla çift/per arar, okeyi okeyle bitmek (×2) için elde tutar. Bedeli: el başkası bitirince biterse okey elde kalır ve ceza yazılır.
- **Yapılan (Ç2):** red mesajı sebebi söyler. Çekirdekte `meldProblem`: "Kütte her taş farklı renk olmalı: iki Kırmızı 4 aynı küte girmez. İkisini çift olarak koyabilirsin." Seri, çift, taş sayısı ve 5'ten uzun seri için ayrı cümleler. Hazırlık etiketi de kısa nedeni yazar ("Küt olmadı · aynı renk", "Seri olmadı", "Çift olmadı"). Normal el ve Elden Bitme de aynı mesajları kullanır.
  - Online masada yeni mesaj sunucu yayınlanınca görünür (sunucu aynı çekirdeği kullanır); o zamana kadar etiket yeni, hata kartı eski genel mesaj.
- **Bu elde cezadan kaçmanın yolu vardı:** [4, 4] çift olarak iner; okey ya yerdeki bir küt/seriye işlenir ya da tek kalan bir taşla çift olur ([9, okey] geçerli, testle doğrulandı); sonra son taş atılır.
- 📐 **Öneri — Ç1 (Öner):** Öner'in okeyi tutma kararı kalsın, ama **ikinci öneri** olarak okeyi kullanan seçenek de gösterilsin ("Öneri 2/2: okeyi kullan"), normal eldeki gibi tekrar basınca sıradaki. Kullanıcı kararı gerekir (G9'u değiştirir).
- 📐 **Öneri — Ç3 (uyarı):** açmış oyuncunun elinde okey varken bir rakibin elinde 2 ya da daha az taş kalınca durum yazısı bir kez uyarır: "Okey elde kalırsa ceza · işle ya da çift yap". Yeni pencere yok; durum yazısı. Kullanıcı kararı gerekir.
- **Denenmeyen:** online masa, telefon. Kullanıcının elinin tam hali bilinmiyor (iki 4'ün rengi Öner davranışından çıkarıldı).

## 60. İstişare: bütün ekranlarda yazı taşması ve yazı konumu taraması (2026-12-07)

✅ **Kullanıcı (aynen, görüntüyle):** "UI'daki metin düzenlemeleri tekrar gözden geçirilsin örnek olarak gönderdiğim görselde fazlalık taş yazısı alt gölge kısımda kalıyor, sadece bu ui button için değil genel olarak test edilsin, metin taşmaları metin konumlandırmalarına bakılsın"

**Örnek:** kural kartında (sol üst) fazlalık taşının altındaki "fazlalık" yazısı kartın alt gölge/kenar bandına düşüyor; kartın içinde durmuyor.

📐 **İstenen: tarama raporu (önce görüntü ve liste; düzeltme kodu ayrı onay)**
- **Kapsam:** bütün ekranlar ve pencereler — menü, alt çubuk pencereleri (Profil, Görevler, Rozetler, Mağaza, Kurallar), Ayarlar, Online Maç, Botlarla Oyna, Online Oda (kur/katıl/bekleme/ayarlar/gelişmiş), masa (kural kartı açık/kapalı, koltuk kartları, durum yazıları, düğmeler, hazırlık şeridi, ray, menü), el sonu ve maç sonu, Istakayı gör, izleyici, öğretici, test araçları, uyarı kartları, güncelleme kartı, yükleme ekranı.
- **Boyutlar:** 812×375 ve 1280×720; ayrıca en dar desteklenen telefon oranı.
- **Bakılacaklar:** kutusundan taşan ya da kesilen yazı; gölge/kenar bandına ya da başka öğenin üstüne düşen yazı; dikey ortalanmamış düğme yazısı; satır kırılması bozuk açıklamalar; en uzun gerçek metinlerle (uzun oyuncu adı — en uzun izinli ad, büyük sayılar: 1.000.000 KP, "Sadece Elden Bitme", iki satırlık kural açıklamaları) deneme; 812'de okunmayacak kadar küçük yazı (< ≈9 CSS px).
- **Çıktı:** numaralı bulgu listesi (ekran, öğe, ne oluyor, ölçü, önerilen düzeltme), her bulgu için kırpılmış görüntü; `docs/ui-cila/yazi-tarama/`. Mümkünse ölçümü kodla yap (yazı sınır kutusu ⊄ kapsayıcı kutusu) ki göz kaçırmasın; yöntemi yaz.
- **Kural:** hiçbir özellik kalkmaz/yer değiştirmez; düzeltmeler yalnız yazı boyu, konumu, satır kırılması ve kutu boyu.

**Durum §60 — tarama raporu (görev chati, 2026-12-07):** Görüntüler `docs/ui-cila/yazi-tarama/`: bulgu kırpıntıları `{812,1280}-NN-…`, taranan ekranların 812 tam görüntüleri `812-{m,p,l,t}NN-…`. Yalnız örnek bulgu (1) düzeltildi (f9438f8); diğerleri onay bekler.

**Yöntem (kodla ölçüm + göz):**
- Tarayıcıda geçici bir betik (repoya girmedi) etkin sahnelerin bütün görünür nesnelerini dolaşır; her `Text` için dünya sınır kutusunu alır ve şunlara bakar:
  - **ekran dışı:** kutu 1280×720 dışına taşıyor mu;
  - **düğmeden taşma:** `Button` yazısı + simgesi düğme genişliğinden (iç boşluk düşülerek) taşıyor mu;
  - **yazı üst üste:** aynı katmandaki iki yazının glif kutuları kesişiyor mu (gölge kopyaları ayıklanır);
  - **yazı düğme üstünde:** bir yazı başka bir düğmenin kenarını kesiyor mu (kart zemini olan boş düğmenin tamamen içindeki yazı sayılmaz);
  - **küçük yazı:** dünya boyu × ölçek.
- Bir modal (tam ekran karartma) açıksa yalnız onun üstündekiler sayılır.
- Her ekranda çekim + ölçüm; bulgular gözle doğrulandı. Gölge/kenar bandı gibi çizime bağlı sorunlar ölçüme girmediği için her ekran ayrıca gözle incelendi.
- **Zorlayıcı veri:** 16 harflik büyük harfli ad `MEHMETCANÖZDEMİR`, 1.000.000 KP, seviye 71, el sonu ve maç sonunda 4 haneli puanlar. Profil yedeklenip sonra geri yüklendi.
- **Ölçek:** oyun FIT ile ölçekleniyor. 812×375 telefonda ölçek 375/720 = **0,521** (812/1280 değil). En dar desteklenen 640×360'ta 0,5. **9 CSS px ≈ 17,3 dünya px.**

**Bulgular**
1. **Kural kartı · "fazlalık" yazısı** kartın alt kalınlık bandına (h−7…h) düşüyordu (yazı alt kenarı h−4). **Düzeltildi:** alt kenar h−10, boy 10→11, taş 3 px yukarı. `01-fazlalik-once/sonra`.
2. **Menü sol üst · uzun ad:** 16 harflik ad profil kutusunun sağ kenarını ~13 px aşıyor, KP kutusuna değiyor. Öneri: ad, kutu içine sığana kadar 22→16 px küçülür, yine sığmazsa "…". `02-uzun-ad-menu`.
3. **Menü ve Profil üst · 7 haneli KP:** "1.000.000", "+" düğmesine 8 px biniyor. Öneri: sayı "+" düğmesinin 6 px solunda biter; sığmazsa boyu 1–3 px küçülür. `03-kp-arti-dugmesi`.
4. **Profil · uzun ad:** ad kalem düğmesinin altında kalıyor, son harf kesik ("…ÖZDEMİ"). Öneri: ad alanı kalemin soluna kadar, 2.'deki sığdırma. `04-uzun-ad-profil`.
5. **Görevler · 7 GÜNLÜK GİRİŞ:** 7. gün kutusunun ödül yazısı ("500") "Al" düğmesinin altında kalıyor (26×11 px örtüşme). Öneri: "Al" düğmesi kutulara binmeyecek yere iner (kutuların altı, "Seri: 0 gün" satırının sağı); gerekirse kutu satırları birkaç px sıkışır. `05-gunluk-7gun-al`.
6. **Online Oda sağ üst · uzun ad:** ad kalem düğmesinin altında kalıyor (41×14 px). Öneri: 2. ve 4. ile aynı sığdırma. `06-uzun-ad-oda`.
7. **Öğretici 1. adım · "← Bu elin kuralı" etiketi** Bot 2 koltuk kartının üstüne biniyor, kartın "0 puan" yazısını örtüyor. Öneri: etiket kural kartının hemen sağında, koltuk kartının sol kenarından en az 8 px önce biter; sığmazsa kural kartının altına. `08-ogretici-ok-koltuk`.
8. **Küçük yazılar (genel; tek tek değil, kural kararı gerekir):** 812×375'te 9 CSS px altı = 17,3 dünya px altı. Ölçülen:
   - **11 px (5,7 CSS):** masada atma yuvası "AT", "fazlalık", sürüm yazısı.
   - **12 px (6,3 CSS):** koltuk kartı "AÇTI ✓ / AÇMADI", kural kartı "Kural açık/kapalı", seviye rozeti, "YENİ", maç sonu "SEN".
   - **13 px (6,8 CSS):** 7 günlük giriş gün etiketleri, rozet açıklamaları.
   - **14 px (7,3 CSS):** Online Maç tür alt satırları ve masa ücretleri, el sonu satırları, koltuk "0 puan", kural açıklaması.
   - Kaynakta `txt()` çağrılarının ~188/360'ı ≤17 px; düğme yazılarının 29/99'u ≤17 px.
   - Görüntüler: `09-kucuk-masa-yazilari`, `10-online-mac-alt-satirlar`.
   - Öneri: iki basamak. (a) Şimdi: 11–12 px olanlar yerinde 13–14 px'e çıkar (yer var; yalnız boy/konum). (b) Sonra: ayrı bir tasarım işi olarak "en küçük yazı 14 px (7,3 CSS), açıklama 15 px" kuralı. 17 px tabanı bütün düzeni değiştirir; önermem.

**Temiz çıkanlar:** Ayarlar, Botlarla Oyna, Nasıl Oynanır, HOŞ GELDİN, KISA ÖĞRETİCİ, öğretici seçimi, Online Maç (boy dışında), Rozetler, Mağaza, Online Oda (kur/katıl, bekleme, oda ayarları), masa (kural kartı açık/kapalı, koltuklar, durum yazısı, düğmeler, oyun menüsü, alma sorusu, Istakayı gör), el sonu, maç sonu, güncelleme kartı, uyarı kartı (iki satır), test araçları. Uzun ad koltuk kartında ve oda koltuğunda "…" ile doğru kısalıyor. "Seç…" düğmesi kesik sanıldı ama yazının kendisi böyle (bulgu değil).

**Taranmadı (sonraki turda):** ray açık hâli, hazırlık alanı (yerde bekleyen perler), izleyici, Arkadaşlar dolu hâli (K8 görüntüleri `docs/ui-cila/arkadaslar/` var), takım modu masası, maç bulundu kartı, ceza kilidi şeridi, yükleme ekranı (HTML), oyuncu kartı.

**Karar istenen:** 2–7 düzeltilsin mi (yalnız boy/konum/kutu; özellik yeri değişmez). 8 için (a) şimdi mi, (b) ayrı iş olarak mı.

## 61. Arkadaş ekleme oyun adıyla; adlar benzersiz; davet (referans) ödülü (2026-12-07)

✅ **Kullanıcı (aynen), K8 Faz A görüntülerini görünce:** "arkadaş kodunu beğenmedim eklemeler oyun ismi ile yapılsın, oyun ismi değişirse arkadaş listesinde de aktif olarak değişsin, bununla birlikte aynı isimde oyuncular olamasın, kontrol edilsin. Arkadaş kodunu atmak kp kazandırabilir, referans kodu gibi bir mekanizma yapabiliriz"

✅ **Kararlar (kullanıcı)**
- **A1.** Arkadaş ekleme **oyun adıyla** yapılır; 8 harfli arkadaş kodu ekleme yolu olarak kalkar (K8 karar 2'nin yerine geçer).
- **A2.** Oyun adı değişince arkadaş listelerinde güncel ad görünür (her açılışta ve açıkken canlı).
- **A3.** **Aynı adda iki oyuncu olamaz**; sunucu denetler.
- **A4.** Kod paylaşmak KP kazandırabilir: referans (davet) mekanizması düşünülecek — öneri istenir, karar sonra.

📐 **İstişare çerçevesi (tasarım + plan raporu; Faz A kodu buna göre değişir, yayın ondan sonra)**
- **Benzersizlik:** karşılaştırma büyük/küçük harf ve Türkçe harf duyarsız (İ/i/I/ı, Ş/ş…), baştaki/sondaki boşluk ve çift boşluk yok sayılır; görünen yazım oyuncunun yazdığı gibi kalır. Ad dizini sunucuda (hesap ↔ ad), ad değişimi tek adımda (eski ad boşalır, yenisi tutulur; yarış durumu olmaz).
- **Mevcut adlar:** bugünkü çakışan adlar ve varsayılan "Oyuncu NNN" adları nasıl benzersizleşir (öneri: ilk sahibi korur; çakışan ikinciye ilk açılışta ad seçtirilir; varsayılan adlar sunucuda benzersiz üretilir). Kimsenin hesabı silinmez.
- **Ad kuralları:** uzunluk, izinli karakterler, uygunsuz ad süzgeci, başkasını taklit (çok benzer ad) — öneri. Ad değiştirme sıklığı/ücreti bugün ne, benzersizlikle değişmeli mi (ad kapma/bırakma oyunu olmasın; bırakılan ad bir süre kilitli kalsın mı).
- **Adla ekleme:** tam ad yazılır (liste/öneri yok — oyuncu adları taranamasın); bulunamadı/istek gitti ayrımı ad varlığını sızdırır — kabul edilebilir mi, sınırlar (günde 20 istek, deneme sınırı) yeterli mi. Engelleme ve "istek alma" seçeneği.
- **Bağlantıyla ekleme** (?arkadas=) kalır mı — öneri: kalsın (WhatsApp'tan tek dokunuş), ama bağlantıdaki değer hesap kimliği sızdırmaz.
- **§57 giriş sistemiyle ilişki:** oyun adı benzersiz olunca kullanıcı adı ile aynı şey mi olur (tek ad), yoksa ayrı mı kalır — öneriyle.
- **Referans ödülü (A4):** KP bugün cihazda tutulduğu için ödül sunucuda doğrulanmadıkça sahte hesapla basılabilir. Öneri istenir: davet bağlantısı/kodu, ödülün koşulu (davet edilen yeni hesap + N bitmiş oyun), miktarlar (iki tarafa), günlük/toplam tavan, kötüye kullanım önlemleri, ödülün nasıl teslim edileceği (sunucu onaylı hak ediş), Workers Free etkisi.
- **Arayüz:** Ekle sekmesinin yeni hâli (ad kutusu, hata/sonuç mesajları, davet bölümü), ad değiştirme penceresinde "bu ad alınmış" durumu; 812 ve 1280.

**Durum §61 — RAPOR (görev chati, 2026-12-07; kod yok, hiçbir ayara dokunulmadı):** Esas K-2 "Ayrı iki ad": **oyun adı** görünen, benzersiz, arkadaş ekleme bununla. **Kullanıcı adı** gizli, yalnız giriş için. Taslaklar `docs/ui-cila/oyun-adi/{812,1280}-n-1…n-4` (oyunun UI parçalarıyla geçici çizim; Arkadaşlar penceresi k8-arkadaslar dalındaki gerçek pencerenin ölçüleriyle).

**Kullanıcının sözü (aynen):** "arkadaş kodunu beğenmedim eklemeler oyun ismi ile yapılsın, oyun ismi değişirse arkadaş listesinde de aktif olarak değişsin, bununla birlikte aynı isimde oyuncular olamasın, kontrol edilsin. Arkadaş kodunu atmak kp kazandırabilir, referans kodu gibi bir mekanizma yapabiliriz"

**1. Benzersizlik ve ad dizini**
- **Karşılaştırma anahtarı:** ad şöyle sadeleştirilir:
  - Türkçe küçük harfe çevrilir (İ→i, I→ı);
  - Türkçe harfler sadeleşir (ı→i, ö→o, ü→u, ş→s, ç→c, ğ→g);
  - boşluk, "_" ve "." atılır.
  - "Kerem 07", "kerem07", "KEREM_07" ve "Kérem07" aynı anahtara düşer (kerem07). Taklit ("Kerem07" ↔ "Kerem 07") olmaz; adla ekleyen büyük/küçük harf ya da Türkçe harf düşünmez.
- **Görünen ad** yazıldığı gibi kalır ("Kerem 07").
- **Dizin:** K8'deki arkadaş kodu dizini ile aynı yöntem. Her anahtar için AccountDO sınıfında küçük bir kayıt (`name:kerem07` → hesap kimliği, alınma zamanı, bırakılma zamanı). Ad alma tek kayıtta tek adımdır; iki kişi aynı anda alamaz. Merkezî bir darboğaz yok.
  - K-2'deki "aynı DO'da iki dizin" böyle karşılanır. Kullanıcı adı (`user:kerem_07`) ve e-posta (`mail:<HMAC>`) da aynı sınıfta, ayrı ön ekle.
  - RAPOR 2'deki ayrı NamesDO önerisinden vazgeçiyorum: yeni göç/sınıf gerekmez.
- **Ad değişimi:** önce yeni ad alınır, sonra eski ad bırakılır. Arada kesilirse eski kayıt hesapta "bırakılacak" olarak kalır ve bir sonraki istekte tamamlanır.

**2. Bugünkü aynı adlar ve "Oyuncu NNN" varsayılanları (hiçbir hesap silinmez)**
- **Bugün:** varsayılan ad `Oyuncu 100–999` (900 olasılık), çakışma kesin var. Adlar yalnız cihazda ve AccountDO'daki kart kopyasında; dizin yok.
- **Geçiş (Faz A yayınından sonra):** her hesap ilk bağlandığında (profil eşitleme) adını dizinde almaya çalışır.
  - **Varsayılan ad** (`nameSet` yok) çakışırsa sunucu sessizce yeni boş varsayılan verir: `Oyuncu` + 4–6 hane. Oyuncu bir şey seçmemişti, soru da sorulmaz.
  - **Seçilmiş ad** çakışırsa **eski hesap** (oluşturma tarihi önce olan) adı korur. Yeni hesap bir sonraki menü açılışında bir kez "YENİ AD SEÇ" görür (n-4): ücretsiz, video yok, 3 boş öneri + "Kendim yazayım".
    - Sonradan eski hesap gelirse adı ondan alır; diğerine aynı pencere çıkar. İlk gelenin değil, eskinin hakkı: kimin önce oyunu açtığına bağlı olmaz.
  - KP, seviye, rozet, test yetkisi ve arkadaşlar etkilenmez; yalnız görünen ad değişir.
- Test oyuncuları: aynı kurala tabi. İstişare isterse test oyuncusuna öncelik verilebilir; önerim yok.

**3. Ad kuralları ve değiştirme sıklığı**
- **Kurallar:**
  - 3–16 karakter: Türkçe harfler, rakam, boşluk, "_"; en az 2 harf;
  - başta/sonda ya da çift boşluk yok;
  - uygunsuz ad süzgeci (kullanıcı adıyla ortak);
  - ayrılmış adlar: Bot 1–3, Küt, Destek, Yönetici, Oyuncu + sayı (yalnız sunucu verir).
- **Sıklık:**
  - bugünkü video bedeli aynen (1/2/3 video; test oyuncusu ücretsiz);
  - **7 günde bir** değişir;
  - bırakılan ad **30 gün** kimseye verilmez (arkadaşının adını hemen kapıp onu taklit etmek olmasın).
- **"Bu ad alınmış" (n-3):** yazarken canlı denetim (500 ms bekleme). "alınmış ✗" + 3 boş öneri (ada sayı/ek); "Kaydet" kapalı. Uygun ad (n-3b) "uygun ✓" + arkadaş listesinde adın hemen değişeceği notu.
- Ad penceresi bugün HTML istemi (`promptText`); canlı denetim ve öneri düğmeleri için oyun içi pencereye çevrilir.

**4. Adla ekleme ve ad varlığının sızması**
- **Akış (n-1):** Ekle sekmesinde tek kutu: adı tam yaz → "İstek Gönder". Sonuç kutunun altında:
  - "✓ İstek gitti: Kerem 07 (Sv 12)" (n-1b);
  - "Bu adla oyuncu yok · adı tam yaz (büyük/küçük harf, boşluk fark etmez)" (n-1c).
  - Liste/otomatik tamamlama yok (oyuncu adları taranamaz).
- **Sızma:** oyun adı zaten herkese açık (masada, maç sonunda görünüyor). "Bu adla oyuncu yok" demek bir sır açmaz; gizli olan kullanıcı adıdır ve ona hiçbir ekranda dokunulmaz.
  - Toplu tarama sınırı: hesap başına saatte 30 ad denemesi, günde 20 istek (K8 sınırı aynen), IP başına saatte 60 deneme.
- **"Adla istek al: Açık/Kapalı"** (n-1 alt satır; varsayılan Açık). Kapalıysa yanıt "Bu oyuncu adla istek almıyor · davet bağlantısı iste". Engellenmişsen yanıt "İstek gitti" gibi görünür (engel sızmaz; K8'deki gibi).
- K8'deki "istek için en az bir oyun bitir" kuralı aynen.

**5. Ad değişince listede canlı değişsin (bugün değişmiyor)**
- **Bugün (k8-arkadaslar):** arkadaşın kartı (ad, avatar, seviye) arkadaşlık kurulduğu anda kopyalanır, sonra güncellenmez. Kullanıcının istediği "aktif olarak değişsin" bu hâliyle çalışmaz.
- **Öneri:** ad (ya da avatar) değişince hesap arkadaşlarına yeni kartı iletir (peer op `card`; K8'deki onarım kuyruğu ile, ulaşamazsa sonra yeniden).
  - 100 arkadaş tek istekte gönderilmez; DO alarmıyla 20'şerli parçalarla.
  - Workers Free'de istek başına alt istek sınırı var (belgeden doğrulanacak). Bu yüzden parçalı.
- Çevrimiçi arkadaşlarda Presence zaten güncel kartı taşıyabilir. Liste açılınca kart da yenilenir.
- Ad değiştiren arkadaşın satırında **14 gün "eski adı: …"** yazar (kimin kim olduğu karışmasın).

**6. ?arkadas= bağlantısı ve arkadaş kodu**
- **Arkadaş kodu ekranı kalkar** (kullanıcı beğenmedi): Ekle'deki "SENİN ARKADAŞ KODUN", Kopyala/Yenile ve kod kutusu yerine ad kutusu.
- **Bağlantı kalır ve davet bağlantısıyla birleşir:** `…/?davet=XXXXXXXX`. Değer hesaba özgü rastgele davet anahtarıdır; hesap kimliği ve ad içermez, yenilenebilir.
  - Açan kişinin hesabı varsa: bugünkü gibi Ekle'ye gelir, istek tek dokunuşla gider.
  - Yeni oyuncuysa: arkadaşlık + referans kaydı (n-2).
- Eski `?arkadas=KOD` bağlantıları geçiş süresince çalışır (kod → hesap dizini durur, yalnız ekranda gösterilmez).

**7. Referans ödülü (sunucu onaylı hak ediş)**
- **Koşul:**
  - davetle gelen **yeni hesap** (bağlantıyla açılan, ilk açılıştan sonra 7 gün içinde bağlanan);
  - **3 online oyun bitirir.** Online oyunun sonu sunucuda (RoomDO) kesin; bot masası istemcide olduğu için sayılmaz.
- **Miktar:** davet eden **+200 KP**, davet edilen **+100 KP**. Kıyas: günlük giriş 100–500, video +100.
- **Tavan:**
  - davet eden başına ayda 10 ödüllü davet, toplam 50;
  - davet edenin hesabı en az 7 günlük ve en az 3 online oyun bitirmiş olmalı;
  - aynı IP'den gelen davetler ayda 2 ile sınırlı (aile/okul aynı ağda olabilir; tamamen engellemiyorum).
- **Teslim (hak ediş):** KP bugün cihazda tutuluyor. Sunucu ödülü hesaba "bekleyen ödül" olarak yazar (`grants: [{id, kp, sebep}]`). İstemci profil eşitlemede alır, bir kez uygular, kimliğiyle onaylar (aynı ödül iki kez uygulanmaz). Ekranda ödül kartı: "Kerem 07'nin daveti tamamlandı · +200 KP".
- **Sahte hesaba karşı:**
  - yeni hesap açmak kolay, ama 3 online oyun ≈ 30–45 dk;
  - aylık tavan;
  - IP sınırı;
  - davet edenin kendi online geçmişi şartı.
  - Kalan risk: KP cihazda tutulduğu için hileci zaten KP'sini elle yazabilir. Bu tasarım ödülün "meşru yoldan" seri basılmasını sınırlar; KP'nin kendisini korumaz.
- **Workers etkisi:**
  - oyun sonunda insan oyuncu başına bir sayaç yazımı (RoomDO → AccountDO);
  - ödül anında iki hesaba birer yazım;
  - Free'de çalışır, Paid gerektirmez.
- **Ekran:**
  - n-1'deki "DAVET ET · İKİNİZ DE KP KAZANIN" bölümü ("Davet Et", "Bağlantıyı Kopyala", aylık sayaç);
  - n-2: davetle gelenin HOŞ GELDİN altındaki şeridi ("Kerem 07 seni davet etti · arkadaş listene eklendi · 3 online oyun bitir").

**8. Faz A (kod değişiklikleri ve boyut; kod yazılmadı)**
- **Nerede:** K8 Arkadaşlar kodu k8-arkadaslar dalında; §61 onun üstüne kurulur. Önerim: K8 Faz A + §61 Faz A birlikte tek yayın. Arkadaş kodu hiç yayınlanmadan adla eklemeye geçilir; oyuncu kodu hiç görmez.
- **Faz A (ad):**
  - **core:** ad anahtarı (sadeleştirme), ad kuralları, süzgeç, dizin al/bırak/sorgula, ayrılmış adlar, 7 gün/30 gün kuralları, çakışma çözümü (eski hesap kazanır), `request {name}`, `card` iletimi, "eski adı" alanı. ~350 satır + ~200 satır test.
  - **Worker:** `name:` kayıtları (yeni sınıf/göç yok), `GET /v1/name/check`, `POST /v1/name`, profil eşitlemede adı al, arkadaşlara kart iletimi (alarm). ~150 satır. Yerel Node sunucusu aynı core işlevleri.
  - **İstemci:** Ekle sekmesi (ad kutusu, sonuç satırları, "Adla istek al" anahtarı), oyun içi ad penceresi (canlı denetim, öneriler), YENİ AD SEÇ penceresi, listede "eski adı". ~400 satır.
- **Faz B (referans):** davet anahtarı ve `?davet=`, oyun sonu sayacı, bekleyen ödül teslimi, tavanlar, n-1 davet bölümü ve n-2 şeridi. ~350 satır + test.
- **Uyum:**
  - **eski istemci + yeni sunucu:** ad eşitlemesi profil üzerinden olduğu için eski istemci adını yine gönderir. Çakışırsa sunucu kartı yeni varsayılanla yazar; eski istemci kendi ekranında eski adı görür, güncelleyince düzelir.
  - **yeni istemci + eski sunucu:** ad uçları 404 → ad denetimi atlanır, bugünkü gibi. Sıra yine önce sunucu.

**9. Kararlar (öneriyle)**
- **A-1** Benzerlik: **Türkçe harf, büyük/küçük harf, boşluk/_ farkı yok sayılır** (öneri) / yalnız büyük/küçük harf.
- **A-2** Çakışan seçilmiş adlar: **eski hesap adı korur, yeni hesap ücretsiz yeniden seçer** (öneri) / ilk bağlanan alır.
- **A-3** Değiştirme: **video bedeli aynen + 7 günde bir + bırakılan ad 30 gün kapalı + listede 14 gün "eski adı"** (öneri) / yalnız video bedeli.
- **A-4** "Adla istek al" kapatma anahtarı: **evet, varsayılan açık** (öneri) / hayır.
- **A-5** Arkadaş kodu ekranı kalkar, **bağlantı `?davet=` olarak kalır** (öneri) / bağlantı da kalksın.
- **A-6** Referans: **davet eden +200, gelen +100 KP; koşul 3 online oyun; ayda 10, toplam 50** (öneri) / farklı miktar/koşul.
- **A-7** Yayın: **K8 Faz A + §61 Faz A birlikte; referans (Faz B) ayrı** (öneri) / K8'i kodla yayınla, ad sonra.

### Kararlar §59 (kullanıcı, 2026-12-07)
- ✅ Ç1: "Evet, 2. öneri olsun" — Çift Eli'nde Öner ilk basışta bugünkü gibi okeyi tutar; tekrar basınca okeyi kullanan dizilişi gösterir.
- ✅ Ç3: "Hayır, gerek yok" — okey uyarısı eklenmez.
- ✅ Yayın yolu: "Arkadaşlar'ı ayır" — K8 Faz A kodu (7e17a11, a57c392, 475f62f, f6508ca, a6cd980, 131a731) yan dala alınır; main'de yalnız yayınlanabilir işler kalır. Hiçbir iş kaybolmaz. Yayın onayı ayrıca sorulur.

### Kararlar §56 (kullanıcı, 2026-12-07)
- ✅ G1: "Evet, eklensin" — index.html'e noindex, nofollow meta etiketi.
- ✅ G2: kullanıcının sözü: "oyun bitince açık kaynak kapatırız, şu an testerlar buradan giriyor, mobil app yaptıktan sonra private yapalım" — depo ŞİMDİ gizlenmez; mobil uygulama çıktıktan sonra gizlenecek. GitHub Pro / Cloudflare'e taşıma şimdilik yok.
- ✅ Test kodu özeti: "Evet, depo gizlenince" — o zamana kadar dokunulmaz.
- ✅ HOŞ GELDİN → KISA ÖĞRETİCİ geçişi: "Evet, düzeltilsin" — yeni pencere eskisi tamamen kapanınca açılır; içerik ve sıra değişmez.
- G3 (giriş kapısı): sorulmadı, karar yok; yapılmaz.

### Kararlar §57 (kullanıcı, 2026-12-07) — RAPOR 2 üzerine
- ✅ Genel akış: "Uygun, ilerlensin" — misafir oyun sürer; "Hesabını Koru" mevcut hesaba kullanıcı adı + parola ekler; hiçbir hesap silinmez.
- ✅ K-1 Parolamı unuttum: "E-posta ile" — kurtarma kodu DEĞİL. (l-3 kurtarma kodu ekranı ve Hesap'taki "Yeni Kurtarma Kodu" düğmesi bu hâliyle geçersiz; e-posta akışı tasarlanacak.)
- ✅ K-2 Ad sayısı: "Ayrı iki ad" — kullanıcı adı gizli, yalnız girişte; oyun adı görünen ad (§61: benzersiz, arkadaş ekleme bununla).
- ✅ K-7: "Ölç, sonra karar verelim" — PBKDF2 CPU süresi önce yerelde ölçülür; sonuç rakamla kullanıcıya sorulur. Güvenlik düşürülmez.
- 📐 İstişare varsayılanları (kullanıcıya bildirildi, itiraz gelirse değişir): K-3 a–z 0–9 _ 3–16; K-4 başka cihazda girişte misafir ilerleme birleşmez (önce sorulur); K-5 180 gün kayan oturum; K-6 tek seferlik taşıma bağlantısı Faz 2'de; K-8 hatırlatma kartı yalnız belirli anlarda, kapatılınca 7 gün yok.
- Açık (ek rapor istenir): e-posta zorunlu mu / ne zaman istenir, doğrulama, gönderim servisi (maliyet, DNS adımları), KVKK asgari gerekleri (aydınlatma metni, saklama, silme), e-postanın sunucuda nasıl tutulacağı, e-postası olmayan/yanlış yazan oyuncu.

### Kararlar §60 (kullanıcı, 2026-12-07)
- ✅ Bulgular 2–8(a): "Evet, düzeltilsin" — yalnız yazı boyu, konum ve kutu değişir; hiçbir özellik kalkmaz/taşınmaz. 8(b) ("en küçük yazı 14 px" genel kuralı) ayrı iş, karar yok.

## 62. 📐 İstişare iş sırası (2026-12-07) — mesajlar ulaşmadığı için buraya da yazıldı
İstişare chatinin 2026-12-07'de gönderdiği 6 atama mesajı görev chatine ulaşmadı (sırada bekliyor). Aynı atamalar aşağıda; kullanıcı sözleri yukarıdaki "Kararlar §56/§57/§59/§60" ve §61'de aynen yazılı.
1. **Arkadaşlar'ı yan dala ayır** (kullanıcı: "Arkadaşlar'ı ayır"). `k8-arkadaslar` dalı bugünkü ucu korur; main, origin/main (f2ec417) üstüne yalnız Arkadaşlar-dışı commit'lerle yeniden kurulur. K8 kod commit'leri (7e17a11, a57c392, 475f62f, f6508ca, a6cd980, 131a731; wrangler.jsonc v4 göçü dahil) main'de olmaz. Çakışma çözülemezse dur. Force-push yok, push yok. Sonra tsc + testler + build; `git diff origin/main..main --stat` ve wrangler.jsonc'nin origin ile aynı olduğu raporlanır.
2. main'de ayrı commit'ler: §59 Ç1 (Öner 2. basış okeyli), §56 G1 (noindex meta), HOŞ GELDİN → KISA ÖĞRETİCİ geçişi, §60 bulgular 2–8(a) (önce/sonra görüntü). Tek rapor; yayın onayını istişare alır.
3. PBKDF2 yerel CPU ölçümü (§57 K-7) → rakam istişareye.
4. Ek rapor §57 e-posta ile kurtarma (kod yok) + §61 raporu (kod yok; K-2 esas).
5. K11 → K10. K9 kodu (735fc54, 59e5762) istişare denetiminde.
Kullanıcıya soru yok; push yok; Cloudflare ayarına dokunma.

**Durum §62 adım 1–3 (görev chati, 2026-12-07):** main origin/main'in 15 commit önünde (bu not dahil), push yok. Görüntüler `docs/ui-cila/main-isler/` ve `docs/ui-cila/yazi-duzeltme/` (812 ve 1280).
- **1. Dal ayrımı:** `k8-arkadaslar` = 4b6c72a (eski main'in ucu, her şey içinde). main'de K8 kodu yok; `wrangler.jsonc` origin ile aynı. `git diff --stat origin/main..main`: 141 dosya, +1061/−52 (çoğu görüntü). K8 Durum metni (131a731) main'de yok, yan dalda.
- **2a. §56 G1 (c0ad5fc):** `index.html`'e `<meta name="robots" content="noindex, nofollow">`. robots.txt yok.
- **2b. HOŞ GELDİN → KISA ÖĞRETİCİ (3b422fe):** "Küt biliyorum" seçilince KISA ÖĞRETİCİ, HOŞ GELDİN'in kapanış animasyonu bitince açılır. Kare kaydında HOŞ GELDİN saydamlığı 1,00 → 0,68 → 0,37 → yok; sonra KISA ÖĞRETİCİ. İki pencere aynı karede görünmüyor. Ayarlar'dan açılan Deneyim aynen.
  - **Aynı kalıp (değiştirilmedi, yalnız bildirim):** YARIM KALAN OYUN penceresinde "Yeni oyun başlat" → `close()` ile aynı anda `showBotSheet()` açılıyor (MenuScene `showResume`). Kısa bir süre iki pencere üst üste görünebilir.
- **2c. §59 Ç1 (2305a76):** Çift Eli'nde açtıktan sonra Öner: 1. basış bugünkü gibi okeyi elde tutar; 2. basış okeyi kullanan dizilişi gösterir (okey önce küt/seriye girer; artarsa en yüksek cezalı tek taşla çift olur); 3. basış başa döner. Durum yazısı "Öneri 1/2 · okey elde · tekrar bas: okeyi kullan" / "Öneri 2/2 · okeyi kullan · tekrar bas: okeyi tut".
  - Okey yoksa ya da okeyli diziliş aynıysa davranış değişmez.
  - Okeysiz dizilecek hiçbir şey yokken okeyli diziliş varsa ilk basış doğrudan onu gösterir (eskiden "dizilim yok" hatası).
  - Çekirdek: `findCiftEliMelds` + 3 test (biri çekirdeğin dizilişi kabul ettiğini doğruluyor). Sunucu değişmedi.
  - Görüntü: `main-isler/{812,1280}-cift-oner-1/2`.
- **2d. §60 düzeltmeleri (55758bb):** yalnız boy/konum/kutu. Önce/sonra karşılaştırmaları `yazi-duzeltme/{812,1280}-NN-…`; sonra tam ekranlar `812-tam-sonra-…`. Zorlayıcı veri tarama ile aynı (16 harflik ad, 1.000.000 KP, seviye 71).
  - 2 / 4 / 6 uzun ad (Menü, Profil, Online Oda): ad önce küçülür (20→15, 30→22, 19→15 px), yine sığmazsa "…". Kalem düğmesine ve KP hapına binmiyor.
  - 3 KP: sayı "+"nın 6 px solunda biter; sığmazsa 1–4 px küçülür (sayı kısaltılmaz). Menü ve Profil.
  - 5 Görevler 7 günlük giriş: satırlar toplam 14 px sıkıştı; "Al" 7. gün kutusunun altına indi, "500" görünüyor.
  - 7 Öğretici "Bu elin kuralı": kartın sağında yer yok (Bot 2 koltuğuna ~19 px), kartın altı da öğretici kutusunun altında kalıyordu. Etiket kartın sol alt köşesinin hemen altında, ok yukarı ("↑").
  - 8a: AT 11→13, fazlalık 11→13 (3 px sağa; açıklama satırına değmesin), sürüm 11→13, AÇTI/AÇMADI 12→14, Kural açık/kapalı 12→14, seviye rozeti 12→14 (100 ve üstü 12), YENİ 12→14, SEN 12→14.
  - Tarama betiği sonra hâlinde: KP/+, ad/kalem, 500/Al ve etiket/"0 puan" çakışmaları yok. Kalan işaretler yalnız "küçük" (8b, karar yok) ve menü alt çubuğu (önceden de vardı, kapsam dışı).
  - 8b yapılmadı.
- **3. PBKDF2 ölçümü (K-7):** PBKDF2-HMAC-SHA256, 32 bayt çıktı, 16 bayt tuz. Makine: Intel i7-7700HQ (2017 dizüstü), Windows. Ortanca (en düşük):

  | iterasyon | Node 24 WebCrypto | yerel workerd 1.20261117 (istek süresi) | Chromium (tarayıcı) |
  |---|---|---|---|
  | 1 | 0,5 ms | 3,8 ms (boş istek) | — |
  | 10.000 | — | 19,9 ms (16,8) | 11,8 ms (9,6) |
  | 100.000 | 133 ms (95) | 185 ms (145) | 166 ms (123) |
  | 600.000 | 925 ms (590) | 1096 ms (983) | — |

  - workerd'de süre Worker içinden ölçülemez (saat istek içinde durur); istek süresi dışarıdan ölçüldü, boş istek ~3–4 ms.
  - Yerel workerd 100.001 ve 600.000'i reddetmedi. Üretimdeki 100.000 sınırı yerelde görünmüyor; Cloudflare'de denenmedi.
  - **Sonuç:** 100.000 iterasyon bu makinede 95–185 ms. Cloudflare sunucuları birkaç kat hızlı olsa bile Free'nin 10 ms CPU sınırının çok üstünde. 10.000 iterasyon bile ~10–17 ms. Free'de güvenli bir PBKDF2 ayarı yok. Paid'de istek başına CPU sınırı yüksek (varsayılan 30 sn), 100.000 rahat sığar.
  - Öneri (K-7, değişmedi): giriş sistemi Faz 1, Paid plana geçişle birlikte yayınlanır; iterasyon düşürülmez.
- **Testler:** core 236/236 (+3), server 8/8, tsc temiz (core, server, worker, client), vite build tamam.
- **Denenmeyen:** gerçek telefon, online masa (Ç1 yalnız istemcide; sunucu değişmedi), Cloudflare üzerinde PBKDF2.
- **Tarayıcı test profili** geri yüklendi (deneyim "okey", ad/KP ilk hâli).

### Kararlar ve yayın (kullanıcı, 2026-12-07) — §62 adım 1–3 üzerine
- ✅ Yayın: "Evet, hepsini yayınla" — istişare `git push origin a7241d8:main` yaptı (f2ec417..a7241d8). Kapsam: §59 + Ç1, §56 G1, HOŞ GELDİN geçişi, §60 düzeltmeleri, K9 ifadeler. Bilinen kusur: ifade tepsisi açıkken sağ koltuk kartını örtüyor ve sağ kenara dayanıyor → düzeltilecek (§52 ilkesi).
- ✅ K-7: "Ücretli plana geçince" — giriş sistemi şimdi kodlanır ve yerelde denenir; Cloudflare Paid plana geçilince yayınlanır. İterasyon düşürülmez. Geçiş zamanını kullanıcı seçer.
- ✅ YARIM KALAN OYUN → "Yeni oyun başlat" geçişi: "Evet, düzeltilsin" — HOŞ GELDİN'deki aynı düzeltme.

### Kararlar ve yayın (kullanıcı, 2026-12-07; istişare iletti)
- 🚀 **Yayın:** "Evet, hepsini yayınla (Recommended)". İstişare a7241d8'i origin/main'e itti (f2ec417..a7241d8): dal ayrımı sonrası main (K8 kodu yok), §59 Ç2 ve Ç1, §56 G1 noindex, HOŞ GELDİN geçişi, K9 hazır ifadeler, §60 düzeltmeleri. Canlı doğrulamayı istişare yapıyor.
- ✅ **Giriş sistemi yayın zamanı** (PBKDF2 rakamlarıyla soruldu): "Ücretli plana geçince (Recommended)". Faz 1 kodlanabilir ve yerelde denenir; yayın Paid plana geçişle. İterasyon düşürülmez. Kodlama, e-posta ek raporu onaylandıktan sonra başlar.
- ✅ **YARIM KALAN OYUN → "Yeni oyun başlat":** "Evet, düzeltilsin (Recommended)". HOŞ GELDİN'deki aynı düzeltme.
- 📐 **Ek iş (istişare, §52 ilkesi):** K9 ifade tepsisi 812'de sağdaki koltuk kartını (Bot 1) örtüyor ve sağ kenara dayanıyordu. Tepsi koltuk kartlarına ve kenara binmeyecek; hiçbir ifade ya da düğme kalkmayacak.

**Durum (görev chati, 2026-12-07):** iki küçük iş main'de, push yok.
- **f4ffc49 YARIM KALAN OYUN:** "Yeni oyun başlat" seçilince BOTLARLA OYNA, YARIM KALAN OYUN tamamen kapanınca açılır. Kare kaydı: 1,00 → 0,83 → 0,48 → 0,05 → yok, sonra BOTLARLA OYNA 0 → 0,60 → 1,00. İki pencere aynı karede yok.
- **b029041 ifade tepsisi:** ifade düğmesinin altından sola doğru, masa keçesinin içinde. Konum x 548–1120, y 86–422 (eskiden 696–1268, 78–414).
  - Sağdaki koltuk kartı, üstteki ve sağdaki atılan taş yığınları ve ekran kenarı açık kalıyor. Alt kenar durum yazısının üstünde.
  - Tepsi açıkken ortadaki deste altında kalıyor. Tepsi geçici; dışına dokununca kapanır.
  - Boyutlar ve 12 ifade aynen. Görüntüler `docs/ui-cila/ifade-tepsi/{812,1280}-ifade-tepsi-once/sonra`.
- §57 e-posta ek raporu (3ed725a) ve §61 raporu (49905b0) bu mesajdan önce yazılmıştı; istişareye ayrıca bildirildi.

### Kararlar §57 e-posta + §61 oyun adı (kullanıcı, 2026-12-07)
- ✅ E-1: "Hesabını Koru'da zorunlu" (misafirden istenmez; 6 haneli kodla doğrulanınca hesap korunur).
- ✅ E-3: "Cloudflare" (Email Sending; Paid planla; panel adımını kullanıcı yapar).
- ✅ E-6: "Yayından önce hukukçuya sor" — kodlama ve yerel deneme sürer; aydınlatma metni taslağı + hukukçu soru listesi hazırlanır; yayın ondan sonra.
- 📐 İstişare varsayılanı (kullanıcıya bildirildi): E-2 6 haneli kod; E-4 bir e-posta en çok 3 hesap; E-5 "kullanıcı adımı unuttum" olsun.
- ✅ A-2: "Eski hesap adı korur" (diğeri bir kez ücretsiz yeni ad seçer; varsayılan adlar sessizce yenilenir; hiçbir hesap silinmez).
- ✅ A-3: "7 günde bir" (bırakılan ad 30 gün kapalı; listede 14 gün "eski adı").
- ✅ A-4: "Evet, düğme olsun" (Adla istek al: Açık/Kapalı; varsayılan açık).
- ✅ A-6: "Uygun" — davet eden +200, gelen +100 KP; 3 online oyun; ayda 10. Ayrı faz.
- ✅ A-7: "Adla ekleme bitince, birlikte" — K8 Faz A + §61 Faz A tek yayın; yayın onayı ayrıca sorulur.
- 📐 İstişare varsayılanı: A-1 Türkçe harf/büyük-küçük/boşluk farkı yok sayılır; A-5 ?davet= bağlantısı kalır.
- Yayın notu: a7241d8 canlıda doğrulandı (version.json a7241d8-mxdke15k; noindex meta sayfada).

**Durum §61 Faz A — RAPOR (görev chati, 2026-12-07; kod k8-arkadaslar dalında, push yok, Cloudflare'e dokunulmadı):**
- **Nerede:** ana kopya hep main'de kalsın diye ayrı çalışma kopyası `../Kut Americano-k8` (git worktree). k8-arkadaslar dalı main'in (e9c6867) üstüne yeniden kuruldu: K8 Faz A commit'leri aynen aktarıldı, çakışmalar yalnız içe aktarma satırlarında. Eski dal ucu `k8-yedek` (4b6c72a) olarak duruyor.
- **Commit'ler (k8-arkadaslar):**
  - eb1c015 core
  - 04ac8ff Worker + yerel sunucu
  - aaa0431 istemci + görüntüler
  - 3ffdd89 Worker düzeltmesi + yerel deneme betiği
- **Testler:**
  - core 266/266 (15'i yeni, `names.test.ts`), sunucu 9/9, dört paketin tip denetimi temiz;
  - yerel `wrangler dev --local` (workerd) üstünde 22/22 uçtan uca denetim (`apps/worker/test-local-61.mjs`).

**Ne yapıldı**
- **Benzersiz oyun adı:**
  - Anahtar: Türkçe harf, büyük/küçük harf, boşluk, _ ve . farkı yok ("Kerem 07" = "kerem07" = "KEREM_07").
  - Ad dizini her anahtar için `name:<anahtar>` adlı küçük bir AccountDO kaydı. Yeni sınıf ya da göç yok; mevcut v1–v4 göçleriyle çalıştı.
  - Kurallar: 3–16 karakter, harf/rakam/boşluk/_, en az 2 harf.
  - Ayrılmış adlar: Oyuncu+sayı, Bot, Küt, Destek, Yönetici, Admin…
  - Temel uygunsuz ad süzgeci var. Kısa kökler yalnız tam sözcükte yakalanır: "Işık", "Kasık", "Seksen" geçer.
- **Geçiş (A-2):**
  - Her hesap ilk profil eşitlemesinde adını dizine yazar.
  - Varsayılan ad çakışırsa sunucu sessizce yeni "Oyuncu NNNNN" verir. Yeni hesapların varsayılanı da artık 5 hane.
  - Seçilmiş ad çakışırsa eski hesap kazanır, sonradan bağlansa da. Diğeri menüde bir kez **YENİ AD SEÇ** görür: 3 boş öneri, "Kendim yazayım", "… olsun"; ücretsiz, video yok.
  - KP, seviye, rozet ve arkadaşlar değişmez. Hiçbir hesap silinmez.
- **Ad değiştirme (A-3):**
  - Yazarken canlı denetim (500 ms): "uygun ✓" ya da "alınmış ✗ (ya da çok benzeri) · şunlar boş:" ve 3 öneri düğmesi. Kural ihlalinde nedeni yazar.
  - Ad 7 günde bir değişir; bırakılan ad 30 gün yalnız eski sahibine açık. Video bedeli aynen. Test oyuncusu 7 gün kuralından muaf.
  - Yazılışı aynı anahtara düşen değişiklik ("kerem 07" → "Kerem 07") serbest.
- **Adla ekleme:**
  - Ekle sekmesinde "OYUN ADIYLA EKLE" kutusu ve İstek Gönder. Sonuç kutunun altında yazar:
    - "✓ İstek gitti: Kerem 07 (Sv 12)"
    - "Bu adla oyuncu yok · adı tam yaz…"
    - "Bu oyuncu adla istek almıyor · davet bağlantısı iste"
  - Sınırlar: hesap başına saatte 30 deneme; IP başına saatte 60 (bellekte sayılır, depoya yazmaz); günde 20 istek; "en az bir oyun bitir" kuralı aynen.
  - Engel sızmaz: engellenen kişiye istek "gitti" görünür.
- **"Adla istek al" (A-4):** Ekle'nin altındaki üç anahtardan biri (Çevrimiçi görün · Adla istek al · Çağrı al); varsayılan açık.
- **Ad değişince arkadaş kartları:**
  - Ad değişince yeni kart arkadaşlara ve bekleyen isteklere gider. İletim DO alarmıyla 20'şerli parçalar hâlinde.
  - Arkadaş satırında 14 gün "· eski adı: …" yazar. Yalnız yazılışı değiştiyse yazmaz.
- **Davet bağlantısı (A-5):**
  - Ekle'deki arkadaş kodu ekranı kalktı. Yerine "DAVET BAĞLANTIN" bölümü: Davet Et, Bağlantıyı Kopyala, Yenile.
  - Bağlantı `?davet=KOD`. Değer K8'deki hesaba özgü rastgele koddur; ad ve kimlik içermez, Yenile ile değişir. Ekranda kod hiç görünmez. Eski `?arkadas=` de çalışır.
  - Bağlantıyı açan "DAVET BAĞLANTISIYLA GELDİN · Vazgeç / İstek Gönder" görür. Bu yol "Adla istek al" kapalıyken de çalışır.
  - Referans ödülü (Faz B) yok.
- **Ayarlar:** "Arkadaş gizliliği → Arkadaşlar'da" kısayolu (dokunma alanı 320×86). Basınca Arkadaşlar → Ekle açılır. Hesabı Sil ile sürüm yazısının arasında; hiçbir şey yer değiştirmedi.

**Taslaktan farkı (bilerek):** ad değiştirme penceresi oyun içi değil, bugünkü HTML penceresi. Telefon klavyesi ancak HTML kutusuyla açılıyor; canlı denetim ve öneri düğmeleri bu pencerenin içinde. 812×375'te sığar (üst 57, alt 318 px). Öneriler tek satırda.

**Free alt istek sınırı (belgeden):**
- Workers Free'de çağrı başına 50 alt istek, Paid'de 10.000 ("Subrequests per invocation | 50 | 10,000", developers.cloudflare.com/workers/platform/limits).
- DO'dan DO'ya çağrının bu sayıya girip girmediği belgede açık yazmıyor; DO limitleri sayfası "Workers limits also apply" diyor. Bu yüzden sayılıyormuş gibi tasarlandı:
  - kart iletimi alarm başına en çok 20 çağrı;
  - canlı denetim en çok 1+8 dizin okuması;
  - hesap silmede en çok 40 hesaba haber + kod + ad bırakma.
- Alarm her nesnede tek; her setAlarm bir satır yazımı sayılır. Free'de alarm çağrıları günlük 100.000 istek kotasına girer.

**Yazma sayısı (kod üzerinden sayım; SQLite satır yazımı):**
- Canlı denetim ve IP sayacı: 0.
- Adla istek: hesaba +1 (deneme sayacı); gerisi K8 ile aynı.
- Ad değiştirme: ≈5 (yeni dizin kaydı, hesap, eski kaydı bırakma, hesap, alarm) + arkadaş başına 1 + 20'lik parça başına 2. 100 arkadaşlı oyuncu ≈ 115.
- İlk eşitlemede hesap başına bir kez ≈2.
- Free günlük satır yazımı 100.000.

**Uyum:**
- **Eski istemci + yeni sunucu:**
  - Ad profil yolundan yazılır. Kurallara uyuyor ve boşsa sunucu kabul eder; uymuyorsa kayıtlı ad kalır ve arkadaşlar onu görür.
  - Eski istemci kendi ekranında yazdığı adı görür. YENİ AD SEÇ bayrağını bilmez; güncelleyince görür.
- **Yeni istemci + eski sunucu:**
  - `/v1/name` 404 verirse ad bugünkü gibi yalnız cihazda değişir.
  - Arkadaşlar zaten yalnız bu dalla birlikte yayınlanacak.
- **Kartsız / social alanı olmayan eski hesap:** profil yazımı ve liste bozulmuyor (denendi).

**Denenenler:**
- Yerel Node sunucusu + tarayıcı (worktree istemcisi 5174, sunucu 2568), 812×375 ve 1280×720:
  - adla istek (gitti / yok / adla kapalı);
  - davet bağlantısıyla istek;
  - gerçek ad değiştirme: karşı tarafın bekleyen isteğinde yeni ad göründü;
  - 7 gün;
  - YENİ AD SEÇ: yeni hesapla eski hesabın seçtiği ad, sonra öneriyi seçme; bayrak kalktı, sunucudaki ad güncellendi;
  - Ayarlar kısayolu → Ekle.
- `wrangler dev --local` (workerd): 22 denetim. Arada gerçek bir hata yakalandı: DO stub'ında `name` nesnenin adı olduğu için `stub.name()` RPC'si çalışmıyordu (tip denetimi görmedi). Yöntemin adı `gameName` oldu (3ffdd89).

**Denenmeyenler:**
- Gerçek Cloudflare'de çalıştırma (deploy yok).
- workerd üzerinde /presence WebSocket'i (Node sunucusunda çalıştı).
- Gerçek telefon dokunuşu (hit testi ve dokunma alanları sayısal denendi).
- Gerçek bir eski istemci sürümüyle karşılıklı deneme (eski istemci API'yle taklit edildi).

**Bilinen sınırlar:**
- Ulaşılamayan arkadaşa kart iletimi yeniden denenmez: o kişi eski adı, ad yeniden değişene ya da arkadaşı çevrimiçi görünene kadar görür (çevrimiçiyken güncel kart zaten gelir).
- 40'tan çok arkadaşı olan hesap silinince fazlasının listesinde çevrimdışı satır kalır; elle çıkarılabilir.
- Uygunsuz ad süzgeci temel bir liste.

**Görüntüler (k8-arkadaslar dalında, `docs/ui-cila/oyun-adi-faz-a/{812,1280}-…`):**
- f-0 liste ve "eski adı";
- f-1 Ekle, f-1b gitti, f-1c yok, f-1d adla kapalı;
- f-2 davet bağlantısıyla gelen, f-2b gitti;
- f-3 ad alınmış, f-3b uygun (görünüm boyutunda; HTML pencere dahil);
- f-4 YENİ AD SEÇ;
- f-5 Ayarlar kısayolu.

**Yayın onayı:** K8 Faz A + §61 Faz A birlikte (A-7). Onay istişarede.

**Durum §57 Giriş Faz 1 — RAPOR (görev chati, 2026-12-07; kod `giris` dalında, main'e girmedi, push yok, Cloudflare'e dokunulmadı):**
- **Nerede:** ayrı çalışma kopyası `../Kut Americano-giris` (git worktree). `giris` dalı k8-arkadaslar'ın (3ffdd89) üstünde: giriş, K8 + §61'in hesap/silme yollarına dokunduğu için onların üstüne kuruldu. Paid plana geçişe kadar main'e girmez (K-7).
- **Commit'ler (giris):**
  - 8862579 core (`auth.ts`, 15 yeni test)
  - 6719a30 Worker + yerel sunucu (`/v1/auth/*`, dizinler, sahte posta kutusu, `apps/worker/test-local-giris.mjs`)
  - ab3b8c1 istemci (ekranlar, hesap durumu, Ayarlar)
  - 8b971e6 hukukçu belgesi (`docs/hukuk/giris-aydinlatma-ve-sorular.md`)
  - a6bc3cc görüntüler (`docs/ui-cila/giris-faz1/`)
- **Testler:**
  - core 281/281, sunucu 10/10 (yeni HTTP giriş testi), dört paketin tip denetimi temiz;
  - yerel `wrangler dev --local` (workerd) üstünde 35/35 uçtan uca denetim. Parola karması (PBKDF2 100k) workerd'de istek başına ≈0,5–1,1 sn (bu makinede).
  - Sır (`AUTH_PEPPER`) yoksa giriş uçları 503 verir; §61 denetimi 22/22 aynen geçer.
  - wrangler günlüğünde e-posta, parola ya da kod yok.

**Ne yapıldı**
- **Hesabını Koru (E-1, E-2, K-2, K-3):**
  - Misafirden hiçbir şey istenmez. Korumak isteyen kullanıcı adı (a–z, 0–9, _; 3–16), e-posta ve parola (en az 8) yazar.
  - Yazarken kullanıcı adı denetimi, e-posta yazım ipucu ("gmial.com → gmail.com?").
  - 6 haneli kod e-postaya gider: 15 dk geçerli, 5 yanlışta geçersiz, kalan hak yazılır. Doğrulanınca hesap korunur; ilerleme ve oyun adı aynen kalır.
  - Kullanıcı adı oyun adından ayrıdır ve kimseye görünmez.
- **Giriş Yap:**
  - Yanlış kullanıcı adı ve yanlış parola aynı yanıtı alır. 5 yanlışta kilit: 15 dk → 1 sa → 24 sa. Olmayan ad için sahte kilit yalnız bellekte tutulur.
  - Cihazda misafir ilerleme varsa (oynamış ya da başlangıç KP'sinden fazlası) önce "EMİN MİSİN?" sorulur; birleştirilmez (K-4).
  - Girişte bulut profili iner, oyun yeniden başlar.
  - Ayarlar'da ve HOŞ GELDİN'de "Hesabım var · Giriş yap" var.
- **Parolamı unuttum:** kod hesabın e-postasına gider ("varsa gönderdik", hesap olup olmadığı belli edilmez). Yeni parolayla bütün oturumlar kapanır, bu cihaz girer.
- **Kullanıcı adımı unuttum (E-5):** e-postaya bağlı kullanıcı adları o adrese gider.
- **Hesap ekranı:**
  - Kullanıcı adı, maskeli e-posta, kaç cihazda açık olduğu.
  - Parolayı Değiştir (öbür cihazlar kapanır), E-postayı Değiştir (yeni adrese kod; eski adrese "değişti" bildirimi), Bu Cihazdan Çık, Bütün Cihazlardan Çık, Hesabı Sil.
  - Korunmuş hesap yalnız parolayla silinir; ad yazma onayı aynen önce gelir.
- **Oturumlar (K-5):**
  - 180 gün kayan süre, en çok 10 oturum; sunucuda yalnız karması tutulur.
  - Bugünkü misafir anahtarı "İlk cihaz" oturumu sayılır.
  - Oturum kapanınca o cihaz yeni misafir açmaz; "OTURUM KAPANDI · Giriş Yap / Misafir olarak baştan başla" görür.
  - Çıkış, parola ya da sıfırlamada anlık bağlantılar 4002 ile kapanır. Kapanmış oturum yeniden bağlanırken reddedilir ve istemci oturumu hemen yoklar.
- **Sınırlar:**
  - aynı adrese 60 sn;
  - hesap başına saatte 3, günde 10 e-posta;
  - IP başına saatte 10 gönderim, dakikada 10 giriş;
  - bir e-posta en çok 3 hesapta (E-4).
- **E-posta:** Worker'da `env.EMAIL.send(...)` (Cloudflare Email Sending). Yerelde `DEV_MAIL=1` ile sahte posta kutusu (`GET /v1/dev/outbox`). Node sunucusu hep sahte kutuyu kullanır.

**Paid plana geçişte yapılacaklar (kullanıcı/istişare; ben yapmadım):**
1. `wrangler secret put AUTH_PEPPER`: uzun rastgele değer, bir daha değişmez. Değişirse bütün parolalar ve e-posta dizini geçersiz olur.
2. `wrangler.jsonc`'ye `send_email` bağı (`EMAIL`) ve `MAIL_FROM` (ör. hesap@kuralokey.com); Email Sending'de alan adı onayı.
3. Hukukçu onayı (E-6) ve aydınlatma metnindeki yer tutucular.
4. `giris` dalını main'e almak; yayın onayı.

**Uyum:**
- **Eski istemci + yeni sunucu:**
  - Korunmamış hesaplar bugünkü gibi çalışır.
  - Korunmuş hesabı eski istemci silemez (403 "Hesabı silmek için parolanı yaz."); güncelleyince parola sorulur.
  - Oturumu kapanan eski istemci 401 alınca yeni misafir açar; korunmuş hesap sunucuda durur, giriş yapılınca geri gelir.
- **Yeni istemci + eski sunucu:** `/v1/auth/me` yoksa hesap düğmeleri hiç görünmez; Ayarlar bugünkü düzende kalır.
- **Göç yok:** `auth` alanı hesap kaydına isteğe bağlı eklendi.

**Taslaktan farkı (bilerek):** giriş ekranları oyun içi (Phaser) pencere değil, HTML sayfa. Telefon klavyesi, parola yöneticisi ve e-postadan gelen kodun otomatik doldurulması (`one-time-code`) ancak gerçek HTML kutusuyla çalışıyor. Görünüm oyun pencereleriyle aynı: altın başlık, kırmızı ✕, yeşil-mavi panel. Hepsi 812×375'te kaydırmadan sığar; düğmeler ≥44 px.

**Denenenler (yerel Node sunucusu 2568 + worktree istemcisi 5174, tarayıcı):**
- 812×375: Hesabını Koru (yazım ipucu, yanlış kod → kalan hak, doğru kod), Ayarlar satırı, Hesap ekranı;
- çık onayı → yeni misafir; yeni misafir sorulmadan girer; ilerlemeli misafirde EMİN MİSİN;
- yanlış parola, doğru giriş: Deniz Usta 1.100 KP ve aynı hesap kimliği geri geldi;
- Parolayı Değiştir: eşleşmeme uyarısı; değişince eski parola reddedildi;
- E-postayı Değiştir: kod, doğrulama, eski adrese bildirim;
- Kullanıcı adımı unuttum: e-postada ad var;
- Parolamı unuttum: yanlış kod, doğru kod → giriş;
- başka "cihazdan" Bütün Cihazlardan Çık → OTURUM KAPANDI;
- parolayla silme: yanlış parola hiçbir şey silmedi; doğru parola sildi, kullanıcı adı yeniden alınabilir oldu;
- aydınlatma taslağı.
- 1280×720: Ayarlar, korundu, Hesap, HOŞ GELDİN girişi, Giriş Yap.

**Denenmeyenler:**
- Gerçek Cloudflare ve gerçek e-posta gönderimi (Email Sending beta; Paid'de).
- Gerçek telefon: klavye, parola yöneticisi, kod otomatik doldurma.
- Görünür sekmede anlık bağlantı üstünden canlı "oturum kapandı". Tarayıcı paneli gizliydi; oyun gizli sekmede bağlanmıyor. Bağlantı reddinde çağrılan yoklama işlevi doğrudan çalıştırıldı ve ekran çıktı.
- Hukukçu incelemesi.

**Bilinen sınırlar:**
- Hesabın saatlik 3 e-posta hakkı dolduysa "Parolamı unuttum" yine "varsa gönderdik" der (hesap varlığını sızdırmamak için). Kullanıcı bir saat bekler. Denemede böyle oldu: aynı hesaba saatte 3 kod gitmişti.
- Sıfırlama kodunda kalan hak sayısı yazılmıyor (yalnız "kod yanlış ya da süresi dolmuş").
- Sahte kilit ve IP sayaçları bellekte: Worker'da nesne uyuyunca sıfırlanır.

**Hukukçu belgesi (`docs/hukuk/giris-aydinlatma-ve-sorular.md`, giris dalında):**
- Oyun içi kısa sürüm; KVKK md. 10 bentlerine göre tam metin.
- 13 soru:
  - Cloudflare ile yurt dışı aktarım (md. 9, 2024 değişikliği), VERBİS;
  - hukuki sebep: sözleşme mi, açık rıza mı;
  - reşit olmayanlar, veri sorumlusunun kim olacağı;
  - işlemsel e-posta ve İYS, saklama süreleri, IP logları;
  - çerez ve localStorage, silme süresi, ihlal bildirimi;
  - reklam ve satın alma gelince ne değişeceği.
- Yer tutucular: veri sorumlusu adı, adres, başvuru e-postası, sürüm tarihi.
- Hukuki kesinlik iddiası yok; oyundaki metin "TASLAK" yazar.

**Görüntüler (giris dalında, `docs/ui-cila/giris-faz1/{812,1280}-g-…`):**
- g-1 Ayarlar, g-2 Hesabını Koru, g-3 doğrula, g-4 korundu, g-5 Hesap, g-6 çık onayı;
- g-7 HOŞ GELDİN girişi, g-8 Giriş Yap, g-9 misafir ilerleme onayı;
- g-10 parola değiştir, g-11 parola yenile, g-12 kullanıcı adımı unuttum;
- g-13 oturum kapandı, g-14 parolayla silme, g-15 aydınlatma taslağı.

**Sıradaki (§62 sırası):** K11 → K10, sonra §61 Faz B (referans ödülü).

## Yayın notu: fe3c1b5 ve b8ec43c (2026-12-07)

**fe3c1b5 (istişare yayınladı; kullanıcıya soru "Bu iki düzeltmeyi yayınlayayım mı?", cevap aynen: "Evet, yayınla").**
- **İçerik (a7241d8..fe3c1b5):**
  - f4ffc49 YARIM KALAN OYUN → Botlarla Oyna: yeni pencere, eskisi tamamen kapanınca açılır.
  - b029041 K9 ifade tepsisi koltuk kartına ve ekran kenarına binmez.
  - Belge: 3ed725a (§57 ek rapor), 49905b0 (§61 raporu), fe3c1b5 (ISTISARE).
- **Doğrulama:** canlı doğrulamayı istişare yapıyor; sonucu burada yazılı değil.

**b8ec43c (istişare yayınladı; kullanıcıya soru "Arkadaşlar'ı (oyun adıyla ekleme dahil) yayınlayayım mı?", cevap aynen: "Evet, yayınla").**
- **Nasıl:** istişare, çalışma kopyalarına dokunmadan birleştirme commit'i kurdu: main (7aac657) + k8-arkadaslar (3ffdd89), çakışmasız. origin/main: fe3c1b5..b8ec43c.
- **Denetim (görev chati):** `git diff 3ffdd89 b8ec43c` yalnız `docs/ISTISARE.md`; kod ağacı k8-arkadaslar ile aynı. fe3c1b5'e göre 80 dosya, +4045/−38.
- **İçerik:**
  - K8 Faz A: be11864, 59970ac, f14e09d, 1bb82a3, 795fff2, 6d7d421.
  - §61 Faz A: eb1c015, 04ac8ff, aaa0431, 3ffdd89.
  - Belge: e9c6867, 7aac657.
- **Yayın sırasında gereken (istişare yapıyor):** site sürümü, Worker deploy ve v4 göçü (PresenceDO), canlıda Arkadaşlar denemesi.
- **Görev chati yerelde:** main origin/main üstüne getirildi. §57 raporu (önceden 7aac657 üstündeydi) yeniden dizildi; itilmedi. `giris` dalı yeni main'in üstüne taşındı.
- **Doğrulanan (istişare, canlı):** site b8ec43c; Worker 18:53Z'de deploy edildi. Canlıda Arkadaşlar sekmesi açıldı; adla arama sunucudan "Bu adla oyuncu yok" döndü.
- **Doğrulanmayan (canlıda):** iki hesaplı deneme (istek, kabul, çağrı, ad değiştirme sonrası kart).
- **Sonradan:** hukukçu belgesi `docs/hukuk/giris-aydinlatma-ve-sorular.md` main'e de alındı, kullanıcı ana klasörden açabilsin diye (yalnız belge; giriş kodu `giris` dalında).

### Karar K11 ıstaka (kullanıcı, 2026-12-07 — kayda geç geçirildi)
- ✅ İstişare, K11 tasarım paketini ("Durum §54 Dalga 3 — K11", görüntüler docs/ui-cila/istaka-kozmetik/) öneri değerleriyle kullanıcıya gösterdi; cevabı, aynen: "Uygun, kodlansın (Recommended)". Yani paketteki öneriler geçerli: 9 ıstaka listesi ve fiyatları (Altın Varak rozetle), "nerede görünür" listesi, "Herkes görür" etiketi ve paketteki diğer öneriler. Paketten sapma gerekiyorsa önce istişareye yazılır. Aynı turda K9 için "Evet, kodlansın", bot ifadeleri için "Seyrek göndersin", K10 için "Evet, Arkadaşlar'dan sonra" cevapları verildi.

**Durum K11 Istaka — RAPOR (görev chati, 2026-12-07; kod `k11-istaka` dalında, main'e girmedi, push yok, Cloudflare'e dokunulmadı):**
- **Nerede:** ayrı çalışma kopyası `../Kut Americano-k11`. `k11-istaka` dalı main'in (bu rapor commit'i) üstünde.
- **Commit'ler (k11-istaka, main'in üstündeki 3 commit; kimlikler istişare mesajında):**
  - "K11 core"
  - "K11 istemci"
  - görüntüler (`docs/ui-cila/istaka-k11/`)
- **Testler:**
  - core 270/270 (4'ü yeni, `cosmetics.test.ts`), sunucu 9/9, dört paketin tip denetimi temiz.
  - Uçtan uca: hem yerel Node sunucusunda hem `wrangler dev --local` (workerd) üstünde aynı WebSocket betiği çalıştı. Akış: oda kurulur (kart: Sedef Kakma + Gül çerçeve), botlarla başlar, `state`'te kart aynen döner. Botlar katalogdan ıstaka aldı.

**Ne yapıldı (paket önerileriyle, kullanıcı "Uygun, kodlansın"):**
- **Core:**
  - `cosmetics.ts`: `RACK_IDS` (9) ve `FRAME_IDS` (9); `PlayerCard`'a seçimli `rack` / `frame`.
  - `cleanCard` yalnız katalogdaki kimliği tutar, bilinmeyen değer düşer. Eski kartta alan hiç yazılmaz.
  - Bot koltuğu oyun başında katalogdan rastgele ıstaka alır, koltuğa sabit. Altın Varak (rozet ödülü) botlarda yok.
  - Sunucu ve Worker kodu değişmedi; yeni mesaj yok.
- **Bulunan ve düzeltilen hata:** maç bulma oda kurarken oyuncu kartını düşürüyordu (yalnız ad, avatar ve renk gidiyordu). Bu yüzden maçla gelen insan oyuncu masada "Tür: Bilgisayar" görünüyordu. Kart artık odaya gidiyor; ıstaka da bu yoldan.
- **İstemci:**
  - 9 görünüm tek çiziciyle ve her boyda aynı: Ceviz (ücretsiz), Meşe 800, Kiraz 1.000, Kahvehane 1.200, Abanoz 1.600, Çini Kakma 2.000, Sedef Kakma 2.500, Dövme Bakır 2.800, Altın Varak (Şampiyon II rozetiyle).
  - Profilde `rackTheme`; eski kayıtlara Ceviz kendiliğinden eklenir.
- **Mağaza:**
  - 5. alt sekme "Istaka" (5 × 150); ilk 7 gün "YENİ" rozeti.
  - Kartlarda "Herkes görür" etiketi; önizleme iki raflı ıstaka üstünde 8 taş.
  - Satın alma, onay ve Kullan bugünkü akış. Kilitli Altın Varak "Şampiyon · Gümüş · 10 oyunu birinci bitir" der.
- **Nerede görünür (paketteki liste):**
  - kendi masan;
  - "Istakayı gör" (alt yazı "· ıstaka: Abanoz");
  - el sonu satırındaki küçük ıstaka;
  - oyuncu kartında "ISTAKA · [ıstaka] · ad" satırı (kart 70 uzadı, diğer satırlar yerinde);
  - rakip koltuk kartında arka taşların oturduğu şerit;
  - izleyici ekranı.
  - Devrilme sekansı ve lobi yok (paketteki gibi).
- **Çerçeve (B5):** artık kartla herkese gidiyor. Oyuncu kartında ve el sonu satırında herkesin çerçevesi çiziliyor.
- **Botlar:** online'da sunucu verir; yerel bot masasında da botlar rastgele ıstaka alır, öğreticide hep Ceviz. Botun kartı istatistik göstermez ("Tür: Bilgisayar" aynen).

**Paketten küçük sapmalar (bildirim):**
- Koltuk şeridi dikey kartta 60×12, yatay kartta 40×12 (paket 60×14). Yatay kartta ad ve puan yazısına, dikeyde AÇMADI rozetine değmesin diye.
- Yerel bot masasındaki botlar da ıstaka alıyor (paket yalnız online'ı yazıyordu); mağazanın vitrini aynı.

**Uyum:**
- **Eski istemci + yeni sunucu:**
  - Eski kart alan taşımaz, o oyuncu herkese Ceviz / Sade görünür.
  - Eski istemci yeni alanları yok sayar.
  - Tek görünür fark: eski istemcide bot kartı "Bot · Seviye 1" ve sıfır istatistik gösterir (botun kartı artık ıstakayı taşıyor). Güncelleyince düzelir.
- **Yeni istemci + eski sunucu:** eski `cleanCard` alanları siler. Herkes Ceviz / Sade görür; kendi masan yine kendi seçimin. Sıra: önce Worker (göç ve `wrangler.jsonc` değişikliği yok), sonra istemci.
- **Kayıtlı oda:** kart oda kaydında zaten vardı; alanlar seçimli.

**Workers Free:** yeni istek ya da yazım yok. Kart başına ≈40 bayt.

**Denenenler (yerel; worktree istemcisi 5174, sunucu 2568; 812×375 ve 1280×720):**
- mağaza 3 sayfa;
- Abanoz satın alma (KP düştü, takıldı, kart `rack-abanoz` taşıdı);
- kilitli Altın Varak;
- botlu masa (kendi Abanoz, botlar Ceviz / Meşe / Çini Kakma şeritleri);
- bot ve çerçeveli oyuncu kartı;
- "Istakayı gör": oyun ortasında doğrudan açılarak denendi; çizim el sonundakiyle aynı.

**Denenmeyenler:**
- İzleyici ekranının görüntüsü (test oyuncusu şifresi gerekir); kod yolu derleniyor.
- Tarayıcıda iki insanla maç bulma: core testi kartın odaya gittiğini gösteriyor.
- Gerçek telefon; canlı.

**Bilinen sınırlar:**
- Çerçeve rakip koltuk kartında görünmüyor: koltuk avatarı ayrı çiziliyor, paket de istemiyordu.
- Çerçeve lobi koltuk listesinde ve maç bulundu ekranında yok; lobi kartı taşımıyor.
- Sahiplik cihazda (§22): değiştirilmiş istemci almadığı ıstakayı gösterebilir; oyun avantajı yok.

**Görüntüler (k11-istaka dalında, `docs/ui-cila/istaka-k11/{812,1280}-k11-…`):**
- 1 mağaza, 2 sayfa 2, 2b satın alma onayı, 2c sayfa 3 (Altın Varak);
- 3 masa, 4 Istakayı gör;
- 5 oyuncu kartı (çerçeveli oyuncu), 5-bot;
- 6 dokuz görünüm.

**Sıradaki:** K10 (kullanıcı: "Evet, Arkadaşlar'dan sonra").

**Durum K10 Test Oyuncuları — RAPOR (görev chati, 2026-12-07; kod `k10-test-oyunculari` dalında, main'e girmedi, push yok, Cloudflare'e dokunulmadı):**
- **Nerede:** ayrı çalışma kopyası `../Kut Americano-k10`. `k10-test-oyunculari` dalı main'in (bu rapor commit'i) üstünde.
- **Commit'ler (k10-test-oyunculari, main'in üstündeki 4 commit; kimlikler istişare mesajında):**
  - "K10 sunucu" (çekirdek, Worker, Node)
  - "K10 sunucu: sahip kendi listesinde görünmez"
  - "K10 istemci"
  - görüntüler (`docs/ui-cila/test-oyunculari-k10/`)
- **Uygulanan kararlar:** paketteki 6 sorunun hepsinde öneri uygulandı (kayıtta yalnız "Evet, Arkadaşlar'dan sonra" cevabı var; öneri dışı bir cevap varsa dalda değiştirilir):
  1. Sahip yetkisi yalnız `OWNER_IDS` gizli değişkeni; ayrıca şifre yok. TEST ARAÇLARI'nın kendi şifresi zaten var.
  2. Yer: TEST ARAÇLARI'nda 7. sekme.
  3. Haber: açılışta kart ve sekmede rozet. Uygulama dışı bildirim yok.
  4. Sütunlar: ad, eski ad, kısa kimlik, katıldı, son görülme, oyun.
  5. Yetki kaldırma düğmesi yok.
  6. Eski test oyuncuları uygulamayı açınca kendiliğinden eklenir.
- **Sunucu:**
  - `GET /v1/owner/testers[?seen=1]` → `{ testers, newSince, now }`. Worker'da kimlik `OWNER_IDS`'te değilse hesap nesnesine hiç gidilmez (403); hesap nesnesi jetonu ve `OWNER_IDS`'i yeniden denetler.
  - Listede tam kimlik yok, yalnız kısa kimlik (Ayarlar'daki `K-XXXX` biçimi). Jeton, kod ve şifre de yok.
  - Dizin `MatchmakerDO('global')` deposunda `tester:<id>`. Yeni sınıf, göç ve `wrangler.jsonc` değişikliği yok.
  - Yazma anları:
    - test kodu kabulü (katıldı);
    - ad değişimi (§61 ad uç noktası dahil) hemen;
    - profil yazımında en çok saatte bir (son görülme, oyun).
  - Hesabını silen test oyuncusu dizinden düşer.
  - Node geliştirme sunucusunda aynı uç nokta var (`OWNER_IDS` ortam değişkeni, bellekte dizin).
- **İstemci:**
  - **Açılış:** yalnız test oyuncusu hesabında bir kez sorulur. 403 alan hesap bir gün sormaz.
  - **Haber kartı:** yeni varsa günde bir kez bugünkü uyarı kartı, örnek: "Yeni test oyuncusu: Ayşe, Mehmet K · toplam 6". Günlük ödül gibi açılış pencereleri kapanınca çıkar.
  - **Sekme:** yalnız sunucu sahip dediyse "Test Oyuncuları · N", rozette "+yeni". Sekme açılınca bakış kaydedilir; YENİ etiketleri o pencerede görünür, sonraki açılışta kalkar.
  - **Liste:** satır 80 yüksek, sayfa başına 5. Eski test oyuncusunda tarih altında "ilk görülme". Son görülme: şimdi / dk / sa / dün / gün.
- **Paketten küçük sapmalar (bildirim):**
  - **Sahip kendi listesinde yok.** Sahip de test oyuncusu olduğu için kendi listesine düşüyordu.
  - **Sekme boyu:** 7 sekme pencereye sığsın diye sekmeler 232×74, adım 84 (812'de ≈44 CSS px; bugün 92). Bugünkü 6 sekme yerinde.
  - **403 hatırlama:** paket "bir daha sormaz" diyordu; burada bir gün sormaz. `OWNER_IDS` sonradan girilirse sahip kilitli kalmasın diye.
  - **"Bu hafta +N":** yalnız katılma anı bilinenleri sayar (eski test oyuncuları hariç).
- **Testler:**
  - core 272/272 (+6), sunucu 10/10 (+1, uçtan uca HTTP), tip denetimi 4/4.
  - **Worker yerelde (`wrangler dev --local`, `--var OWNER_IDS`, geçici sahte test kodu; commit'lenmedi):**
    - giriş yoksa 401;
    - sahip olmayan test oyuncusu 403;
    - sahip ama yanlış anahtar 401;
    - boş liste;
    - kod kabulünden sonra liste: test kodu girmeyen hesap listede yok;
    - tam kimlik sızmıyor;
    - ad değişimi "eski adı" ile göründü;
    - `seen=1` sonrası yeni 0;
    - hesap silinince listeden düştü.
- **Uyum:**
  - **Eski istemci + yeni sunucu:** hiçbir şey değişmez. Test oyuncularının profil yazımları dizini yine doldurur.
  - **Yeni istemci + eski sunucu:** uç nokta yok (404). Yalnız test oyuncusu hesabında, her menü açılışında bir istek daha gider; sekme ve kart çıkmaz.
  - **Sıra:** önce Worker, sonra site.
- **Yayında gereken (kullanıcı / istişare; görev chati yapmaz):**
  - Sahibin tam hesap kimliğini `OWNER_IDS` gizli değişkenine girmek (Cloudflare paneli ya da `wrangler secret put OWNER_IDS`).
  - Tam kimlik, tarayıcı depolamasındaki `kut-account` kaydının `id` alanıdır; jetonun noktadan önceki kısmı. Jetonun tamamı girilmemeli: içinde gizli anahtar var. Geçersiz değer sessizce yok sayılır.
  - Sahip hesabı test oyuncusu olmalı (TEST ARAÇLARI ancak öyle açılır).
- **Workers Free:**
  - Sahip açılışında 1 istek; sekme açılınca 1 istek ve 1 yazma.
  - Test oyuncusu başına saatte en çok 1 RPC ve 2 satır yazma (dizin + hesap kaydı).
- **Denenenler (yerel Node sunucusu, worktree istemcisi 5174; 812 ve 1280):**
  - örnek 6 test oyuncusu (sahte kodla);
  - haber kartı;
  - aynı gün ikinci açılışta kartın çıkmaması;
  - rozet "+2" ve bakınca sönmesi;
  - liste ve sayfa 2.
- **Denenmeyenler:**
  - Gerçek test koduyla akış (kod depoda yok; sahte kodla denendi).
  - Tarayıcıda 403 yolu (sunucu testinde var).
  - Masadan açılan TEST ARAÇLARI'nda 7 sekme (aynı kod).
  - Telefon; canlı.
- **Görüntüler (k10-test-oyunculari dalında, `docs/ui-cila/test-oyunculari-k10/{812,1280}-k10-…`):** 0 rozet, 1 haber, 2 liste, 3 sayfa 2.

**Sıradaki:** §61 Faz B (referans ödülü).

## Yayın notu: a1b018e — K11 ıstaka (2026-12-07)

**a1b018e (istişare yayınladı; kullanıcıya soru "Istaka kozmetiklerini yayınlayayım mı?", cevap aynen: "Evet, yayınla").**
- **Nasıl:** origin/main b8ec43c..a1b018e. k11-istaka dalının ucu, main 4522570'in doğrusal devamı; birleştirme commit'i yok.
- **İçerik:**
  - Belge (main'de vardı): 22898c5, 586512b, a4a88a5 (Karar K11), 4522570 (K11 raporu).
  - K11 kodu: 93c265f core, 3db23a2 istemci.
  - Görüntüler: a1b018e.
- **Denetim:** K11 raporu istişarece kabul edildi. Şerit 60×12 / 40×12 ve yerel bot ıstakası sapmaları uygun bulundu.
- **Doğrulama:** canlı doğrulamayı istişare yapıyor; sonucu burada yazılı değil.
- **Görev chati yerelde:**
  - main a1b018e üstüne getirildi. K10 raporu (önceden 4522570 üstündeydi) yeniden dizildi; itilmedi.
  - `giris` ve `k10-test-oyunculari` dalları yeni main'in üstüne taşındı.

**Sıradaki:** K10 (kod hazır, rapor yukarıda; istişare denetiminde) → §61 Faz B.

## Yayın notu: 100506f — K10 Test Oyuncuları (2026-12-07)

**100506f (istişare yayınladı; kullanıcıya soru "Test oyuncuları listesini yayınlayayım mı?", cevap aynen: "Evet, yayınla").**
- **Nasıl:** birleştirme commit'i: main b4f019e + k10-test-oyunculari ucu 8b28c6d, çakışmasız. origin/main a1b018e..100506f.
- **Denetim:** istişare birleşik ağacı geçici kopyada denedi: typecheck 4/4, core 276/276, sunucu 10/10, build tamam. Görev chati: 8b28c6d ile 100506f arasında kod farkı yok, yalnız `docs/`.
- **İçerik:**
  - f1abdac sunucu;
  - ca7d009 sahip listede yok;
  - 484de65 istemci;
  - 8b28c6d görüntüler.
- **Yayında gereken:** sahibin tam hesap kimliği `OWNER_IDS` gizli değişkenine girilmeden sekme ve kart kimseye çıkmaz (bkz. K10 raporu).
- **Doğrulama:** canlı doğrulamayı istişare yapıyor. İstişare canlıda tarayıcı kaydında bir kez "404" gördü; görev chati araştırıyor (aşağıda).
- **Görev chati yerelde:**
  - main 100506f'ye ileri sarıldı.
  - `giris` dalı yeni main'in üstüne taşındı. K10 ile çakışmalar çözüldü: hesap kaydı alanları, Worker / Node uçları, silmede dizin temizliği, menü importları.
  - Birleşik dal: core 291/291, sunucu 11/11, tip denetimi 4/4.

**Durum K10 ek işler — RAPOR (görev chati, 2026-12-07):**
- **Haber kartı logoya biniyordu (§52; kod `haber-konum` dalında, main'e girmedi):**
  - Bir commit (adı "K10 haber kartı logoya binmez"; kimlik istişare mesajında).
  - Uyarı bileşenine isteğe bağlı `y` eklendi (üst yerleşimde merkez y).
  - "Yeni test oyuncusu" kartı y=542'de: ONLINE OYNA alt yazısı (460–480) ile alt çubuk (üst kenarı 600) arasındaki boş bant, iki yan kartın arasında.
  - Ölçüm (1280): kart 319–961 × 511–573. Logo, yan kartlar ve alt çubukla kesişme yok. En uzun metin iki satıra kırılsa da (≈496–588, genişlik ≤780) yan kartlara değmez.
  - Diğer uyarılar bugünkü yerinde.
  - Önce / sonra: `docs/ui-cila/test-oyunculari-k10/{812,1280}-k10-4-haber-once`, `…-5-haber-sonra`.
- **Canlıdaki "404" (yalnız inceleme, kod yok):**
  - **Açılıştaki istekler denetlendi (giriş bilgisi gönderilmeden):**
    - site sayfası, `version.json`, CSS ve JS paketi, yazı tipi dosyaları (30) hepsi 200;
    - API kökü 200;
    - `/v1/owner/testers` 401 (yeni Worker yayında; sahip olmayan test oyuncusuna 403, sahibe 200 döner, 404 değil).
  - **Bulunan tek 404:** `https://thorehan.github.io/favicon.ico`.
    - `index.html`'de simge bağlantısı (`<link rel="icon">`) yok; tarayıcı bu yüzden alan adı kökünden kendiliğinden ister.
    - Kök, GitHub Pages'te bizim klasörümüzün dışında; dosya yok. Oyunu etkilemez.
  - **Diğer olasılık:** site Worker'dan önce yayındaysa o arada test oyuncusu hesabında `/v1/owner/testers` bir kez 404 almış olabilir (eski Worker). Bugün yinelenmiyor.
  - **Öneri (küçük iş, onay gelirse):** `index.html`'e uygulama simgesiyle `<link rel="icon">`; ya da istek hiç gitmesin diye `href="data:,"`.

## 63. 🔧 Bazı taşlar oyun sırasında siyaha dönüyor (kullanıcı notu, 2026-12-08)
Kullanıcının sözü: "bazı taşlar oyun sırasında siyaha dönüyor hatası mevcut, sadece tek bir tester'da meydana geldi."
- Bilinen: yalnız bir test oyuncusunda görüldü. Cihaz, tarayıcı, sürüm, hangi taşlar/ne zaman (ıstaka mı, yerdeki per mi, atılan taş mı), tema bilinmiyor.
- İstişare notu (tahmin, doğrulanmadı): doku (texture) kaybı/WebGL bağlam kaybı, cihaz belleği, ya da belirli bir taş temasının dokusunun üretilememesi olabilir. K11 ıstaka dokuları (textures.ts) 2026-12-07'de değişti; hatanın bundan önce mi sonra mı görüldüğü bilinmiyor.
- İstenen: görev chati olası sebepleri koddan incelesin (bağlam kaybında dokuların yeniden üretimi var mı, doku boyutu/sayısı sınırı), yeniden üretmeyi denesin; kullanıcıya soru sormadan rapor versin. İstişare, testerdan öğrenilebilecek bilgileri (cihaz, tarayıcı, ekran görüntüsü) kullanıcıdan ister.

### Durum §63 — İNCELEME RAPORU (görev chati, 2026-12-08; kod değişmedi)
Sınama yerel Chromium'da yapıldı: masaüstü ve Android öykünmesi (Pixel 8 UA, Phaser'ın mobil çizim yolu `MobilePipeline` devrede). Taş dokuları ve masa kodu okundu.
- **Bağlam kaybı:** WebGL bağlamı `WEBGL_lose_context` ile düşürülüp geri getirildi; o sırada 3 taş seçiliydi (parıltılı). Masaüstünde de mobil yolda da siyah taş çıkmadı.
  - Phaser 3.90 bağlam geri gelince bütün dokuları yeniden yüklüyor; bizim tuvalde ürettiğimiz taş, ıstaka ve tema dokuları da buna dahil. Parıltı ara katmanlarını da yeniden kuruyor.
  - Geri gelişten sonra yapılan yeni seçimler de doğru çizildi.
- **Bağlam kayıpken sahne kurulması:** masa sahnesi yeniden kuruldu (`createTextures` kayıp sırasında çalıştı). Geri gelişte görüntü doğru.
- **Kullanılan dokunun silinmesi:** zorla denendi; sonuç siyah taş değil, çizim hatası ve donma. Normal akışta bu olmuyor: sahneler tek tek çalışıyor, `createTextures` yalnız sahne kurulurken ve tema imzası değişince dokuyu yeniliyor.
- **Doku bütçesi:**
  - 173 doku, yaklaşık 27 MB. En büyükleri masa ve menü zemini (1920×1080) ile ıstaka (1386×297). Bunlara 40 yazı nesnesi ekleniyor; çizim tuvali sabit 1920×1080.
  - En zayıf cihazların doku sınırı (4096) bile en büyük dokumuzun üstünde.
  - Düşük bellekte bağlam kaybı olabilir, ama yukarıdaki sınamaya göre oyun bundan kurtuluyor.
- **K11 ıstaka değişikliği:** ıstaka dokuları boyut başına önbelleğe alınıyor ve tema imzasına `rackTheme` eklendi; taş dokularına dokunmuyor. Taş siyahlığıyla bir bağı görülmedi.
- **Uçan taşın gölgesi:** `TileLayer.flyArc` taşın siyaha boyanmış bir kopyasını gölge olarak çiziyor (en çok %22 görünürlük).
  - Gölge her yolda siliniyor: uçuş bitince, durdurulunca, taş yok olunca. Arta kalma yolu bulunmadı.
  - Arta kalsa bile soluk bir gölge olur, siyah taş değil.

**En güçlü aday: taş parıltısı (`preFX.addGlow`).** Doğrulanmadı; cihaz gerekiyor.
- Parıltı şu taşlarda var: seçili (sarı), işlek (yeşil), önerilen (mavi). Masadaki 3 rozette de kullanılıyor (TableScene ~4688, 4704, 4814).
- Phaser forumunda bilinen bir bildirim var: bazı Android cihazlarda `addGlow` uygulanan nesne düz renkli bir dikdörtgene dönüyor. Masaüstünde ve iOS'ta sorun yok, hata iletisi yok, çözümü yok: https://phaser.discourse.group/t/fx-not-working-on-android/15055
- Bizdeki ayar ağır: kalite 0.12 ve uzaklık 10–20. Bu, piksel başına yaklaşık 530–1060 doku okuması yapan bir mediump gölgelendirici demek; ayrıca 6 ayrı gölgelendirici çeşidi var.
- Bu ayar bazı mobil GPU'larda siyah ya da düz renk sonuç verebilir. O zaman "bazı taşlar", o an seçili, önerilen ya da işlek olan taşlar olur.
- Masaüstünde yeniden üretilemedi.

**Testerdan istenebilecek bilgiler** (sebebi ayırt eder):
- (a) Siyah olan taş seçili mi, Öner'e basınca mı oluyor, işlek taş mı? Seçim kalkınca düzeliyor mu?
- (b) Cihaz modeli, Android ya da iOS sürümü, tarayıcı ve sürümü.
- (c) Ekran görüntüsü.
- (d) Siyahlık kalıcı mı, yoksa sekme ya da uygulama değiştirip dönünce mi başlıyor? İkincisi bağlam kaybına işaret eder.

**Düzeltme önerileri** (onay bekler, hiçbiri yapılmadı):
- **D1 (önerim):** parıltıyı GPU efektinden çıkarmak.
  - Parıltı tuvalde bir kez çizilen bir doku olur, taşın arkasına konur; `preFX` hiç kullanılmaz.
  - Görünüm aynıya yakın kalır, her cihazda güvenli ve daha ucuz olur.
  - Küçük bir iş: `TileLayer` setGlow/disableGlow, `textures.ts`'te 3 parıltı dokusu, masadaki 3 preFX de aynı yolla.
- **D2 (tanı, geçici):** test araçlarında ya da adreste (`?fx=0`) preFX'i kapatan bir düğme. Tester bununla düzelirse sebep kanıtlanmış olur.
- **D3 (tanı):** bağlam kaybı ve geri gelişini sayan küçük bir kayıt, test araçlarında görünür. Cihazda ne olduğunu öğrenmeye yarar.
- **Gerekmiyor:** `autoMobilePipeline` kapatma ya da `maxTextures` ayarı; sınamada etkileri görülmedi.

## 64. ✅ Oyun sahibi etiketi + sahiplikte hile olmaması (kullanıcı, 2026-12-08)
Kullanıcının sözü: "Tester'lar gibi Benim profilimde oyun sahibi olduğuma dair tag olsun başka insanlar da bu şekilde yapabilir mi, buradan hile yapılamaması lazım". (Aynı mesajda: OWNER_IDS girildi, `kut-sahip-degil` silinince Test Oyuncuları sekmesi göründü; adını Profil'den "Thorehan" yapacak.)
- S1 (karar): sahibin profilinde, TEST rozeti gibi bir sahip etiketi olur.
- S2 (karar): hile yapılamamalı → etiket yalnız sunucunun OWNER_IDS denetiminden gelir; istemcinin kendi beyanına hiçbir yerde güvenilmez. Başkalarına görünen yerlerde (oyuncu kartı vb.) etiket sunucunun kart alanından gelir; istemci kart içine kendisi yazamaz.
- 📐 İstişare çerçevesi (tasarım paketi istenir, önce görüntü): etiket metni önerisi "YAPIMCI" (seçenek: "SAHİP", "KURUCU"); nerede görünür (menü profil kutusu, Profil, masadaki oyuncu kartı, arkadaş listesi?) — her yer için 812/1280; TEST rozetiyle yan yana duruşu (üst üste binme yok, §52); sahip hesabı yoksa/OWNER_IDS boşsa hiçbir şey görünmez; eski istemci/sunucu uyumu.
- 📐 Güvenlik raporu istenir: (a) bugün başka biri sahip gibi görünebilir ya da sahip listesine erişebilir mi (yerel depolama oynanarak, sahte istekle, eski istemciyle) — beklenen cevap hayır, kanıtıyla; (b) TEST rozeti ve test araçları istemci tarafında taklit edilebilir mi, başkalarına nasıl görünür; (c) uygunsuz ad süzgecinin kaçırdığı adlar (kullanıcının kendi eski adı süzgeçten geçmiş) — süzgeci güçlendirme önerisi; (d) "Thorehan" ve yapımcı adına benzer adların (taklit) ayrılmış adlara eklenmesi önerisi.
- 📐 Küçük iş önerisi (kullanıcıya soruldu, cevap bekleniyor): TEST ARAÇLARI açılırken `kut-sahip-degil` ret kaydı yok sayılıp bir kez daha sorulsun.

### Durum §64 — TASARIM PAKETİ + GÜVENLİK RAPORU (görev chati, 2026-12-08; kod yok)
Görüntüler: `docs/ui-cila/sahip-etiketi-64/`. Her biri 1280 ve 812 boyutunda; `yakin-*` dosyaları büyütülmüş kesitler.
Görüntüler canlı uygulamanın üstüne geçici çizimle alındı. Depoya kod girmedi; geliştirme profili eski hâline döndürüldü.

**1) Tasarım: iki parça, tek dil**
- **Mühür:** avatarın sol üstünde altın daire, içinde koyu kahve taç. Sağ alttaki seviye yıldızıyla çaprazlama durur, üst üste binmez.
  - Her yerde aynı biçimde görünür, ad uzunluğundan bağımsızdır.
  - Taç, yıldızdan farklı bir biçim; seviye ile karışmaz.
- **Hap:** altın hap, içinde taç + metin. Yalnız yer olan ekranlarda kullanılır.
  - Rengi TEST morundan ayrışır: sahip = altın, test = mor.
- Dokununca kısa bilgi: "Küt'ün yapımcısı". TEST hapındaki bilgiyle aynı davranış.
- **Yerleşim:**
  - **Menü profil kutusu** (`k64-1-menu-muhur`): yalnız mühür (r 10).
    - Kutu 292 px; ad + TEST rozetinden sonra ~54 px kalıyor, hap (~90 px) sığmıyor.
    - Ad ve TEST yerinde kalır; hiçbir şey kaldırılmaz.
  - **Profil** (`k64-2-profil-yapimci / -sahip / -kurucu`, önce: `k64-2-profil-once`): mühür (r 15) ve adın altında iki hap yan yana, TEST solda, sahip sağda.
    - Hap satırı ortalanır; genişlikler YAPIMCI 90, SAHİP 78, KURUCU 92 px.
    - Hap satırı y 364 → 368'e iner. Seviye, XP çubuğu ve "Sonraki seviye" satırları 14 px aşağı kayar; alttaki bilgi kutusuna kadar yer var.
    - Bu kaydırma gerekiyor, çünkü kalem düğmesi y 357'de bitiyor; kaydırma olmazsa sahip hapı 3 px altına girer.
    - Uygulamada aradaki boşluk en az 4 px olmalı. Görüntüde 1 px; hap satırı y 372'ye, alt blok +18'e alınacak.
  - **Masadaki oyuncu kartı** (`k64-3-masa-ust`, `k64-3-masa-yan`): yalnız mühür (r 8).
    - Üst kartta ad ile ıstaka simgesi arasında hap için yer yok; yan kart da dar.
    - Başkalarının sahibi gördüğü asıl yer burası.
  - **Görüntüsü alınmayan yerler** (sunucu ve ikinci hesap gerekiyor), yazılı öneri:
    - Bekleme odasındaki koltuk kartı: mühür + adın yanında küçük hap (h 18, 11 px), yer varsa.
    - Arkadaş listesi satırı: mühür + adın sağında hap.
    - Maç sonu sıralaması: mühür.
- **Metin önerim: YAPIMCI.** Oyuncu için anlamı en açık olan bu; "SAHİP" mülkiyet gibi soğuk, "KURUCU" ise bekleme odasında kurucunun koltuğunda zaten görünen "KURUCU" etiketiyle (LobbyScene.ts:732) birebir çakışır. Sahip kendi odasını kurunca aynı kartta iki "KURUCU" olur.
- **OWNER_IDS boşsa ya da hesap listede değilse:** hiçbir şey çizilmez, yer de ayrılmaz.
- **Eski istemci:** yeni alanı tanımaz, etiket görünmez, başka bir şey bozulmaz. **Eski sunucu:** alanı göndermez, etiket görünmez.

**2) Güvenlik raporu**
Kanıt: yerel sunucuya karşı yoklama betiği (bellekte, gerçek kod ya da şifre yok) ve ad süzgeci denemesi.

**(a) Sahip listesine erişim ve sahip gibi görünme**
- **Sahip listesi (`/v1/owner/testers`) bugün güvenli.**
  - Girişsiz istek 401 döndü, başka hesap 403.
  - Sahibin kimliğiyle uydurma gizli anahtar 401 döndü; sahibin kimliği ile başka hesabın anahtarı da 401.
  - Adres oyunları (sorgu parametresi, `/../`) 403 döndü. Büyük harfli yol (`/V1/OWNER/TESTERS`) API'ye hiç girmiyor, sunucunun "ok" yazısını döndürüyor (veri yok).
  - Yetki sunucuda iki kez denetleniyor: OWNER_IDS (Worker'da, DO'ya gitmeden) ve hesabın gizli anahtarı. Yerel depolamadaki `kut-sahip-degil` yalnız istemcinin sormasını durdurur, yetki vermez.
  - Eski istemcinin sahip ekranı yok; uç nokta aynı denetimden geçiyor.
- **Bugün başka biri "sahip gibi" görünemez, çünkü sahip etiketi henüz yok. Ama aynı kapı ad ve kart için açık:**
  - Oyun odasında (`create`/`join`) ad ve oyuncu kartı istemciden geliyor. Sunucu yalnız biçimi temizliyor (`room.ts` cleanName / cleanCard).
  - Yoklamada odaya "Thorehan" ve "admin" adıyla girildi; ayrılmış ad ve uygunsuz ad süzgeci odada hiç uygulanmıyor.
  - Kart seviye 999, 999 rozet, 99.999 oyun ve galibiyetle diğer oyuncuya ulaştı.
  - Karta eklenen `owner`, `tester`, `title` alanları ise sunucuda düştü: cleanCard bilinmeyen alanı atıyor.
  - Arkadaş listesindeki kart da istemcinin yazdığı karttan geliyor (cleanPublicCard). Ad, kayıtlı adla eziliyor (regCard); seviye ve sayılar istemcinin beyanı.
- **Sonuç ve tasarım kuralı:** sahip etiketi istemcinin gönderdiği karta hiçbir zaman konmamalı.
  - Odada: istemci hesabını zaten `tester` mesajıyla (hesap anahtarı) doğrulatıyor. Sunucu aynı adımda hesabı OWNER_IDS'e karşı denetler ve koltuğa `owner: true` yazar; doğrulanmadıkça bayrak yok.
  - Aynı adımda koltuk adı hesabın kayıtlı adıyla ezilmeli (öneri R1). Böylece odada "Thorehan" ya da "admin" taklidi biter.
  - Arkadaş listesinde: etiketi sunucu, kartı okurken OWNER_IDS'ten ekler; depoya yazılmaz, istemci değeri yok sayılır.
  - Kendi ekranında: owner yanıtı (`/v1/owner/testers` 200) ya da hesap yanıtında sunucunun eklediği bir alan.
- **Ek bulgu, kartın sayıları:** seviye, rozet ve oyun sayıları istemcinin beyanı; bugün sahte seviye gösterilebiliyor. Bu §64'ün konusu değil, ayrı bir iş olarak not edildi (sunucu sayaçları gerekir).

**(b) TEST rozeti ve test araçları istemcide taklit edilebilir mi?**
- **Kendi ekranında evet.** TEST rozeti, ücretsiz ad değiştirme fiyatı, ceza muafiyeti ve bir kerelik 100.000 KP hediyesi yerel profildeki `tester` işaretine bakıyor.
  - Bu inceleme sırasında kanıtlandı: geliştirme tarayıcısında işaret elle açılınca rozet çıktı ve 100.000 KP yazıldı. Sonra geri alındı.
  - KP ekonomisi bugün genel olarak istemcide tutuluyor; bu da onun bir parçası.
- **Başkalarına görünmez.** TEST rozeti başka oyunculara hiçbir yerde çizilmiyor. Odadaki test yetkisi (30 el sınırı) sunucuda hesap kaydından denetleniyor: yoklamada sahte anahtarla `tester` mesajı yetki vermedi.
- **Sunucunun kendi denetimleri:**
  - Ad değişimindeki 7 gün sınırı sunucuda; sahte tester bunu aşamıyor.
  - İzleme gibi test araçları şifre + hesap kaydı ister.
- **Öneri R2:** yerel `tester` işareti, açılışta sunucunun hesap yanıtına göre düzeltilsin (`op: 'tester'` zaten var). 100.000 KP hediyesi de sunucu doğrulamasından sonra verilsin. Küçük iş.

**(c) Uygunsuz ad süzgeci (`nametext.ts`)**
- **Bugün geçenler** (denendi):
  - Rakam ikamesi: S1kerim, 0rospu, Or0spu, Sh1t.
  - Harf tekrarı: Siiktir, Yarrrak, Fuuck.
  - Kısaltma ya da eksik harf: Amq, Mq, Orspu, Pezo.
  - Bitişik yazım: Götveren, Piçkurusu.
  - Listede olmayan kökler: kaltak, sürtük, taşak, siker, sikici, sikko, anan(ı), gerizekalı.
  - Harflere bölme: "A m k" geçiyor; "F u c k" yakalanıyor.
- **Öneri R3:**
  - (1) Karşılaştırma anahtarına ikame eşlemesi: 0→o, 1→i, 3→e, 4→a, 5→s, 7→t, 8→b, @→a, $→s, q→k, w→v, x→ks.
  - (2) Ardışık aynı harfi teke indirerek ikinci bir anahtar ("siiktir" → "siktir"); iki anahtar da denetlenir.
  - (3) Tek harflik parçalar birleştirilerek bir kez daha denetlenir ("A m k" → "amk").
  - (4) Kısa kökler (am, sik, göt, piç, oç) tam sözcük yerine sözcük başında da aranır, ama bir izin listesiyle: "Sikke", "Amasya", "Gotik", "Piçir" gibi gerçek sözcükler korunur.
  - (5) Kök listesine eklenecekler: kaltak, sürtük, taşak/tassak, siker, sikici, sikko, anan, bacı(nı), dalyarak, götveren, piçkurusu, amq, mq, sg, orspu, pezo, gerizekalı; yabancılar fck, fuk, sht, cunt, dick, whore, slut.
  - (6) Süzgeç zaten sunucu ve istemcide ortak; değişiklik ikisine birden gider. Yeni süzgeç eski kayıtlı adları kendiliğinden değiştirmez.
    - Kayıtlı ad dizini bir kez taranıp yakalanan adlara bir kez ücretsiz "YENİ AD SEÇ" gösterilebilir. `nameLost` akışı bunun için hazır.
  - (7) Testler: her yeni kural için yakalanan / geçen çift örnekler (yanlış pozitif sınaması).

**(d) Ayrılmış adlar: "Thorehan" ve taklitleri**
- **Bugün açık.** "Thorehan", "Th0rehan", "Thorehann", "Thor ehan", "Yapımcı", "Kurucu", "Sahip" hepsi alınabiliyor.
- **Öneri R4:**
  - Ayrılmış adlara `thorehan`, `yapimci`, `kurucu`, `sahip`, `kutyapimci`, `kutsahip` ve bunlarla başlayan adlar eklenir.
  - Taklit denetimi R3'teki ikame ve tekrar sadeleştirmesinden sonraki anahtarla yapılır (Th0rehan, Thorehann, Thor_ehan yakalanır).
  - **Sahibin kendisi engellenmez:** ayrılmış ad denetimine "isteyen hesap OWNER_IDS'te mi" bilgisi verilir. Sahip hesabı bu adları alabilir, başkası alamaz. Denetim sunucuda (`setName`); istemci yalnız ön uyarı gösterir.
  - Sahip adını bugün alırsa ad dizininde onun olur; ayrılmış listeye sonradan eklemek onu etkilemez.
- **Sıra önerisi:** kullanıcı adını Profil'den "Thorehan" yapsın. Bugün kimse almamışsa olur; ad dizini ilk alanı korur.

**3) TEST ARAÇLARI ret kaydı** (onay bekliyor, yapılmadı): ret kaydını yok sayıp bir kez daha sorma önerisine katılıyorum. Kayıt yalnız soru sıklığını düşürmek için; yetki sunucuda, güvenliğe etkisi yok.

**İş sırası önerisi** (hepsi onay bekler):
- R1 + sahip bayrağı (oda koltuğu ve arkadaş kartı sunucudan).
- Mühür ve hap çizimi.
- R4 ayrılmış adlar.
- R3 süzgeç.
- R2 yerel tester işaretinin sunucuyla düzeltilmesi.

### Kararlar §64 + §63 (kullanıcı, 2026-12-08)
- ✅ Etiket metni: "YAPIMCI" — tasarım paketteki gibi (taç mührü + Profil'de altın hap).
- ✅ Güvenlik düzeltmeleri: "Hepsi, sırayla" — R1 (odada ad ve sahip bayrağını sunucu yazar) → mühür/hap çizimi → R4 (ayrılmış/taklit adlar; sahip engellenmez) → R3 (ad süzgeci) → R2 (yerel test işareti sunucu yanıtıyla düzeltilir; KP hediyesi doğrulamadan sonra). Her biri ayrı raporla.
- ✅ Ret kaydı: "Evet" — TEST ARAÇLARI açılırken `kut-sahip-degil` yok sayılıp bir kez daha sorulur.
- ✅ §63 taş parıltısı (D1): "Önce testera sorayım" — D1 ŞİMDİ YAPILMAZ; kullanıcı testerdan cihaz/ekran görüntüsü alacak.
- Açık (karar yok): ek bulgu — kart sayıları (seviye, rozet, oyun) ve KP istemci beyanı; ayrı iş.

### Kararlar ve yayın §64 (kullanıcı, 2026-12-08)
- ✅ Yayın: "Evet, yayınla" — istişare `git push origin 8a7fe25:main` yaptı (100506f..8a7fe25; sahip-guvenlik ucu). Kapsam: haber kartı yeri, ret kaydı, R1–R4, R2, yapımcı mührü/hapı, KURUCU ev ikonu.
- ✅ Eski kayıtlı uygunsuz adlar: "Önce say" — kuru sayım yapılır (hiçbir ad değişmez; sayaç ve liste yalnız yapımcıya görünür); bir hafta sonra sonuç kullanıcıya sunulur. nameLost uygulaması ayrı karar.

## Yayın notu: 8a7fe25 — §64 yapımcı etiketi ve güvenlik (2026-12-08)

**8a7fe25 (istişare yayınladı; kullanıcıya soru yayın, cevap aynen: "Evet, yayınla").**
- **Nasıl:** ileri sarma, birleştirme commit'i yok. origin/main 100506f..8a7fe25 (`sahip-guvenlik` ucu). Görev chati yerel main'i 8a7fe25'e ileri sardı.
- **İçerik (sırayla):**
  - 8b3ea32 haber kartı yeri (§52 / K10);
  - 1e9da8a ret kaydı (TEST ARAÇLARI bir kez daha sorar);
  - 2244a79 R1: odada ad ve yapımcı işaretini sunucu yazar;
  - c2d2314 mühür ve YAPIMCI hapı;
  - 180d3b0 R4 ayrılmış adlar;
  - bfbcd33 R3 süzgeç;
  - de887d6, 8fc931f, 080e130 R2 test oyuncusu işareti;
  - a432c53 anahtar sızmaz testleri + yerel workerd betiği;
  - 8a7fe25 KURUCU ev ikonu, mühür halka dışında;
  - görüntüler `docs/ui-cila/sahip-guvenlik/`.
- **Yayın öncesi denetim (görev chati):**
  - core 282/282, sunucu 11/11, tip denetimi 4/4.
  - Yerel `wrangler dev --local` (sahte `OWNER_IDS`) 27/27: `apps/worker/test-local-64.mjs`.
- **Yayında gereken:** Worker de güncellenmeli. Eski Worker `tester` alanını göndermez; yeni istemci o zaman eski davranışa döner. Yapımcı işareti için `OWNER_IDS` (K10'dan beri tanımlı) yeterli; yeni gizli değişken yok.
- **Uyum:**
  - Yeni alanlar isteğe bağlı.
  - Eski istemci yeni sunucuda: anahtarsız adı süzülür, mühür görmez.
  - Mevcut kayıtlı adlara dokunulmadı; kuru sayım ayrı dalda.
- **Doğrulama:** canlı doğrulamayı istişare yapıyor.
- **Görev chati yerelde:** `giris` dalı 8a7fe25'in üstüne taşındı.
  - Çakışmalar çözüldü:
    - core hesap 'get'/'tester' yanıtı (oturum dokunuşu + `tester` + kayıtlı ad);
    - sunucu testleri (iki describe birlikte);
    - istemci `account.ts` (yapımcı/test işaretleri + giriş durumu) ve MenuScene importları.
  - Ek: girişte (`adoptLogin`) yapımcı/test işaretleri girilen hesaba göre ayarlanır; cihazdan çıkınca (`forgetDevice`) sıfırlanır.
  - Birleşik dal: core 297/297, sunucu 12/12, tip denetimi 4/4.

## 65. ✅ Yapımcı test oyuncularını elle kaldırabilsin (kullanıcı, 2026-12-08)
Kullanıcının sözü: "Küt testerları yapımcı tafaından manuel olarak elle kaldırabilme özelliği getir". Bağlam: Test Oyuncuları listesinde uygunsuz adlı bir satır var; kullanıcı bunun kendi eski bir hesabı olduğunu düşünüyor ("bu benim galiba"); yapımcı hesabı listede görünmüyor ve yapımcı etiketi doğru çalışıyor. Bu, K10'daki "yetki kaldırma düğmesi yok" kararının yerine geçer.
- T1 (karar): yapımcı, Test Oyuncuları sekmesinden bir test oyuncusunu elle kaldırabilir.
- 📐 İstişare çerçevesi (tasarım + plan raporu, önce görüntü; kod yok):
  - Yetki yalnız sunucuda (OWNER_IDS + oturum); istemci beyanına güvenilmez; §64'teki yoklamaların aynısı yeni uç için de yapılır.
  - "Kaldır" ne yapar: hesabın test yetkisi kalkar ve listeden düşer; HESAP SİLİNMEZ (KP, XP, rozet, ad kalır). Verilmiş 100.000 KP geri alınmaz (istişare varsayılanı; KP cihazda).
  - Aynı test kodu ortak olduğu için kaldırılan hesap kodu yeniden girip geri gelebilir → hesaba "kaldırıldı" işareti; kod yeniden girilince reddedilir. Yapımcı geri alabilir mi (kaldırılanlar listesi / "geri ver")? Öneriyle.
  - Yanlış dokunuşa karşı onay adımı; satırda "…" ya da "Kaldır" düğmesinin yeri (812'de dokunma alanı, satır düzeni bozulmadan); kaldırılan oyuncunun cihazında ne görünür (TEST rozeti ve araçlar sessizce gider — §64 R2 yolu).
  - Uzun süredir görülmeyen/terk edilmiş hesaplar (sunucuda duran ama cihazı olmayan) da kaldırılabilmeli.
  - Uyum, Free maliyeti, testler.
- Not: uygunsuz adın değiştirilmesi ayrı konu (§64 kuru sayım / nameLost); "kaldır" adı değiştirmez, yalnız listeden ve yetkiden düşürür.

### Kararlar §65 + yayın (kullanıcı, 2026-12-08)
- ✅ Geri verme: "Evet, 'Kaldırılanlar' + Geri ver".
- ✅ Kaldırılanın cihazı: "Sessizce gitsin" (teşekkür bildirimi yok).
- ✅ Kod yeniden girilince: "Açık ret metni".
- 📐 Düğme yeri: satırda doğrudan "Kaldır" + onay (istişare varsayılanı; tasarım paketindeki öneri).
- ✅ Ad sayımı yayını: "Evet, şimdi yayınla" — istişare `git push origin b8dff33:main` yaptı (8a7fe25..b8dff33; ad-sayimi ucu). Bir hafta sonra (≈2026-12-15) liste kullanıcıya sunulur; nameLost ayrı karar.

## Yayın notu: b8dff33 — §64 ad kuru sayımı + R4 ek (2026-12-08)

**b8dff33 (istişare yayınladı; kullanıcının cevabı aynen: "Evet, şimdi yayınla").**
- **Nasıl:** ileri sarma, birleştirme commit'i yok. origin/main 8a7fe25..b8dff33 (`ad-sayimi` ucu). Görev chati yerel main'deki yalnız-belge commit'lerini (§65 notu, §65 kararları) b8dff33'ün üstüne aldı.
- **İçerik (sırayla):**
  - d4f2b5b kuru sayım (sunucu): süzgece takılan eski kayıtlı adlar yalnız sayılır, hiçbir ad değişmez. Hazır "Oyuncu N" adları sayılmaz. Kayıt yalnız durum değişince yazılır.
  - 85d8adb R4 ek: "Küt Sahibi" / "Oyunun Sahibi" de yapımcı taklidi sayılır.
  - e4c188d istemci: TEST ARAÇLARI yapımcı sekmesinde "Ad sayımı" görünümü (kısa kimlik + ad).
  - 6ec9da1 görüntü düzeltmesi; görüntüler `docs/ui-cila/ad-sayimi-64/`.
  - b8dff33 yerel workerd denemesi (`sayim-hazirla` / `sayim`).
- **Yayın öncesi denetim (görev chati):**
  - core 285/285, sunucu 12/12, tip denetimi 4/4.
  - Yerel workerd 6/6.
- **Yayında gereken:** Worker de güncellenmeli. Eski Worker `nameAudit` alanını göndermez; yeni istemci o zaman "Ad sayımı · 0" gösterir. Yeni gizli değişken yok.
- **Maliyet:** sayım yalnız durum değişince yazar (bir hesabın adı süzgece ilk takıldığında ya da kurtulduğunda); sürekli yazım yok. Liste yapımcı sekmesi açılınca okunur.
- **Uyum:**
  - Yeni alanlar isteğe bağlı.
  - Eski istemci yeni sunucuda değişiklik görmez.
- **Doğrulama:** canlı doğrulamayı istişare yapıyor. Bir hafta sonra (≈2026-12-15) liste kullanıcıya sunulur; nameLost ayrı karar.
- **Görev chati yerelde:** `giris` ve `tester-kaldir` dalları yeni main'in üstüne taşındı. b40922b ("Şu anki adın") `tester-kaldir` dalında; §65 ile aynı yayında çıkar.

### Kararlar ve yayın §65 (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — soru: "Test oyuncusu kaldırma özelliğini yayınlayayım mı?"
- Yayın: `69d2d7a` main'e gönderildi (istişare). Site `69d2d7a-mxe8d99x`, Worker dağıtımı 2026-12-08T05:00Z.
- Kapsam: §65 kaldır / Kaldırılanlar / Geri ver + ad penceresi "Şu anki adın" düzeltmesi (9969537).
- Canlıda denenmedi: yapımcıya özel görünüm (yalnız kullanıcı deneyebilir), gerçek test koduyla ret akışı.

## 66 Oyun içi uyarılar oyunu engellemesin (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "uyarıları düzenleyelim, örnek olarak oyun içinde bir hata yaptığımızda çıkan popup bizim attığımız taşlarımızı görmeyi engelliyor, tamam bir kere tıklayınca kapanıyor ama oyunu bu kadar engelleyen bir sistem olmaması lazım, oyundaki hızı mekaniği kapatıyor"
- 📐 İstişare önerisi (henüz onaylanmadı; önce tasarım, kod yok):
  1. Oyun sırasındaki hata / bilgi uyarıları pencere değil, **engellemeyen ince şerit** olsun: dokunuşu yutmaz, kapatmak için tıklama istemez, kendiliğinden söner (~2,5 sn; yeni uyarı eskisinin yerine geçer, üst üste yığılmaz).
  2. Şerit **atılan taşları, ıstakayı, ortadaki desteyi ve sıra göstergesini örtmez** (§52 "üst üste binme azaltılır"). Yer adayları tasarımda karşılaştırılsın (812 ve 1280).
  3. Mümkün olan yerde uyarı **yerinde** verilsin: hatalı taş / hedef kısa titrer ya da kırmızı yanar, metin şeritte kısa kalır.
  4. Gerçekten karar isteyen pencereler (onay, oyundan çıkış, el sonu) aynı kalır; hiçbir uyarı metni ya da özellik kaldırılmaz.
- İş: önce dökümü çıkar (oyun içinde hangi uyarı nerede, hangi biçimde çıkıyor, neyi örtüyor — mevcut hâlin görüntüleriyle), sonra tasarım paketi `docs/ui-cila/uyarilar-66/`. Kullanıcı onayından sonra kod.

### Karar §66 uyarılar (2026-12-08)

- ✅ Kullanıcı: "Uygun, kodlansın" — soru: "Uyarılar bu tasarımla kodlansın mı?" Gösterilen: `docs/ui-cila/uyarilar-66/` 812- bugun-kisa, d-yerinde-kirmizi, a-serit-yerinde-uzun, a-serit-yerinde-ceza.
- Onaylanan kapsam: yer adayı A (yönlendirme şeridinin yerinde ince şerit), dokunma alanı yok, 2,5–4 sn'de kendiliğinden söner, yeni uyarı eskisinin yerine geçer, başarılı hamle uyarıyı siler, yerinde kırmızı yanma, "+50" önde ve kırmızı. Metinler, ses, titreşim ve karar pencereleri aynı kalır. Yalnız istemci.
- Kodda giderilecek: iki satırlı metin per taşlarına değmesin. Ölçülecek: ray açıkken, öğreticide, 812 ve 1280.
- Yayın ayrı onay ister.

## 67 Çift Eli'nde Öner: en çok puan düşüren diziliş (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "öner'i çift eli için biraz daha geliştirelim, öner tıkladığımda 10 11 12 sıralı koymak yerine iki adet 12 koymaya özen gösteriyor halbuki elimizdeki puan sıralı dizersek daha çok azalıyor, sıralı önerse daha iyi gibi"
- 🔧 Neden (istişare kodu okudu): `findCiftEliMelds` (`packages/core/src/solver.ts`) açtıktan sonra **önce bütün çiftleri ayırıyor**, seri/kütü yalnız kalan taşlardan arıyor. Örn. elde aynı renk 10·11·12·12: öneri 12·12 çifti → elde 10+11 = 21 kalır; 10·11·12 serisi dizilse elde yalnız 12 kalır.
- 📐 İş (kullanıcı isteği; yalnız Öner, kural değişmez):
  1. Çift Eli'nde açtıktan sonraki Öner, çift / seri / küt bölünüşleri arasından **elde kalan ceza puanı en az** olanı seçsin. Eşitlikte: daha çok taş indiren; yine eşitse bugünkü (çift öncelikli) diziliş.
  2. §59 Ç1 korunur: ilk basış okeyi elde tutar, ikinci basış okeyi kullanır; ikisi de aynı "en az puan" ölçüsüyle.
  3. Seri sınırı (en fazla `MAX_SERI_LAY`), "elde atacak 1 taş kalsın" ve sunucu denetimi aynen.
  4. Arama süresi sınırlı olsun (bütçe aşılırsa bugünkü dizilişe düş). Açılış (tam 5 çift) ve botlar bu işin kapsamında değil.
  5. Testler: 10·11·12·12 örneği; çiftin daha iyi olduğu karşı örnek; okeyli iki seçenek; eşitlik.
- ✔ Denetim (kullanıcı sordu: "elden bitmede çiftler sayılıyor mu"): **sayılmıyor, sorun yok.** `game.ts` doLay `eldenBitme` dalı yalnız `asSeri ?? asKut` kabul ediyor; çift (`asCift`) yalnız Çift Eli dalında.

## 68 Oyun sonu: kendi takımımız net görünsün (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "oyun sonunda sen + ortak çok silik gözüküyor, hangi takımda olduğumuz daha net belli olsun"
- 📐 İş: önce tasarım, kod yok. Oyun sonu (ve aynı satırı kullanıyorsa el sonu) ekranında "Sen + Ortak" takımının bugünkü hâli gerçek koddan görüntülensin (812, 1280; kazanınca ve kaybedince). 2–3 seçenek çizilsin: kendi takımının satırı/kartı belirgin (ör. dolu vurgu zemini, kalın çerçeve, "SENİN TAKIMIN" etiketi, yazı karşıtlığı), rakip takım sönük değil ama ikincil. Hiçbir bilgi kaldırılmaz, yeri değişmez. Paket: `docs/ui-cila/takim-68/`. Kullanıcı onayından sonra kod.

### Kararlar ve yayın §61 Faz B davet ödülü (2026-12-08)

- ✅ Kullanıcı: botlu online oyunlar da sayılsın mı → "Sayılsın (Recommended)". Yayın → "Evet, yayınla (Recommended)".
- Yayın: `330f3b2` main'e gönderildi (istişare). Site `330f3b2-mxe9smlh`, Worker dağıtımı 2026-12-08T05:39Z.
- Canlıda denenmedi: gerçek oda oyunu → sayaç zinciri, gerçek IP özeti, 7 günlük hesap şartı, telefon.
- 📐 Gözlem (karar yok): "DAVET ÖDÜLÜ" bandı günlük ödül penceresiyle aynı anda çıkınca pencere başlığına yakın duruyor (§52); sonraki cila turunda bakılsın.

## 69 Istaka taşması: çok taş ve üst rayın atılan taşla çakışması (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "isteka fazlalığı kısmı gayet güzel oldu, fakat daha fazla taş alırsak aşırı taşmada neler yapılıyor, kontrol etmedim, birisi sadece taş alırsa sonuç ne olacak, bunun için çözüm önerisi nedir, ayrıca hâla açılan yukarı kısım rakibin attığı taşın altında kalıyor ve görsel olarak kötü gözüküyor, burası için bir düzeltme yapılmamış"
- Bugünkü kod (istişare okudu, `TableScene.ts`): ıstaka 2 × 15 = 30 yuva; el 22 taşı bulunca üst ray (eklenti, §39 A) açılır, 15 yuva daha → toplam **45**. 45'i aşan taşlar "olmaz" varsayımıyla rayın **son yuvasında üst üste** duruyor, yani görünmez olur.
- 📐 İş, önce inceleme ve tasarım, kod yok:
  1. **Hesap:** kurallara göre bir oyuncunun eli en çok kaç taş olabilir (yan taş alma, işlek/okey cezası çekişleri, deste bitimi, `claimsOpen` sınırı)? 45 aşılabilir mi; aşılabiliyorsa hangi senaryoda. Kanıt: core testi ya da benzetim.
  2. **45 üstü için çözüm önerisi** (hiçbir taş gizlenmez): öneri sırası — (a) rayda taşlar kademeli sıklaşır (yalnız rayda, okunur kalacak kadar bindirme) + "EK +N" etiketi doğru sayar; (b) yetmezse ray yatay kaydırılır. Seçenekler 31, 45, 46+, olası en büyük el için 812 ve 1280'de görüntülensin.
  3. **Üst ray ↔ atılan taş çakışması:** ray açıkken solumdaki rakibin attığı taş (ve varsa kendi atma yuvam) rayın üstüne biniyor / altında kalıyor. Bugünkü hâl gerçek koddan görüntülensin (22+ taş, iki köşe). 2–3 çözüm çizilsin (ör. ray açılınca alt köşe atma yuvaları yukarı/içe kayar; ray iki yuva arasına sığacak genişlikte kalır; yuvalar rayın önünde net bir zeminle durur). §52 ve §48 geçerli; hiçbir özellik kaldırılmaz.
  4. Paket: `docs/ui-cila/istaka-tasma-69/`. Kullanıcı onayından sonra kod.

### §69 ek şart (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "tamam bu durumu çözelim ama görsel ve oynanış açısından kötü etkilemeyecek"
- İstişare yorumu (kullanıcının sözü değil): çözüm normal elde (≤21 taş) hiçbir şeyi değiştirmemeli; taş boyutu, dokunma hedefleri, sürükle-bırak ve atma yuvasının yeri/alışkanlığı bozulmamalı; her seçenek için "neyi etkiler" açıkça yazılmalı. Sıra aynı: önce tasarım, onaydan sonra kod.

### Yayın §66 uyarı şeridi (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — soru: "Yeni uyarı şeridini yayınlayayım mı?" Sapma (ray açıkken uzun uyarı masanın üst kenarında) kullanıcıya görüntüyle gösterildi.
- `uyarilar-66` (81a7535) main'in (330f3b2) üstüne değildi → istişare birleştirdi: `74ce6a3`. Birleşik ağaçta: typecheck temiz, core 303, sunucu 14, build temiz. Yayın: site `74ce6a3-mxeah41h`.
- Canlıda denenmedi: online oyun, telefon, azaltılmış animasyon, el sonu penceresi açıkken şerit.

### Yayın §67 + Karar §68 (2026-12-08)

- ✅ §67 — Kullanıcı: "Evet, yayınla (Recommended)". `0c302e5` main'e gönderildi (ileri sarma; aynı ağaç istişarede denendi: typecheck temiz, core 314, sunucu 14, build temiz). Site `0c302e5-mxeavmpg`. Tarayıcıda gerçek Çift Eli elinde denenmedi.
- ✅ §68 — Kullanıcı (kendi sözleri): "C yapalım ama metinleri düzeltelim, mesela taş üstüne tazmışız 2'nin üstüne gelmiş, görüntü olarak bütün ui'da buna dikkat etmeliyiz, örnek olarak burada illa taşın üstünde yazacak diye bir kulal yok alan geniş"
  - Seçenek **C** kodlansın. Şart: "Sen + Ortak" / rakip adı bandı basamağın (sıra rakamının) üstüne binmesin; hiçbir yazı başka bir yazıya ya da rakama değmesin. Bant basamağın içinde olmak zorunda değil; alan geniş, basamağın dışında (ör. üstünde ya da altında) kendi yerinde dursun. "Takım A" yazısı da çerçeveye/banda değmesin.
  - **Kalıcı ilke (§52'nin pekiştirmesi, bütün arayüz için):** yazı, rakam ve simgeler birbirinin üstüne binmez; yer varsa öğe kendi boş alanına konur. Her UI işinde teslimden önce bindirme denetimi yapılır ve görüntüyle kanıtlanır.
  - Kod bitince gerçek koddan 812/1280 görüntü (kazanınca, kaybedince, teklide); yayın ayrı onay.

### Karar §69 ıstaka taşması (2026-12-08)

- ✅ Kullanıcı: "Uygun, kodlansın" — soru: "Istaka taşması bu iki öneriyle kodlansın mı?" Gösterilen: 812- i69-c0-22-bugun-surukle, i69-c1-22-ray-acik-surukle, i69-3-58, i69-bb-58.
- Onaylanan kapsam: **B** (45'i aşan taşlar üç sıranın sonuna eşit eklenir, sıralar birlikte sıklaşır; ilk 45 yuva oynamaz) + **C1** (el 22'de soldaki atılan taş/yuva ve bağlı alanlar önceden kalkar; 22'de kalkar, 20'de iner). 21 taş ve altında, 45 taş ve altında (B için) hiçbir şey değişmez.
- İstişare şartı (bindirme ilkesi): "EK +N" etiketi hiçbir taşa değmesin; yönlendirme/uyarı şeridi (§66) ray ve taşlarla çakışmasın — 46, 52, 58, 62 taşta gerçek koddan görüntüyle kanıt.
- Yayın ayrı onay.

### Yayın §68 oyun sonu takım görünümü (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — soru: "Oyun sonu takım görünümünü yayınlayayım mı?" Gösterilen: 812- t68-kod-kaybedince, -kazaninca, -uzun-adlar, -tekli-kaybedince.
- `422da0a` main'e gönderildi (ileri sarma; typecheck temiz, core 314, sunucu 14, build temiz). Yalnız istemci.
- Canlıda denenmedi: gerçek online oyunda gerçek adlar, telefon.

## 70 Mağazada önizleme: oyun içinde nasıl görünecek (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "isteka'lara ve oyun içeri içeriklere mağazada önizleme gelsin, önizleme oyun sırasında nasıl görüneceğine dair görünüm görünebilsin, oyuncu buna göre alacak"
- 📐 İstişare önerisi (henüz onaylanmadı; önce tasarım, kod yok):
  1. Mağazada her oyun içi içerikte (ıstakalar ve masada görünen diğer kozmetikler — döküm çıkarılsın: bugün mağazada neler var, hangileri masada görünüyor) **"Önizle"** düğmesi. Satın alma düğmesi ve fiyat yerinde kalır; hiçbir şey kaldırılmaz.
  2. Önizleme **gerçek masa çizim koduyla** yapılır (ayrı resim değil): küçültülmüş masa sahnesi, o içerik takılı hâlde, üstünde örnek taşlar. Böylece oyundakiyle birebir aynı görünür ve yeni içerik eklenince kendiliğinden çalışır.
  3. Önizlemede: içerik adı, fiyat, "Satın al" / sahipse "Kullan"; "bugünkü ↔ bu" karşılaştırması (dokununca değişir) seçenek olarak çizilsin. Kapatınca mağazada kaldığı yere döner (§48 karartma yerinde).
  4. Rakiplerin gördüğü hâl (başkası bu ıstakayı nasıl görür) ayrı bir kare olarak gösterilsin mi — seçenek olarak çizilsin.
  5. Bindirme ilkesi geçerli. 2–3 yerleşim seçeneği, 812 ve 1280; paket `docs/ui-cila/magaza-onizleme-70/`. Kullanıcı onayından sonra kod.
- ✅ §70 ek — Kullanıcı (kendi sözleri): "oyun açıklamalarında olduğu gibi burada da info kullanabiliriz". İstişare okuması: önizleme, oyun açıklamalarındaki bilgi (ⓘ) düğmesiyle aynı kalıpta açılsın (aynı simge, aynı pencere davranışı); ayrı bir "Önizle" düğmesi şart değil. Tasarımda ⓘ kalıbı ana seçenek olsun.

### Yayın §69 ıstaka taşması (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — soru: "Istaka taşması düzeltmesini yayınlayayım mı?" Gösterilen: 812- i69-kod-22-surukle, -45, -58, -62-secili.
- `fdaf1e6` main'e gönderildi (ileri sarma; typecheck temiz, core 317, sunucu 14, build temiz). Yalnız istemci (+ core benzetim testi).
- Canlıda denenmedi: telefonda parmakla dokunma (sıklaşmış taşlar), gerçek online oyunda 46+ el, gerçek izleme odası.
- 📐 Cila notu (karar yok): el sonunda "+10 XP" animasyonu başlık satırının üstünden geçiyor (bindirme ilkesi).

### Karar §70 mağazada önizleme (2026-12-08)

- ✅ Kullanıcı: "Uygun, kodlansın" — soru: "Mağaza önizlemesi bu tasarımla kodlansın mı?" Gösterilen: 812- m70-a-0-kartlar-istaka, a-1-istaka-bu, a-3-taslar-bu, a-6-cerceve-bu.
- Onaylanan kapsam: seçenek **A** — kartta ⓘ (oyun açıklamalarındaki `infoBadge`), önizleme penceresi: solda gerçek masa çizimi (içerik takılı, değişen yer altın çizgili), "Bugünkü | Bu", sağda ad / tür · kim görür / fiyat / "Rakipler" kutusu / kartla aynı düğme. Kart düğmesi, fiyat ve satın alma akışı değişmez.
- İstişare şartları: önizleme içeriği **gerçekten takıp** çizsin (her tür için çalışan koddan görüntü: ıstaka, taş, masa, taş arkası, çerçeve; "Bugünkü" ve "Bu" ayrı ayrı); önizlemeden çıkınca oyuncunun kendi teması aynen geri gelsin (test); önizleme satın alma ya da kullanma yapmaz; bindirme ilkesi (ⓘ ↔ resim ≥4 px). Yayın ayrı onay.

### §70 yayın öncesi: yakın görünüm (2026-12-08)

- ✅ Kullanıcı: "Önce yakın görünüm" — soru: "Önizleme şimdi mi yayınlansın, yoksa önce yakın görünüm mü eklensin?"
- İstişare gözlemi (çalışan kod görüntülerinden): masa pencereye sığmak için küçüldüğünden taş ve taş arkası farkı zor seçiliyor; ıstakada "Rakipler böyle görür" resmi çok ufak, yazıları okunmuyor.
- İş (magaza-onizleme-70 dalında, yayın yok):
  1. **Taşlar / Taş Arkası:** sağdaki kutuda (bugün iki satır yazı, gerisi boş) **gerçek boyutta** yakın görünüm: birkaç taş (dört renk + okey; taş arkasında kapalı taş + deste). "Yalnız sen görürsün" bilgisi kalır, kutunun altına ya da üstüne alınır. "Bugünkü | Bu" yakın görünümü de değiştirir.
  2. **Istaka:** rakip kutusundaki görünüm okunur boyuta gelsin (kesit: ıstaka + üstünde birkaç taş; okunmayan küçük yazılar çizilmesin). Kendi ıstakan için de yakın kesit seçenek olarak değerlendirilsin.
  3. **Masa / Çerçeve:** bugünkü hâl yeterli; değişiklik yok (çerçevede avatar halkası zaten yakın).
  4. Bindirme ilkesi ve ≥4 px aralıklar; 812 ve 1280 çalışan koddan görüntü (5 tür × Bu/Bugünkü). Sonra yayın sorulur.

### Yayın §70 mağazada önizleme (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — soru: "Mağaza önizlemesini yayınlayayım mı?" Gösterilen: 812- k70y-taslar-bu, -taslar-bugunku, -istaka-bu, -arka-bu.
- `90eeb66` main'e gönderildi (ileri sarma; temiz `npm ci` ile typecheck temiz, core 317, sunucu 14, istemci 6, build temiz). Yalnız istemci; istemciye vitest eklendi (lockfile değişti).
- Canlıda denenmedi: gerçek telefon, yavaş cihazda açılış süresi, Android geri tuşu.
- 📐 Not (karar yok): Mermer taş teması yakından da ince fark veriyor; tema tasarımını belirginleştirmek ayrı iş olabilir.

## 71 Ortadaki deste: azaldığı görünsün (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "ortadaki taşlara azalma görüntüsü verelim, ortaya eklenen taşların bir anlamı olsun"
- İstişare okuması (kullanıcının sözü değil): ortadaki deste bugün hep aynı kalınlıkta üst üste birkaç kapalı taş olarak çiziliyor; yığındaki taşlar süs. İstenen: yığının görünen kalınlığı **kalan taş sayısını yansıtsın**, taş çekildikçe gözle görülür biçimde azalsın.
- 📐 İş, önce tasarım, kod yok:
  1. Döküm: deste bugün nasıl çiziliyor (kaç katman, sayı yazısı, "son 5 taş / istek yok" durumu, çekme animasyonu), gerçek koddan 812/1280.
  2. 2–3 seçenek, birini öner. Örn. (a) katman sayısı kalan taşa göre kademeli (ör. 49→1 arası 6–8 kademe), (b) yığın yüksekliği sürekli azalır + gölge kısalır, (c) son taşlarda belirgin "azaldı" hâli (tek taş, boş yuva). Her kademede sayı yazısı kalır; mevcut "son 5 taş" uyarısı ve altın halka aynen.
  3. Kademe değişimi çekme animasyonuyla uyumlu, sıçramasız olsun; deste yuvasının yeri ve dokunma alanı değişmez. Rakiplerin/bekleyen yığınların (köşelerdeki ikili kapalı taşlar) anlamı da dökümde açıklansın; onlar da süsse aynı ilkeye göre öneri getirilsin.
  4. Bindirme ilkesi (sayı ↔ yığın ↔ "İSTEK YOK" etiketi). Paket `docs/ui-cila/deste-71/`. Kullanıcı onayından sonra kod.

## 72 Özel içerikler: rozetle açılan koleksiyon + etkinlikler (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "özel istekalar, taşlar vesaire getirelim, aylık veya haftalık eventler olsun, bu sayede oyun içi görsel içerik artacak, rozetle açılan içerikleri biraz daha arttıralım ama kolay ulaşılabilir olmasın, gerçekten oynayanlara verelim, satın alınamaz sadece rozet ile açılır ve bunlar görsel olarak da güzel görünmelidir, oyuncuda ulaşma hissi oluşturmalıdır"
- Bugün (istişare kodu okudu, `apps/client/src/profile.ts`): 48 görünüm (12 taş, 9 masa, 9 taş arkası, 9 çerçeve, 9 ıstaka). Rozetle açılan yalnız 5: Yakut taş (`champion_1` = 1 oyun kazan), Altın Çuha (`okeyMaster_1`), Sultan arka (`closer_2`), Altın Varak ıstaka (`champion_2`), Taç çerçeve (`champion_3`). Çoğu ilk günlerde açılıyor — "ulaşma hissi" zayıf. Seviyeli rozetler 5 kademeye kadar (bronz → gümüş → altın → zümrüt → elmas).
- 📐 İstişare önerisi (onay bekliyor; önce tasarım):
  - **A. Usta koleksiyonu (rozetle açılır, satılmaz).** Yüksek kademelere bağlı yeni görünümler; her türden en az biri. Taslak eşleme: Müdavim elmas (500 oyun) → ıstaka; Şampiyon elmas (150 galibiyet) → taş; Okeyci zümrüt (60 okeyle bitiş) → taş arkası; Online Galibi zümrüt (60 online galibiyet) → çerçeve; Okey Avcısı elmas (100 okey alma) → masa; Tek Hamle altın / Çiftçi altın / Çifte Kavrulmuş altın → birer özel parça. Mevcut 5 kolay ödül yerinde kalır (hiçbir şey geri alınmaz).
  - **Görsel dil:** usta parçaları satılanlardan ayırt edilir — işçilikli desen (kakma, telkâri, çini), ince altın/sedef ayrıntı ve yalnız bunlara özel hafif ışıltı (azaltılmış animasyonda kapalı). Mağazada kilitliyken tam görünür (ⓘ önizleme çalışır), altında ilerleme çubuğu "87 / 150" ve "Satılmaz · rozetle açılır". Açılınca kutlama penceresi + "Kullan".
  - **B. Etkinlikler.** Aylık ana etkinlik (tema: ay/mevsim/bayram; 1 özel parça ya da 2–3 parçalı küçük set) + mevcut haftalık görevler etkinlik puanı da verir. İlerleme yalnız oynayarak (biten oyun, online galibiyet, okeyle bitiş); KP ile satın alınmaz. Etkinlik takvimi ve süre sunucu saatinden.
  - **Hile riski (bilinen açık):** rozet sayaçları ve KP bugün istemcide tutuluyor; prestij ödülü olacaklar için sayaçların sunucuda doğrulanması gerekir (davet ödülündeki "sunucuda sayılan online oyun" altyapısı temel alınabilir). Online sayılan başarılar önce sunucuya taşınır; botlarla oynanan sayaçlar için ayrı karar.
  - **Sıra önerisi:** 1) A'nın tasarımı (parça çizimleri + mağaza kilit/ilerleme görünümü + kutlama) → 2) A kodu → 3) B'nin tasarımı (etkinlik ekranı, takvim, ilk etkinlik teması) → 4) sunucu doğrulaması → 5) B kodu.

### Kararlar §72 (2026-12-08)

- ✅ Sıra: "Önce rozet içerikleri (Recommended)".
- ✅ Zorluk: "Kademeli merdiven (Recommended)" — birkaç parça orta (altın kademe), çoğu zor (zümrüt), birkaçı çok zor (elmas).
- ✅ Etkinlik sıklığı: "Aylık ana etkinlik (Recommended)" — mevcut haftalık görevler etkinlik puanı da verir.
- ✅ Kaçırılan etkinlik parçaları: "Ertesi yıl aynı etkinlikte (Recommended)" — satılmaz, yine oynayarak.
- İş (önce tasarım, kod yok) — **A. Usta koleksiyonu** paketi `docs/ui-cila/usta-72/`:
  1. Parça listesi ve eşleme önerisi (8–10 parça; her türden en az bir; orta/zor/çok zor dağılımı; hangi rozet kademesi, tahmini ulaşma süresi). Mevcut 5 kolay ödül yerinde kalır.
  2. Parçaların çizimi **gerçek doku koduyla** (masada ve §70 önizlemesinde nasıl görünüyor): satılanlardan belirgin biçimde daha işçilikli; özel ışıltı seçenek olarak (açık/kapalı karşılaştırma, azaltılmış animasyonda kapalı).
  3. Mağaza kartında kilitli hâl: tam görünür resim, ilerleme çubuğu "87 / 150", "Satılmaz · rozetle açılır"; ⓘ önizleme. Rozetler ekranında "bu rozet şunu açar" bağlantısı.
  4. Açılma anı: kutlama penceresi + "Kullan".
  5. Bindirme ilkesi; 812 ve 1280.
- Etkinlikler (B) ve sunucu doğrulaması A'dan sonra ayrı tasarım; istişare ayrıca yazacak.

### Karar §71 deste (2026-12-08)

- ✅ Kullanıcı: "Uygun, kodlansın" — soru: "Deste A seçeneğiyle, sayı halkanın altına alınarak kodlansın mı?" Gösterilen: 1280-d71-karsilastirma, 1280-d71-a-ekleme.
- Onaylanan kapsam: **A (gerçek yığın)** — ortadaki her taş bir katman; çekince incelir, köşeden beşli gelince kalınlaşır; 0'da boş yuva çizgisi. Kalan taş sayısı halkanın altına (öneri DECK.y+64), "İSTEK YOK" onun altına (DECK.y+98); hiçbiri halkaya, yığına ya da birbirine değmez. Deste yeri ve dokunma alanı aynı.
- 🔧 Birlikte düzeltilecek hata (kullanıcıya anlatıldı, aynı onayın içinde): TableScene yeniden başlayınca `claimTag` ve `claimClosedRound` sıfırlanmıyor → ikinci oyunda, öğreticiden ve §70 önizlemesinden sonra "İSTEK YOK" ve "Son 5 taş" duyurusu çıkmıyor.
- Teslim: çalışan koddan 812/1280 (49, 25, 10, 5, 1, 0; beşli girişi öncesi/sonrası), hareketin denemesi (çekme, beşli girişi, azaltılmış animasyon), hata düzeltmesinin kanıtı (ikinci oyun + önizleme sonrası). Yayın ayrı onay.

### §72 ek: setler (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "bunlarla birlikte setler de gelsin, setler bütün kostüm seçeneklerine 1'er ekleer"
- İstişare okuması (kullanıcının sözü değil): **set** = aynı temada, beş türün her birinden birer parça (taş + masa + taş arkası + çerçeve + ıstaka). Yeni içerikler tek tek değil set olarak tasarlansın; böylece her set beş türe birer seçenek ekler ve birlikte takınca bütünlüklü görünür.
- 📐 Tasarım paketine (usta-72) eklenecekler:
  1. Usta koleksiyonu ve etkinlik ödülleri set mantığıyla: set adı/teması, beş parçası, birlikte takılı masa görüntüsü. Parçalar ayrı ayrı açılır (usta setinde her parça ayrı rozet kademesiyle; kolaydan zora) — seti tamamlamak asıl "ulaşma" hedefi olur.
  2. Mağazada set görünümü: beş parça yan yana, "3 / 5" ilerleme, "Seti tak" (sahip olunan parçaları tek dokunuşla takar), ⓘ ile set önizlemesi (masa beş parçayla). Mevcut tür sekmeleri ve kartlar yerinde kalır.
  3. Sete özel tamamlama ödülü seçenek olarak (ör. set rozeti / küçük ışıltı); karar kullanıcıda.
  4. Açık sorular kullanıcıya sorulacak: usta içerikleri kaç set (1 mi 2 mi), KP ile satılan setler de olsun mu.

### Kararlar §72: setler, KP setleri, aylık pass (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "usta içerikleri sana kalmış bir veya iki set olabilir aylık pass getirelim aylık passte her ay son kademeye ulaşana bir set hediye edilsin, aylık pass'i satın alanlara ise onlara özel pass ödülleri verelim, son ödül ödeyenler için daha ihtişamlı olsun, kp ile satılan setler de olacak ve daha uygun fiyatlı olsun, tek tek almak daha fazla tutsun"
- İstişare kararı (kullanıcı bıraktı): usta içerikleri **iki set** (10 parça) — 1. set orta→zor kademeler (altın/zümrüt), 2. set zor→çok zor (zümrüt/elmas). "Kademeli merdiven" kararıyla uyumlu; her zaman yakın bir hedef olur.
- ✅ **KP setleri:** KP ile satılan setler olacak; set fiyatı parçaların tek tek toplamından ucuz. 📐 Öneri: set indirimi ≈ %25; oyuncu bazı parçalara zaten sahipse kalanların indirimli toplamını öder (aynı parçaya iki kez ödemez).
- ✅ **Aylık pass** (önceki "aylık ana etkinlik" kararının biçimi oldu):
  - Her ay kademeli bir yol; ilerleme oynayarak (pass puanı: biten oyun, galibiyet, görevler). **Ücretsiz yolda** son kademeye ulaşan o ayın **setini** kazanır.
  - **Pass'i satın alanlara** her kademede özel ödüller; **son ödül** ücretsiz setten daha ihtişamlı (📐 öneri: aynı temanın "üstün" sürümü — özel ışıltı/işçilik, artı o aya özel çerçeve ya da unvan).
  - Kaçırılan ay: önceki karar geçerli — satılmaz, ertesi yıl aynı ay yeniden kazanılabilir.
- ⚠ İstişare notları (kullanıcıya söylenecek, karar değil):
  1. **Ücretli pass gerçek para demek.** Web sürümünde ödeme altyapısı yok; mobil uygulamada mağaza içi satın alma (Google Play / App Store), satın almanın hesaba bağlanması için giriş sistemi (§57, Faz 1 kodlu, yayında değil), hukuk (mesafeli satış / ön bilgilendirme, KDV, iade; hukukçu belgesine eklenecek) ve sunucuda satın alma doğrulaması gerekir. Mağazadaki "Gerçek parayla satılmaz" metni KP içindir; pass gelince gözden geçirilir.
  2. **Sıra önerisi:** (1) usta setleri + set görünümü + KP setleri → (2) pass'in **ücretsiz yolu** (sunucuda sayılan ilerleme, aylık set) → (3) ücretli yol, mobil uygulama ve giriş sistemiyle birlikte. Pass ekranı baştan iki yolu gösterecek biçimde tasarlanır; ücretli yol "yakında" kalır.
  3. Pass ilerlemesi ve ödülleri **sunucuda** tutulmalı (hile ve para); istemci sayaçları yetmez.
  4. Fiyat, pass puanı dengesi ve ilk ayın teması tasarım paketinde önerilecek; karar kullanıcıda.

### Yayın §71 deste (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — soru: "Yeni desteyi bu hâliyle yayınlayayım mı?" Sapma ("İSTEK YOK" sayının sağında) ve kalan dar durum (ray açık + iki sıra per + son 5 taş: 0,7 birim) kullanıcıya anlatıldı; per alanını küçültme önerilmedi, ayrı karar.
- `8ef29be` main'e gönderildi = deste-71-kod (8ad9e83) + istişarenin tek satırlık test düzeltmesi: §69 benzetim testinin süre sınırı 180 sn (yük altında 30 sn'de zaman aşımına düşüyordu; `deploy.yml` `npm test` koşuyor). Temiz `npm ci` ile: typecheck temiz, core 317, sunucu 14, istemci 9, build temiz.
- Canlıda denenmedi: telefon, gerçek tempoda hareket, izleme ekranı.
- 📐 Not: §69 benzetim testi ~60 sn sürüyor; tohum sayısını azaltmak ya da ayrı "yavaş" gruba almak ileride düşünülebilir.

### Karar §72 A: usta görsel yönü (2026-12-08)

- ✅ Kullanıcı: "Uygun, devam" — soru: "Usta parçalarının görsel yönü (saray işçiliği) uygun mu?" Gösterilen: 1280-u72-koleksiyon, -masa-elmas, -kart-tile, -acilis-tile-sedef. Kullanıcıya bunun set kararından önceki taslak olduğu, set düzeninin ayrıca geleceği söylendi.
- Onaylanan: görsel yön A (saray işçiliği; kademe yükseldikçe işçilik artar), kilitli kart + ilerleme çubuğu, açılma kutlaması. **Henüz kod onayı değil.**
- İstişare şartları (bindirme): ilerleme çubuğunda yazı dolgu sınırının üstüne gelmesin (yazı çubuğun dışına/üstüne); Saray Halısı kenar süsü "AT" yuvasında kesilsin.
- Sıradaki (tasarım, kod yok): on parçayı **iki temalı set** olarak düzenle (her sette beş tür; ad/tema bütünlüğü; gerekiyorsa parça adları ve çizimler temaya uydurulur, eşlenen rozet kademeleri "kademeli merdiven"e göre yeniden dağıtılabilir), set görünümü, KP setleri, set tamamlama ödülü seçenekleri. Sonra kullanıcıya gösterilip kod onayı alınır.

### Kararlar §72 A: setler (2026-12-08)

Gösterilen: 1280-u72-set-y1-s1, -set-y1-s2, -set-onizle-lale, -set-tamam-isilti.
- ✅ Tema uyumu: "Evet, temaya uydurulsun (Recommended)" — iki usta setinin beşer parçası tek temaya göre yeniden çizilir ve adlandırılır (aynı motif ve renk ailesi). Yeniden gösterilecek; **usta setleri için kod onayı o zaman**.
- ✅ Yerleşim: "Altıncı sekme "Setler" (Recommended)" (Y1).
- ✅ Set ödülü: "Set rozeti + ışıltı (Recommended)" — usta setinde; KP setinde ödül yok.
- ✅ KP setleri: "Uygun (Recommended)" — Gül, Gece, Çini, Nar; %25 indirim, 50'ye yuvarlı, sahip olunan düşülür; üç yeni parça (Gül Ağacı ıstaka, Yıldızlı Gece çerçeve, Nar taş). Tek tek fiyatlar değişmez.
- İstişare kararları (küçük, kullanıcıya bırakılmayan): tek parça kalınca da indirim uygulanır; Çini setinde başlangıç taş arkası "sahip" sayılır (yeni parça çizilmez); kısmi "Seti tak" eksik türde bugünkü parçayı bırakır; ışıltının rakiplere görünmesi için sunucu alanı pass (B) sunucu notuyla birlikte yazılır; Kahvehane seti ikinci tura.
- Bindirme: "SET TAMAMLANDI" penceresinde set şeridi avatar halkasının altına biniyor → ayrılsın (≥4).
- Sıra: (1) usta setleri tema uyumu turu — tasarım; (2) üç yeni KP parçasının çizimi + "Seti al" onay penceresi — tasarım; ikisi birlikte gösterilir, sonra kod onayı; (3) B pass paketi.

### Kararlar §72 B: Küt Pass (2026-12-08)

Gösterilen: 1280-p72-menu, -pass, -pass-puan, -pass-yakinda (taslak).
- ✅ Tempo: "Önerildiği gibi (Recommended)" — 30 kademe × 100 puan; günde 2 kısa oyun + günlük görevlerle ≈24 gün; günde tek kısa oyun bitiremez.
- ✅ Ayın seti: "Parça parça, 30'da tamamlanır (Recommended)" — beş parça ücretsiz yol boyunca dağıtılır (öneri 6 · 12 · 18 · 24 · 30), set son kademede tamamlanır.
- ✅ Ad: "Küt Pass (Recommended)".
- ✅ İlk tema: "Kış Masalı (Recommended)".
- İstişare kararları (küçük): menü girişi M1 (sağ üst kart; görüntüde gösterildi); puan değerleri ve bot oyunlarından günde en çok 120 puan taslaktaki gibi; KP ile puan/kademe satışı yok; üstün (pass) set de önceki karar gereği ertesi yıl aynı ay yeniden kazanılabilir; "yetişme haftası" (son hafta çift puan) ilk sürümde yok, veriye göre sonra.
- Pass yolunun ücretsiz parçalarla çakışmaması: pass'in üstün parçaları 6/12/18/24'te idi; ücretsiz parçalar da aynı kademelere gelirse iki yol aynı kademede parça verir — yerleşim tasarımda yeniden dağıtılsın.
- **Açık (ücretli yol gelmeden karar gerekir, şimdi değil):** pass fiyatı (öneri ≈99,99 TL/ay), unvan (oyuncu kartında yeni özellik), ay sözleri/tepkilerinin sayısı, hukuk notları. Ücretli yol web'de "yakında".
- Hile sınırı (bilgi): doğrulanamayan kaynaklarla (bot oyunları + görevler) günde ≈206 puan → hiç gerçek oynamadan set ≈15 günde alınabilir. Azaltma seçenekleri teknik planda değerlendirilsin (ör. son parçalar için çevrimiçi puan şartı); karar kullanıcıya sorulacak.
- Sıra: (1) usta setleri tema turu + KP yeni parçalar (tasarım) → kullanıcı onayı → A kodu; (2) pass tasarımının güncellenmesi (parça parça set) + sunucu teknik planı → kullanıcı onayı → ücretsiz yol kodu (sunucu + site birlikte); (3) ücretli yol mobil uygulama ve giriş sistemiyle.

## 73 Son 5 taş: "istek yok"un nedeni yazısız anlaşılsın (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "son 5 taşta istek yok  anlaşılmayabilir, 5 taş olduğundan dolayı olduğunu hissettirmek gerekli, yazıyla değil ui ux olarak ne yapılabilir"
- 📐 İstişare önerisi (onay bekliyor; önce tasarım, kod yok). Fikir: nedeni (son beş taş) ve sonucu (istek kapalı) **aynı görsel işaretle** bağlamak; oyuncu bunu elin başından görsün, son anda sürpriz olmasın.
  1. **Son beşli baştan işaretli.** Köşelerde bekleyen sekiz beşliden sonuncusu elin başından beri farklı: kırmızı kuşak / mühür. Oyuncu "bu yığın özel" diye görür; beşliler tükendikçe ona yaklaşıldığı belli olur.
  2. **Ortaya gelince deste "mühürlü" olur.** Son beşli ortaya kayınca (§71 gerçek yığın) deste halkası altından kırmızıya döner, yığının beş katmanı kırmızı kenarlı çizilir; sayının yanında beş nokta (●●●●●) her çekişte bir söner. Beşli girişi animasyonu kuşağın desteye sarılmasıyla biter.
  3. **Sonuç yerinde gösterilir.** İstenebilecek taşlarda (atılan taşlar / yuvalar) küçük kilit ve hafif solma; "İste" penceresi artık açılmayacağı için atılan taşın parlaması da olmaz. Desteden yuvalara kısa bir kırmızı çizgi/pırıltı geçişi (bir kez, mühürlenme anında) nedeni sonuca bağlar.
  4. Yazı kalır ama ikincil: "İSTEK YOK" hapı küçük kilit simgesine iner ya da yalnız ilk seferde görünür (seçenek). §66 "Son 5 taş" şeridi bir kez çıkmaya devam eder.
  5. Renk körlüğü: kırmızıya ek biçim (kilit, kuşak deseni). Azaltılmış animasyonda geçişler anında.
- İş: 2–3 seçenek (yalnız 2+3 / 1+2+3 / başka fikir), elin başı, son beşli gelirken, 5·3·1 taş ve bir rakip taş atınca görüntüleri; 812 ve 1280; bindirme ilkesi (kendi per alanı, sayı, halka). Paket `docs/ui-cila/son5-73/`. Kullanıcı onayından sonra kod.

### Karar §72 A: kod onayı (2026-12-08)

- ✅ Kullanıcı: "Uygun, kodlansın" — soru: "Usta setleri, Setler sekmesi ve KP setleri bu tasarımla kodlansın mı?" Gösterilen: 1280-u72-tema-lale-parcalar, -tema-lale-masa, -tema-saray-masa, -kp-seti-al-gul.
- Kapsam: iki usta seti (Lale Devri, Saray; PLAN §12 adları ve eşlemesi), kilitli kart + ilerleme çubuğu, açılma kutlaması, rozet bilgisinde "bu rozet şunu açar", "Setler" sekmesi (Y1), set önizlemesi, "Seti tak", KP setleri (Gül, Gece, Çini, Nar; %25, 50'ye yuvarlı, sahip olunan düşülür) + üç yeni parça + "Seti al" onayı, set tamamlama rozeti + ışıltı (ışıltı şimdilik yalnız oyuncunun kendisinde; rakiplere görünmesi pass sunucu işiyle).
- İstişare kararı: Saray Hilali'nde kart düzeni değişmez, hilal küçülür (karta taşmaz).
- Şartlar: mevcut 5 rozet ödülü ve tek tek fiyatlar değişmez; mevcut sahiplikler bozulmaz (profil göçü testli); zaten kazanılmış rozet kademeleri için parçalar ilk açılışta verilir (kutlama tek tek değil, toplu ve bir kez); kutlama oyun ortasında çıkmaz; botlar usta ıstakası kullanmaz; satın alma çift tıklamada iki kez düşmez; sunucu RACK_IDS / FRAME_IDS yeni kimlikleri tanır, eski istemci/sunucu uyumu raporda; §70 önizleme ve §69 ıstaka taşması yeni dokularla bozulmaz; bindirme ölçümü; 812/1280 çalışan koddan görüntü. Yayın ayrı onay (site + Worker birlikte).

## 74 El sonu: bitirenin eli de görülsün ("Biten el") (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "el sonunda bitiren kişinin eli'de gösterilsin istekayı gör yerine biten el olduğu belirtilen bir şekilde gösterilebilsin"
- İstişare okuması (kullanıcının sözü değil): el sonu tablosunda diğer oyuncularda "N taş · Istakayı gör" var; bitirenin elinde taş kalmadığı için onun satırında bakılacak bir şey yok. İstenen: bitirenin satırında "Istakayı gör" yerine **"Biten el"** — açınca o oyuncunun eli nasıl bitirdiği görülsün ve bunun bitiren el olduğu açıkça belli olsun.
- 📐 İş, önce tasarım, kod yok:
  1. Döküm: el sonu tablosu ve "Istakayı gör" bugün nasıl (gerçek koddan 812/1280); bitirenin satırı bugün ne gösteriyor; el sonunda elde hangi veri var (bitirenin yerdeki perleri, son attığı taş, bitiş türü: normal / okeyle / çift okey / elden bitme / çift eli), online'da sunucudan ne geliyor.
  2. "Biten el" görünümü, 2–3 seçenek: bitirenin perleri (kendi dizdikleri; başkasına işledikleri ayrı işaretli olabilir) + **bitiren taş** vurgulu (ortaya vurulan son taş; okeyle bitişte okey, çift okeyde iki okey) + bitiş türü ve çarpan rozeti. Elden Bitme'de tek seferde dizilen elin tamamı. Düğme/satır görünümü bitirene özel (ör. altın "Biten el" + kupa/bayrak simgesi), diğer oyuncularda "Istakayı gör" aynen.
  3. Kimse bitirmeden (deste bitince) biten elde bu düğme olmaz; izleme ekranı ve online/yerel aynı davranır.
  4. Bindirme ilkesi; hiçbir mevcut bilgi kaldırılmaz. Paket `docs/ui-cila/biten-el-74/`. Kullanıcı onayından sonra kod.

## 75 Yazılarda kesilme: "Ç"nin çengeli ve benzerleri (2026-12-08)

- 🔧 Kullanıcı (ekran görüntüsüyle; kendi sözleri): "bazı metin alanları dar, örnek olarak Ç harfinin alt kısmında kesik var, başka butonlarda da görmüştüm". Görüntü: "Odadan Çık" düğmesi, "Ç"nin çengeli alttan kesik.
- İstişare tahmini (doğrulanacak): yazı kutusunun yüksekliği yazı tipinin ölçülen satır yüksekliğine göre kesiliyor; taban çizgisinin altına inen parçalar (Ç, Ş, ç, ş, g, y, p, j) ve üste taşanlar (İ, Ö, Ü, Ğ noktaları/şapkaları) kutu dışında kalıyor. Kalın yazı + dış çizgi/gölge olan düğme etiketlerinde belirgin.
- İş (hata düzeltmesi; tasarım onayı gerekmez, yayın ayrı onay):
  1. Kök nedeni bul (ortak yazı yardımcıları `ui/text.ts` `txt` / `header` / `Button` etiketi; Phaser metin ölçümü, `padding`, `testString`/metrics, çizgi ve gölge payı).
  2. **Tek yerden, bütün yazılar için** düzelt (tek tek düğme yamamak değil); konumlar kaymasın (düzeltme öncesi/sonrası hizalama ölçümü).
  3. Otomatik tarama: bütün ekranlarda (menü, lobi, masa, el/oyun sonu, profil, görevler, rozetler, mağaza + önizleme, arkadaşlar, ayarlar, test araçları, öğretici) yazı nesnelerinin gerçek mürekkep sınırı ↔ kutu sınırı karşılaştırması; kesilen yazı sayısı önce/sonra. Türkçe sınama dizgisi: "ÇŞĞİÖÜ çşğıöü gjpqy".
  4. Kanıt: "Odadan Çık" ve taramada çıkan en kötü 5 örneğin öncesi/sonrası yakın görüntüsü (812 ve 1280; farklı cihaz piksel oranı 1 / 2 / 3).
- Bindirme ilkesiyle birlikte kalıcı denetim maddesi: **hiçbir yazı kendi kutusunda kesilmez.**

## 76 Rakip incelemesi: playkut.com ("KÜT Okey") + haftalık sıralama (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "bir rakibimiz belirdi, oyunu ne zaman çıakrdığını neleri yanlış yaptığını analiz edelim, playkut.com araştır, app store'da gördüm rakibimizden daha ön plana çıkmalıyız, haftalık leaderboard bizde de olmalı"
- **Ölçülen (2026-12-08; kaynak: playkut.com, App Store TR sayfası + açık lookup verisi, Google Play TR sayfası):**
  - App Store: "KÜT Okey: Online Tile Rummy", sağlayıcı I SEE U TECHNOLOGIES L.L.C-FZ; ilk çıkış **2026-10-19**; sürüm 1.10.4 (2026-12-03); 17 oy, 4,7; **400 MB**; yaş **18+**; uygulama içi satın alma; TR/EN/DE.
  - Google Play: "KÜT Okey: Canlı ve Sesli Oyun", geliştirici adı **Genesis Works** (App Store'dakinden farklı); **50+ indirme**, 7 yorum; PEGI 3.
  - Özellikler: yalnız Küt (kontratlı; 34 kontrat), tekli/eşli, 1/5/10 el, altı çip odası (100 → 1.000.000 çip), çip paketi satışı, kumbara, sesli + kameralı masa, yazılı sohbet (girişle), ikram gönderme, Kahve Ekibi (2–4 kişi), izleme, **haftalık lig (Bronz→Usta, çıkma/düşme) + hafta sonu eleme turnuvası**, 30 başarım, mühürlü dağıtım, reklamsız, Küt Okulu.
  - Site: 20+ rehber sayfası (kurallar, eller, yazboz, puan hesaplama, günün eli, masa hakemi), TR/EN/DE.
- **İstişare yorumu (yorumdur, ölçüm değil):**
  - Zayıf yanları: 7 haftada çok az oyuncu (Play 50+); 400 MB; 18+ ve çip odaları kumar havası veriyor; veri toplama geniş (izleme, konum, finansal bilgi paylaşımı); mağazada iki ayrı şirket adı; TR App Store'da başlık İngilizce; yorumda kural şikâyeti (ilk elde açma, 12-13-1) ve bağlantı/zorunlu güncelleme sorunu; 7 haftada 10 sürüm ve "ilk 3 oyunda sade lobi" → lobi kalabalık; web'de oynanmıyor.
  - Güçlü yanları: arama için içerik sitesi, reklamsızlık, yorumlara hızlı yanıt, haftalık lig + turnuva, arkadaş araçları.
  - Bizim farkımız: indirmeden tarayıcıda oynanır, küçük, kumar havası yok (KP satılmaz), kural doğruluğu ("Kural Okey"), sade ekran. Eksiğimiz: mağazada yokuz, haftalık yarış yok, içerik sitesi yok.
- 📐 **Haftalık sıralama (öneri; eski karar §E1 "Haftanın Oyuncusu" temel alınır):**
  - Puan yalnız **online oyunlardan**, **sunucuda** sayılır (istemci beyanı yok): 1. +10 · 2. +5 · 3. +2 · 4. +1, okeyle bitiş +2; eksi yok. Botla dolan masada puan gerçek oyuncu sayısıyla ölçeklenir (yalnız botlara karşı oyun sayılmaz).
  - Pazartesi 00:00 (TR) sıfırlanır; ilk 50 + "senin sıran"; ilk 3'e hafta rozeti + çerçeve + KP; geçen haftanın ilk 3'ü görünür.
  - Bindirme ve kesilme ilkeleri geçerli; uzun adlar kesilmeden sığar.
  - Açık sorular (tasarımla birlikte kullanıcıya): giriş sistemi beklenmeli mi yoksa bugünkü hesap kimliğiyle mi başlasın; lig kademeleri (Bronz→Usta) sonraya mı; Workers Free sınırı yeter mi (ölçülecek).
- İş: **tasarım paketi** `docs/ui-cila/siralama-76/` (menü girişi, tablo, senin sıran, hafta sonu ödül anı, boş hafta hâli; 812 ve 1280) + teknik plan (nerede sayılır, hile sınırı, Free plan yükü). Kod yok; onay sonrası.

## 77 Masada yazışma + galeriden profil fotoğrafı (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "masadakilerle yazışma, galeriden profil fotoğrafı koyma özelliği gelecek"
- İstişare notları (yorumdur; tasarımla birlikte kullanıcıya sorulacak):
  - Serbest yazı ve fotoğraf "kullanıcı içeriği"dir: mağazalar şikâyet et + engelle + denetim ister; küfür süzgeci (ad süzgeci §64 temel alınabilir), sohbeti kapatma ayarı, yaş/KVKK metni gerekir.
  - Fotoğraf: yayımlanmadan önce denetim (yapımcı onayı ya da otomatik), boyut küçültme, saklama yeri (Workers Free'de yer/istek sınırı ölçülecek), silme hakkı.
  - Hazır sözler + emoji herkese; serbest yazı ve fotoğraf için kimlik (giriş sistemi) şart mı — seçenekli sunulacak.
  - Masa ekranında bindirme yasağı: sohbet taşları, atılan taşları, süreyi örtmez (§66 uyarı şeridi dersi).
- İş: tasarım paketi `docs/ui-cila/sohbet-foto-77/` + teknik/denetim planı. Kod yok; onay sonrası.

## 78 İçerik sitesi: "gerçek Küt nasıl oynanır" (2026-12-08)

- ✅ Kullanıcı (kendi sözleri): "yanlış yaptıkları ve gerçek kütteki analizlerim şunlar gösterge ve okeyi belirleme var, sahte okey yok bu oyunda yapmışlar yanlış yapılmış, bizim oyundaki gibi olmalı, 12 13 1 yapılmamalı, burada yapılıyor. Buna benzer bir site yapalım, sitede nasıl olması gerektiği vesaire anlatılsın"
- Kural farkı (kullanıcı tespiti): gerçek Küt'te **gösterge ve okey belirleme yok, sahte okey yok**; **12-13-1 serisi yapılmaz**. Rakip bunları yapıyor; bizim oyun doğru olanı uyguluyor. (Rakibin sitesi de "iki sahte okey" ve 12-13-1'e izin verdiğini kendisi yazıyor.)
- İstişare şartları:
  - Sitedeki her kural cümlesi `packages/core` kodundan ve ISTISARE kural bölümünden **doğrulanarak** yazılır; tahmin yok.
  - Rakibin adı anılmaz, metni/tablosu/görseli kopyalanmaz; "yaygın yanlışlar" başlığıyla genel anlatılır (istişare önerisi; hukuki risk ve telif).
  - Her sayfada "Hemen oyna — indirme yok" düğmesi; örnek taşlar oyunun kendi çizimiyle.
  - Hızlı açılan düz sayfalar (oyun paketini yüklemeden), arama motoru için başlık/açıklama/site haritası; mobil öncelikli; bindirme ve kesilme ilkeleri.
- Önerilen sayfalar: Küt nasıl oynanır · Eller (kontrat listesi) · Puan hesaplama · Küt'te okey ve yaygın yanlışlar (gösterge/sahte okey yok, 12-13-1 yok) · Eşli Küt · Terimler · Sık sorulanlar · Küt ile 101/düz okey farkı.
- İş: tasarım paketi `docs/ui-cila/site-78/` (ana sayfa + bir kural sayfası + yaygın yanlışlar sayfası; 812 ve 1280) + sayfa listesi + her sayfanın metin taslağı + yayın planı (mevcut GitHub Pages altında mı, alan adı, oyunun adresi değişmez). Kod yok; onay sonrası.

### Kararlar §73 son 5 taş (2026-12-08)

- ✅ Görünüm: "B, düzeltmelerle (Recommended)" — son beşli elin başından kırmızı kuşaklı ve mühürlü. İstişare şartları (seçenek metninde kullanıcıya gösterildi): sıra bendeyken deste "çekilemez" gibi görünmesin (altın iç halka); kilitler telefonda büyütülsün.
- ✅ Yazı: "Her oyunun ilk kapanışında (Recommended)" — "İSTEK YOK" hapı ve bilgi şeridi oyunda bir kez; sonraki ellerde yalnız mühür ve kilit.
- İstişare denetimi (812 görüntüleri): bindirme ve kesilme görülmedi. Not: 812'de yuva kilitleri ~10 px, küçük; destenin üstündeki çapraz kuşak + kilit "deste kilitli" diye okunabiliyor.
- Kod onayı henüz yok (ayrı soruldu).
- ✅ Kod onayı §73 (2026-12-08): "Uygun, kodlansın" — B, iki düzeltmeyle (altın iç halka; kilitler büyütülür). Yalnız istemci. Yayın ayrı onay.
- ✅ Değişiklik §73 (2026-12-08; kullanıcı, kendi sözleri): "kilit görünümü olmayacak, sade olanı tercih edeceğiz" — **B'nin kod onayı geri alındı.** Hiçbir yerde kilit simgesi/mühür olmaz.
  - İstişare yorumu (yorumdur): önceki "sade" seçenek C yalnız kilitlerden oluşuyordu; kilit yasaklandığına göre yeni, kilitsiz sade görünüm gerekir. Tasarım turu: (S1) en sade — istenemeyen yuvadaki taş sönük, alınabilir taş altın, deste 5'ten itibaren sayının yanında 5 nokta kırmızı; başka işaret yok. (S2) S1 + köşedeki son beşlide baştan ince kırmızı kuşak (mühürsüz), ortaya girince o 5 katman kırmızı kenarlı. Deste "çekilemez" gibi görünmez. Yazı kararı aynen (her oyunun ilk kapanışında, kilitsiz).
  - Kod yok; görüntü → kullanıcı seçimi → kod.
- ✅ Seçim §73 (2026-12-08; kullanıcı, kendi sözleri): "812-s73-c5.jpg olan fotoğraftaki daha iyi" — **C görünümü, o görüntüdeki hâliyle** (deste değişmez; sayının yanında "İSTEK YOK" hapı; iki yuvanın yanında küçük işaret). S1/S2 turu iptal.
  - İstişare yorumu (yorumdur): önceki "kilit görünümü olmayacak" sözü destenin üstündeki kuşak + büyük mühür içindi; C'deki küçük işaretler görüntüde olduğu gibi kalır. Yazı kararı aynen (her oyunun ilk kapanışında). Kod onayı ayrı soruldu.
- ✅ Karar §73 (2026-12-08; kullanıcı, "C, görüntüdeki hâliyle kodlansın mı?" sorusuna, kendi sözleri): "ama her yere kilit koymaya gerek yok, sadece ortada belirtilse yeterli"
  - Sonuç: **yalnız ortada işaret** — destenin sayısının yanındaki "İSTEK YOK" hapı (812-s73-c-5 görüntüsündeki gibi). Yuvaların yanında ve köşedeki son beşlide kilit **yok**. Deste değişmez.
  - İstişare yorumları (yorumdur): (1) bu cevap C'nin bu değişiklikle kodlanmasına onay sayıldı; yayın ayrı onay. (2) Tek işaret ortadaki hap olduğundan hap **deste 5 ve altındayken her elde** görünür; "her oyunun ilk kapanışında" kararı yalnız üstteki bilgi şeridine uygulanır (aksi hâlde sonraki ellerde hiç işaret kalmaz). (3) İstenemeyen yuvadaki taşın sönük, alınabilir taşın altın görünmesi kilit değildir, kalır.

### Kararlar §72 B Küt Pass: dağıtım, hile, hesap, kod (2026-12-08)

- ✅ Dağıtım: "Uygun (Recommended)" — ücretsiz yol 6 taş · 12 taş arkası · 18 ıstaka · 24 masa · 30 çerçeve; pass yolunda üstün sürümler 3 · 9 · 15 · 21 · 30.
- ✅ Hile önlemi: "Günlük sınır + hız sınırı (Recommended)" — H1 + H2; çevrimiçi şart (H3) ilk ayın verisine göre sonra.
- ✅ Hesap: "Evet, hesap gerekir (Recommended)" — hesabı olmayan oyuncu "hesabını bağla" görür.
- ✅ Kod: "Usta setlerinden sonra kodlansın (Recommended)" — ücretsiz yol; ücretli yol "yakında". Sunucu + site; yayın ayrı onay.
- İstişare denetimi (812: pass, parca, pass-son, pass-ilk-odenmis): bindirme/kesilme görülmedi.
- İstişare şartları: eski istemcide bilinmeyen çerçeve ve rakip kartı (cleanPublicCard) varsayılana düşmeli — koddan doğrulanacak; pass alanı profilin dışında (eski istemcinin PUT'u silmesin); wrangler migration gerekmediği kodla doğrulanacak; Cloudflare ayarına dokunulmaz.

### §63 siyah taş: yeni bilgi + düzeltme işi (2026-12-08)

- 🔧 Kullanıcı (fotoğrafla; kendi sözleri): "bir kişi tarafından hâla siyah taş sorunu mevcut" — testerın sözü: "Islek tas ya yan cevırmek ıcın bastıgımda Yada acmak ıcın dokumdugumda Tasa bastıgım da oluyo kısaca" — kullanıcı: "denildi sadece ondaki taşlar oluyor botlarınki olmuyor"
- Fotoğraftan görülen (istişare gözlemi): Samsung tablet (Android, alt çubuk One UI), tarayıcıda thorehan.github.io; oyuncunun kendi açtığı iki perde ilk taş (1, 11) normal, yanındaki üçer taş **tam siyah düz dikdörtgen**; ıstakadaki ve rakiplerin taşları normal. Tarayıcı ve sürüm kesin değil.
- İstişare değerlendirmesi: görev chatinin §63 raporundaki en güçlü adayla (taş parıltısı `preFX.addGlow`; bazı Android GPU'larda nesne düz renkli dikdörtgene dönüyor) **örtüşüyor**: tetik dokunma/işlek/seçim, yalnız oyuncunun parıltı alan taşları, botlarınki değil. Kesin kanıt değil; cihazda doğrulanacak.
- İş (hata düzeltmesi, en öncelikli; yayın ayrı onay):
  - **D1:** parıltıyı GPU efektinden çıkar — tuvalde bir kez çizilen parıltı dokusu taşın arkasına; taşlarda ve masadaki 3 rozette `preFX` hiç kullanılmaz. Görünüm bugünküne olabildiğince yakın (önce/sonra görüntü: seçili sarı, işlek yeşil, önerilen mavi; 812 ve 1280).
  - Kodda başka `preFX`/`postFX` kullanımı var mı tara; varsa listele (aynı risk).
  - Fotoğraftaki durum tam olarak hangi nesne (yere açılmış perdeki işlenebilir taş parıltısı mı?) — koddan eşle ve raporda yaz.
  - Yeniden üretilemediği için: düzeltme yayınlanınca tester aynı cihazda dener; sonuç kullanıcıdan öğrenilir.

### Durum §75 yazı kesilmesi: düzeltme hazır (2026-12-08)

- Görev chati: dal yazi-75, commit 5b05aae (origin/main üstünde, ileri sarma). Kök neden: Phaser satır kutusunu sabit sınama dizgisine göre ölçüyor; Ç/Ş çengeli, İ/Ğ üstü ve düğme etiketinin gölgesi taşıp kesiliyordu. Düzeltme tek yerde (`ui/inkFit.ts`, bütün yazılar). Tarama 31 ekran: kesilen yazı 139 → 0; 906 yazıda konum kayması ±0,01 px.
- İstişare denetimi: `inkFit.ts` okundu (yalnız taşan yazıya boşluk, çapa düzeltmesiyle yer sabit); 812 önce/sonra kanıt görüntüsü görüldü. Ölçülmeyen: yazı boyuna göre çizilen panellerin konumu; gerçek telefonda deneme yok.
- Yayın onayı kullanıcıya soruldu.

### Yayın §75 yazı kesilmesi (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — istişare `git push origin 5b05aae:main` yaptı (8ef29be..5b05aae, ileri sarma). Canlı: `5b05aae-mxer5vm0` (2026-12-08T13:46Z). Yalnız istemci.
- Yayın öncesi temiz kopyada: typecheck, build tamam; core 317, server 14, client 9 geçti.
- 🔧 Not: `npm test` bu makinede yük altında iki kez "Timeout calling onTaskUpdate" (vitest işçi zaman aşımı) ile çıkış kodu 1 verdi; bütün testler geçmişti. Sebep §69 benzetim testi (≈73 sn, tek teste 44 sn kesintisiz). GitHub'da geçti ama yayın akışını kırabilir → **iş:** §69 benzetimini hafiflet/parçala (aynı iddialar, daha az tur ya da ayrı `test:slow`; yayın akışında hızlı küme). Küçük iş, sıradaki kod dalına eklenebilir.

### Durum §72 A kod: hazır (2026-12-08)

- Görev chati: dal usta-72-kod, commit 16f4449 (5b05aae üstünde, ileri sarma). İki usta seti (10 parça, satılmaz), Setler sekmesi, 4 KP seti (%25), 3 yeni KP parçası, set rozeti + ışıltı, toplu kutlama. Testler: core 317, server 14, client 20. wrangler.jsonc ve AccountDO değişmedi; core kimlik listesi değiştiği için başkalarının yeni ıstaka/çerçeveyi görmesi Worker yayınıyla olur.
- İstişare denetimi (812: setler-s1, kutlama-toplu, seti-al-gul, masa-lale, profil-isilti): yeni ekranlarda bindirme/kesilme görülmedi. Önceden var olan, bu işe ait olmayan yakınlıklar (görev chatinin ölçümü): rakip kutusunda mini ıstaka ↔ "14" 0 px, üst rakipte mini ıstaka ↔ "AÇMADI" −0,5 px, kural kartında açıklama ↔ "fazlalık" 0,5 px → **ayrı cila işi (§79 adayı)**.
- Sınanmayan: gerçek telefon; çevrimiçi odada başka oyuncunun yeni kimliği görmesi.
- Yayın onayı kullanıcıya soruldu (site + Worker).

### Yayın §72 A usta setleri + Setler sekmesi + KP setleri (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — istişare `git push origin 16f4449:main` yaptı (5b05aae..16f4449, ileri sarma). Site canlı: `16f4449-mxesfwu0` (14:22Z). Worker: yeni dağıtım 2026-12-08T14:22:07Z, %100 (sürüm 7e2e98b5…).
- Yayın öncesi temiz kopyada: typecheck, build tamam; core 317, server 14, client 20 geçti (core koşusunda bilinen "onTaskUpdate" zaman aşımı uyarısı yine çıktı; testler geçti).
- Canlıda sınanmayan: çevrimiçi odada başka oyuncunun yeni ıstaka/çerçeveyi görmesi; gerçek telefon.

### Durum §63 siyah taş D1: hazır (2026-12-08)

- Görev chati: dal siyah-63 (8283b43 §69 testi hafifletme + 2742342 D1), origin/main üstünde ileri sarılır. Kök neden adayı güçlendi: `preFX.addGlow` taşı FxPipeline'a alıyor, `preFX.clear()` geri almıyor → bir kez seçilen/işlek parlayan taş el boyunca ayrı çerçeve tamponundan çiziliyor; fotoğraftaki "ilk taş normal, üçü siyah" düzeni aynı ölçümle üretildi (pipeline farkı; siyahlık masaüstünde görünmüyor). Düzeltme: parıltı tuval dokusu (`ui/glow.ts`), istemcide preFX/postFX yasağı testle bekçili (`noFx.test.ts`). Testler: core 317, server 14, client 21. Yalnız istemci.
- İstişare denetimi: 812 yakın önce/sonra — parıltı görünümü çok yakın, bindirme yok. `812-sonra-okey`: "Sen bitirdi · Okey ×2 → cezalar ×2" alt yazısı arkadaki ipucu şeridinin ("Per diz · …") üstüne biniyor — büyük olasılıkla önceden var (D1 yalnız parıltıyı değiştirdi; ana dalda doğrulanmadı) → cila adayı §79'a eklendi.
- Kesin kanıt yok: gerçek Android cihazda denenmedi; yayın sonrası testerın tabletinde görülecek.
- Yayın onayı kullanıcıya soruldu.

### Yayın §63 siyah taş D1 + §73 son 5 taş (2026-12-08)

- ✅ Kullanıcı (soru: "Hangisi yayınlansın?"): "İkisi birlikte (Recommended)" — istişare `git push origin c2587d7:main` yaptı (16f4449..c2587d7, ileri sarma; içinde 8283b43 §69 testi hafifletme, 2742342 §63 D1, c2587d7 §73). Yalnız istemci.
- Yayın öncesi temiz kopyada: typecheck, build tamam; core 317, server 14, client 21 geçti; "onTaskUpdate" zaman aşımı artık çıkmadı.
- §73 kod denetimi (812: 5-an, ikinci-el-5): hap seçilen görüntüdeki gibi; ikinci elde şerit yok, hap var; istenemeyen yuvalar sönük. Sınanmayan: çevrimiçi el, animasyon-az görüntüsü, gerçek telefon.
- §63: kesin sonuç testerın Samsung tabletinde görülecek (kullanıcı soracak).
- Cila adayları (önceden var, bu işlere ait değil; §79 adayı): "Yan taşı almadı" / "KURALI AÇTI!" balonları üstteki perin taşlarının üstüne biniyor; okey kutlamasında alt yazı ipucu şeridine biniyor; rakip kutusunda mini ıstaka ↔ sayı.

### Durum + kararlar §72 B Küt Pass kodu (2026-12-08)

- Görev chati: dal pass-72-kod (c959b54 sunucu, 0136c90, bdbbaeb istemci, 78263b5 belge), origin/main üstünde ileri sarılır; push/deploy yok. Testler core 336, istemci 27, sunucu 14. Yerel sunucuyla denendi (puan sayımı, Al, tekrar Al, hesapsız akış). Wrangler göçü gerekmiyor (yeni DO sınıfı yok).
- İstişare denetimi (812: menu, pass-gercek, puan, masa-kis): bindirme/kesilme görülmedi.
- ✅ Başlangıç: "Ocak 2027 (Recommended)" — Kış Masalı 1 Ocak 2027'de açılır (takvim `{ 1: 'kis' }`; Şubat ayrı tema ya da boş — sonra kararlaştırılır).
- ✅ Çizimler: "Bir tasarım turu daha (Recommended)" — Kış Masalı 5 parça + üstün sürümler yakın görünümle; sonra yayın sorulur.
- İstişare kararı (teknik, kullanıcıya sorulmadı): aynı gün birden çok cihazda bot puanı için sunucunun en büyüğü alması kalır.
- **Yayından önce istişare şartı:** (1) masada bot eli bitince puan kancası tarayıcıda gerçek elle denenir; (2) worker yerelde `wrangler dev --local` ile çalıştırılıp pass uçları denenir (yalnız tip denetimi yetmez; `--remote` yok, Cloudflare ayarı yok); (3) Ocak dışındaki ayda menü kartının ne gösterdiği görüntüyle (Aralık'ta yayınlanırsa oyuncu ne görecek).

### Yayın §72 B Küt Pass (ücretsiz yol) + karar: tanıtım kartı (2026-12-08)

- Görev chati (yayın öncesi şartlar): takvim Ocak (e0f98b5); bot eli kancası gerçek elle denendi (0→2→14, sunucu aldı); worker `wrangler dev --local` ile kapalı ay 8/8, açık ay 17/17; kapalı ayda menüde kart yok, ekranda "Bu ay pass yok · Sıradaki pass: Ocak"; çizim turu (2634a75) — Kış Masalı 5 parça + üstün sürümler, Pass ekranında gerçek dokular.
- İstişare denetimi: çizim görüntüleri (atlas, atlas-ustun, 812 masa, 812 pass-12) — bindirme/kesilme görülmedi; yerel deneme girişi (`/__yerel/…`, `test-local-72-entry.ts`) canlı worker girişinde (`apps/worker/src`) yok; `wrangler deploy --dry-run` temiz.
- ✅ Kullanıcı: "Evet, yayınla (Recommended)" — istişare `git push origin 2634a75:main` yaptı (c2587d7..2634a75, ileri sarma). Site canlı `2634a75-mxez007b` (17:25Z); Worker yeni dağıtım 17:25:47Z %100 (e62bdb71…). Canlı denetim: `GET api.kuralokey.com/v1/pass` anahtarsız → 401 "Giriş gerekli." (uç canlıda).
- Yayın öncesi temiz kopyada: typecheck, build tamam; core 336, server 14, client 27.
- Pass 1 Ocak 2027 (İstanbul) açılır; o güne kadar kapalı. Canlıda sınanmayan: açık ay akışı (ancak 1 Ocak'ta), gerçek telefon.
- ✅ Kullanıcı: tanıtım kartı — "Evet, eklensin (Recommended)" ("Ocak'ta başlıyor · Kış Masalı"). Önce tasarım, ayrı yayın.

### Durum §72 B tanıtım kartı: tasarım (2026-12-08)

- Görev chati: dal pass-tanitim-72 (469e0c2), `docs/ui-cila/pass-tanitim-72/`. Kart Pass kartının yerinde ve boyunda; B (önerilen): Kar Taşı + Kar Tanesi üçlüleri; A: küçük set kolajı. Dokununca Pass ekranının kapalı hâli (set, beş parça ve kademeleri, puan nasıl toplanır). Görünme: pass kapalı ve sıradaki pass bir sonraki ay ise (bugünkü takvimde yalnız Aralık).
- İstişare denetimi (812): B net okunuyor; A telefonda leke gibi (görev chatiyle aynı görüş); kapalı ekranda bindirme/kesilme görülmedi. Şart: B'de hap ↔ kartın iç çizgisi ≈3 px, eşik 4 → kodda ≥4'e açılsın. Hesapsız satırı çizilmedi; kodda görüntüsü istenir.
- Kullanıcıya soruldu.
- ✅ Karar §72 B tanıtım kartı (2026-12-08): "B, kodlansın" (soru: "Tanıtım kartı B görünümüyle kodlansın mı?"). Dokununca Pass ekranının kapalı hâli (gösterilen görüntüdeki gibi). İstişare şartları: hap ↔ iç çizgi ≥4 px; hesapsız satırının görüntüsü. Yalnız istemci; yayın ayrı onay.

### Durum §72 B tanıtım kartı: kod hazır (2026-12-08)

- Görev chati: dal pass-tanitim-72, 20b43ce (origin/main üstünde ileri sarılır); yalnız istemci (pass.ts, ui/pass.ts, test). Şartlar: hap ↔ iç çizgi 5 px; hesapsız satırı çizildi; tarih testleri (31 Ara → 1 gün, 1 Oca → gerçek kart). Testler core 336, client 31.
- İstişare denetimi (812 kod-tanitim-menu, kod-hesapsiz-ekran): bindirme/kesilme görülmedi. Sınanmayan: gerçek telefon; 1 Ocak'taki dönüşüm yalnız testte.
- Yayın onayı kullanıcıya soruldu.

### Yayın §72 B tanıtım kartı (2026-12-08)

- ✅ Kullanıcı: "Evet, yayınla" — istişare `git push origin 20b43ce:main` yaptı (2634a75..20b43ce, ileri sarma). Yalnız istemci.
- Yayın öncesi temiz kopyada: typecheck, build tamam; core 336, server 14, client 31.
- Canlıda sınanmayan: gerçek telefon; 1 Ocak dönüşümü.

### Durum + kararlar §78 içerik sitesi (2026-12-09)

- Görev chati: dal site-78 (ec81f56), `docs/ui-cila/site-78/` — README, metin.md (9 sayfa, her kural cümlesinin kod/IST kaynağı), maket (düz HTML+CSS, betiksiz; 3 sayfa), görüntüler 1280/812/390. Ölçüm 9 durumda kesilme/taşma/bindirme 0.
- İstişare denetimi (1280-ana, 390-yanlislar): bindirme/kesilme görülmedi; rakip adı yok.
- ✅ Adres: "kuralokey.com (Recommended)" — ayrı statik Worker (kut-site, `apps/site/`). Panel adımlarını (Workers Builds bağlantısı, Custom Domain, eski DNS kayıtları) **kullanıcı** yapar; görev chati Cloudflare ayarına dokunmaz. Oyunun adresi değişmez.
- ✅ Kurallar: "Evet, oyundaki gibi (Recommended)" — 106 taş / 2 okey; elde kalan okey 25; deste biterse berabere; herkes kendi kuralını açar; okeyi almak için açmış olmak; 5 çift. Bu cevapla IST'deki S1, S3, S9, S10 ve IST:52 "varsayım"ları **kesinleşti** (kodda uygulanan hâl). Elden Bitme puanı (S4) sitede koddaki gibi yazılır.
- ✅ Fark sayfası: "Yalnız Küt'te ne var, ne yok (Recommended)".
- ✅ Ad: "Evet, kullanılsın (Recommended)" — "Küt (Amerikano)".
- 🔧 Bulgu (ayrı küçük iş): oyun içi kural metni (MenuScene ~2056) "İşlek taş … mavi parlar" diyor; gerçek oyunda işlek gösterilmiyor (yalnız öğreticide). Metin düzeltilecek.
- IST'de eskimiş satırlar (düzeltme notu): S5 "7 çift" → kod 5 çift; S8 istek süresi 8 sn → kod 9 sn; §26 C1 "ortada en az 2 taş" → kod "5 ve altında istek kapanır".
- Kod onayı kullanıcıya soruldu.

### Durum §76 sıralama ve §77 yazışma+fotoğraf: tasarım geldi, karar istişareye kaldı (2026-12-13)

- Görev chati: §76 dal siralama-76 (d60e480), §77 dal sohbet-foto-77 (f9aceee); ikisi de yalnız tasarım + plan.
- İstişare denetimi §76 (812: menu-kart, tablo, odul-1): bindirme görülmedi; düzeltilecekler: (1) kürsüde iki satırlı ad ↔ "142 puan" çok sıkışık; (2) ödül penceresinde 1.'ye "+600 KP" yazıyor, plan 1000/600/300 diyor — tutarsız; (3) ödül penceresi başlığının sağında gri üçgen artığı.
- §77 görüntüleri istişare tarafından henüz denetlenmedi.
- Kullanıcının 2026-12-13 notları (§80: N2, N25, N26) bu iki konuyu yeniden açıyor → kararlar §80 istişaresinde verilecek; kod yok.

## 80 Kullanıcı notları (2026-12-13) — İSTİŞARE BEKLİYOR, henüz iş açılmadı

- ✅ Kullanıcı (kendi sözleri): "haftalık reset geldi, yarıda kalmıştık ilk önce değişiklikleri tamamen bitir daha sonra istişare başlatacağız aldığım notlar bu şekilde: Aklıma gelenleri ve testk ettiklerimi her paragrafta ayrı ayrı belirttim"
- Notlar aynen (numaralar istişarenin; metin kullanıcının):
  - **N1** "Küt pass içindeki içerikler info butonu ile görülebilir olmalı, ne alınacağı belli değil."
  - **N2** "Profil resimleri hayvan olmayacak, birkaç tip insansı emojiler olsun, ana odak insanların fotoğraf koyması, ama buradaki fotoğraf takibi nasıl yapılacak, örnek olarak ıygunsuz fotoğraflar, cinsel veya vahşet içerikleri engellenmeli, bunun için otomatik günlük olarak tarama yapıp fotoğrafları silmek ve koyan kişiyi uyarıp birkaç gün fotoğraf koymama cezası mı verelim, nasıl yapılmalı?"
  - **N3** "Bazı botlara “xxmete” gibi nickler koyulacak ve bot olduğu belli olmayacak, oyuncu eğer çok botla karşılaşırsa hoşuna gitmeyebilir, bu tarz nickli botlara arkadaşlık isteği vesaire atılabilir ama doğal olarak kabul etmez, 15-20 çeşit bot yapalım ama henüz aktif etmeyelim oyun çıkış tarihinde koyarız veya öneri verirsin bu mantıklı mı değil mi istişare ederiz,"
  - **N4** "Taş yandan geldiğinde ve oyunculardan biri almadığında o taşı başka biri aldığında, animasyon olarak yandaki taş yandan almayan oyuncuya gidiyor gibi gözüküyor animasyon yanlış,"
  - **N5** "işlenen taş yere koy ile birlikte işlensin, bazı oyuncular taşı geri almak istiyor, animasyon olarak ilk önce işlekleri işlesin daha sonra perleri dizsin (burasını istişare edebiliriz, çünkü bu durumdan bazı oyuncular memnun bazıları değil, aslında yanlışıkla işlemenin geri dönüşü yok, bu düşünülebilir)"
  - **N6** "Puan tablosu verileri güncel değil, oyun sırasında işlek atan oyuncunun cezası sağ üstteki puan tablosunda cezaları yazılmıyor"
  - **N7** "Oyun sırasında rakiplere tıklayarak görebildiğimiz profil kartları güncellenecek, isteka, set, taşlar vesaire daha net gösterilecek, şu an isteka çok küçük gözüküyor bir anlamı yok gibi"
  - **N8** "Yeni gelen içerikler mini balon ile belirtilmeli, örnek olarak mağazaya yeni bir içerik geldiyse butonun sağ üstünde bir balon açılsın, oyuncu görene kadar da o bildirim kalsın, bunu genel olarak yemi olan her şey için yapalım, örnek olarak achievement kazanma ve görme, görev yapma haftalık görevlerin resetlenmesi vesaire, bütün bu içerikleri keşfet neler olabilir neler olmalı, hepsine gelecek."
  - **N9** "Günlük görev düzenlesin, ödüllü video izleme görevi iyi bir görev değil oyuncuyu bunu yapmaya yöneltmek veya başka bir görev vermek gerek, bu görev yerine ne gelebilir, videoyu zorla izletme kullanmamalıyız insiyarif olmalı, ödüllere içeriklere video daha çok koyalım, daha çok ödül sağlayalım, örnek olarak sadece art arda video izleyerek açılabilecek bir isteka olabilir vesaire,"
  - **N10** "İsteka parçaları mekaniği gelsin, oyundaki isteka çeşitliliği artınca sıradan olmayan(artık kostümler derecelenecek sıradan, seyrek, nadir… kaç çeşit olsun?) isteka parçaları oyun sonlarında keşfedilebilecek, 7 parçayı birleştiren istekaya veya o parçanın hedefine(isteka, taş arkası, masa, taşları herhangi bir eşyanın parçası olabilir) ulaşıp onu açabilecek, 7 günlük görev sonunda böyle bir hedef verilebilir, sadece kp vermek güzel gözükmüyor. Oyuncuyu oyunda tutmak ve daha sonradan girmeyi isteyeceği şeyleri bu şekilde tetiklememiz gerekiyor."
  - **N11** "Testerlar için isim sınırını kaldır, istediği uzunlukta yapabilsinler"
  - **N12** "Kozmetik olarak fazlalık eklentisini de kozmetikle bağdaştıralım, kozmetiğe göre stillensin"
  - **N13** "Seçtiğim taşları istekada belirli bir yere yerleştirmek istiyorum ama alanda taşlar olduğu için bıraktığımda taşlar rastgele yerlere yayılıyor, boş olan yere taşımam gerekiyor, dağılan taşlar"
  - **N14** "İOS 17 pro max telefonda tarayıcıdan açıp ana ekrana kaydet yaparak oyuna girdim, üst panelde eksik var ekran tam oturmuş değil, bütün cihazlarda uyumlu olmalı bu nasıl sağlanacwk"
  - **N15** "Yandan aldığım taş bende mevcutsa ve ortaya taş açarak koyduysam da taş atılamamalı çünkü yandan aldım, yandan 13 aldım 11 12 13 dizdim, bendeki 13 ü de atabildim, bu olmamalı"
  - **N16** "Bot kuralı Kırmızı ve sarı 7 ve iki okey ile açtı, elimde siyah ve mavi 7 var ve okeyleri alamıyorum pere işlenmez hatası var bu okeyler neden alınamıyor"
  - **N17** "Solumdaki kişi bana taş attığında taşı istemediğimde yani ortadaki taşa bastığımda Taş istenilme sorulduğunda alan kişi ortadan taşla alırken ben ortadan taşı çekmeden mi alıyor yoksa ben çektikten sonra mı, o sekans çok hızlı gösteriliyor, tam olarak anlayamıyorum, ilk önce ortadan taşla alacak kişi almalı daha sonra bana ortadan çekeceğim taş verilmeli"
  - **N18** "Online el sonunda sonunda maç kendiliğinden başlıyor, bu süre gösterilmiyor, geri sayım olsun"
  - **N19** "Atılacak taş olarak test için okeyi yana attım, Okey yana atılamaz, hata vermeli, elindeki okeyi atmaya çalışıyorsun gibi bir uyarı olsun,"
  - **N20** "El açılmadıysa her zaman okeysiz varyasyonları öner otomatik olarak hızlıca Öner yapıp açtım boş yere okeyli per açmış oldum ilk küt elinde 8 8 8 vardı fakat öneriyi bırakıp tekrar Öner yaptığımda okeyli 10 10 okey versiyonu önerdi"
  - **N21** "Sol üstteki kural yazan alan optimize edilsin uzun metinli ellerde kural kapalı açık ve takım bildirisi metni üst üste biniyor, kural ve takım metnini başka yollarla gösterebilir miyiz veya metin olarak yerleşim düzeni gerekli"
  - **N22** "2 3 ve okey perine 4 5 I aynı anda işleyemedim hem okeyini almak hem de 5 I işlemek tek seferde olabilir neden izin vermiyor, işlemeleri tek tek yapmam gerekti"
  - **N23** "Ana menüde mailbox iconu koyulacak sağ üst kısınlar boş gibi duruyor oralar uygun olabilir, mailbox yama notları güncellemeler, ödüller, hediye kodlarından çıkan ödülleri vesaire genel olarak kapsayacak, mailbox işe yaramayan bir yapıda değil aktif kullanılabilen yama notlarından vesaire sonra kullanıcılara bekletildiği için özür gibi mini kp ödülleri vesaire içerebilir, örnek olarak oyuncu daveti ödülleri orada birikebilir, bunun gibi fikirleri kapsayacak bir yapıda olacak, ilk mesaj olarak küt oyunununa hoşgeldin gibi bir mesajla açıklama yapıp oyun hakkında öneriler, oyun kuralları veya siteyi ziyaret etmek için internet sitesinin linkini vesaire koyabiliriz."
  - **N24** "Çift elinde botlar hâlâ taş almaya istekli değil örnek olarak mavi 1 attım kimse istemedi daha sonra ortadan bana mavi 1 geldi, ortada gelme ihtimali de var ortadan başka bir taşın çift olma ihtimali de var. Çift elinde istek olmadığı zaman atılan taşların saydam görünmesi hoş gözükmüyor taşlar üst üste ve saydam gözüküyor, burası biraz daha düzenlensin minik görsel sorunlar mevcut. Botlarda bir hata daha, çifti artığım taşı neden almadı, mavi 12 attım ortadan taş çekti mavi 12 tekrar attı, ortadan mı geldi yoksa çift almak mı istemedi bilmiyorım"
  - **N25** "Haftalık en iyi oyuncular tablosu olsun, son 5 karşılaşma geçmişi profilde veya haftalık tabloda gözükebilsin, bu sıralamayı neye göre yapalım oyunda ranked yok ranked lig puanı vesaire yok önerilerde bulun, ranked da gelsin mi"
  - **N26** "Profil resimleri, emojiler, ödüller klavye emojileri gibi görünmemelidir, bunlar için görsel tasarım yapılmalı, aksi takdirde emojiler oyunda güzel gözükmüyor"
  - **N27** "İstakayi seri dizmesini istedim ilk önce küt dizdi 13 mavi 13sarı 13kırmızı ve 11 12 sarıyı yan yana bıraktı, küt dizmesini istemedim ama küte öncelik verdi, 11 12 13 e önem vermeliydi, oto dizilimde gelişim gerekli"
- İstişarenin ön ayrımı (yorumdur; istişarede kesinleşir):
  - Hata / kural hatası adayı (koddan doğrulanacak): N4, N6, N14, N15, N16, N19, N20, N22, N24 (bot), N27, N13.
  - Küçük iyileştirme: N1, N11, N12, N17, N18, N21.
  - Tasarım + karar gerektiren büyük konular: N2, N3, N5, N7, N8, N9, N10, N23, N25, N26.
- "Yarıda kalan değişiklikler" için istişare yorumu (yorumdur): kullanıcı §78 sitesinin dört kararını verdi ("kuralokey.com", "Evet, oyundaki gibi", "Yalnız Küt'te ne var, ne yok", "Evet, kullanılsın"); "ilk önce değişiklikleri tamamen bitir" sözü sitenin kodlanmasını da kapsar sayıldı. Yayın ayrı onay ve kullanıcının Cloudflare panel adımları ister. §76/§77 kararları ve §80 notları istişareye kaldı.

## 81 İş kuyruğu — sistem hep çalışır (2026-12-13)

- ✅ Kullanıcı (kendi sözleri): "sürerken istişareye başlayalım, kaydet ve sırasıyla yapılacaklar oluşturup sistemi hep çalışır vaziyete sokalım"
- **Kalıcı çalışma kuralı:** görev chati bir işi bitirince raporunu verir ve **beklemeden** bu kuyruktaki sıradaki işi alır. Kuyruğun sırasını ve içeriğini yalnız istişare değiştirir (kullanıcı kararıyla). Hata düzeltmesi: kod dalda yazılır. Görünümü değiştiren iş: önce tasarım paketi. **Hiçbir şey kullanıcı onayı olmadan yayınlanmaz; push'u istişare yapar.** Görev chati kullanıcıya soru sormaz, Cloudflare ayarına dokunmaz.
- İşaretler: ⏳ sırada · 🔨 yapılıyor · 👁 kullanıcıya gösterilecek / onay bekliyor · ✅ yayında · 💬 karar bekliyor (kuyruğa girmedi).

### Kuyruk (sırayla)

| # | İş | Tür | Durum |
|---|---|---|---|
| K1 | §78 içerik sitesi kodu (apps/site, yayın yok) | kod | 👁 kod main'de (1bfab8c); kullanıcının Cloudflare panel adımı bekleniyor |
| K2 | Oyun içi kural metni "işlek mavi parlar" düzeltmesi + ISTISARE eskimiş satırlar | kod/belge | ✅ 1bfab8c |
| K3 | §74 "biten el" tasarımı | tasarım | 👁 dal biten-el-74 (46ad110): A/B/C seçimi bekleniyor |
| K4 | **Kural hataları** (tek dal): N15 yandan alınan taşın eşi atılamaz · N16 iki okeyli 4'lü kütten okey alınamıyor · N22 bir pere aynı anda birden çok taş işleme (okey alma + işleme tek seferde) · N19 okey yana atılamaz + uyarı · N6 işlek cezası puan tablosuna anında yazılsın. Önce koddan doğrula; kural ISTISARE ile çelişiyorsa yazmadan istişareye dön. Her biri için test. | kod | 👁 dal kural-hatalari-k4 (a2004ab): N15, N22, N6, N16-A kod + test. Karar dalı karar-n16-n19 (95fc8b5): N16-B + N19, kullanıcı onayıyla birleşir |
| K5 | **Masa görsel hataları**: N4 yan taş animasyonu alan oyuncuya gitsin · N17 istek sırası: önce yan taşı alan oyuncu (taşı + ortadan ceza taşını) alır, sonra sıradaki oyuncu ortadan çeker; okunur hızda · N13 seçili taşlar dolu yere bırakılınca dağılmasın (tasarım önerisiyle) · N24 görsel kısmı: Çift Eli'nde istenemeyen atılmış taşların saydam/üst üste görünümü | kod (N13 ve N24 görseli: önce görüntü) | 👁 dal masa-gorsel-k5: N4 + N17 kod (447025f); N13 ve N24-görsel tasarım (3ebc4d0), A/B(/C) seçimi bekleniyor |
| K6 | N14 iOS "ana ekrana ekle": üst panel/güvenli alan; bütün cihaz oranlarında tam oturma (çentik, dinamik ada, alt çubuk); ölçüm tablosu | kod | 👁 dal ios-guvenli-alan-k6 (d71c997): kod + 9 oranlı ölçüm tablosu; gerçek iPhone denemesi yayından sonra (kısayol yeniden eklenmeli) |
| K7 | **Öner / dizme / bot**: N20 el açılmadıysa Öner önce okeysiz çözümü önersin · N27 "seri diz" seri önceliği versin (11-12-13 varken 13'lü kütü tercih etmesin) · N24 bot kısmı: Çift Eli'nde botlar eşini tamamlayan yan taşı istesin | kod + benzetim testi | ⏳ |
| K8 | **Küçük iyileştirmeler**: N18 online el sonunda geri sayım · N1 Küt Pass ödüllerinde bilgi (i) ile içerik önizleme · N12 "fazlalık" eklentisi takılı kozmetiğe göre stillensin · N11 testerlar için ad uzunluğu sınırı kalksın (hiçbir ekranda kesilme/bindirme olmadan) · N21 sol üst kural alanı: uzun kural + kural açık/kapalı + takım yazısı binmesin | önce kısa tasarım, sonra kod | ⏳ |
| K9 | Cila: önceden var olan bindirmeler (balonlar ↔ per taşları, okey kutlaması alt yazısı ↔ ipucu şeridi, mini ıstaka ↔ sayı, kural kartı ↔ "fazlalık") | tasarım + kod | ⏳ |
| K10 | N8 "yeni" balonu sistemi: mağaza, rozet, görev, haftalık sıfırlama, pass, set, posta… için tek ortak bildirim rozeti; görülene kadar kalır; nerelere geleceğinin dökümü | tasarım | ⏳ |
| K11 | N23 posta kutusu (ana menü): yama notları, ödüller, hediye kodu ödülleri, davet ödülleri, hoş geldin mesajı + site bağlantısı; teknik plan (genel mesajlar / hesaba özel ödüller) | tasarım + plan | ⏳ |
| K12 | N7 rakip profil kartı: ıstaka, set, taşlar büyük ve net | tasarım | ⏳ |
| K13 | N26 kendi çizim simge takımı: profil resimleri, tepkiler, ödül simgeleri klavye emojisi olmasın; N2'nin "insansı profil resimleri" ile birlikte | tasarım (büyük) | ⏳ |
| K14 | §76 sıralama kodu + profilde son 5 karşılaşma (kararlar tam; günlük tavan 30, KP 1000/600/300, kürsüde ad ↔ puan aralığı, ödül başlığındaki gri üçgen). Yeni DO sınıfı = göç: wrangler.jsonc değişikliği açıkça raporlanır, yalnız yerelde denenir | kod | ⏳ |
| K15 | N10 nadirlik dereceleri (Sıradan · Seyrek · Nadir · Efsane) + parça mekaniği; parça parayla alınmaz | tasarım + plan | ⏳ |
| K16 | N3 bot kişilikleri: 15–20 oyun tarzı, kapalı bayrak; botları ele veren hiçbir bilgi depoya yazılmaz; gizli botlar sıralamaya/ödüle girmez | kod | ⏳ |
| K17 | N9 günlük görevler + isteğe bağlı video ödülleri | tasarım + plan | ⏳ |
| K18 | N2 + §77 şikâyet (report) sistemi + fotoğraf akışı güncellemesi + yapımcı inceleme listesi; şikâyet tek başına ceza vermez | tasarım + plan | ⏳ |

### Karar bekleyenler (istişarede konuşulacak; kuyruğa karardan sonra girer)

- 💬 N5 işleme ↔ "yere koy" davranışı (geri alma).
- 💬 N3 insan adlı botlar.
- 💬 N25 sıralamanın ölçütü, son 5 karşılaşma, ranked (+ §76 açık soruları).
- 💬 N10 nadirlik dereceleri + parça mekaniği.
- 💬 N9 günlük görev / video ödülleri.
- 💬 N2 fotoğraf denetimi (+ §77 açık soruları).

### İstişare §80 — kararlar, 1. tur (2026-12-13)

- ✅ N5 işleme ↔ "yere koy" (kullanıcı, kendi sözleri): "şimdilik böyle kalsın, daha fazla feedback sonrasında bu durumu ele alırız" — **değişiklik yok**; geri bildirim birikince yeniden açılır.
- ✅ N3 botlar: "Tam gizli" — bot olduğu hiçbir yerde yazmaz; arkadaşlık isteği yanıtsız kalır. Kullanıcının notundaki şart geçerli: "15-20 çeşit bot yapalım ama henüz aktif etmeyelim oyun çıkış tarihinde koyarız".
  - İstişare notları (yorumdur): (1) gizli botlar haftalık sıralamaya ve ödüllere girmez (sayım zaten yalnız doğrulanmış gerçek hesaplardan). (2) **Depo herkese açık**: bot ad listesi ve "bot" bayrağı açık kodda ya da bu dosyada durursa gizlilik kalmaz → ad listesi depoya yazılmaz; çıkışta sunucu tarafında gizli tutulacak bir yerden okunur (yöntem çıkıştan önce ayrıca kararlaştırılır). Şimdilik yalnız **oyun tarzı çeşitliliği** (15–20 kişilik: hız, risk, istek eğilimi) kodlanır, kapalı bayrakla. (3) Rakip "sıralamaya yalnız gerçek oyuncular girer" diye duyuruyor; biz de aynı sözü verebilmeliyiz.
- ✅ N25 sıralama: "Haftalık puan + son 5 maç; ranked sonra (Recommended)" — 1. +10 · 2. +5 · 3. +2 · 4. +1, okeyle bitiş +2; pazartesi sıfırlanır; profilde son 5 karşılaşma; ranked yeterli online oyuncu olunca ayrı karar.
- ✅ N10 nadirlik: "Dört derece (Recommended)" — Sıradan · Seyrek · Nadir · Efsane; Usta ve Pass parçaları ayrı etiket (satılmaz); parçalar yalnız oynayarak düşer, parayla alınmaz. Parça mekaniği (7 parça → eşya; 7 günlük görev serisi sonunda garantili parça) tasarım + plan olarak kuyruğa girer.

Kuyruğa eklenenler: **K14** §76 sıralama kodu (+ son 5 karşılaşma; kalan açık sorular 2. turda) · **K15** N10 nadirlik dereceleri + parça mekaniği (tasarım + plan) · **K16** N3 bot kişilikleri (15–20 oyun tarzı, kapalı bayrak; ad listesi depoya yazılmaz).

### İstişare §80 — kararlar, 2. tur (2026-12-13)

- ✅ N2 fotoğraf denetimi (kullanıcı, kendi sözleri): "B seçeneği olabilir, bununla birlikte report seçeneği de gelsin, bunlara özenle bakacağız, report sekmesinde oyuncunun hangi seçenekte reportlandığı, hile, uygunsuz ad vesaire seçenekler olacak, reportların gerçekliği tespit edilecek, öyle herkes reportlandığında ban yerse yanlış banlar da olabilir, Fotoğraf konusunda ise böyle yapalım ama uygunsuz fotoğrafın olabildiğince kısa sürede silinmesi gerekli"
  - Sonuç: fotoğraf **hemen yayınlanır**, otomatik tarama uygunsuzu siler ve ceza verir (B: "Önce yayınla, günlük tara"); **şikâyet (report) sistemi** gelir: nedenli (hile, uygunsuz ad, uygunsuz fotoğraf, küfür… ), yapımcıya düşen inceleme listesi; **şikâyet tek başına ceza vermez**, gerçekliği incelenir.
  - İstişare önerileri (yorumdur; tasarımda gösterilecek): "olabildiğince kısa sürede" için tarama günde bir yerine **yüklemeden hemen sonra** (+ günlük ikinci geçiş); şikâyet eden oyuncu o fotoğrafı anında görmez olur; birkaç ayrı oyuncudan şikâyet gelen fotoğraf inceleme bitene kadar herkese gizlenir (bu ceza değildir, geri alınır); ceza kademesi 3 gün → 30 gün → kalıcı fotoğraf yasağı (yalnız doğrulanmış ihlalde). Yasa dışı içerik ve yaş sınırı için hukukçu görüşü gerekir.
- ✅ N9 video: "Oyun görevi + isteğe bağlı video (Recommended)" — video görevi kalkar, yerine oyun görevi; video hep isteğe bağlı (ödülü ikiye katla, günlük ödülü yenile); toplam izlemeyle açılan özel ıstaka (ör. 30 video).
- ✅ §76 kimlik: "Bugünkü hesapla başlasın (Recommended)".
- ✅ §76 sayım: "Yalnız eşleştirme; kısa oyun yarı puan (Recommended)" — arkadaş odaları sayılmaz.
- İstişare kararları (teknik; kullanıcıya sorulmadı): günlük tavan 30 oyun; lig kademeleri sonra (N25 ile aynı); KP ödülleri 1000/600/300 (ödül penceresindeki "+600" hatası düzeltilir); kürsü ad ↔ puan aralığı açılır; üç hafta çerçevesi K13 simge/çizim işiyle birlikte.

Kuyruk güncellemesi: **K14 §76 sıralama kodu** artık kararları tam (sunucu + site; yeni DO sınıfı için göç gerekir → yayın öncesi ayrıca denetlenir) · **K17** N9 görevler + video ödülleri (tasarım + plan) · **K18** N2 + §77 şikâyet (report) sistemi + fotoğraf akışı güncellemesi + yapımcı inceleme listesi (tasarım + plan). §77'nin kalan soruları (serbest yazı kime açık, yaş sınırı, aydınlatma metni) 3. turda.

### Durum K1 site kodu + K2 işlek metni: hazır (2026-12-13)

- K1 (görev chati): dal site-78-kod, a03f61e; `apps/site/` (9 sayfa + 404 + sitemap + robots; bağımlılıksız `build.mjs`; ayrı `apps/site/wrangler.jsonc` "kut-site"). Kökte yalnız `package.json`'a "site" betiği; deploy.yml ve kök wrangler.jsonc değişmedi. Ölçüm 30 durumda kesilme/taşma/bindirme 0; bağlantı denetimi temiz. Gözlem: kuralokey.com bugün 404 veriyor (istişare de curl ile doğruladı) — DNS GitHub Pages'e bakıyor, kökte yayın yok.
- İstişare denetimi (812 ne-var-ne-yok, 390 kut-elleri): bindirme/kesilme görülmedi.
- K2 (görev chati): dal islek-metin, e79cc17; MenuScene kural metni + TableScene uyarısı (iki satır, yalnız metin). İstişare önce/sonra satır görüntüsünü gördü.
- Yayın için kullanıcının Cloudflare panel adımları `apps/site/README.md`'de. Yayın/ana dala alma onayı kullanıcıya soruldu.

### Yayın K1 site kodu (ana dala) + K2 işlek metni (2026-12-13)

- ✅ Kullanıcı: site kodu "Evet, ana dala al (Recommended)"; işlek metni "Evet, yayınla (Recommended)".
- İki dal ayrı uçlardaydı (a03f61e, e79cc17) → istişare birleştirme commit'i 1bfab8c yaptı ve `git push origin 1bfab8c:main` (20b43ce..1bfab8c, ileri sarma). Oyun canlı: `1bfab8c-mxlpe4l9` (10:31Z); sunucu ayakta.
- Yayın öncesi temiz kopyada: typecheck, build tamam; core 336, server 14, client 31; `npm run site` 9 sayfa + 404 üretti.
- **Site henüz yayında değil**: kuralokey.com 404 veriyor; kullanıcının Cloudflare panel adımları bekleniyor (`apps/site/README.md`).

### Durum K1 site yayını: kut-site açıldı ama yanlış kodu sunuyor (2026-12-13)

- Kullanıcı: "kut-site açtım, sırada yapılacaklar neler,"
- İstişare denetimi (dışarıdan, yalnız okuma): `kut-site` Worker'ı 10:39Z ve 10:40Z'de dağıtılmış; geçici adresi (`kut-site.…workers.dev`) her yolda `kut-server ok (cloudflare)` döndürüyor → **site dosyaları değil, oyun sunucusunun kodu** dağıtılmış. Olası sebep: derleme ayarında "Root directory" `apps/site` değil (boş/kök) kaldı; kökteki `wrangler.jsonc` kullanıldı. kuralokey.com hâlâ GitHub 404'ü veriyor (DNS ve alan adı adımları henüz yapılmadı — iyi ki yapılmadı).
- Yapılacak (kullanıcı, panelde): kut-site → Settings → Build → Root directory = `apps/site`, deploy komutu `npx wrangler deploy`; yeniden dağıt. İstişare geçici adreste ana sayfanın ve `/kut-elleri`'nin açıldığını, bilinmeyen adresin 404 verdiğini doğrular; **ancak ondan sonra** DNS ve Custom domain adımları.
- Not: yanlış dağıtım oyun sunucusunun ikinci bir kopyasını (kendi boş Durable Object'leriyle) oluşturdu; oyuna bağlı değil, oyuncuları etkilemez. Doğru dağıtımdan sonra kalan boş nesnelerin temizliği gerekip gerekmediğine görev chati bakacak (panel işlemi kullanıcıya kalır).
- Kullanıcı: "root directory apps/site yaptım, kontrol et" — istişare denetimi (2026-12-13): kut-site hâlâ `kut-server ok (cloudflare)` sunuyor; son dağıtım 10:40Z, ayar değişikliğinden sonra **yeni dağıtım yok**. Ayar tek başına yeniden dağıtmaz; yeniden dağıtım gerekli (panelde "Retry deployment" ya da ana dala yeni bir commit).
