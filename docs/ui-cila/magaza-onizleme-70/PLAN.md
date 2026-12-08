# §70 Mağazada önizleme — tasarım paketi (kod yok)

Kullanıcının isteği:

> "isteka'lara ve oyun içeri içeriklere mağazada önizleme gelsin, önizleme oyun sırasında nasıl görüneceğine dair görünüm görünebilsin, oyuncu buna göre alacak"

Ek istek:

> "oyun açıklamalarında olduğu gibi burada da info kullanabiliriz"

Görüntülerin hepsi gerçek koddan alındı. Her görüntü iki boyutta var: `812-…` ve `1280-…`.

- Masa görüntüleri gerçek `TableScene` çizimidir. Örnek bir el kuruldu, tema değiştirilerek çizildi, sonra eski tema geri yüklendi.
- Mağaza kartları ve kart üstü ⓘ gerçek `ProfileScene` ile gerçek `infoBadge` bileşenidir.
- Önizleme penceresi denemelik çizildi (koda girmedi). Penceredeki bileşenler gerçek: `panel`, `header`, `Button`, `infoBadge`, `coin`.

---

## 1. Envanter: mağaza ne satıyor, masada nerede görünüyor

Mağaza `ProfileScene` içinde, Mağaza sekmesinde (`renderShop` → `themeCard`, `ProfileScene.ts:847–1016`). Ürünler `THEMES` listesinden gelir (`profile.ts`).

| Tür (sekme) | Adet | Fiyat | Masada nerede | Kim görür |
|---|---|---|---|---|
| Taşlar (`tile`) | 12 | 0–3000 KP; Yakut rozetle açılır | Açık duran bütün taşlar: ıstaka, atılan taşlar, açılan perler | yalnız sen |
| Masa (`felt`) | 9 | 0–1500 KP; Altın Çuha rozetle | Masanın çuhası | yalnız sen |
| Taş Arkası (`back`) | 9 | 0–1500 KP; Sultan rozetle | Deste, kapalı taşlar, yan yığınlar | yalnız sen |
| Çerçeve (`frame`) | 9 | 0–2000 KP; Taç rozetle | Oyuncu kartında avatar halkası; el sonu tablosunda ad satırı. Koltuk panellerinde görünmez. | herkes (K11) |
| Istaka (`rack`) | 9 | 0–2800 KP; Altın Varak rozetle | Kendi ıstakan. Rakiplere görünen yerler: el sonu tablosundaki küçük ıstaka, "Istakayı gör", oyuncu kartındaki ıstaka satırı, izleyici. | herkes (K11) |

### Bugünkü durum

Bugünkü mağaza görüntüleri: `*-m70-0-magaza-{tile,felt,back,frame,rack}.jpg`.

Bir kartta şunlar var:

- Küçük tür önizlemesi (`preview()`):
  - Taşlar: üç taş.
  - Masa: küçük çuha.
  - Arka: üç kapalı taş.
  - Çerçeve: avatar halkası.
  - Istaka: 8 taşlık mini ıstaka.
- Istakada "Herkes görür" etiketi.
- Kullanılıyorsa ✓ işareti.
- Ad ve fiyat.
- Bir düğme: Aç / Kullan / Kullanılıyor / "X KP eksik" / Rozetle açılır.
- "Aç" düğmesi alttan bir onay penceresi açar (`confirmBuy`, §48 karartması).

Eksik olan şu: oyuncu ürünün **masada, oyun sırasında** nasıl duracağını görmüyor. Yanında öteki ürünler (kendi taşları, kendi masası) olmadan da göremiyor. Istakada "Herkes görür" yazıyor ama rakibin onu nerede, nasıl gördüğü belli değil.

---

## 2. Seçenekler

### A — ⓘ ile önizleme penceresi (ÖNERİ)

Görüntüler:

- `*-m70-a-0-kartlar-{istaka,taslar,masa,arka,cerceve}.jpg` — kartlarda ⓘ
- `*-m70-a-1-istaka-bu.jpg`
- `*-m70-a-2-istaka-bugunku.jpg`
- `*-m70-a-3-taslar-bu.jpg`
- `*-m70-a-4-masa-bu.jpg`
- `*-m70-a-5-arka-bu.jpg`
- `*-m70-a-6-cerceve-bu.jpg`

**Kart.** Her kartta önizleme kutusunun sağ üst köşesine `infoBadge` gelir. Bu, oyun açıklamalarındaki ⓘ'nin aynısıdır: aynı daire, altın çizgi, "i" harfi ve 86×86 dokunma alanı.

- Kullanılmayan ürün: ⓘ `(x+w−30, y+28)` noktasında, r = 14.
- Kullanılan ürün: ✓ işareti sağda kaldığı için ⓘ onun soluna kayar, `x+w−66` noktasına.
- Önizleme kutusunun kendisi de dokununca aynı pencereyi açar. Kartta başka hiçbir şey yer değiştirmez.

**Pencere.** `showHandsInfo` penceresiyle aynı kalıptadır:

- karartma, panel, altın başlık;
- sağ üstte kırmızı ×;
- `popIn` / `popOut`;
- dokunulan kartı altta karartır.

Ölçüler: W 1160, H 632.

**Sol taraf:** gerçek masa görüntüsü, 768 genişlikte.

- Örnek el, ürün takılı halde çizilir. Oyuncunun öteki seçimleri olduğu gibi kalır; böylece "benim taşlarımla bu ıstaka" görünür.
- Değişen yer altın çizgiyle çerçevelenir. Altta küçük bir not durur: "Altın çizgi: senin ıstakan / taşların / masa / deste / çerçeven".
- **Bugünkü | Bu** düğmesi aynı karede şu anki görünüme geçirir (`a-2-istaka-bugunku`).

**Sağ sütun:**

- ad;
- "Tür · herkes görür / yalnız sen görürsün";
- fiyat;
- **"Rakipler böyle görür"** kutusu:
  - Istaka: rakibin "Istakayı gör" penceresinde gördüğü ıstakadan bir kesit.
  - Çerçeve: herkesin gördüğü yerleri yazar (el sonu tablosu, oyuncu kartı).
  - Taş, masa, arka: "Bu görünümü yalnız sen görürsün; rakipler kendi seçtiklerini görür."
- Altta kartla **aynı** düğme (Aç / Kullan / Kullanılıyor / "X KP eksik"). Bu düğme bugünkü `confirmBuy` akışını açar. Satın alma yolu değişmez.

Çerçeve için ana kare masa değildir, **oyuncu kartıdır** (`showPlayerCard`). Çerçeve masadaki koltuklarda görünmez; gösterilmesi gereken yer orası.

**Neyi etkiler:** mağaza kartına bir ⓘ ve bir yeni pencere.

**Neyi etkilemez:**

- kart düzeni, fiyat, düğme, `confirmBuy`, sekmeler, sayfalama;
- masanın kendisi (pencere görüntüyü yalnız çizer, oyuna dokunmaz);
- profil verisi (önizleme hiçbir şeyi kaydetmez).

### B — tam ekran önizleme (karşılaştırma)

Görüntü: `*-m70-b-1-istaka-tam-ekran.jpg`

Masa gerçek boyutta, ekranın tamamında görünür. Ad, fiyat, Bugünkü | Bu, düğme ve × üstte bir şeritte durur.

- Artısı: taşların gerçek boyunu gösterir.
- Eksileri:
  - Üst şerit masanın üst kısmını (sol üstteki kural kartı, Bot 2) kapatır. Şerit alta konursa bu kez ıstakayı kapatır.
  - "Rakipler böyle görür" için yer kalmaz.
  - Mağazadaki öteki pencerelerle (handsInfo, `confirmBuy`) aynı dilde değildir.

### C — ayrı "Önizle" düğmesi (karşılaştırma)

Görüntüler: `*-m70-c-1-onizle-dugmesi.jpg`, `*-m70-c-2-onizle-dugmesi-taslar.jpg`

Önizleme kutusunun sağ altına mavi bir "Önizle" düğmesi gelir. Açtığı pencere A'daki pencerenin aynısıdır.

- Artısı: ne yaptığı yazıyla belli.
- Eksileri:
  - Her kartta bir düğme daha olur ve önizleme resminin üstüne biner. İstakada sağdaki taşlara çok yaklaşır.
  - Oyunun başka yerlerinde "bilgi" için kullanılan ⓘ kalıbından ayrılır. Kullanıcı ⓘ istedi.

**Öneri: A.** ⓘ kartta yer kaplamaz ve oyunun bildik kalıbını kullanır. Pencere hem "oyunda nasıl görünür" hem "rakipler nasıl görür" sorusunu tek ekranda cevaplar.

İsteğe bağlı ekler, ayrı karar:

- (a) Kartta önizleme kutusuna dokununca da pencere açılsın. Bunu öneriyorum, çünkü küçük ⓘ'yi göremeyen oyuncu da ulaşır.
- (b) Istaka için "Rakipler böyle görür" kesiti büyütülebilir. Bugün kesit 294 px genişliğe sığdırılıyor; taşlar okunuyor ama küçük.

---

## 3. Çakışma kontrolü (kalıcı ilke)

Görüntüler üzerinde tek tek bakıldı:

- **ⓘ ↔ ✓:** ⓘ ✓'nin soluna kaydı. Merkezler arası 38 px, yarıçaplar toplamı 32 px; aradaki boşluk 6 px; daireler birbirine değmiyor.
- **ⓘ ↔ önizleme çizimi:**
  - Taş, arka, çerçeve, ıstaka: ⓘ boş köşede.
  - Istakada "Herkes görür" etiketi solda, ⓘ sağda.
  - Masa kartında çuha çiziminin üst kenarı ile ⓘ arası yalnız 2 px. Kodlamada ya ⓘ `y+24`'e çekilir ya da masa önizlemesi 4 px aşağı iner. Bu, kodda ölçülerek doğrulanacak.
- **Pencerede:**
  - Altın çizgiler hiçbir yazıya değmiyor. Masa çizgisi, alttaki "Sadece kuralı aç…" şeridinin üstünde bitecek şekilde kısaltıldı. Çerçeve çizgisi "Sen" yazısına değmeyecek şekilde daraltıldı.
  - Alttaki not ile Bugünkü/Bu düğmeleri ayrık; not kısa tutuldu.
  - Fiyat ile tür satırı ayrık. "Rakipler" kutusundaki yazı kutunun içinde kalıyor.
- **B:** Üst şerit masanın üst kısmını örtüyor. Yazı yazının üstüne binmiyor ama masa kısmen gizli; bu, B'nin eksiği olarak yukarıda yazıldı.
- **C:** "Önizle" düğmesi önizleme resminin içinde, taş rakamlarına değmiyor. Ancak ıstakada sağ uçtaki taşa çok yakın.

---

## 4. Kod planı (onaydan sonra)

1. **ⓘ.** `ProfileScene.themeCard` içinde `infoBadge(this, bx, y+28, 14, () => this.showThemePreview(t))` çağrılır.
   - `bx = using ? x+w−66 : x+w−30`.
   - Önizleme kutusuna da aynı işi yapan bir dokunma alanı eklenir.
   - Bileşen `ui/handsInfo.ts:193`'teki `infoBadge`'in aynısıdır; yeni bir bileşen yazılmaz.
2. **Pencere.** `showThemePreview(t)` yazılır. `showHandsInfo` penceresinin kalıbını izler:
   - `panel`, `header`, kırmızı × `Button`, `popIn`/`popOut`, `backdropIn`/`backdropOut` (§48);
   - kartı karartır;
   - × ve karartmaya dokununca kapanır.
   - Düğme bugünkü kart düğmesinin işini yapar: `confirmBuy(t)` veya `use`. Pencere `confirmBuy`'dan önce kapanır ya da altta kalır.
3. **Masa görüntüsü.** `TableScene` bir "vitrin" kipinde çalışır: örnek el, botlar, ağ yok, girdi yok. Görüntü bir `RenderTexture` veya `snapshot` ile alınır ve pencereye resim olarak konur.
   - Önemli: `createTextures` genel çalışır ve hangi dokuların çizileceğine `profile()` temasının imzasına bakarak karar verir. Önizlemenin oyuncunun kendi dokularını bozmaması için iki yol var:
     - **Önerilen:** önizleme sırasında temayı geçici olarak değiştir, görüntüyü al, temayı hemen geri koy ve dokuları yeniden çiz. Mağaza zaten oyun dışında olduğu için güvenli.
     - Daha büyük iş: dokulara ayrı bir anahtar adı alanı (`pv-…`) vermek.
   - "Bugünkü" görüntüsü bir kere alınır; her ürün için bir kere "Bu" alınır.
4. **Rakip kesiti.**
   - Istaka: "Istakayı gör" penceresinin (`showRackView`) aynı çizim yoluyla küçük bir kesit.
   - Çerçeve: `showPlayerCard` görüntüsü.
5. **Testler.**
   - Pencere açılıp kapanınca profil ve tema değişmiyor: tema imzası öncesi = sonrası.
   - Satın alma akışı değişmiyor.
   - 812/1280 görüntüleri ve çakışma ölçümü çıkarılacak.
   - Mevcut core / server testleri çalıştırılacak.

Kodlama yalnız istişare onayından sonra başlar.

---

## 5. Kod sonucu (Karar §70: A)

Görüntüler çalışan koddan alındı, her biri `812-` ve `1280-` olarak:

| Tür | Kartlar (ⓘ) | Bu | Bugünkü |
|---|---|---|---|
| Istaka | `k70-0-kartlar-istaka` | `k70-istaka-bu` | `k70-istaka-bugunku` |
| Taşlar | `k70-0-kartlar-taslar` | `k70-taslar-bu` | `k70-taslar-bugunku` |
| Masa | `k70-0-kartlar-masa` | `k70-masa-bu` | `k70-masa-bugunku` |
| Taş Arkası | `k70-0-kartlar-arka` | `k70-arka-bu` | `k70-arka-bugunku` |
| Çerçeve | `k70-0-kartlar-cerceve` | `k70-cerceve-bu` | `k70-cerceve-bugunku` |

Düğme durumları:

- `k70-durum-kullaniliyor`
- `k70-durum-kullan`, dokunduktan sonra `k70-durum-kullan-sonra`
- `k70-durum-kp-eksik`, dokunduktan sonra `k70-durum-kp-eksik-dokun`
- `k70-durum-rozetle`
- `k70-durum-ac-onay`

### Nasıl çalışıyor

**Kart**

- Önizleme kutusunun sağ üstünde oyun açıklamalarındaki ⓘ var (`infoBadge`, aynı bileşen). Ürün kullanılıyorsa ✓'nin solunda durur.
- Önizleme kutusuna dokunmak da pencereyi açar.
- Kart düğmesi, fiyat ve satın alma akışı aynı. Düğmenin işi `themeAction` içine taşındı; pencere de aynı düğmeyi kullanıyor.
- Tek görsel değişiklik: Masa kartındaki çuha resmi 7 px aşağı indi. ⓘ ve ✓ ile arasında ≥ 4 px kalsın diye.

**Pencere**

- `showHandsInfo` kalıbında: panel, altın başlık, kırmızı × (86 dokunma alanı), `popIn`/`popOut`.
- Karartmaya ya da ×'e dokunmak ve Android geri tuşu pencereyi kapatır.

**Örnek masa**

- Gerçek `TableScene`, yeni "vitrin" kipinde mağazanın üstünde çalışır. Kamerası pencerenin 768×432'lik dikdörtgenine sığar.
- Masa sabit bir el başında durur: 5. el, sıra sende, 15 taş.
- Vitrin kipinde kapalı olanlar: dağıtma, kural gösterimi, botların oynaması, ses, dokunuş, oyun kaydı (`writeSave`), "oyunda" durumu, rozet şeridi bekletmesi.
- Ürün gerçekten takılı çizilir; Mermer taşlar damarlı beyaz görünür.
- "Bugünkü | Bu" düğmesi vitrini yeniden kurar.

**Rakipler kutusu**

- Istaka: vitrin sahnesinde ikinci bir kamera "Istakayı gör" penceresini (`showRackView`) pencerenin sağ kutusunda gösterir. Rakibin gördüğü pencerenin aynısıdır.
- Çerçeve: ana karede oyuncu kartı (`showPlayerCard`) açılır.

**Altın çizgi**

- Çizgi masadaki yazıların ve panellerin üstünden geçmez. Kural kartı, koltuklar, durum şeridi ya da deste sayısı denk gelirse çizgi o hizada kesilir.
- Masa çizgisi çuhanın içinde (168, 112, 944×322) duruyor: kural kartı, koltuklar ve yığınlar çizginin dışında kalıyor.
- **Çerçevede altın çizgi yok.** Avatarın çerçeve halkası (dış yarıçap 51,5) ile "Sen" yazısı (x 508) arasında 4 px aralıklı bir çizgiye yer yok. Bu yüzden oyuncu kartının kendisi gösteriliyor ve not "Oyuncu kartında görünüm" diyor. Tasarım görüntüsünden (a-6) tek sapma bu.

**Dokular** (`textures.ts`)

- Önizleme, profile yazmadan yalnız bellekte tutulan bir seçimle çiziliyor (`themePreview.ts`).
- `createTextures` artık yalnız değişen doku grubunu yeniden çiziyor: taş (taş değişince arka da), arka, çuha, ıstaka. Böylece açık mağazadaki nesnelerin dokuları silinmiyor; ıstaka önizlerken taş dokuları yerinde kalıyor.
- Temaya bağlı olmayan dokular (jeton, kıvılcım, gölge, menü arka planı) yalnız bir kez çiziliyor.
- Kapanınca önizlenen grup oyuncunun kendi görünümüyle yeniden çiziliyor.

### Ölçüm (çalışan kodda)

- **ⓘ ↔ resim:** Masa 7,4 px; Istaka tahtası 16,9; Taşlar ve Arka 28,4; Çerçeve ≥ 50. Kullanılan üründe ⓘ ↔ ✓ dairesi 4,75. Hepsi ≥ 4.
- **Pencere içi** (yazı, düğme, başlık, jeton; beş türde "Bu" ve "Bugünkü"): temas 0. Pencere öğelerinden hiçbiri masa dikdörtgenine girmiyor.
- **Altın çizgi ↔ masadaki yazılar:** temas 0. En yakın yazıya uzaklık: Istaka ve Taşlar 14 (durum şeridi), Masa 18 ("AT"), Arka 5 (deste sayısı "49").

### Denemeler

**Tarayıcıda, gerçek dokunuşla ve gerçek dokularla:**

- Aç → Bugünkü → Bu → × için iki şey ölçüldü: profil alanları önce = sonra, doku özetleri önce = sonra (`rack`, `tile-red-7`, `tile-back`, `tile-joker`).
  - Istaka önizlerken yalnız `rack` dokusu değişti, taş dokusu yerinde kaldı.
  - Beş türde de doku ve profil önce = sonra.
- **Önizleme localStorage'a hiç yazmıyor:** önce/sonra fark 0.
- **Geri tuşu** pencereyi kapatıyor.
- **Önizleme açıkken sahne değişirse** (menü) vitrin kapanıyor ve önizlenen görünüm bırakılıyor.
- **Ardından açılan gerçek oyun** kendi dokularıyla açılıyor: doku özetleri aynı, kamera tam ekran.
- **Düğme durumları:**
  - Kullanılıyor: dokunmak bir şey yapmaz.
  - Kullan: pencere kapanır, ürün takılır, mağaza yenilenir.
  - KP eksik: pencere kapanır, uyarı çıkar; satın alma yok, KP ve sahiplik değişmez.
  - Rozetle açılır.
  - Aç: pencere kapanır, bugünkü onay sayfası açılır. Satın alma onaylanmadı.

**Birim testi:** `apps/client/test/themePreview.test.ts`, 6 test.

- Önizleme yalnız kendi alanını değiştirir; profil nesnesi değişmez.
- Beş türün her birinde doku imzası önce = sonra.
- Yalnız değişen doku grubu yeniden çizilir.
- İstemciye `test` betiği eklendi (vitest, core ile aynı sürüm). Kök `npm test` istemci testlerini de çalıştırıyor.

**Denenmedi:**

- Gerçek telefonda parmakla dokunma.
- Android geri tuşu (`onBack` doğrudan çağrılarak denendi).
- Yavaş cihazda vitrinin açılış süresi.

## 6. Yakın görünüm (yayın öncesi; kullanıcı: "Önce yakın görünüm")

**Neden:** masa resmi küçük (oyunun %60'ı); Mermer ile bugünkü taş farkı seçilmiyordu. Istakadaki "Rakipler böyle görür" kesiti çok ufaktı, yazıları okunmuyordu.

**Ne yapıldı:** sağ kutuda gerçek boyutta (oyundaki taş boyu, 1:1) yakın görünüm. Kesit vitrin sahnesinde ekran dışında kurulur, ikinci kamera kutunun içindeki 294×190 alana gösterir. "Bugünkü | Bu" sahneyi yeniden kurduğu için yakın görünüm de değişir.

| Tür | Kutu başlığı | Yakın görünüm | Kutunun altı |
| --- | --- | --- | --- |
| Taşlar | Yakından | Istaka üstünde 4 renk (5'ler) + okeyli seri (9, okey, 11) | Bu görünümü yalnız sen görürsün. Rakipler kendi seçtiklerini görür. |
| Istaka | Rakipler böyle görür | Aynı kesit, önizlenen ıstakada ("Istakayı gör" ölçüsü: taş 0.56, yuva 60) | Kendi ıstakan da böyle görünür. |
| Taş Arkası | Yakından | Masanın çuhası üstünde deste + bekleyen iki yığın | Bu görünümü yalnız sen görürsün. Rakipler kendi seçtiklerini görür. |
| Masa, Çerçeve | değişmedi | yok | (kutunun içinde, önceki gibi) |

- Okunmayan küçük yazılar çizilmez: eski "Istakayı gör" kesiti (taş sayısı, ıstaka adı satırları) kalktı. Kesitte yazı yok; okey taşının kendi "OKEY" yazısı taş dokusunun parçası.
- "Kendi ıstakan için yakın kesit": aynı kesit kendi ıstakanın görünüşüdür; kutunun altında söylenir.

**Ölçüm (1280 mantıksal, 5 tür × Bu/Bugünkü):**

- Yakın görünüm ↔ kutu başlığı 14, ↔ alttaki bilgi 26, ↔ düğmeler ve diğer yazılar bindirme 0.
- Alttaki bilgi ↔ "Aç" düğmesi 59. Pencere içi bindirme 0 (her tür).
- Altın çizgi ↔ masa yazıları: bindirme 0; en yakın 5 (deste sayısı), 14, 18.
- Profil, doku imzası (ıstaka, taş, taş arkası, okey) ve localStorage önce = sonra. Kapanınca vitrin sahnesi durur.

**Görüntüler (812 ve 1280, çalışan koddan):** `k70y-0-kartlar-<tür>`, `k70y-<tür>-bu`, `k70y-<tür>-bugunku`; tür: taslar (Mermer), istaka (Çini Kakma), arka (Altın Yıldız), masa (Lacivert), cerceve (Altın Yıldız).

**Testler:** typecheck 0, core 317, server 14, client 6, build 0.

**Denenmedi:** gerçek telefonda görünüş; yavaş cihazda açılış.
