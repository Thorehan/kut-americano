# Mobil hazırlık (K30 adım 0 + adım 1)

Durum: 14.12.2026. Kod okunarak ve resmî sayfalardan derlendi. Adım 0 yalnız durum ve yol haritasıydı. Adım 1'in kod değişiklikleri hemen aşağıdaki bölümde; bayraklar kapalı olduğu için web davranışı değişmez.

Kurallar:
- Her mağaza/kural iddiasının yanında kaynak bağlantısı var.
- Resmî sayfadan doğrulanamayan her şey **DOĞRULANMADI** diye işaretli.
- "(yorum)" yazan yerler kaynak değil, bizim çıkarımımızdır.

Kullanıcı kararları (K30):

| Konu | Karar |
|---|---|
| Hesaplar | Hiçbiri açık değil |
| Gelir | Ödüllü reklam + satın alma birlikte |
| iOS derlemesi | GitHub'ın Mac makineleri |

Site bağımlılığı: sitedeki "indirmeye gerek yok" düğmesi mağaza bağlantılarına dönecek. Bu iş `apps/site`'tadır; bu belge siteye dokunmaz.

---

## K30 adım 1: yapılanlar (dal `mobil-k30-adim1`)

Hiçbir hesap, anahtar ya da Cloudflare ayarı yok. Deploy yok. Gerçek kimliklerin hepsi derleme anındaki ortamdan (GitHub Variables/Secrets) gelir, depoda yok.

### Paketler

npm kayıt defterinden, tam sürümle kuruldu:

| Paket | Sürüm | Boyut (açılmış) | Not |
|---|---|---|---|
| `@capacitor/ios` | 8.6.2 | 410 628 B | Bizdeki `@capacitor/core` 8.6.2. 8 dalının sonu 8.7.1, ama o core ^8.7.0 istiyor; core'a dokunmamak için 8.6.2 seçildi. |
| `@capacitor-community/admob` | 8.5.1 | 1 023 930 B | Capacitor 8.5+ ister. Google Mobile Ads Android 25.4, iOS 13.11, UMP 4.0. |
| `@revenuecat/purchases-capacitor` | 15.2.0 | 666 402 B | Peer `@capacitor/core >=8.0.0`. Web'i desteklemez: yalnız mobilde yüklenir. |

Kilit dosyasına yalnız bu üçü ve kendi bağımlılıkları eklendi (+136 satır).

### iOS projesi: Mac'siz

- `npx cap add ios` **Windows'ta çalıştı**. Proje SPM ile üretildi (CocoaPods yok); 4 eklenti `CapApp-SPM/Package.swift`'te. Proje `apps/client/ios` altında depoda.
- Info.plist:
  - yalnız yatay (iPhone + iPad), Android'deki `sensorLandscape` gibi; iPad'de `UIRequiresFullScreen`;
  - `GADApplicationIdentifier = $(ADMOB_APP_ID)`: varsayılan Google'ın örnek kimliği, gerçeği iş akışında `KUT_ADMOB_APP_ID_IOS`'tan;
  - `SKAdNetworkItems`'ta yalnız Google'ın kendisi (`cstr6suwn9`). Diğer ağlar aracılık (mediation) açılırsa eklenir;
  - `ITSAppUsesNonExemptEncryption = false`: yalnız HTTPS/WSS kullanılır, her yüklemede ihracat sorusu çıkmaz (yorum).
- Derleme: `.github/workflows/ios.yml` (aşağıda b).

### Reklam: `apps/client/src/ads.ts`

- Tek arayüz `RewardedAds`: `ready`, `showRewarded`, `privacyOptionsRequired`, `showPrivacyOptions`.
- Web, ya da `VITE_ADS` boş: bugünkü simülasyon (`ui/videoAd.ts`) aynen. Web paketinde AdMob kodu hiç yok (derlemede ölü dal olarak atılıyor; denetlendi).
- Mobil + `VITE_ADS=admob`:
  1. `initialize`;
  2. UMP `requestConsentInfo`;
  3. gerekiyorsa `showConsentForm`;
  4. iOS'ta ardından ATT: durum `notDetermined` ise `requestTrackingAuthorization` (istişare kararı: UMP'den sonra). Info.plist'te `NSUserTrackingUsageDescription` var;
  5. `canRequestAds` değilse reklam istenmez;
  6. `prepareRewardVideoAd` → `showRewardVideoAd`; ödül `Rewarded` olayıyla, kapanış `Dismissed`/`FailedToShow` ile beklenir.
- Birim kimliği `VITE_ADMOB_REWARDED_ANDROID` / `VITE_ADMOB_REWARDED_IOS`'tan gelir. Yoksa Google'ın TEST birimi kullanılır ve istek test olarak işaretlenir.
- SSV: istekte `ssv.userId` = hesap kimliği, `ssv.customData` = `neden:nonce`.
- AdMob panelinde kumar reklamı kategorisi kapatılır (kullanıcı kararı: simüle kumar dürüstçe beyan edilir). Bu bir hesap ayarı; kodda yok.
- Gizlilik seçenekleri düğmesi (AB): arayüze henüz bağlı değil. Ayarlar'a eklenmesi bir tasarım işidir.

### SSV ucu (Worker): `apps/worker/src/ssv.ts`

- `GET /ssv/admob`. `ADMOB_SSV=on` olmadıkça 404 döner.
- Gizli anahtar gerekmez: Google'ın açık anahtarları (`verifier-keys.json`, 12 sa önbellek) kullanılır.
- İmzalanan bayt: ham sorgu, `&signature=` öncesine kadar. ECDSA P-256 / SHA-256, DER → WebCrypto'nun r‖s biçimine çevrilir.
- Ayrıca denetlenir: zaman (1 sa), işlem kimliği biçimi, `signature`/`key_id` sonda mı.
- Google 200 bekler: geçersiz istek de 200 alır, ödül yazılmaz.
- **Ödül yazma bağlı değil** (adım 2): `user_id` hesabına, `transaction_id` tek kullanımlık, miktar sunucuda nedenden. Reklamın `reward_amount`'una güvenilmez.
- Deneme `apps/worker/test-local-ssv.ts`: geçici anahtarla 11/11 geçti. Google'ın gerçek anahtar dosyaları (canlı 1 anahtar, test 2 anahtar) da içe aktarıldı.
- `wrangler.jsonc` değişmedi; yeni DO yok.

### Satın alma: `apps/client/src/store.ts` (iskelet)

- Arayüz `Store`: `products`, `buy`, `entitlements`, `restore`.
- Web: hiçbir şey yok.
- Mobil + `VITE_STORE=revenuecat` + `VITE_RC_KEY_ANDROID`/`VITE_RC_KEY_IOS`: RevenueCat. `appUserID` = hesap kimliği (hak hesapla gelir).
- Hiçbir ekrana bağlı değil. Mağaza ekranı ayrı bir tasarım işi.

Ürün önerisi. Kimlikler taslak; **fiyatlar kullanıcının kararı**:

| Ürün | Kimlik (taslak) | Tür | Hak | Not |
|---|---|---|---|---|
| ~~Reklamsız~~ | ~~`kut_reklamsiz`~~ | — | — | **ÇIKARILDI** (kullanıcının ürün seçimi: Küt Pass'in ücretli yolu + kozmetik paketleri). `store.ts` iskeletinden de kaldırıldı. |
| Kozmetik paket 1 | `kut_paket_1` | tüketilmeyen | `paket_1` | taş arkası + çerçeve |
| Kozmetik paket 2 | `kut_paket_2` | tüketilmeyen | `paket_2` | |
| Ücretli Küt Pass yolu | `kut_pass_ay` | yenilenmeyen | `pass` | Tek seferlik sezon bileti, kendiliğinden yenilenmez (karar K4). |

### Satış kararları (23–24 Aralık 2026)

- **K1 · Satın alınan masaya girmez:** parayla alınan hiçbir şey masa girişine ya da pota dönüşemez. Masaya yalnız oynayarak kazanılan KP girer.
- **Satış biçimi:** görünümler doğrudan parayla satılır (24 Aralık). İlk sürümde ayrı birim yok.
- **Önce yalnız görünüm (24 Aralık):** ilk sürümde KP paketi yok. KP satışı kapatılmış değil, sonra yeniden bakılacak (21 Aralık tarihli "KP satılacak" kararı o zamana kaldı). "KP Al" ekranındaki KP paketleri, ilk alım KP'si ve görünüm paketlerinin içindeki KP ilk sürümde satışa açılmaz.
- **Aynı görünüm KP ile de alınabilir (24 Aralık):** biriktirmek istemeyen parayla alır.
- **Parayla alınan KP'ye dönmez:** "sende varsa yerine KP" kuralı yok; iade yalnız görünümü geri alır; parayla alınan parça KP ödüllü rozete (Koleksiyoncu) sayılmaz. Parçanın KP ile mi parayla mı alındığı ayrı tutulur; parayla alınanı yalnız sunucu yazar.
- **K3 · Yaş beyanı:** yalnız ilk satın almadan önce istenir. Oyunun başka yerinde sorulmaz.
- **K4 · Küt Pass:** tek seferlik sezon bileti; abonelik değil.
- Bunun sonucu: satılan paketlerin ve ücretli Pass yolunun içinde masada kullanılabilen KP bulunmaz.

### Bağlantı ve sürüm

- `capacitor.config.ts`: `android.minWebViewVersion = 87`.
- App `resume` olayı → `connection.resumeCheck()`:
  - soket yoksa bekleme atlanıp hemen bağlanılır;
  - varsa ping gider, 4 sn'de yanıt yoksa ölü sayılıp kapatılır;
  - yeniden bağlanınca jetonla `rejoin`, sunucu masayı yeniden yollar.
- Sürüm adı iş akışından gelir: `KUT_VERSION_PREFIX` (varsayılan `0.6`) + `.` + çalıştırma no. Android'de `KUT_VERSION_NAME`, iOS'ta `MARKETING_VERSION`.
- AdMob uygulama kimliği:
  - Android: `manifestPlaceholders.admobAppId`, CI'da `KUT_ADMOB_APP_ID_ANDROID`; yoksa örnek kimlik. Eklenti kuruluyken kimlik eksikse uygulama açılışta çöker.
  - iOS: `ADMOB_APP_ID` derleme ayarı.
- `android.yml` artık `mobil-*` dallarında da çalışır: dal push'lanınca deneme APK'sı üretilir.

### Denenmeyenler

- **Android deneme APK'sı: denenmedi.** Bu bilgisayarda Android SDK ve Java yok. Push olmadığı için `android.yml` de çalışmadı. Dal push'lanınca `mobil-*` tetiği APK'yı üretir.
- **iOS derlemesi: denenmedi.** Mac yok, push yok. Gizli değişken yokken `ios.yml` imzasız simülatör derlemesi yapar: ilk push'ta "derleniyor mu" görülür.
- Gerçek cihazda reklam/izin formu: denenmedi.

---

## (a) §13'ün 8 adımı: koddaki gerçek durum

### Cihaz testi (Firebase Test Lab)
- `.github/workflows/cihaz-testi.yml`: yalnız elle başlar (Actions → Cihaz testi (Android) → Run workflow). `KUT_TESTLAB_ANAHTAR` ve `KUT_TESTLAB_PROJE` gizli değerleri yoksa hata vermeden atlanır.
- Kendi deneme APK'sını derler; bu APK oyun sunucusuna bağlanmaz, mağaza ve reklam kapalıdır.
- Robo tuvaldeki düğmeleri göremez, yarı rastgele dokunur: çökme ve açılış denetimidir, oyun denetimi değil.
- Test Lab 30 Eylül 2027'de kapanıyor; yerine gelen Developer Device Platform faturalı hesap ister ([SSS](https://firebase.google.com/docs/test-lab/migrate-faq)).

### Sanal telefonda oyun testi
- `.github/workflows/sanal-telefon.yml`: yalnız elle başlar. Hesap, anahtar, kota istemez. Oyun üç sanal Android telefonunda kendi kendine bir Botlarla Oyna Kısa oyunu oynar; görüntüler ve kayıtlar koşunun eklerindedir.
- Geçme ölçütü: oyun baştan sona biter, sayfada yakalanmamış hata yok, uygulama kapanmaz, uzun süre hamlesiz kalmaz.
- Kendi kendine oynama kodu yalnız `VITE_KENDI_OYNA` ile derlenir. Yayın derlemelerinde bulunmadığını `tools/cihaz-testi/paket-denetle.mjs` her koşuda denetler.
- Yakalamadıkları: gerçek ekran kartı ve sürücü hataları, gerçek hız, ısınma ve pil, üretici arayüzleri (Samsung, Xiaomi), çentik ve yuvarlak köşe, parmakla sürükleme, titreşim ve ses, arama ya da uygulama değiştirme, zayıf mobil bağlantı, online oyun, reklam, mağaza, iPhone.

### Android paketi

| Konu | Durum | Nerede / not |
|---|---|---|
| Android projesi | ✓ | `apps/client/android`, Capacitor `^8.6.2`, appId `com.kuralokey.app` (ilk yüklemeden sonra değişmez) |
| Derleme | ✓ | `.github/workflows/android.yml`: her push'ta deneme APK'sı; gizli değişkenler tanımlıysa imzalı AAB |
| İmza | ✓ (anahtar yok) | `app/build.gradle` `signingConfigs.release` ortam değişkenlerinden okur. Gizli değişken adları: `KUT_KEYSTORE_BASE64`, `KUT_KEYSTORE_PASSWORD`, `KUT_KEY_ALIAS`, `KUT_KEY_PASSWORD`. Anahtar henüz üretilmedi. |
| versionCode | ✓ | `KUT_VERSION_CODE` = GitHub çalıştırma numarası (her yüklemede artar) |
| versionName | ⚠ | `KUT_VERSION_NAME` iş akışında verilmiyor, her derleme `0.6.0` çıkar. Etiketten ya da `package.json` sürümünden beslenmeli. |
| Hedef / en düşük SDK | ✓ | `variables.gradle`: target 36, compile 36, min 24. Play'in güncel şartı API 36'dır; son tarih 31.08.2026 idi, uzatma 01.11.2026'da bitti ([Play hedef API](https://support.google.com/googleplay/android-developer/answer/11926878)). |

### minWebViewVersion 87

Durum: **✓ adım 1'de yazıldı** (`android.minWebViewVersion: 87`). Önceki durum:
- `capacitor.config.ts`'te `android.minWebViewVersion` yoktu. Capacitor'ın varsayılanı geçerli: daha eski WebView'de uyarı ekranı çıkar. Varsayılanın sayısı bu belgede doğrulanmadı.
- Ekran denetiminin uyum taraması Chrome 87'ye göre yapılıyor (`tools/ekran-denetimi/uyum.mjs`).
- Öneri: `minWebViewVersion: 87` yazılsın. Böylece taranan alt sınır ile uygulamanın kabul ettiği alt sınır aynı olur.

### Görünüm ve dokunma

| Konu | Durum | Nerede / not |
|---|---|---|
| İkon / açılış ekranı | ✓ | `res/mipmap-*` (Çini KÜT taşı, uyarlanabilir ikon + tek renk), `res/drawable/splash.png` (üç taş). `@capacitor/splash-screen` eklentisi yok: açılış ekranı sistemin statik açılış görselidir. `store/icon-512.png` ve `icon-1024.png` var. |
| Yatay kilit | ✓ | Android: `AndroidManifest.xml` `screenOrientation="sensorLandscape"`. iOS (adım 1): Info.plist yalnız yatay. |
| Güvenli alan | ✓ | `index.html` `viewport-fit=cover` + `env(safe-area-inset-*)`, `src/viewportFit.ts`. Kullanıcı gerçek iPhone'da denedi (K24). |
| Geri tuşu | ✓ | `src/native.ts`: açık sahnenin `onBack()`'i; kimse karşılamazsa `App.minimizeApp()` |

### Arka plan / ön plan (N38 dersi)

- Bugün: `appStateChange` yalnız sesi durdurur ve sürdürür (`src/native.ts`).
- WebSocket kapanırsa `net/connection.ts` kendisi yeniden bağlanır. Dönüşte sunucu **yalnız durumu** yollar (olay yok).
- N38'in dersi: masa görünümü olaydan değil durumdan uzlaşmalı.
  - El başı/el sonu uzlaştırmasının ilk düzeltmesi yayında (ebe0f73).
  - Aynı sınıfın taraması ayrı dalda yapıldı (K29 devamı).
- ✓ Adım 1: `App` `resume` olayında bağlantı hemen yoklanıyor (`connection.resumeCheck()`: ping; cevap yoksa yeniden bağlan). Böylece işletim sisteminin sessizce kestiği bağlantı, ilk dokunuşu beklemeden yenilenir.
- iOS'ta `resume` / `pause` sırası Android'den farklıdır. iOS projesi kurulunca ayrıca denenmeli.

### Bağlantı, çevrimdışı ve güncelleme

| Konu | Durum | Nerede / not |
|---|---|---|
| Davet bağlantısıyla açma (deep link) | ✗ | Manifest'te `intent-filter` (App Links) yok, `appUrlOpen` dinleyicisi yok. Gerekenler: Android `assetlinks.json`, iOS `apple-app-site-association` (ikisi de kuralokey.com'da, yani site/Worker işi), manifest/entitlement, `App.addListener('appUrlOpen')` ile oda koduna git. |
| Çevrimdışı / bot oyunu | ✓ | Web derlemesi uygulamanın içine gömülü (`webDir: 'dist'`); botlu oyun yerel denetçiyle (`controller.ts`) ağsız oynanır. Yazı tipleri `@fontsource` ile paketin içinde. |
| Güncelleme bildirimi | ⚠ | `src/update.ts`: `enabled = !isNative`, mobilde kapalı (doğru: güncelleme mağazadan gelir). Eksik olan, sunucunun eski istemciyi tanıması. Öneri: el sıkışmada protokol sürümü gönderilsin; desteklenmeyen sürüme "Mağazada güncelle" kartı açılsın (Play In-App Updates / App Store bağlantısı). |

### §13 adım özeti

| # | Adım | Durum |
|---|---|---|
| 1 | Görsel kimlik | ✓ (Çini) |
| 2 | Mobil paket | Android ✓. iOS ✗. Deep link ✗. minWebView kararı açık. |
| 3 | Hesap + bulut profil + hesap silme | Anonim cihaz hesabı + sunucuda profil ✓. Uygulama içi "Hesabı Sil" ✓ (`MenuScene`, `DELETE /v1/account`). E-postayla koruma taslakta (`docs/hukuk/giris-aydinlatma-ve-sorular.md`). |
| 4 | Yasal sayfalar ve formlar | KVKK aydınlatma taslağı var. Gizlilik politikası, şartlar ve web silme sayfası yok (bkz. f). |
| 5 | Reklam + satın alma | Yalnız simülasyon (bkz. d, e) |
| 6 | Mağaza sayfaları | Yalnız ikonlar (bkz. g) |
| 7 | Kapalı test 12 kişi / 14 gün | Hesap yok (bkz. i) |
| 8 | Yayın | — |

---

## (b) iOS: GitHub Actions macOS iş akışı (`.github/workflows/ios.yml`)

Apple'ın asgarisi:
- 28.04.2026'dan beri yüklemeler **Xcode 26+ / iOS 26 SDK** ile yapılmalı.
- 09.09.2026'dan beri en düşük hedef iOS 13. Bizde 15 (Capacitor 8).
- Kaynak: [Apple upcoming requirements](https://developer.apple.com/news/upcoming-requirements/).

Mac makineleri:
- `macos-26` (arm64): Xcode 26.0.1–26.6, varsayılan 26.6 ([imaj](https://github.com/actions/runner-images/blob/main/images/macos/macos-26-arm64-Readme.md)).
- `macos-15`'in varsayılanı Xcode 16.4'tür, asgariyi karşılamaz.
- Açık depoda GitHub barındırmalı makineler ücretsizdir ([GitHub runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)).

İş akışı (adım 1'de depoya kondu; tetik: `mobil-*` dallarına push ve elle):
1. `npm ci` → web derlemesi → `npx cap sync ios`. Web derlemesi `KUT_HEDEF=native` ile yapılır (Android ve iOS iş akışlarında tanımlı; elle derlerken de verilmeli): yüklenebilir web uygulamasının (K34) manifesti ve simgeleri yerel uygulama paketine girmez.
2. Gizli değişken yoksa: `xcodebuild … -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build`. İmzasız, yalnız derleme denetimi.
3. App Store Connect API anahtarı varsa: `xcodebuild archive -allowProvisioningUpdates -authenticationKeyPath/-ID/-IssuerID`. Sertifika ve profil Apple'da kendiliğinden oluşur/yenilenir; .p12 ve profil dosyası taşınmaz. Sonra `-exportArchive`: `.ipa` çıktı, ya da elle çalıştırmada "upload" seçilirse doğrudan TestFlight.
4. Anahtar dosyası iş sonunda silinir.

İmza yolu, öncelik sırasıyla:
- **A (seçilen):** xcodebuild + API anahtarı. Ek araç yok.
  - Takım anahtarı (Team key) gerekir; bireysel anahtar bu iş için yetmez (yorum).
  - Anahtarın rolü Admin olmalı (geliştirici forumu; resmî belgede DOĞRULANMADI).
- **B (yedek):** fastlane `match` + `api_key`. Sertifikalar ayrı bir özel git deposunda şifreli tutulur; ilk çalıştırma `readonly:false`.
- Uygulama kimliği (App ID, `com.kuralokey.app`) ve App Store Connect'teki uygulama kaydı tarayıcıdan **elle** açılır: API anahtarıyla oluşturulamıyor.

Gizli değişken **adları** (değerler hiçbir zaman depoya yazılmaz):

| Ad | Tür | Ne |
|---|---|---|
| `APP_STORE_CONNECT_API_KEY_ID` | Secret | API anahtarının Key ID'si |
| `APP_STORE_CONNECT_API_ISSUER_ID` | Secret | Issuer ID |
| `APP_STORE_CONNECT_API_KEY_P8_BASE64` | Secret | `AuthKey_….p8` dosyasının base64 hali. Anahtar yalnız **bir kez** indirilir ([ASC API](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api)). |
| `APPLE_TEAM_ID` | Secret | 10 karakterlik takım kimliği |
| `MATCH_PASSWORD`, `MATCH_GIT_URL`, `MATCH_GIT_BASIC_AUTHORIZATION` | Secret | yalnız yol B |
| `KUT_ADMOB_APP_ID_IOS`, `VITE_ADMOB_REWARDED_IOS`, `VITE_RC_KEY_IOS`, `VITE_ADS`, `VITE_STORE`, `KUT_VERSION_PREFIX` | Variable | gizli değil, ama depoda tutulmaz |

Android karşılıkları (Variables): `KUT_ADMOB_APP_ID_ANDROID`, `VITE_ADMOB_REWARDED_ANDROID`, `VITE_RC_KEY_ANDROID`. Yükleme anahtarının 4 Secret'ı `android.yml`'de.

---

## (c) Hesap ve giriş: mağaza kuralları

Bugün:
- Anonim cihaz hesabı. Belirteç cihazda, profil sunucuda.
- Google ve Apple ile giriş: sunucu tarafı kodlu, kapalı bekliyor (aşağıda "Google ile giriş kurulumu" ve "Apple ile giriş kurulumu").
- E-postayla "Hesabını Koru" taslakta.

| Kural | Bizdeki durum |
|---|---|
| Apple 4.8 Login Services: eşdeğer gizlilik korumalı giriş (Sign in with Apple gibi) yalnız birincil hesap için **üçüncü taraf/sosyal giriş** kullanılıyorsa zorunlu; yalnız kendi girişini kullanan uygulama istisna ([Guidelines, son güncelleme 16.10.2026](https://developer.apple.com/app-store/review/guidelines/)) | Gerekmiyor. §13 adım 3'teki "Google ile giriş" eklenirse Apple ile giriş de zorunlu olur. |
| Apple 5.1.1(v): hesap oluşturma varsa uygulama içinden hesap silme | ✓ "Hesabı Sil" |
| Play: hesap oluşturma varsa uygulama içi silme **ve** Play Console'a girilen çalışır bir **web silme sayfası** ([Play 13327111](https://support.google.com/googleplay/android-developer/answer/13327111)) | Uygulama içi ✓. Web sayfası ✗ (site işi: ör. `kuralokey.com/hesap-sil`). |
| Apple bireysel hesapta mağazada satıcı adı = yasal ad ([enroll](https://developer.apple.com/programs/enroll/)) | Bilgi: kullanıcının adı mağazada görünür |

---

### Google ile giriş kurulumu

Sunucu kodu `packages/core/src/kimlik.ts` (doğrulama) ve `auth.ts` (uçlar; sözleşme dosyanın başında). Deneme: `apps/worker/test-local-google.mjs`.
İki açılış yolu var; ikisi de `AUTH_PEPPER` (Worker sırrı) ve `GOOGLE_CLIENT_IDS` ister:
- `GOOGLE_KORU` = `1`: yalnız isteğe bağlı "ilerlemeni koru". E-posta göndericisi gerekmez, misafir online oynar, parolalı yollar 404.
- `MISAFIR_MAC` = `2`: misafir 2 online maç oynar, sonra "Maç Ara" kayıt ister (`packages/core/src/misafir.ts`). Yoksa sınır yok. En az bir kayıt yolu açık değilse etkisizdir; `GIRIS`'in "online için kayıt şart" kuralının yerine geçer. Botlar ve arkadaş odası hep serbest. Mağaza uygulamasında kayıt düğmesi çalışmadan açılmaz: hakkı biten oyuncunun kaydolacak yeri olmaz.
- `GIRIS` = `1` ve e-posta gönderici: tam giriş sistemi (online için kayıt şart).

`GOOGLE_CLIENT_IDS` gizli değildir:
virgülle ayrılmış istemci kimlikleri, **ilki web istemcisi**. Yoksa uçlar 404 verir.

Google Cloud Console → tek proje → [Google Auth Platform](https://console.cloud.google.com/auth/overview):

| Yer | Değer |
|---|---|
| Branding | Uygulama adı "Küt: Kural Okey", destek e-postası, ana sayfa `https://kuralokey.com`, gizlilik politikası adresi, yetkili alan `kuralokey.com` |
| Audience | Harici (External); canlıya açılmadan önce "Publish app". Yalnız temel bilgiler (openid, e-posta, profil) istenir |
| Clients → Web | Authorized JavaScript origins: `https://oyna.kuralokey.com`, `https://kuralokey.com`, `https://thorehan.github.io`, deneme için `http://localhost` ve `http://localhost:5173`. Yönlendirme adresi gerekmez |
| Clients → Android | Paket adı `com.kuralokey.app` + SHA-1 parmak izi. Her imza için ayrı istemci: Play'in uygulama imzası (Play Console → uygulama imzalama sayfası), kendi yükleme anahtarımız (`keytool -list -v -keystore <dosya>`), istenirse deneme imzası |
| Clients → iOS | Paket kimliği `com.kuralokey.app`; App Store kimliği ve Team ID varsa eklenir |

- `GOOGLE_CLIENT_IDS`'e web ve iOS kimlikleri yazılır. Android'de belge web kimliği adına istenir; Android kimliği yalnız Google'da kayıtlı durur.
- Web'in çalışması için Android ve iOS istemcileri gerekmez.
- Uygulamada Google'ın web düğmesi gömülü görünümde çalışmaz: Android ve iOS için yerel eklenti (yeni paket) gerekir.
- iOS'ta Google girişi sunulursa Apple ile giriş de gerekir (Apple 4.8). Sunucusu hazır (aşağıda).

Kaynak: [belge doğrulama](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), [web istemcisi](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

### Apple ile giriş kurulumu

Uçlar, kurallar ve istemci işlevleri Google ile aynıdır (`provider: "apple"`). Google'dan bağımsız açılır:
- `APPLE_CLIENT_IDS`: virgülle kimlikler, gizli değil, `wrangler.jsonc` `vars` içine. **İlki web'in Services ID'si**, sonra uygulamanın paket kimliği (`com.kuralokey.app`). Yoksa Apple kapalıdır.
- `APPLE_KORU` = `1`: yalnız "ilerlemeni koru". Ya da `GIRIS` ile tam giriş sistemi.
- `AUTH_PEPPER` ortaktır.

Apple geliştirici hesabı (ücretli) açılınca, [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources):

| Yer | Değer | Gizli mi |
|---|---|---|
| Identifiers → App ID | `com.kuralokey.app`; "Sign in with Apple" açık, birincil App ID | Hayır |
| Identifiers → Services ID | Web için ayrı kimlik (öneri: `com.kuralokey.web`); üstteki App ID'ye bağlanır. Alan `kuralokey.com`, dönüş adresi `https://kuralokey.com/` (yerel adres ve IP kabul edilmez) | Hayır |
| Keys → Sign in with Apple anahtarı (.p8), Key ID, Team ID | Yalnız hesap silmede Apple iznini iptal etmek seçilirse gerekir; doğrulama için gerekmez | **.p8 gizli: yalnız Cloudflare panelinden** |
| Private Email Relay | Gizlenmiş adreslere ileti gidecekse gönderen alan adı kaydedilir (SPF/DKIM) | Hayır |

- Belge, Apple'ın açık anahtarlarıyla doğrulanır (`https://appleid.apple.com/auth/keys`); bunun için sır gerekmez.
- Web'de açılır pencere kipi (`usePopup`) belgeyi doğrudan sayfaya verir; yönlendirme ucu gerekmez. Yönlendirmeli akış seçilirse sunucuya POST alan yeni bir uç yazılmalıdır.
- Ad istenmez (`name` kapsamı): Apple adı yalnız ilk izinde ve belgenin dışında verir; oyunda oyun adı kullanılır.
- Apple'ın kullanıcı kimliği geliştirici takımına özeldir: uygulama sonradan başka hesaba taşınırsa kullanıcı taşıma işi (TN3159) çıkar.
- Apple'ın web belgesi "App Store'da mevcut uygulama" ister: uygulama yayınlanmadan web'de açılabildiği **doğrulanmadı**.
- Kullanıcı kararı bekleyen: gizlenmiş adresin kaydı, silmede Apple izninin iptali, Apple bildirimleri, Android'de Apple düğmesi.

Kaynak: [belge doğrulama](https://developer.apple.com/documentation/signinwithapple/verifying-a-user), [web](https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple), [ortam](https://developer.apple.com/documentation/signinwithapple/configuring-your-environment-for-sign-in-with-apple), [silme ve iptal, TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple), [gizli e-posta](https://developer.apple.com/documentation/signinwithapple/communicating-using-the-private-email-relay-service), [bildirimler](https://developer.apple.com/documentation/signinwithapple/processing-changes-for-sign-in-with-apple-accounts).

## (d) AdMob ödüllü video

### Bugün simüle olan yerler

Hepsi `ui/videoAd.ts` `playRewardedVideo()`; 15 sn, "simülasyon" yazılı.

| # | Yer | Ödül |
|---|---|---|
| 1 | Menü üst çubuğu video düğmesi (`MenuScene.watchVideo`) | günlük KP |
| 2 | Profil: KP sekmesi "İzle · +N" ve günlük video satırı (`ProfileScene` iki yer) | günlük KP (`VIDEO_DAILY_LIMIT`) |
| 3 | Oyun sonu "2 Kat" (`TableScene`) | kazanılan KP iki katı |
| 4 | Online kayıp: "Ücret iadesi · +N" (`TableScene`) | giriş ücretinin bir kısmı iade (üst tutarı ve günlük hakkı var, oyun başına bir) |
| 5 | Günlük giriş ödülü "2 Kat" (`ui/rewards.ts`) | günlük ödül iki katı |
| 6 | İsim değiştirme (`ui/rename.ts`) | N video = bir değişiklik (günlük haktan düşmez) |

Ödülün kendisi bugün istemcide yazılıyor (`profile.ts award`) ve sunucuyla eşitleniyor. Gerçek reklamda ödül **sunucuda** verilmeli (SSV, aşağıda). Yoksa istemciyi değiştiren biri sınırsız KP yazar.

### Eklenti seçenekleri (Capacitor 8)

| Paket | Capacitor 8 sürümü | Özellik | Not |
|---|---|---|---|
| `@capacitor-community/admob` | **8.5.1** (28.11.2026); `latest` 9.0.0 Capacitor 9 ister | ödüllü + ödüllü geçiş, UMP (`requestConsentInfo`, `showConsentForm`, `resetConsentInfo`), ATT (`requestTrackingAuthorization`), SSV (`ssv: {userId, customData}`), çocuk etiketleri | ~1,02 MB (paketlenmemiş). iOS 15+, Android 24+, Capacitor 8.5+. "Actively Maintained". [GitHub](https://github.com/capacitor-community/admob), [npm](https://registry.npmjs.org/@capacitor-community/admob) |
| `@capgo/capacitor-admob` | 8.2.14 | ödüllü, UMP, ATT; SSV DOĞRULANMADI | 391 KB; v8 bakımı "on demand". [GitHub](https://github.com/Cap-go/capacitor-admob) |
| `@admob-plus/capacitor` | — | — | Son sürüm 2.0.0-alpha.4 (2024): bakımsız |

Öneri: `@capacitor-community/admob@8`.

### UMP (onay)

- Google onay mesajını **AEA, Birleşik Krallık ve İsviçre**'de istiyor (UMP + gizlilik politikası URL'si) ([AdMob 10113207](https://support.google.com/admob/answer/10113207)).
- Her açılışta `requestConsentInfoUpdate`, reklamdan önce `canRequestAds`. Ayarlarda "gizlilik seçenekleri" girişi olmalı ([privacy](https://developers.google.com/admob/android/privacy)).
- Türkiye bu listede yok. KVKK açısından reklam kimliği işlemesinin rızaya bağlı olup olmadığı **DOĞRULANMADI** (`docs/hukuk` soru listesine eklenmeli).

### ATT (iOS)

- Kişiselleştirilmiş reklam için IDFA, IDFA için ATT izni gerekir ([Apple](https://developer.apple.com/app-store/user-privacy-and-data-use/)).
- Info.plist'te `NSUserTrackingUsageDescription` zorunlu: yoksa ATT çağrısı uygulamayı çökertir ([Apple](https://developer.apple.com/documentation/bundleresources/information-property-list/nsusertrackingusagedescription)).
- AdMob sırası: önce UMP'nin IDFA açıklama mesajı, sonra ATT. Reddedilirse SDK IDFA göndermez ([AdMob iOS IDFA](https://developers.google.com/admob/ios/privacy/idfa)).

### Çocuk / yaş ayarları

- TFCD (COPPA) ve TFUA kişiselleştirilmiş reklamı kapatır. Yeni yöntem `setAgeRestrictedTreatment()`.
- `maxAdContentRating` G/PG/T/MA alır ([targeting](https://developers.google.com/admob/android/targeting)).
- Öneri (yorum): hedef kitle çocuk değilse TFCD kapalı. `maxAdContentRating` = **T**: kumar reklamı (bkz. f) ve yetişkin içerik çıkmasın.

### Google'ın herkese açık TEST kimlikleri

Geliştirmede yalnız bunlar kullanılır.

| | Android | iOS |
|---|---|---|
| Ödüllü reklam birimi | `ca-app-pub-3940256099942544/5224354917` | `ca-app-pub-3940256099942544/1712485313` |
| Örnek App ID | `ca-app-pub-3940256099942544~3347511713` | `ca-app-pub-3940256099942544~1458002511` |

Kaynak: [Android test ads](https://developers.google.com/admob/android/test-ads), [iOS test ads](https://developers.google.com/admob/ios/test-ads).

### SSV (sunucu tarafı ödül doğrulama) → Worker

- Ödül anında Google, tanımlanan URL'ye GET atar: `ad_network, ad_unit, custom_data, key_id, reward_amount, reward_item, signature, timestamp, transaction_id, user_id`.
- İmza: ECDSA P-256 / SHA-256, DER. İmzalanan, `&signature=`'dan önceki ham sorgu dizesidir.
- Açık anahtarlar `https://gstatic.com/admob/reward/verifier-keys.json` adresinden alınır, 24 saatten uzun saklanmaz ([SSV](https://developers.google.com/admob/android/ssv)).
- Workers WebCrypto ECDSA P-256 doğrulamayı destekler ([CF Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)).
- (yorum) Dikkat edilecekler: DER → ham r‖s çevirisi; `transaction_id` tekilleştirme.
- Tasarım:
  - `user_id` = oyuncu kimliği.
  - `custom_data` = ödül yeri (ör. `gunluk`, `ikiKat:<oyun>`, `iade:<oda>`).
  - Worker ödülü profile yazar; istemci yalnız "ödül işlendi" bildirimini bekler.

### Webde reklam yok

- Reklam çağrıları `isNative` (`src/native.ts`) arkasında olur.
- Webde ödüllü video yerleri ya gizlenir ya da (bugünkü gibi) ödülsüz kalır. Karar: istişare.

### Mağazada yayınlanmamış uygulama

- AdMob'a uygulama "mağazada listelenmiyor" (No) diye eklenebilir; mağaza bağlantısı yayından sonra yapılır.
- O zamana kadar reklam gösterimi **sınırlı** olur ([AdMob 9989980](https://support.google.com/admob/answer/9989980)).

---

## (e) Uygulama içi satın alma (IAP)

### Ürünler

- **Reklamsız:** tüketilmeyen ürün.
- **Kozmetik / hediye paketleri:** taş arkası, çerçeve. Tüketilmeyen ya da paket.
- **Ücretli Küt Pass yolu:** sezonluk, tüketilmeyen ya da yenilenmeyen.
- **KP:** ilk sürümde KP paketi ve ayrı birim yok; sonra yeniden bakılacak (yukarıda "Satış kararları").

Apple 3.1.1: içerik veya işlev açan her satış IAP olmalı (kozmetik ve sezon kartı dahil) ([Guidelines](https://developer.apple.com/app-store/review/guidelines/)). "Reklamsız" sayfada adıyla geçmiyor; işlev açtığı için IAP olmalı (yorum).

### Seçenekler

| | RevenueCat | `@capgo/native-purchases@8` + Worker | `capacitor-plugin-cdv-purchase` + Worker |
|---|---|---|---|
| Capacitor 8 | ✓ `@revenuecat/purchases-capacitor` 15.2.0 (10.12.2026), peer `>=8`, ~666 KB, "supports Capacitor 8 and 9"; web yok ([GitHub](https://github.com/RevenueCat/purchases-capacitor)) | ✓ 8.11.2, peer `>=8`; v8 bakımı "on demand", MPL-2.0 | ✓ 13.20.1, peer `^6 \|\| ^7 \|\| ^8`, MIT ([GitHub](https://github.com/j3k0/cordova-plugin-purchase)) |
| Maliyet | Aylık izlenen gelir $2.5K'ya kadar ücretsiz, sonra %1 ([pricing](https://www.revenuecat.com/pricing/)) | 0 | 0 (önerdikleri Iaptic ücretli; fiyat DOĞRULANMADI) |
| Sunucu doğrulama | RevenueCat yapar | Kendimiz: Play `purchases.products.get` + `acknowledge` (3 günde onaylanmayan iade edilir), Apple App Store Server API (ES256 JWT, `GET /inApps/v1/transactions/{id}`) ([Play](https://developer.android.com/google/play/billing/security), [Apple](https://developer.apple.com/documentation/appstoreserverapi/get-transaction-info)). Apple JWS x5c zincirinin Worker'da doğrulanması DOĞRULANMADI (kütüphane gerekir). | Kendimiz ya da Iaptic |
| Worker'a bildirim | Webhook: POST JSON; Authorization başlığı (+ isteğe bağlı HMAC imza); 200 bekler, 60 sn, 5 deneme; `event.id` ile tekrar güvenli ([webhooks](https://www.revenuecat.com/docs/integrations/webhooks)). Webhook "Pro" özellik olarak geçiyor; ücretsiz katmanda açık olup olmadığı **DOĞRULANMADI**. | Play RTDN + Apple Server Notifications, kendimiz | Kendimiz |
| Para akışı | RevenueCat ödeme aracısı değil: para Apple/Google'dan gelir ([store payments](https://www.revenuecat.com/docs/platform-resources/developer-store-payments)) | Mağazadan | Mağazadan |
| Bağımlılık | Orta (ürün/hak yapısı RC'de) | Düşük | Düşük–orta |

**Öneri:** RevenueCat.

Gerekçe:
- Tek geliştirici için Apple/Google doğrulama kodu yazılmaz.
- Webhook doğrudan Worker'a gelir; Worker Authorization başlığını kontrol edip hakkı profile yazar.
- Gelir büyürse `native-purchases` + Worker doğrulamasına geçilebilir.

Ücretli Küt Pass:
- Sunucuda Pass zaten var (`/v1/pass`, `/v1/pass/claim`).
- Satın alma yalnız "premium yol" hakkını açar. Ödüller yine sunucuda verilir.

Paket listesi (onaya gelir; kurulmadı): `@capacitor-community/admob@8.5.1` (~1,02 MB), `@revenuecat/purchases-capacitor@15.2.0` (~666 KB), `@capacitor/ios@8`.

---

## (f) Yasal

| Gerek | Kaynak | Durum |
|---|---|---|
| Gizlilik politikası. Play: zorunlu (veri toplamasa da), mağaza sayfasında **ve uygulama içinde** bağlantı; herkese açık, HTTPS, PDF değil. Apple 5.1.1(i): App Store Connect alanında ve uygulama içinde. | [Play 9859455](https://support.google.com/googleplay/android-developer/answer/9859455), [Guidelines](https://developer.apple.com/app-store/review/guidelines/) | ✗ Yazılmadı. Reklam (AdMob) ve satın alma (RevenueCat) eklenince içerik genişler. |
| KVKK aydınlatma metni | — | Taslak: `docs/hukuk/giris-aydinlatma-ve-sorular.md` (reklam/IAP kapsam dışı; eklenmeli) |
| Kullanım şartları | — | ✗ |
| Play Data safety formu: herkes doldurur; SDK'ların (AdMob) topladığı veri dahil | [Play 10787469](https://support.google.com/googleplay/android-developer/answer/10787469) | ✗ Hesap gerekli |
| App Store gizlilik etiketleri: veri türü, kullanıcıya bağlı mı, takipte mi; SDK verisi dahil | [Apple](https://developer.apple.com/app-store/app-privacy-details/) | ✗ |
| Privacy manifest (`PrivacyInfo.xcprivacy`) ve required-reason API'ler (01.05.2024'ten beri) | [Apple upcoming](https://developer.apple.com/news/upcoming-requirements/), [SDK listesi](https://developer.apple.com/support/third-party-SDK-requirements/) | iOS projesiyle gelir. Capacitor Apple'ın listesinde (manifest + imza gerekir). |
| İçerik derecelendirmesi (IARC) zorunlu; yoksa uygulama kaldırılır | [Play 9898843](https://support.google.com/googleplay/android-developer/answer/9898843) | Taslak aşağıda |

### Yaş derecelendirmesi taslağı: dikkat

- Apple'da simüle kumar "gerçek para olmadan bahis/kumar" diye tanımlanır. Seyrekse **13+**, sıksa **18+** ([Apple age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions)).
- Play/IARC'de simüle kumar ESRB Teen / PEGI 12 / IARC 12+ civarında geçer. Simüle kumar içeren uygulama kumar reklamı gösteremez ([Play 9877032](https://support.google.com/googleplay/android-developer/answer/9877032), [Play 188189](https://support.google.com/googleplay/android-developer/answer/188189)).
- **Bizdeki risk (yorum):** online masalarda **KP giriş ücreti + pot** var (masa ekonomisi: ücret · pot · iade). Oyun içi parayla masaya girip kazananın potu alması "bahis" sayılabilir; K1 kararı (satın alınan değer masaya giremez) riski azaltır, ama ücret + pot kaldığı için simüle kumar beyanı gereği sürer. Bu durumda:
  - "Simüle kumar" beyanı gerekir: Apple'da 13+ ya da 18+, Play'de 12+/Teen;
  - AdMob'da kumar reklamı engellenmeli.
- Okey/rummy oyunlarını resmî olarak sınıflayan bir sayfa bulunamadı: **DOĞRULANMADI**.
- **Karar istişarede** (bkz. Açık kararlar).

---

## (g) `store/` klasörü ve eksikler

Var:
- `store/icon-512.png` (Play ikonu, 512×512);
- `store/icon-1024.png` (App Store ikonu, 1024×1024).

Eksik:

| Öğe | Not |
|---|---|
| Play özellik görseli 1024×500 | Çini, oyun adı + taşlar |
| Telefon ekran görüntüleri (yatay) | Ekran denetimi `--goruntu` ile her cihazdan alınabilir; mağaza için seçilmiş 4–8 kare + kısa başlık |
| Tablet ekran görüntüleri | Play 7"/10", App Store iPad (13") |
| iPhone 6,9" / 6,5" ekran görüntüleri | App Store'un istediği boyutlar burada doğrulanmadı |
| Kısa açıklama (Play, ≤80 karakter), uzun açıklama (≤4000), App Store alt başlık / anahtar kelimeler | TR + EN; karakter sınırları burada doğrulanmadı |
| Gizlilik politikası URL'si, destek URL'si, iletişim e-postası | Site işi + kullanıcının seçeceği iletişim adresi |

TR metin önerisi (taslak, karar istişarede):
- **Kısa:** "Her elin kuralı başka: Küt'le arkadaşlarınla ya da botlarla okey oyna."
- **EN kısa:** "Okey with a twist: every round has its own rule. Play with friends or bots."

---

## (h) Apple 4.2 (asgari işlevsellik): yerel özellik listesi

Kural: uygulama "yeniden paketlenmiş bir web sitesinin" ötesinde özellik, içerik ve arayüz sunmalı ([Guidelines 4.2](https://developer.apple.com/app-store/review/guidelines/)).

Bizde olan ya da olacak, siteden ayrışan özellikler:
1. Oyun uygulamanın içine gömülü, uzak URL değil (`webDir: 'dist'`); **çevrimdışı botlu oyun**.
2. Yerel titreşim (`@capacitor/haptics`) ✓.
3. Yatay kilit, tam ekran, güvenli alan ✓.
4. Arka plan / ön plan yönetimi (ses, yeniden bağlanma) ✓, `resume` yoklaması önerildi.
5. Davet bağlantısıyla uygulamayı açma (Universal Links): yapılacak.
6. Ödüllü reklam ve IAP (yerel SDK): yapılacak.
7. Öneri (yorum, karar istişarede): "Sıran geldi" ve "arkadaşın davet etti" yerel bildirimleri (`@capacitor/local-notifications` / push). 4.2'ye en güçlü katkı bu olur ama yeni paket ve izin metni ister.

Ek kural notları:
- Apple 4.7 sonradan indirilen HTML5 mini oyunlar içindir. Bizde oyun paketin içinde olduğu için doğrudan ilgili değil.
- 2.5.19 onaydan sonra değişen ya da gizli özellikleri yasaklar (aynı sayfa). Uzaktan kod indirme yapılmamalı.

---

## (i) Play kişisel hesap: kapalı test

- 13.11.2023'ten sonra açılan **kişisel** hesaplar, üretime başvurmadan önce **en az 12 test kullanıcısıyla, kesintisiz en az 14 gün** kapalı test yapmalı. Ayrılıp yeniden katılanın 14 günü baştan başlar ([Play 14151465](https://support.google.com/googleplay/android-developer/answer/14151465)).
- Plan (yorum):
  - 12'den fazla (ör. 15–20) test kullanıcısı toplanır; biri düşerse sayı 12'nin altına inmez.
  - Test kullanıcıları Google hesabıyla katılır ve uygulamayı gerçekten kurup açar.
  - Bugünkü test oyuncusu kodları (Pass/kozmetik) bu kişilere verilebilir.

---

## (j) Kullanıcının hesap adımları: önerilen sıra

> **Önce şu: Play hesabı doğrulaması gerçek bir Android cihaz ister.** Doğrulama Play Console mobil uygulamasıyla, gerçek bir Android telefonda yapılır ([13628312](https://support.google.com/googleplay/android-developer/answer/13628312)). Cihaz yoksa ödünç bulunmalı. Bu adım bütün sırayı bekletir.

En uzun bekleyen önce:
- Play kimlik doğrulaması (birkaç gün);
- 14 günlük kapalı test;
- Apple kaydı.

| # | Adım | Ne gerekir (kullanıcıdan) | Süre / ücret | Kaynak |
|---|---|---|---|---|
| 1 | **Google Play Console** (kişisel) | Google hesabı; resmî kimlik (ödeme profili doğrulanmamışsa); yasal ad/adres (Payments profili); e-posta + telefon kodu; Play Console mobil uygulamasıyla **gerçek bir Android cihazda** doğrulama; ödeme kartı | Tek sefer 25 USD. Kimlik doğrulama süresi resmî sayfada yok: "birkaç gün" (eski sayfa), ödeme yöntemi doğrulaması "beş güne kadar". Kesin süre DOĞRULANMADI. D-U-N-S gerekmez (yalnız kuruluş). | [6112435](https://support.google.com/googleplay/android-developer/answer/6112435), [10841920](https://support.google.com/googleplay/android-developer/answer/10841920), [13628312](https://support.google.com/googleplay/android-developer/answer/13628312), [13634885](https://support.google.com/googleplay/android-developer/answer/13634885) |
| 2 | **Yükleme anahtarı** (upload keystore) üret + 4 GitHub gizli değişkeni | Kullanıcı kendi bilgisayarında üretir (keytool), anahtarı şifre yöneticisinde saklar | — | `docs/MOBIL.md` |
| 3 | Kapalı test parçasına ilk AAB + **12+ test kullanıcısı**, 14 gün başlar | Test kullanıcılarının e-posta listesi (depoya yazılmaz) | ≥14 gün | (i) |
| 4 | **Apple Developer Program** (bireysel) | İki adımlı doğrulamalı Apple Hesabı; yasal ad (takma ad geciktirir); doğrulanmış e-posta/telefon/adres (posta kutusu olmaz); Apple Developer uygulamasıyla kimlik fotoğrafı; **kendi** kredi kartı | 99 USD/yıl (yerel para). Türkiye'den bireysel kayıt: açık liste yok, DOĞRULANMADI. D-U-N-S gerekmez. | [enroll](https://developer.apple.com/programs/enroll/), [enrollment](https://developer.apple.com/support/enrollment/), [app-account](https://developer.apple.com/support/app-account/) |
| 5 | **AdMob** | Google hesabı; uygulama "mağazada listelenmiyor" olarak eklenir; gizlilik politikası URL'si; ödeme bilgileri ve vergi formu (AdMob tarafındaki form türü burada doğrulanmadı) | Ücretsiz; mağazaya bağlanana kadar gösterim sınırlı | [9989980](https://support.google.com/admob/answer/9989980) |
| 6 | **RevenueCat** | Hesap; Play'de service account erişimi, Apple'da App Store Connect API / uygulama içi anahtar (RC'nin kurulum adımları burada doğrulanmadı); Worker'a webhook adresi ve gizli başlık değeri | $2.5K MTR'ye kadar ücretsiz | [pricing](https://www.revenuecat.com/pricing/) |
| 7 | **Vergi / banka** | Play Console ve App Store Connect'te ödeme profili, banka hesabı ve vergi formları. Türkiye'de 20/B istisnası düşünülüyorsa mağaza ödemelerinin geleceği hesap **istisna belgesi verilen hesap** olmalı (bkz. 20/B). Belge önce alınmalı, banka bilgisi mağazalara sonra girilmeli. | — | aşağıda |
| 8 | Mağaza formları (Data safety, gizlilik etiketleri, IARC, yaş) | Kullanıcı gönderir; içeriği Claude hazırlar | — | (f) |

---

## Şirketsiz gelir: GVK mükerrer 20/B

> **Bu bölüm bilgi amaçlıdır; hukuki ya da vergi danışmanlığı değildir.** Başvurmadan önce bir **mali müşavirle** teyit edin. AdMob için gerekirse GİB'den **özelge** alın.

Kaynaklar (14.12.2026'da bakıldı):
- **K1** GVK konsolide metin, mevzuat.gov.tr: https://www.mevzuat.gov.tr/mevzuatmetin/1.4.193.pdf (24.6.2026 tarihli 7587 s. Kanun dahil işlenmiş; 20/B'nin son değişikliği 7491 s. Kanun, 27.12.2023).
- **K2** GİB Rehberi, Şubat 2025, Yayın No 543: https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fonceki-dokumanlar%2F2025_sosyal_icerik.pdf
- **K3** GİB 2026 bilgi görseli: https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Finfografikler%2Fpdfs%2F2026_sosyal_ic_ureticiligi.pdf (yayın tarihi DOĞRULANMADI).
- **K4** 318 Seri No.lu GVK Genel Tebliği, RG 12.1.2022: https://www.resmigazete.gov.tr/eskiler/2022/01/20220112-4.htm (325 Seri No.lu Tebliğle değişti; değişiklik tarihi ikincil kaynaktan, DOĞRULANMADI).
- **K5** KDV Kanunu konsolide metin: https://www.mevzuat.gov.tr/mevzuatmetin/1.5.3065.pdf
- **K6** GVGT Seri No 332, RG 31.12.2025 sayı 33124 (5. Mükerrer): https://www.resmigazete.gov.tr/eskiler/2025/12/20251231M5-30.pdf

| İddia (sosyal medya) | Sonuç | Dayanak |
|---|---|---|
| Şahıs olarak yararlanılır | **Doğru**: yalnız gerçek kişiler | K1 |
| Banka gelen ödemeden %15 keser | **Doğru**. Banka aktarım tarihinde brüt tutardan keser, muhtasarla öder; ayrıca GVK 94 kesintisi yapılmaz. Cumhurbaşkanının oranı sıfıra indirme / iki katına çıkarma yetkisi var; değiştiren karar görülmedi. | K1 20/B 3. fıkra |
| Beyanname gerekmez | **Sınırın altında kalındıkça doğru**: %15 nihai vergidir; başka gelirlerin beyanına katılmaz, kesinti başka vergiden mahsup edilmez | K2 §6, Örnek 5 |
| 2026 sınırı 5,3 milyon TL | **Doğru: 5.300.000 TL** (GVK 103 tarifesinin 4. dilim tutarı). 2025: 4.300.000 TL. 2024: 3.000.000 TL. Takvim yılına göre, yıl sonu itibarıyla. (K6'nın PDF metni okunamadı; tutar K1 ve K3'ten teyitli.) | K6, K1, K3 |
| İnteraktif Vergi Dairesi'nden istisna belgesi | **Ad güncel değil**: **Dijital Vergi Dairesi** (dijital.gib.gov.tr ya da GİB Mobil). Belge alınır ve bankaya verilir. | K2 §4–5 |
| Ayrı banka hesabı | **Fiilen doğru**: bu faaliyetin bütün hasılatı **yalnız bu hesaptan** tahsil edilir, hesap yalnız bu tahsilat için kullanılır | K1 2. fıkra; K4 Md. 5/3; K2 §6 |

### Başvuru adımları (K2)

1. Dijital Vergi Dairesi → **Dilekçelerim → Yeni Dilekçe Oluştur** → "Sosyal İçerik Üreticiliği İstisna Belgesi Talebi Dilekçesi (GVK Mük. 20/B Maddesi)". Vergi dairesine elden ya da postayla da yapılabilir.
2. Belge **Bilgilerim → Gelen Evraklarım**'a gelir.
3. Belge bankaya verilir. Yeni hesap açılabilir ya da mevcut hesap kullanılabilir.
4. Hesap açılışından ya da belgenin bankaya verilmesinden itibaren **bir ay içinde** banka/şube/IBAN vergi dairesine bildirilir: "Banka Bilgileri Bildirim Dilekçesi (GVK Mük. 20/B)".
5. Mağaza ödeme profillerine (Play, App Store, AdMob) **bu hesap** girilir.
6. Dövizle gelen tutarlarda TL karşılığı aktarım günündeki **döviz alış kuru** ile bulunur (K2 §6; K4).

### Bağ-Kur (4/b): 20/B belgesi sigortalılık doğurur mu?

**Kısa yanıt: büyük olasılıkla evet.** Ama bunu 20/B için açıkça söyleyen bir SGK/GİB metni bulunamadı: **DOĞRULANMADI**. Başvurmadan önce mali müşavirden ya da SGK'dan yazılı görüş alınmalı.

Resmî metinlerden zincir:

| Adım | Metin | Kaynak |
|---|---|---|
| Belge, mükellefiyet açıldıktan sonra verilir | Mükellefiyeti olmayan, belgeyi "mükellefiyet tesisinin ardından" alır (md. 4/4-b). İstisnadan yalnız gelir vergisi mükellefleri yararlanır (md. 16; GİB rehberi). | [GVGT 318, RG 12.01.2022](https://www.resmigazete.gov.tr/eskiler/2022/01/20220112-4.htm); GİB "Sosyal İçerik Üreticiliği… Kazanç İstisnası" rehberi, yayın 543, Şubat 2025 |
| Bu gelir ticari kazançtır | Uygulama mağazası geliri "ticari kazanç kapsamında vergilendirilmekte", şartlar varsa istisnadır (md. 6/2). | GVGT 318 |
| Ticari kazanç mükellefi 4/b sigortalıdır | 5510 md. 4/1-b-(1): "Ticarî kazanç veya serbest meslek kazancı nedeniyle gerçek veya basit usûlde gelir vergisi mükellefi olanlar". Kanunda 20/B istisnası yok. | [5510, mevzuat.gov.tr](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.5510.pdf) |
| Başlangıç ve bildirim | Sigortalılık vergi mükellefiyetinin başladığı tarihte başlar (md. 7/b). Vergi dairesi işe giriş bildirgesini SGK'ya kendisi verir (md. 8): ayrıca başvurmak gerekmez, borç kendiliğinden doğar. | 5510 |
| İstisnalar | Aynı anda 4/a (işçi) olan 4/a sayılır (md. 53). 18 yaş altı 4/b sigortalı olmaz (md. 6/1-h). | 5510 |

Açık kalanlar:
- 20/B için açılan mükellefiyetin "gerçek usul" sayılıp sayılmadığını söyleyen bir SGK genelgesi ya da GİB özelgesi bulunamadı.
- GVGT 318 ve GİB rehberi SGK'dan hiç söz etmiyor.
- Hukuk bürosu ve meslek yayınları (resmî değil) 4/b'nin doğduğunu yazıyor. İstisnanın prim yükümlülüğünü kaldırmadığını söylüyorlar.

(yorum) Kullanıcı bir işte 4/a sigortalıysa ek prim çıkmaması beklenir (md. 53). Değilse aylık Bağ-Kur primi gelir hesabına gider olarak yazılmalı.

### Kapsam

- **Kapsamda:** "elektronik uygulama paylaşım ve satış platformları" üzerinden elde edilen kazanç: ücretli uygulama satışı, uygulama içi satış, abonelik, reklam geliri, sponsorluk (K1; K4 §17; K2 §11). App Store ve Google Play satışları ile uygulama içi satın almalar bu kapsamdadır.
- **Kapsam dışı:** platform dışı kazanç. Örnekler:
  - uygulamayı bir şirkete doğrudan satmak (Tebliğ Örnek 9);
  - bilgisayar uygulamasından reklam geliri (Örnek 10).
- **AdMob: DOĞRULANMADI.**
  - AdMob ödemesi mağazadan değil, Google'ın reklam ağından gelir.
  - "Platform üzerinden reklam geliri" sayılıp sayılmadığına dair resmî açıklama ya da özelge bulunamadı.
  - Örnek 10'daki "platform aracılığıyla elde edilmeme" gerekçesi risk oluşturur. **Özelge önerilir.**
- **RevenueCat:** RevenueCat ödeme aracısı değil; para doğrudan Apple/Google'dan gelir. İstisnayı etkilememesi beklenir (yorum; RevenueCat belgesi, Türk kaynağı değil). RevenueCat'in "Early Payouts" ürünü kullanılırsa para RevenueCat'ten gelir: bu durum **DOĞRULANMADI**. Öneri: kullanılmasın.
- Ödeyenin yurt dışında olması ve dövizle ödeme istisnaya engel değil.

### Sınır aşılırsa

- O yılın kazancının **tamamı** (yalnız aşan kısım değil) yıllık beyannameyle beyan edilir. Bankanın kestiği vergi, hesaplanan vergiden mahsup edilir (K2 §8–9, §16; K1 5. fıkra).
- İstisna o yıl için kaybedilir; sonraki yıllarda yeniden yararlanılabilir.
- Sınır aşılsa da banka kesmeye devam eder; sınırı izlemek bankanın görevi değildir (K2 §6).

### Başka gelirler

- Ücretli çalışmak ya da başka bir ticari faaliyet istisnaya **engel değildir** (K1 4. fıkra; K2 Örnek 4–5). O faaliyetin defter ve belge yükümlülükleri sürer (K2 §10).
- Kazanç **adi ortaklık** içinde elde edilirse istisna uygulanmaz (K2 §13). Ortak stüdyo planı varsa ayrıca bakılmalı.
- Şart ihlalinde (ör. bir tahsilatın başka hesaba gelmesi) eksik vergi, vergi ziyaı cezası ve gecikme faiziyle alınır (K1).

### KDV

- İstisna kapsamındaki kazanca konu teslim ve hizmetler **KDV'den istisnadır** (KDVK 17/4-a, K5; K2 §18). Ayrı KDV beyanı gerekmez.
- Türkiye'de yerleşik olmayan sağlayıcıların KDV mükellefi olmayanlara sunduğu elektronik hizmetlerde KDV'yi sağlayıcı beyan eder (KDVK 9/1, K5). Düzeltme (23 Aralık 2026 araştırması): Türkiye'deki alıcıya satışta vergiyi iki mağaza da kendisi tahsil edip yatırıyor (Apple: ücretli uygulama sözleşmesi Ek B; Google: Play vergi sayfası, Türkiye listede). Mağaza hakedişinin KDV'deki yeri vergi dairesine sorulacak.

### 2025–2026 değişiklikleri

- 20/B metninde 2025–2026'da değişiklik yok; yalnız yıllık tutar güncellendi (K1).
- 7582 s. Kanunla eklenen 20/D (yurt dışı kazanç istisnası) ayrı bir rejimdir.

---

## Açık kararlar (istişareye)

1. **Yaş derecelendirmesi / simüle kumar:** online masalardaki KP giriş ücreti + pot "bahis" sayılırsa Apple 13+/18+, Play 12+/Teen olur. Seçenekler:
   - (A) olduğu gibi beyan edilir;
   - (B) mağaza sürümünde online masa ücreti/potu kaldırılır ya da değiştirilir (ör. sabit katılım ödülü). Bu oyun tasarımı kararıdır.
2. ~~**minWebViewVersion:** 87 yazılsın mı?~~ Adım 1'de yazıldı.
3. **Webde ödüllü video yerleri:** gizlensin mi, ödülsüz simülasyon mu kalsın?
4. **Yerel bildirim** (4.2'ye katkı): ilk sürüme girsin mi?
5. ~~**ATT**~~ Karar: UMP'den sonra gösterilir (adım 1'de kodda).
6. ~~**Paket onayı**~~ Adım 1'de kuruldu (boyutlar yukarıda). `@capacitor/ios` 8.6.2: 8.7.1 için bütün Capacitor paketleri (core/android/cli) 8.7'ye birlikte yükseltilmeli. Ayrı bir iş mi olsun?
7. **AdMob ve 20/B:** mali müşavir / özelge.
8. **Reklamsız ne kaldırır:** bugün zorunlu reklam (geçiş reklamı/afiş) yok; ödüllü video zaten isteğe bağlı. Ürün ya geçiş reklamı eklenirse anlam kazanır ya da "videosuz ödül" (videoyu atlayıp ödülü alma) olarak tanımlanır.
9. ~~**Küt Pass:** yenilenmeyen satın alma mı, abonelik mi?~~ Karar K4: tek seferlik bilet, abonelik değil.
10. **Fiyatlar** (tablo yukarıda): kullanıcının kararı.

---

## K30 adım 2: PLAN (kod yok)

Bu bölüm yalnız plandır; hiçbir kod, paket ya da ayar değişmedi. Taban: `mobil-k30-adim1` (eadcaf3).
"(bilgimden)" işaretli satırlar belgeden yeniden okunmadı: kodlamadan önce resmi sayfadan doğrulanacak.

### 0. Önce bilinmesi gereken: KP bugün istemcinin yazdığı veride

- Profil (KP, rozetler, temalar, günlük video sayacı) tek bir veri bloğu; istemci `PUT /v1/profile` ile yazar, sunucu içine bakmaz (`core/account.ts`).
- Sunucunun kendi yazdığı alanlar ayrıdır: `pass`, `passItems`, `referral.grants`, `nameReg`, `social`.
- Sunucudan ödül vermenin çalışan yolu zaten var: **ödül kuyruğu** (`referral.grants` → `GET /v1/profile` yanıtında `grants` → istemci `applyGrants` bir kez uygular, kimliği profilde `grantsDone`'a yazar → `POST /v1/referral/ack`).
- Sonuç: SSV "reklam izlenmeden ödül verilmesini" dürüst istemcide engeller ve günlük sınırı sunucuya taşır. **Değiştirilmiş istemci yine de profiline istediği KP'yi yazabilir.** Bunu kapatmanın yolu KP bakiyesini sunucuda tutmaktır (KP defteri): ayrı ve büyük bir iş (kestirim 4–6 gün, bütün kazanç/harcama yerleri). Adım 2'ye dahil DEĞİL; karar: aşağıda soru 1.

### 1. Ödül yazmanın SSV'ye bağlanması

**Akış**

1. İstemci reklamdan ÖNCE niyet bildirir: `POST /v1/ads/intent { reason, ctx? }`.
   - Sunucu hakkı denetler (günlük sınır, nedenin koşulu) ve miktarı KENDİ tablosundan belirler.
   - Yanıt: `{ nonce, amount }`. Hesap kaydına `ads.intents` (en çok 5 bekleyen, 10 dk ömür) yazılır.
   - Hak yoksa 409 + neden; reklam hiç gösterilmez.
2. Reklam `ssv: { userId: <hesap kimliği>, customData: "<reason>:<nonce>" }` ile istenir (`ads.ts` bunu bugün de yapıyor; nonce sunucudan gelene çevrilir).
3. Google `GET /ssv/admob?...` atar (`apps/worker/src/ssv.ts`, imza doğrulaması adım 1'de yazıldı, 11/11).
4. `grant(reward)`: `user_id` → o hesabın `AccountDO`'su → `ssvGrant`:
   - `transaction_id` **tek kullanımlık**: hesap kaydında son 50 işlem kimliği (`ads.tx`); varsa hiçbir şey yazılmaz.
   - `custom_data` içindeki nonce bekleyen niyetle eşleşmeli; eşleşmezse yazılmaz (200 döner, Google yeniden denemez).
   - **Miktar niyetteki sunucu değeridir**; reklamın `reward_amount` / `reward_item` alanlarına bakılmaz.
   - Ödül kuyruğa eklenir (`grants`: `{ id: "ad:<transaction_id>", kp, text }`), niyet silinir, günlük sayaç artar.
5. İstemci reklam kapanınca `GET /v1/profile`'ı kısa aralıklarla yoklar (1 sn × 10); `grants` gelince bugünkü kart gösterilir. 10 sn'de gelmezse "Ödülün birazdan hesabına gelecek" denir; ödül sonraki eşitlemede düşer. (Google geri çağrısı reklamdan birkaç saniye sonra gelebilir — bilgimden.)

**Neden ve miktar tablosu** (bugün `ui/videoAd.ts`'in 6 çağrı yeri; tablo `packages/core`'a taşınır)

| `reason` | Bugün | Sunucuda miktar | Sunucuda koşul |
|---|---|---|---|
| `kp` | Menü + Profil "İzle" (`VIDEO_REWARDS` 100/120/150/180/220) | günün kaçıncı videosuysa o | günde 5 (İstanbul günü; sayaç `ads.day/count`) |
| `giris2x` | Günlük giriş ödülü 2 Kat | günlük ödül tablosundan (tablo core'a taşınır) | günde 1; o günün ödülü alınmış olmalı |
| `oyun2x` | Oyun sonu 2 Kat | **istemcinin bildirdiği kazanç, üst sınırla** | oyun başına 1; yerel oyunu sunucu görmez → üst sınır şart (soru 2) |
| `iade` | Online kayıpta ücretin bir kısmı | masa ücretinden hesaplanır, üst tutarla sınırlı (bugün istemcide, `net/economy.ts`; sunucuya taşınır) | sunucu o hesabın son online kaybını bilir (`onGameOver` → hesaba `lastLoss` yazılır); oyun başına 1, günlük hak sınırlı |
| `isim` | N video = ad değişikliği | KP yok; `ads.renameVideos` sayacı | `/v1/name` bugünkü `free` yolu bu sayaca bakar |

**Ayrıntılar**

- Yeni DO yok, `wrangler.jsonc` değişmez (hesap kaydına alan eklenir).
- Bayraklar: `ADMOB_SSV=on` (uç), `ADMOB_SSV_KEYS=test` (geliştirme), istemcide `VITE_ADS=admob`. Bayrak kapalıyken her şey bugünkü gibi (istemci ödülü kendisi yazar).
- Geçiş: SSV açıkken istemci ödülü KENDİSİ YAZMAZ. İki yol aynı anda açık kalırsa çift ödül olur → istemci derleme bayrağına göre tek yolu kullanır; sunucu `nameApi` benzeri bir işaretle (`adsApi: 1`) hangi istemcinin SSV beklediğini bilir.
- Web: reklam yok. Video yerleri gizlenir ya da ödülsüz kalır (açık karar 3, kullanıcıda).
- `applyGrants` bugün tek ödülü 1000 KP ile sınırlıyor: `oyun2x` / `iade` bunu aşabiliyorsa sınır ya da üst sınır kararı birlikte verilir.
- Yerel sunucu (`apps/server`): niyet ucu aynı çekirdek işleviyle; SSV geri çağrısı yerelde sahte anahtarla denenir (`test-local-ssv.ts` genişletilir).
- AdMob panelinde SSV adresi (`https://api.kuralokey.com/ssv/admob`) ve "Verify URL" denemesi **kullanıcının adımı**.

**Testler:** aynı `transaction_id` iki kez → tek ödül; bilinmeyen/eskimiş nonce → ödül yok; başka hesabın nonce'u → ödül yok; günlük 6. video → niyet reddi; `reward_amount` değiştirilmiş (imzalı) istek → miktar yine sunucudan; bayrak kapalı → 404; yerel workerd'de uçtan uca.

**Emek:** çekirdek + worker + yerel sunucu + `ads.ts` / `account.ts` ≈ 2–3 gün. Ekran tarafı (6 çağrı yerinin "ödülü bekle" akışı, `ui/videoAd.ts` ve sahneler) oyun ekranı sohbetinin işi ≈ 1 gün.

### 2. RevenueCat webhook → sunucuda hak yazma

**Ürünler (karar):** `kut_pass_ay` (yenilenmeyen, aylık) + kozmetik paketleri (`kut_paket_1`, `kut_paket_2`, …). **`kut_reklamsiz` YOK.** Satın alınan değer masaya giremez (karar K1); ilk sürümde KP paketi yok, sonra yeniden bakılacak (24 Aralık 2026).
- `store.ts` iskeletinde `reklamsiz` ürünü ve hakkı duruyor → kodlamada kaldırılır.

**Uç:** `POST /rc/webhook` (Worker; yerel sunucuda aynı çekirdek işlevi). Bayrak `RC_WEBHOOK=on` olmadıkça 404.

- Kimlik: RevenueCat panelinde tanımlanan `Authorization` başlığı değeri Worker gizli değişkeni `RC_WEBHOOK_AUTH` ile sabit zamanlı karşılaştırılır. Değeri **kullanıcı** üretir ve `wrangler secret put` ile girer; depoya, sohbete yazılmaz.
- `event.app_user_id` = bizim hesap kimliğimiz (`store.ts` zaten `appUserID` = hesap kimliği veriyor). Kimlik biçimi tutmuyorsa (anonim RevenueCat kimliği) olay yazılmaz, 200 dönülür.
- Tekrar güvenliği: `event.id` hesap kaydında son 100 olayda varsa atlanır (`shop.events`).
- Ortam: `environment: SANDBOX` yalnız `RC_SANDBOX=on` iken işlenir (canlıda deneme satın alması hak yazmasın).
- Yanıt: işlenen ve bilerek atlanan her olay 200; kimlik hatası 401; geçici hata 500 (RevenueCat yeniden dener: 5 deneme — belgede yazan, adım 0 tablosu).

**Olay → işlem** (olay adları bilgimden; kodlamadan önce webhook sayfasından doğrulanacak)

| Olay | İşlem |
|---|---|
| `NON_RENEWING_PURCHASE`, `INITIAL_PURCHASE` | ürün kimliğine göre hak yazılır |
| `CANCELLATION` (iade nedeniyle) / iade olayları | hak geri alınır (aşağıda) |
| `TRANSFER` | hak eski hesaptan yeni hesaba taşınır (iki hesap kaydı) |
| `TEST` | 200, hiçbir şey yazılmaz |
| diğerleri (yenileme, süre dolumu…) | yenilenen ürün yok: yok sayılır, 200 |

**Hak nereye yazılır:** hesap kaydında yeni, yalnız sunucunun yazdığı alan (profilin DIŞINDA, `pass` gibi):

```
shop: {
  items: string[]                 // paketten gelen kozmetik kimlikleri (kalıcı)
  passPaid: { m: 'YYYY-AA', tx }[] // ücretli pass yolu hangi ay(lar) için açık
  tx: { id, product, at, store }[] // son 50 işlem (iade eşlemesi ve destek için)
  events: string[]                // son 100 olay kimliği
}
```

- Kozmetik: paket → eşya kimlikleri tablosu `packages/core`'da (sunucu verir, istemci uyduramaz). `GET /v1/profile` yanıtına `shop` görünümü eklenir; istemci `passItems`'ta olduğu gibi sahipliğe ekler.
- Pass: `claimPass` bugün ücretli yolu "Pass yolu yakında" diye reddediyor (`pass.ts:384`). `passPaid` o ayı içeriyorsa `lane: 'paid'` açılır; ödüller bugünkü gibi sunucuda verilir.
- İstemci satın almadan sonra hakkı KENDİSİ yazmaz: `store.buy()` başarılıysa `GET /v1/profile`'ı yoklar; hak webhook'la gelir.
- Kaçan webhook için: `POST /v1/shop/sync` → Worker, RevenueCat REST'inden o hesabın satın almalarını okur ve aynı yazma işlevini çalıştırır ("Satın alımları geri yükle" düğmesi de bunu çağırır). RevenueCat **gizli API anahtarı** Worker gizli değişkeni olur (kullanıcı girer). Bu olmadan da çalışır; öneri: olsun.

**İade:** kozmetik sahiplikten çıkar (takılıysa varsayılana döner); pass yolu o ay kapanır. Ücretli yoldan ALINMIŞ ödüller geri alınmaz (öneri; soru 5).

**Testler:** yanlış / eksik Authorization → 401; aynı `event.id` iki kez → tek yazım; bilinmeyen ürün → yazım yok; SANDBOX bayrak kapalıyken yazılmaz; iade → hak düşer; pass ayı sınırı; `/v1/shop/sync` webhook'suz geri yükleme; yerel workerd'de uçtan uca (sahte olay gövdeleriyle).

**Emek:** çekirdek + worker + yerel sunucu + `store.ts` ≈ 2 gün. Mağaza ekranı (ürün kartları, fiyat, "geri yükle", satın alma sonrası bekleme) oyun ekranı sohbetinin işi; tasarımı önce görüntüyle gelir.

**Kullanıcının adımları (bende değil):** RevenueCat hesabı, ürünlerin App Store Connect / Play Console'da açılması ve RevenueCat'e bağlanması, webhook adresi + Authorization değeri, iki gizli değişkenin girilmesi, fiyatlar.

### 3. Giriş sistemi (§57): "mağazadan önce Faz 1" değerlendirmesi

**Bugünkü durum**

- Canlıda hesap anonim: kimlik = cihazdaki tek jeton. Jeton giderse hesaba dönüş yok (N40).
- `giris` dalı: 4 commit (çekirdek `auth.ts` 762 satır + 351 satır test, Worker/yerel sunucu `/v1/auth` uçları, istemci ekranları, görüntüler). origin/main'in **201 commit gerisinde**.
  - İçerik: "Hesabını Koru" (kullanıcı adı + e-posta + parola mevcut hesaba EKLENİR, kimlik değişmez), e-posta kodu, Giriş Yap, çoklu oturum (hesap başına 10), parolamı / kullanıcı adımı unuttum.
  - E-posta gönderimi dalda **sahte posta kutusu**: gerçek sağlayıcı seçilmedi.

**Neden mağazadan önce gerekli**

| Gerekçe | Açıklama |
|---|---|
| Satın alma kaybolmamalı | Hak bizim hesap kimliğimize yazılıyor (bölüm 2). Telefon değişince / uygulama silinince anonim jeton gider → satın alınan pass ve kozmetik de gider. |
| Apple, yenilenmeyen satın almada geri yüklemeyi geliştiriciden bekler | Yenilenmeyen ürünleri mağaza kendiliğinden geri yüklemez; cihazlar arası geri yükleme hesapla yapılır (bilgimden; Guideline 3.1 ve "non-renewing subscription" sayfasından doğrulanacak). `kut_pass_ay` tam bu türde. |
| Web → uygulama taşıma | Bugün web'de oynayan oyuncunun (KP, rozet, arkadaş, test yetkisi) uygulamaya geçmesinin tek yolu giriş. |
| N40 sınıfı kayıp | Uygulamada depolama webden dayanıklıdır ama uygulamayı silmek her şeyi götürür. |

**Web hesabı → uygulama taşıma yolu**

| Yol | Nasıl | Artı | Eksi |
|---|---|---|---|
| A. Giriş Faz 1 (öneri) | Web'de "Hesabını Koru" → uygulamada "Giriş Yap" | Kimlik aynı kalır: her şey kendiliğinden gelir; kalıcı kurtarma da çözülür | E-posta sağlayıcısı + ekranlar gerekir |
| B. Tek kullanımlık taşıma kodu | Web'de Ayarlar → "Uygulamaya taşı" 8 haneli kod (10 dk) → uygulamada kod girilir → sunucu AYNI hesap için yeni oturum verir | E-posta gerekmez; hızlı | Çoklu oturum altyapısı yine gerekir (bugün hesap = tek jeton özeti); kalıcı kurtarma çözülmez; iki cihaz aynı anda yanında olmalı |
| C. Jetonu bağlantıyla taşıma | Web jetonu derin bağlantıyla uygulamaya verir | En az iş | Jeton adres çubuğuna / geçmişe düşer: **önerilmez** |

- Öneri: **A**; B, A'nın oturum altyapısı üstüne yarım günlük ek olarak "e-postasız hızlı taşıma" diye eklenebilir.
- Uygulamada ilk açılış: "Hesabın var mı? Giriş Yap" + "Misafir devam et" (bugünkü anonim hesap). Misafir sonradan korursa kimlik değişmez.
- Aynı cihazda hem misafir ilerlemesi hem giriş yapılan hesap varsa: giriş yapılan hesap geçerli olur, misafir hesabın jetonu N40'taki `kut-account-eski` yedeğine yazılır (birleştirme yok; soru 7).

**Emek kestirimi** (dalın güncel main'e taşınması; satır sayıları daldaki fark)

| İş | Kim | Gün |
|---|---|---|
| `core/auth.ts` + testler: güncel `account.ts` üstüne taşıma (pass, davet, N40 `ownerLog` / silme temizliği ile birleştirme) | çekirdek | 1 |
| Worker + yerel sunucu `/v1/auth` uçları, dizin kayıtları, hız sınırları | çekirdek | 1 |
| Gerçek e-posta sağlayıcısı bağlama + gönderim testleri | çekirdek (+ kullanıcı: hesap, DNS kayıtları) | 0,5–1 |
| İstemci `account.ts` (oturum, giriş/çıkış, `dropped` durumu ile birleşme) | çekirdek | 0,5 |
| Ekranlar: Hesabını Koru, Giriş Yap, unuttum, Hesap; ilk açılış sorusu; "oturum düştü" uyarısı | oyun ekranı | 2 |
| Web hesap silme sayfası (Play şartı; adım 0 tablosunda ✗) | site | 0,5 |
| Uçtan uca deneme (web → uygulama taşıma, iki cihaz) | hepsi | 0,5 |
| **Toplam** | | **≈ 6–6,5 gün** (ekran ve site dahil) |

Yalnız "B" (oturumlar + taşıma kodu, e-postasız): ≈ 2 gün çekirdek + 0,5 gün ekran. Kalıcı kurtarma sağlamaz.

**Riskler**

1. **Birleştirme:** 201 commit geride; `core/account.ts`, `worker/index.ts`, `server.ts`, istemci `account.ts` ve Menü sahnesi kesin çakışır. Öneri: dalı birleştirmek yerine güncel main üstünde parça parça yeniden uygulamak (önce çekirdek + testler).
2. **Workers Free CPU sınırı:** parola özeti PBKDF2 100.000 tekrar (dalda "düşürülmez" notu var). Free planda istek başına CPU sınırı dar; giriş/kayıt istekleri sınırı aşabilir. Canlıda ölçülmedi → Paid plana geçiş (bellek notu: uygulama çıkışında planlı) girişten ÖNCE olmalı ya da yerel workerd'de süre ölçülmeli.
3. **E-posta:** sağlayıcı seçimi, alan adı doğrulaması (SPF/DKIM — Cloudflare DNS ayarı, kullanıcının adımı), spam'e düşme, günlük gönderim sınırı, maliyet. Seçenekler ve fiyatlar bu planda DOĞRULANMADI.
4. **Kişisel veri:** e-posta adresi ilk kez saklanacak → aydınlatma metni ve gizlilik politikası güncellenir (`docs/hukuk`), mağaza "veri güvenliği" beyanları değişir.
5. **Mağaza kuralı:** yalnız kendi girişimiz olduğu için Apple 4.8 (Apple ile giriş) zorunlu değil (adım 0 tablosu). Google/Facebook girişi eklenirse zorunlu olur.
6. **Destek yükü:** "parolamı unuttum", yanlış e-posta, kilitlenen hesap.
7. **N40 ile etkileşim:** oturum kapanınca gelen 401, N40'ın `dropped` durumuyla aynı yere düşer; uyarı metni "oturum kapandı, giriş yap" ile "hesap bulunamadı" ayrımını yapmalı (sunucu yanıtına neden kodu eklenir).

**Öneri (sıra)**

1. N40 istemci düzeltmesi + uyarı ekranı (hazır: `n40-sunucu`).
2. Giriş Faz 1 (A yolu) — **satın alma (bölüm 2) açılmadan önce şart.**
3. SSV ödül yazma (bölüm 1).
4. RevenueCat webhook (bölüm 2).

Mağazaya İLK yükleme (kapalı test, satın alma kapalı, reklam test kimlikleriyle) girişsiz yapılabilir; **ücretli ürün canlıya çıkmadan** giriş bitmiş olmalı.

### Adım 2 açık soruları (istişareye)

1. **KP defteri:** KP bakiyesi sunucuya taşınsın mı (4–6 gün)? Taşınmazsa SSV yalnız dürüst istemcide korur.
2. **`oyun2x` üst sınırı:** yerel oyunun kazancını sunucu bilmiyor; iki katı için üst sınır kaç KP?
3. **Pass ayı:** `kut_pass_ay` ayın 28'inde alınırsa: (a) yalnız o takvim ayı, (b) son N günde alınırsa sonraki ay da, (c) ayın son günlerinde satış kapalı?
4. **Ücretli pass yolunun sekiz kademesi** (`pass.ts paidReward`): "150 KP" kaldırıldı, ekranda "İçeriği yakında açıklanır" yazar (24 Aralık 2026). KP olamaz (K1); bilet satılmadan önce içerik görünüm ödülü olarak kararlaştırılmalı.
5. **İade:** ücretli yoldan alınmış ödüller geri alınsın mı (öneri: hayır)?
6. **E-posta sağlayıcısı** ve maliyeti; Workers Paid plana geçiş zamanı.
7. **Misafir + giriş çakışması:** giriş yapılan cihazdaki misafir ilerlemesi atılsın mı (öneri: yedeklenir, birleştirilmez)?
8. **Sıra:** giriş Faz 1 satın almadan önce (öneri) mi, mağaza ilk yüklemesinden de önce mi?

---

## K30 adım 2 EK: GİRİŞ VE HESAP KAYDI (mağaza öncesi kesin) — PLAN, kod yok

Karar (kullanıcı, 2026-12-14): **"oyuna girişte hesap kaydı olacak"**. Bu bölüm yukarıdaki "3. Giriş sistemi" değerlendirmesinin yerine geçer; oradaki B ve C yolları düştü, yol A (tam giriş) kesinleşti. Sıra: **önce giriş → KP sunucu defteri → SSV → RevenueCat.**

Bu planda hesap açılmadı, sağlayıcıya kaydolunmadı, kod yazılmadı. "Doğrulanmadı" yazan her satır koda geçmeden önce resmi sayfadan yeniden okunmalı.

### (a) `giris` dalının durumu ve ne kurtarılır

- Dal: `giris`, 4 commit. origin/main'in **207 commit gerisinde** (2026-12-14 ölçümü). Deneme birleştirmesi 6 dosyada çakışıyor: `core/account.ts`, `worker/index.ts`, `server/server.ts`, `server.test.ts`, `MenuScene.ts`, `htmlPrompt.ts`.
- Dalın yaptığı: misafir hesap sürer; **"Hesabını Koru"** mevcut hesaba kullanıcı adı + e-posta + parola EKLER (kimlik değişmez); e-posta 6 haneli kodla doğrulanır; Giriş Yap; hesap başına 10 oturum (180 gün); parolamı / kullanıcı adımı unuttum; yanlış parolada kademeli kilit; gönderim hız sınırları. E-posta gönderimi **sahte posta kutusu** (gerçek sağlayıcı yok).

| Parça | Satır | Kurtarılır mı |
|---|---|---|
| `core/auth.ts` + `auth.test.ts` | 762 + 351 | **Evet, neredeyse aynen.** Saf mantık; `account.ts` ile temas noktası küçük (56 satır fark). Güncel `account.ts`'e (pass, davet, N40 silme/`ownerLog`) uyarlanır. |
| Worker + yerel sunucu `/v1/auth` uçları | 233 + 93 | **Yeniden uygulanır.** İki dosya main'de çok değişti; dal örnek alınır, satır satır taşınmaz. |
| İstemci `account.ts` | 168 | **Yeniden uygulanır**, N40'ın "oturum düştü" durumu üstüne. |
| Ekranlar (`authScreens.ts` 562, `htmlSheet.ts` 273, Menü) | ≈ 930 | Ekran sohbetinin işi. Akış değişiyor (aşağıda): "Ayarlar'da isteğe bağlı koruma" yerine **girişte kayıt**. Bileşenler örnek alınır. |
| `docs/hukuk/giris-aydinlatma-ve-sorular.md` | — | **Evet**, ama "isteğe bağlı" varsayımıyla yazılmış; zorunlu kayda göre güncellenir. |
| Görüntüler (`docs/ui-cila/giris-faz1`) | 19 dosya | Yalnız başvuru. |

Dalın kararının değişen yeri: dal "misafir oynar, isterse korur" diyordu. Yeni karar "girişte kayıt". Çekirdek mantık ikisini de karşılar (kayıt = hesap aç + hemen koru); değişen ekran akışı ve mağaza kuralı riskidir (b).

### (b) Yöntem seçenekleri ve mağaza kuralları

**Seçenekler** (kullanıcıya sorulacak; sade özet)

| Seçenek | Oyuncu ne yapar | Artı | Eksi |
|---|---|---|---|
| **1. Kendi girişimiz: kullanıcı adı + e-posta + parola** (daldaki) | Ad, e-posta, parola yazar; e-postasına gelen 6 haneli kodu girer | Kod büyük ölçüde hazır; üçüncü tarafa bağımlılık yok; "Apple ile Giriş" zorunlu olmaz | En uzun kayıt (3 alan + kod); parola unutma desteği; e-posta gönderim maliyeti |
| **2. Parolasız: e-posta + kod** | E-posta yazar, gelen kodu girer; parola yok | Daha kısa kayıt; unutulan parola yok | Her yeni cihazda e-posta gerekir (daha çok gönderim); daldaki parola mantığı atılır, yeniden yazım |
| **3. Google / Apple ile giriş** | Tek dokunuş | En kısa kayıt | Apple kuralı: Google girişi varsa "Apple ile Giriş" de ZORUNLU; iki sağlayıcı kurulumu (Apple geliştirici hesabı, Google Cloud projesi); web + Android + iOS üç ayrı bağlama; yeni paket gerekir |
| **4. Karma: 1 + 3** | İkisinden biri | Seçim oyuncuda | En çok iş ve en çok ekran |

Öneri: **1** (hazır mantık, en az dış bağımlılık). 3 sonradan eklenebilir; kimlik hesapta ayrı alan olduğu için eklemek yeniden yazım gerektirmez.

**Mağaza kuralları** (kaynak: [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), 2026-12-14 okundu)

| Kural | Ne diyor | Bize etkisi |
|---|---|---|
| Apple 4.8 Login Services | Üçüncü taraf / sosyal giriş (Google, Facebook…) kullanılıyorsa eşdeğer gizlilik korumalı bir seçenek de sunulmalı. İstisna: uygulama **yalnız kendi hesap sistemini** kullanıyorsa gerekmez. | Seçenek 1 ve 2'de "Apple ile Giriş" **zorunlu değil**. Seçenek 3/4'te zorunlu. |
| Apple 5.1.1(v) Account Sign-In | Hesaba dayalı önemli özellik yoksa uygulama girişsiz kullanılabilmeli; çekirdek işlevle ilgisiz kişisel veri istenmemeli. | **RİSK.** Tek kişilik (botlara karşı, çevrimdışı çalışan) oyun da kayıt duvarının arkasında kalırsa ret gerekçesi olabilir. Çevrimiçi oyun, satın alma ve cihazlar arası ilerleme hesap özelliğidir; ama duvarın kabulü inceleyenin takdiri (doğrulanamaz). Azaltma seçenekleri aşağıda. |
| Apple hesap silme | Hesap açılabilen uygulamada silme **uygulama içinden başlatılabilmeli**; tam silme (dondurma değil); "destek e-postası atın" yetmez. [Kaynak](https://developer.apple.com/support/offering-account-deletion-in-your-app/) | **Var** ("Hesabı Sil"). Girişle birlikte: e-posta, kullanıcı adı dizini, oturumlar da silinmeli (dalda var; N40 silme temizliğiyle birleşecek). |
| Apple 3.1.1 geri yükleme | Geri yüklenebilir satın almalar için geri yükleme yolu olmalı. Yenilenmeyen aboneliğin cihazlar arası taşınmasının geliştiricide olduğu bilgisi yalnız arama özetinden: **doğrulanmadı**. | `kut_pass_ay` hesaba yazılacağı için giriş bunu karşılar. |
| Google Play hesap silme | Uygulama içi silme yolu **ve çalışan bir web bağlantısı** (Data safety formuna yazılır); ilişkili veri de silinir; saklanan varsa beyan edilir. [Kaynak](https://support.google.com/googleplay/android-developer/answer/13327111) | Uygulama içi var. **Web silme sayfası YOK** → site işi (0,5 gün). Girişsiz web silme sayfası kimliği nasıl doğrular: giriş + parola ile (giriş bunu da çözer). |
| Google Play Data safety | E-posta: Kişisel bilgi → E-posta adresi, amaç "Hesap yönetimi", "zorunlu". Barındırma / e-posta gönderen işleyici "paylaşım" sayılmaz. [Kaynak](https://support.google.com/googleplay/android-developer/answer/10787469) | Form doldurulurken. |

**"Girişte kayıt" kararını 5.1.1(v) ile bağdaştırma** (kullanıcıya sorulacak; karar onun)

| Yol | Nasıl | Mağaza riski |
|---|---|---|
| K1. Tam duvar | Uygulama açılır açılmaz kayıt; kayıtsız hiçbir şey oynanmaz | En yüksek (tek kişilik oyun da kilitli) |
| K2. Kayıt + "sonra" yok, ama deneme eli | İlk açılışta öğretici / tek deneme eli kayıtsız; sonra kayıt şart | Orta |
| K3. Çevrimiçi ve satın alma için şart, botlara karşı oyun kayıtsız | Açılışta kayıt ekranı gelir, altında küçük "kayıtsız dene (yalnız botlara karşı)" | En düşük; Apple metnine en yakın |

Teknik olarak üçü de aynı çekirdek mantıkla yapılır; fark yalnız ekran akışında.

**Mevcut anonim hesapların ilerlemesinin korunması**

- Bugün web'de oynayan herkesin cihazında anonim jeton var (`kut-account`). Yeni sürüm ilk açılışta: jeton varsa "Hesabını tamamla" ekranı → kullanıcı adı + e-posta + parola **aynı hesaba** eklenir. Kimlik değişmez: KP, rozet, arkadaş, test yetkisi, kayıtlı oyun adı aynen kalır. Yeni hesap AÇILMAZ.
- Jeton yoksa (yeni cihaz / temiz kurulum): "Kayıt ol" (yeni hesap + koruma tek adımda) ya da "Giriş yap".
- Aynı cihazda anonim ilerleme varken başka hesaba giriş yapılırsa: giriş yapılan hesap geçerli olur; anonim jeton N40'taki `kut-account-eski` yedeğine yazılır, silinmez. **Birleştirme yok** (iki hesabın KP'sini toplamak kötüye kullanıma açık). Ekranda açık uyarı: "Bu cihazdaki misafir ilerlemesi yerine X hesabı açılacak".
- Jetonu kaybolmuş eski anonim hesaplar (N40 türü) kurtarılamaz; bu değişmiyor.
- Geçiş süresi: eski istemciler (kayıt ekranı olmayan sürüm) çalışmaya devam eder; sunucu anonim hesabı reddetmez. "Kayıtsız hesap şu tarihten sonra çevrimiçi oynayamaz" gibi bir kesme istenirse ayrı karar.
- Kayıtlı oyun adı (görünen ad) ile kullanıcı adı (giriş için, gizli) ayrı kalır (dalda böyle). Tek ada indirmek istenirse karar gerekir.

### (c) Web / Android / iOS için tek akış

- **Tek sunucu, tek uç kümesi** (`/v1/auth/*`), üç yüzde aynı ekranlar (oyun tek kod tabanı; Capacitor aynı web kodunu çalıştırır). Platforma özel kod gerekmez (seçenek 1 ve 2'de).
- Oturum anahtarı saklama: web'de `localStorage` (bugünkü gibi). Uygulamada da `localStorage` çalışır; daha dayanıklısı için Capacitor Preferences / güvenli depolama **yeni paket** gerektirir (ad, kaynak ve boyut ayrıca yazılır; bu planda eklenmedi).
- Akış (her yüzde aynı):
  1. Açılış → jeton var ve hesap korunmuş → doğrudan menü.
  2. Jeton var, korunmamış (eski misafir) → "Hesabını tamamla".
  3. Jeton yok → "Kayıt ol" / "Giriş yap" (+ K3 seçilirse "kayıtsız dene").
  4. E-posta kodu ekranı (15 dk geçerli, 60 sn'de yeniden gönder).
  5. Oturum düşerse (401) → N40'ın "oturum düştü" uyarısı → "Giriş yap".
- Web → uygulama geçişi: web'de kayıtlı oyuncu uygulamada "Giriş yap" der; her şey gelir. Ayrı taşıma kodu gerekmez.
- Kurulu web uygulaması (K34) sekmeyle aynı depolamayı kullanır (Chrome/Edge); iOS ana ekran ayrı depolamadır → giriş orada da çözümdür.
- Uygulama içi tarayıcı / otomatik doldurma: giriş alanlarına doğru `autocomplete` (username, current-password, new-password, one-time-code) yazılırsa parola yöneticileri ve iOS kod önerisi çalışır (ekran işi).
- Seçenek 3 seçilirse tek akış BOZULUR: web'de Google Identity, Android'de yerel Google girişi, iOS'ta Apple girişi; üç ayrı bağlama ve yeni paketler.

### (d) KVKK / gizlilik: yalnız TEKNİK liste (hukuki görüş değildir; hukukçu bakmalı)

Kaynak: [6698 sayılı Kanun, KVKK çevirisi](https://www.kvkk.gov.tr/Icerik/6649/Personal-Data-Protection-Law).

- **Aydınlatma metni (madde 10) şunları içermeli:** veri sorumlusunun (ve varsa temsilcisinin) kimliği · işleme amacı · verinin kime, hangi amaçla aktarılabileceği · toplama yöntemi ve hukuki sebebi · madde 11'deki haklar. Taslak var: `docs/hukuk/giris-aydinlatma-ve-sorular.md` (yer tutucular boş: veri sorumlusu adı, başvuru e-postası).
- **Zorunlu kayıtla değişen:** taslak "isteğe bağlı koruma" diyor; e-posta artık herkesten alınacak → metin, hukuki sebep ve "neden gerekli" anlatımı güncellenir. Kayıt ekranında metne bağlantı + okundu bilgisi (onay kutusu gerekip gerekmediği hukukçuya).
- **Yurt dışına aktarım (madde 9, 2024 değişikliği):** aktarım için madde 5/6 şartı + yeterlilik kararı ya da uygun güvence gerekir; güvencelerden biri Kurul'un standart sözleşmesi (imzadan sonra 5 iş günü içinde Kurum'a bildirim). Kanun metninde barındırma için istisna yok; Cloudflare ve e-posta sağlayıcısında veri tutmanın "aktarım" sayılıp sayılmadığına dair Kurul rehberi **okunmadı** → hukukçuya ilk soru.
- **VERBİS:** 50'den az çalışanı ve 100 milyon TL altı bilançosu olan, ana faaliyeti özel nitelikli veri işlemek olmayan veri sorumluları kayıttan muaf (Kurul kararı 2023/1154; ikincil kaynaktan, karar metni **okunmadı**). Muafiyet yalnız kayıt içindir; diğer yükümlülükler sürer.
- **Sakladığımız kişisel veri (girişle birlikte):** e-posta adresi (düz metin; gönderim için gerekli) + dizin için HMAC özeti · kullanıcı adı · parola özeti (PBKDF2 + sunucu sırrı; düz parola hiçbir yerde tutulmaz, loglanmaz) · oturum özeti ve cihaz etiketi · IP adresi (yalnız bellekte hız sınırı; kalıcı yazılmıyor — koda geçerken yeniden doğrulanacak).
- **Silme:** "Hesabı Sil" e-postayı, kullanıcı adı / e-posta dizin kayıtlarını, oturumları ve doğrulanmamış bekleyen kaydı (en geç 7 gün) siler. Sağlayıcının kendi gönderim kayıtlarının saklama süresi sağlayıcıya göre değişir → metne yazılmalı.
- **Çocuklar:** karar K3: girişte yaş sorulmaz; yaş beyanı yalnız ilk satın almada istenir.
- **Gizlilik politikası** (mağaza şartı, yukarıda (f)): e-posta toplama + sağlayıcı adı + reklam (AdMob) + satın alma (RevenueCat) tek metinde. **Mağaza beyanları:** Play Data safety ve App Store gizlilik etiketlerine "e-posta adresi, hesap yönetimi, kullanıcıya bağlı" eklenir.
- **E-posta içeriği:** yalnız işlem iletisi (kod, sıfırlama, güvenlik). Reklam iletisi gönderilmez → ticari ileti izni (İYS) konusu doğmaz varsayımı hukukçuya teyit ettirilmeli.

### (e) Maliyet

**E-posta gönderimi** (fiyatlar 2026-12-14'te sağlayıcıların kendi sayfalarından; kur ve vergi hariç)

| Sağlayıcı | Ücretsiz | İlk ücretli | Not |
|---|---|---|---|
| Resend | günde 100, ayda 3.000 | 20 $/ay (50.000) | [fiyat](https://resend.com/pricing) |
| Mailgun | günde 100 | 15 $/ay (10.000) | [fiyat](https://www.mailgun.com/pricing/) |
| MailerSend | ayda 500, günde 100 istek | 7 $/ay (5.000) | [fiyat](https://www.mailersend.com/pricing) |
| Postmark | ayda 100 | 15 $/ay (10.000) | [fiyat](https://postmarkapp.com/pricing) |
| Amazon SES | sabit ücretsiz hak yok (yeni hesap kredisi) | 1.000 ileti 0,10 $ | En ucuz; AWS hesabı ve üretim erişimi başvurusu gerekir (adım doğrulanmadı). [fiyat](https://aws.amazon.com/ses/pricing/) |
| Brevo | günde 300 (**doğrulanmadı**) | ≈ 9 $/ay (**doğrulanmadı**) | Resmi fiyat sayfası açılmadı |
| Cloudflare Email Sending | Workers Free'de yalnız doğrulanmış kendi adreslerine | Workers Paid'de ayda 3.000 dahil, sonra 1.000 ileti 0,35 $ | Açık beta. Alan adı Cloudflare DNS'te olmalı (bizde öyle). Ayrı hesap gerekmez; ama Workers Paid şart. [fiyat](https://developers.cloudflare.com/email-service/platform/pricing/) |

- MailChannels'ın Workers için ücretsiz gönderimi kapalı (31.08.2024'te bitti).
- **Kaç ileti gider:** oyuncu başına kayıt 1 kod (+ yeniden gönderme), ara sıra sıfırlama. Kaba kestirim: yeni kayıt başına 1,3 ileti. Günde 75 yeni kayıta kadar "günde 100" ücretsiz katmanlar yeter; ayda 3.000 sınırı ≈ ayda 2.300 yeni kayıt. Tanıtım günlerinde aşılır → sınır dolunca kayıt ekranı "biraz sonra dene" demeli ve ücretli katmana geçiş hazır olmalı.
- Her sağlayıcı alan adı doğrulaması ister (SPF / DKIM DNS kayıtları; kullanıcının Cloudflare'de yapacağı adım). Sağlayıcıya özel ayrıntılar doğrulanmadı.
- Öneri sırası (karar kullanıcıda): **Workers Paid zaten yayında alınacaksa Cloudflare Email Sending** (tek hesap, ek abonelik yok; beta riski var) · beta istenmiyorsa **Resend** (ücretsiz katman geniş, Workers'tan düz HTTP) · en ucuz büyük hacim **Amazon SES**.

**Cloudflare Workers** ([sınırlar](https://developers.cloudflare.com/workers/platform/limits/))

- Free: istek başına **10 ms CPU**. Paid: 30 sn (5 dk'ya ayarlanabilir).
- Parola özeti PBKDF2 100.000 tekrar. Yerel ölçüm (bu makine, Node WebCrypto, 7 koşu): **medyan ≈ 82 ms, en az ≈ 76 ms** → Free sınırının ≈ 8 katı. Canlı Free planda ölçülmedi (yayın yasak); PBKDF2 süresinin CPU'ya sayıldığı belgede açık yazmıyor (çıkarım), Durable Object içinde Free sınırının farklı olup olmadığı da **doğrulanmadı**.
- Sonuç: **giriş, Workers Paid'den ÖNCE canlıya güvenle çıkmaz.** Alternatifler:
  1. Girişi Workers Paid ile aynı gün aç (öneri; karar zaten "uygulama yayınında Paid").
  2. Seçenek 2 (parolasız, e-posta kodu): PBKDF2 hiç yok; kod özeti tek SHA-256 → Free'ye sığar. Bedeli: daldaki parola mantığı atılır, her yeni cihazda e-posta gider.
  3. Tekrar sayısını düşürmek: **önerilmez** (dalda "düşürülmez" kararı; güvenliği zayıflatır).
  4. Yayından önce bir kez ölçmek için istişarenin yapacağı tek seferlik deneme yayını (ayrı ad, gerçek veri yok) — karar istişarede.
- Workers'ta PBKDF2 üst sınırı 100.000 tekrar (belgede yok; Cloudflare mühendislerinin [workerd #1346](https://github.com/cloudflare/workerd/issues/1346) açıklaması). Daha güçlü özet istenirse Workers içinde yapılamaz.
- Workers Paid: aylık sabit ücret (bellek notu: uygulama yayınında alınacak); tutar bu planda yeniden doğrulanmadı.

**Emek** (güncel main üstünde yeniden uygulama; ekran ve site dahil)

| İş | Kim | Gün |
|---|---|---|
| `core/auth.ts` + testleri güncel `account.ts`'e taşıma; kayıt = aç + koru tek adım; silme temizliği (N40 ile) | çekirdek | 1–1,5 |
| Worker + yerel sunucu `/v1/auth` uçları, dizin kayıtları, hız sınırları, yerel workerd denemesi | çekirdek | 1–1,5 |
| E-posta sağlayıcısı bağlama (tek HTTP çağrısı + hata / sınır yolu) | çekirdek (+ kullanıcı: hesap, DNS) | 0,5–1 |
| İstemci `account.ts`: oturum, giriş / çıkış, "oturum düştü" ile birleşme, eski misafir → "hesabını tamamla" | çekirdek | 1 |
| Ekranlar: kayıt, giriş, kod, unuttum, hesap, hesabını tamamla, misafir uyarısı | oyun ekranı | 2,5–3 |
| Web hesap silme sayfası (Play şartı) | site | 0,5 |
| Aydınlatma metni + gizlilik politikası güncellemesi | belge (+ hukukçu) | 0,5 + bekleme |
| Uçtan uca: web misafir → tamamla → uygulamada giriş; iki cihaz; silme | hepsi | 1 |
| **Toplam** | | **≈ 8–10 gün** (hukukçu ve mağaza incelemesi hariç) |

Önceki kestirim 6–6,5 gündü; fark: zorunlu kayıt akışı, eski misafirlerin taşınması ve yerel workerd denemesi eklendi.

### Kullanıcıya sorulacaklar (istişare soracak)

1. **Yöntem:** kullanıcı adı + e-posta + parola (öneri) · parolasız e-posta kodu · Google/Apple ile giriş · karma.
2. **Duvar:** tam duvar (K1) · deneme eli sonra kayıt (K2) · botlara karşı oyun kayıtsız (K3; mağaza riski en düşük).
3. **E-posta sağlayıcısı:** Cloudflare (Workers Paid ile; beta) · Resend · Amazon SES.
4. **Zamanlama:** giriş Workers Paid ile aynı gün mü açılsın (öneri), yoksa parolasız yöntemle Free'de daha erken mi?
5. **Eski misafirler:** kayıt tamamlamayanlar çevrimiçi oynamaya devam etsin mi, bir tarihten sonra kesilsin mi?
6. **Tek ad mı iki ad mı:** görünen oyun adı ile giriş kullanıcı adı ayrı kalsın mı (dalda ayrı)?
7. **Hukukçu:** aydınlatma metni ve yurt dışı aktarım sorusu için görüş alınacak mı, kimden?
