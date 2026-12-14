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
| Ücretli Küt Pass yolu | `kut_pass_ay` | yenilenmeyen | `pass` | Sezonluk/aylık. Abonelik olup olmayacağı karar. |

KP satılmaz (e).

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
- Üçüncü taraf giriş (Google/Facebook) yok.
- E-postayla "Hesabını Koru" taslakta.

| Kural | Bizdeki durum |
|---|---|
| Apple 4.8 Login Services: eşdeğer gizlilik korumalı giriş (Sign in with Apple gibi) yalnız birincil hesap için **üçüncü taraf/sosyal giriş** kullanılıyorsa zorunlu; yalnız kendi girişini kullanan uygulama istisna ([Guidelines, son güncelleme 16.10.2026](https://developer.apple.com/app-store/review/guidelines/)) | Gerekmiyor. §13 adım 3'teki "Google ile giriş" eklenirse Apple ile giriş de zorunlu olur. |
| Apple 5.1.1(v): hesap oluşturma varsa uygulama içinden hesap silme | ✓ "Hesabı Sil" |
| Play: hesap oluşturma varsa uygulama içi silme **ve** Play Console'a girilen çalışır bir **web silme sayfası** ([Play 13327111](https://support.google.com/googleplay/android-developer/answer/13327111)) | Uygulama içi ✓. Web sayfası ✗ (site işi: ör. `kuralokey.com/hesap-sil`). |
| Apple bireysel hesapta mağazada satıcı adı = yasal ad ([enroll](https://developer.apple.com/programs/enroll/)) | Bilgi: kullanıcının adı mağazada görünür |

---

## (d) AdMob ödüllü video

### Bugün simüle olan yerler

Hepsi `ui/videoAd.ts` `playRewardedVideo()`; 15 sn, "simülasyon" yazılı.

| # | Yer | Ödül |
|---|---|---|
| 1 | Menü üst çubuğu video düğmesi (`MenuScene.watchVideo`) | günlük KP |
| 2 | Profil: KP sekmesi "İzle · +N" ve günlük video satırı (`ProfileScene` iki yer) | günlük KP (`VIDEO_DAILY_LIMIT`) |
| 3 | Oyun sonu "2 Kat" (`TableScene`) | kazanılan KP iki katı |
| 4 | Online kayıp: "Ücretin yarısı" (`TableScene`) | giriş ücretinin yarısı iade (oyun başına bir) |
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
- **KP asla satılmaz.**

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
- **Bizdeki risk (yorum):** online masalarda **KP giriş ücreti + pot** var (masa ekonomisi: ücret · pot · iade). KP satılmasa bile oyun içi parayla masaya girip kazananın potu alması "bahis" sayılabilir. Bu durumda:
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
- Türkiye'de yerleşik olmayan sağlayıcıların KDV mükellefi olmayanlara sunduğu elektronik hizmetlerde KDV'yi sağlayıcı beyan eder (KDVK 9/1, K5). Apple/Google'ın bunu Türk kullanıcılara satışta fiilen uyguladığı **DOĞRULANMADI**.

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
9. **Küt Pass:** yenilenmeyen satın alma mı, abonelik mi? Abonelik Apple'da ayrı inceleme ve iptal ekranı gerektirir.
10. **Fiyatlar** (tablo yukarıda): kullanıcının kararı.
