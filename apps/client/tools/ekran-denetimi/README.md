# Ekran denetimi (K25a)

Yayından önce elle çalıştırılır. Yayın akışına (`deploy.yml`) bağlı **değildir**.

```
npm run ekran-denetimi                 # bütün matris + başarım + uyum (~15 dk)
npm run ekran-denetimi -- --hizli      # 4 cihaz (iPhone mini, iPad, küçük Android, masaüstü)
npm run ekran-denetimi -- --cihaz iphone-se,android-21-9 --durum menu,masa-tekli --basarim-yok
npm run ekran-denetimi -- --goruntu    # her cihaz × durum için rapor/goruntu/<cihaz>/<durum>.jpg
npm run ekran-denetimi -- --taban-yaz  # bu koşunun ekran bulgularını bilinen.json'a yazar (taban çizgisi)
npm run ekran-denetimi -- --basarim-uyari  # başarım bütçesi raporlanır, çıkış kodunu belirlemez
```

Çıkış kodları: **0** temiz · **1** eşik aşıldı · **2** araç çalışamadı.

**1** dönen durumlar:
- taban çizgisinde (`bilinen.json`) olmayan **yeni** ekran bulgusu (kesilme, bindirme, ortalama, küçük yazı, dokunma, açılamayan ekran);
- CPU 4× başarım bütçesi aşımı (K27 yayınından sonra zorunlu; `--basarim-uyari` ile yalnız uyarı);
- uyum taramasında "kırar";
- sayfa hatası.

Taban çizgisi:
- Bilinen bulgular (K25a ilk koşusu: ortalama, dokunma, küçük yazı) raporda "bilinen" diye ayrı gösterilir; düzeltildikçe `--taban-yaz` ile yenilenir.
- Anahtar `tür|durum|öğe`; aynı öğe yeni bir cihazda çıkarsa yeni sayılmaz. Rapor `apps/client/tools/ekran-denetimi/rapor/rapor.md` ve `rapor.json` olarak yazılır (git'e girmez).

## Nasıl çalışır

1. Oyun deneme kipinde (`VITE_E2E=1`) geçici bir klasöre derlenir ve `vite preview` ile yerelde sunulur. Yani yayına giden kod ölçülür. `--url` verilirse çalışan bir sunucu kullanılır; orada `window.__game` açık olmalıdır.
2. Sistemdeki Chrome ya da Edge başsız açılır. İndirme yok, yeni bağımlılık yok: DevTools protokolü Node'un yerleşik WebSocket'iyle konuşulur (`cdp.mjs`). Tarayıcı yolu `KUT_TARAYICI` ile verilebilir.
3. Her cihaz için (`matris.mjs`):
   - CSS görünüm alanı, piksel oranı, dokunmatik ve kullanıcı aracısı (iOS 15 / Android 9) taklit edilir;
   - depolama temizlenir ve oyun sıfırdan açılır;
   - `sayfa.js` içindeki durumlar sırayla gezilir: açılış, menü, menü pencereleri, profil sekmeleri, lobi, masa (tekli, takım, kural tanıtımı), HTML pencereleri.
   - `menu-yukle` (K34): menüde "Küt uygulaması · Yükle" kartı. Gerçek kurulum istemi başsız tarayıcıda güvenilir gelmediği için sahte bir `beforeinstallprompt` olayı atılır; × kaydı ve güncelleme kartı kaldırılır. Kart görünmezse durum "açılamadı" sayılır. Öbür menü durumlarına girerken `appinstalled` atılıp kart kaldırılır. iOS cihazlarında gerçekte bu kart hiç çıkmaz; oradaki ölçüm yalnız yerleşim içindir.
4. Her durumda ölçülenler:
   - **kesilme:** yazı mürekkebi ekran kenarından ya da düğme yüzünden taşıyor; HTML pencerede kutusundan taşan yazı.
   - **bindirme:** iki yazının mürekkep kutuları > 0,5 px kesişiyor. Hareket hâlindeki yazı (kendisi ya da kabı tween'de; uçan "+100 KP" gibi) sayılmaz.
   - **ortalama:** düğme yazısı ↔ yüz ortası > 1 px (K26). Yatay: yazının (ikonu varsa ikon + yazı grubunun) mürekkep ortası. Dikey: yazının **büyük harf bandı** (taban çizgisi ile 'H' üstü arası) — inişli harfler (g, y, ç, parantez) ve Ç Ş Ğ İ Ü Ö'nün işaretleri sayılmaz; harfsiz etiket (yalnız simge) mürekkeple. İkonlu düğmede ikonun görünen pikselleri de dikeyde ortada olmalı (`dyIkon`).
   - **küçük yazı:** dünya boyu < 13 px (§60 8(a) kararı). Her cihazdaki en küçük yazının CSS boyu ayrıca bildirilir.
   - **dokunma:** etkin dokunma alanı iOS'ta < 44 pt, Android'de < 48 dp (CSS px). Masaüstünde bakılmaz.
   - **iç boşluk (N41):** pencerede (`panel()` ile çizilen, en az 300×160 kap) her yazı ve düğme kenardan ≥ 24 dünya px (telefonda ≈ 15–16 CSS px); küçük kartta yanlar ≥ 16, üst-alt ≥ 8. Düğmede 5 px dudak dahil. Yazı satırı penceresinin en çok %88'i. HTML pencerede CSS px ile ≥ 24, dar/kısa ekranda (genişlik < 420 ya da yükseklik < 500) ≥ 16. Sayılmayanlar: üst kenara oturan başlık şeridi, kenarın üstüne bilerek konan düğme (köşedeki kapat), kartın köşesindeki sayı rozeti, HTML pencere açıkken alttaki oyun. Kap başına en az boşluk `olc().kaplar` içinde.
   - **dul satır (N41):** kendiliğinden bölünen yazının son satırı tek kelime (Phaser `wordWrap`, HTML kelime kutuları).
   - **kontur kırpılması (N41b):** konturlu ya da gölgeli Phaser yazısında kendi tuvalinin en dış sütun/satırında (sol, sağ, üst, alt) mürekkep var (alfa > 64, en az 2 piksel) → kontur kenara dayanmış, kesilmiş. HTML'de `-webkit-text-stroke` yazısının mürekkep kutusu (harf + yarım kontur, `measureText`) en yakın `overflow`'lu atasının dolgu kutusunu aşıyor.
   - Yalnız en üstteki tam ekran dokunma kalkanının üstündekiler sayılır (açık pencerenin altında kalanlar sayılmaz). HTML penceresi açıkken oyun dokunuş almadığı için yalnız pencere sayılır.
5. **Başarım** (`BUTCE`):
   - orta Android = CPU 4× (bütçe zorunlu), düşük Android = CPU 6× (bütçe kararı yok, yalnız uyarı);
   - ilk açılış "hızlı 4G" ağında ve önbelleksiz ölçülür;
   - menü, dağıtım ve masa kare hızı (p95 kare süresi) ve JS belleği ölçülür;
   - bütçe: masa ≥ 30 kare/sn, ilk açılış ≤ 5 sn, bellek ≤ 300 MB (N35).
6. **Uyum taraması** (`uyum.mjs`): derlenmiş JS ve CSS'te iOS 15.0'da (ve Chrome 87'de) olmayan çalışma anı API'leri ve CSS kuralları aranır. Söz dizimini Vite'ın hedefi zaten indirir. "kırar" türü bulgu çıkış kodunu 1 yapar.
7. Sayfada yakalanmamış istisna çıkarsa da kusur sayılır. `console.error` iletileri yalnız bilgi olarak listelenir (ör. sunucu yokken bağlantı denemeleri).

## Ölçüm yöntemi ve doğruluğu

- **Yazı mürekkebi:** her Phaser yazısının kendi tuvalinden piksel piksel okunur (alfa > 128; yazı gölgesi sayılmaz), sonra dünya dönüşümüyle (üst kaplar dahil) ekrana taşınır.
- **İkon mürekkebi:** dokunun görünen pikselleri (saydam pay hariç).
- **Düğme yüzü:** `Button.faceRect()` (dudak hariç).
- **Bağımsız doğrulama:** ekran görüntüsünden piksel sayımıyla yapıldı (3× görüntü, "Tekli", "Sıralı", "Tüm eller", "Botlarla Oyna"). İki yöntem ±0,3 px içinde uyuşuyor.
- Oyun 16:9 sabit tuvale ölçeklendiği için (`Scale.FIT`), dünya yerleşimi bütün cihazlarda aynıdır. Kesilme, bindirme ve ortalama bu yüzden her cihazda aynı çıkar. Cihaza göre değişen, CSS boyutlarıdır (yazı, dokunma). K25b'de yerleşim ekrana göre değişince bu tablo da değişecek.
- **Sınırlar:**
  - Taklit, gerçek Safari/WebKit'i çalıştırmaz (Chrome motoru). iOS'a özgü hatalar gerçek cihazda görülür (K25f).
  - Kare hızı masaüstü GPU'suyla ölçülür. CPU yavaşlatma yalnız ana iş parçacığını yavaşlatır; GPU payı gerçek düşük cihazdan iyimser kalır.
