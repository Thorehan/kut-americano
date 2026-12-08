# §69 Istaka taşması ve üst ray ↔ soldaki atılan taş — inceleme + tasarım; B + C1 kodlandı (sonda "Kod sonucu")

Dal: `istaka-tasma-69` (6663e37 üstü). Görüntüler bu klasörde, her biri `812-` ve `1280-` önekli.
Bütün görüntüler gerçek oyun kodundan alındı (solo, tohum 42, 1. el "4'lü Seri"). Seçenek görüntüleri için
`TableScene.ts`'ye pencere bayrağıyla açılan **geçici** kod eklendi; görüntüler alınınca geri alındı, dalda
istemci kodu değişikliği yok.

Ek şart (kullanıcı: "görsel ve oynanış açısından kötü etkilemeyecek"): 21 ve altı taşta hiçbir şey
değişmez; taş boyu, dokunma alanı, sürükle-bırak ve atma yuvası alışkanlığı bozulmaz. Aşağıdaki her seçenekte
"neyi etkiler / neyi etkilemez" satırı var.

---

## a) Hesap: bir el en çok kaç taş olur, 45 aşılır mı?

Eli büyüten kurallar (atma sonrası net):

| yol | etkisi |
|---|---|
| yan taş isteği ("istiyorum", sıra dışı) | +2 (atılan taş + ortadan 1), atma yok |
| Çift Eli "çifti bende" | +2 |
| işlek taş atma | taş geri gelir + ortadan 1 → +1 (o tur yan taşı da aldıysa +2) |
| normal tur, okey alma | 0 |

İstekler destede 5 taş kalınca kapanır (`CLAIM_CLOSED_AT`). Dağıtım sonrası deste ~49 taş.

**Kanıt:** `packages/core/test/istaka-tasma-69.test.ts` (kural motorunun kendisiyle benzetim; 30 tohum × 15
kontrat = politika başına 450 el). Koltuk 0'ın politikası değişir, diğer üç koltuk bot; politika denemesinde
botlar isteği hep geri çevirir (her istek koltuk 0'a kalır, en kötü durum).

| politika | en büyük el | ortanca (el başına en büyük) | 22+ olan el | 31+ | 46+ |
|---|---|---|---|---|---|
| normal (bot gibi oynar) | **23** | 17 | %0,2 | 0 | 0 |
| "sadece alır" (her yan taşı ister, alır, per açmaz) | **57** | 45 | %98 | %86 | **%49** |
| "en kötü" (ayrıca işlek taşı atar) | **62** | 51 | — | %93 | **%71** |

Sonuç: **45 aşılabilir**, ama yalnız bilerek her yan taşı isteyen (ve per açmayan) oyuncuda. Normal oyunda ray
binde 2 elde açılıyor, 31'e hiç çıkılmıyor. Testin üç savı: normal ≤45, "sadece alır" >30, "en kötü" >45 (geçti).
Benzetimde görülen en büyük el 62; tasarım 62'yi rahat, ~66'ya kadar okunur taşır (aşağıda).

## b) 45 üstü: bugün ne oluyor?

`slotPos` 45. taştan sonrasını rayın son yuvasına (sağ uç) **üst üste** koyuyor; ölçüldü: 58 taşta yalnız 45
ayrı konum var, 13 taş görünmüyor.

- `i69-3-45` — 45 taş: sınır, her şey yerinde.
- `i69-3-46`, `i69-3-52`, `i69-3-58` — fazlası sağ uçta tek taşın altında kayboluyor ("EK +28" yazıyor ama rayda 15 taş görünüyor).
- Referans: `i69-0-14-ray-kapali` (14 taş), `i69-1-22-ray-acik` (22 taş, ray kapalı, taşlar iki sırada), `i69-2-31` (31: rayda 1 taş).

Ölçüler: ıstakadaki taş 58 px geniş (104 × 0,56). Çift haneli sayı ~39 px (taşın 9–48. px'i), tek haneli ~22 px
(18–40. px). Taşlar soldan sağa üst üste biner, her taşın sol `adım` kadarı görünür. Yani **adım ≥ 49 → her sayı
tam görünür; adım ≥ 40 → tek haneli tam, çift hanelinin ikinci rakamının sağ ucu birkaç px kırpılır.**

### Seçenek A — yalnız ray sıklaşır
45'i aşan taşlar rayın sonuna eklenir; ray satırındaki adım `min(60, 840 / (raydaki taş − 1))`. Alt iki sıra
hiç değişmez.

| taş | 46 | 52 | 58 | 62 |
|---|---|---|---|---|
| ray adımı | 56 | 40 | 31 | 27 |

Görüntüler: `i69-ba-46`, `i69-ba-52`, `i69-ba-58`, `i69-ba-62`.

- **Neyi etkiler:** yalnız 46+ taşta rayın kendisi; 52'den sonra raydaki sayılar okunmaz hâle gelir (58'de adım 31,
  rakamların yarısı altta). Raydaki dokunma şeridi adım kadar daralır (62'de 27 px).
- **Neyi etkilemez:** 45 ve altı; alt iki sıranın yeri, boyu, dokunma alanı; atma yuvası.
- Değerlendirme: 46–50 için iyi, sonrası için yetmez (raydaki taşlar fiilen gizlenir).

### Seçenek B — üç sıra birlikte uzar (önerilen)
45'i aşan taşlar üç sıraya eşit bölünür (`sıra başına ek = ⌈fazla / 3⌉`), her sıra kendi sonuna sütun ekler;
üç sıra aynı adımla sıklaşır: `adım = min(60, 840 / (15 + ek − 1))`. Kullanıcının dizdiği taşlar **yerinden
oynamaz** (ilk 45 yuva aynı sıra/sütunda kalır; sadece sütunlar sıklaşır), yeni taşlar sıra sonlarına gelir.

| taş | 46 | 52 | 54 | 58 | 62 | 66 | 72 |
|---|---|---|---|---|---|---|---|
| adım | 56 | 49 | 49 | 44 | 42 | 40 | 37 |

Görüntüler: `i69-bb-46`, `i69-bb-52`, `i69-bb-58`, `i69-bb-62`.

- **Neyi etkiler:** yalnız 46+ taşta (normal oyunda hiç görülmedi) üç sıranın sütun aralığı. 54'e kadar bütün
  sayılar tam; 55–66 arası çift haneli sayıların ikinci rakamı 3–9 px kırpılır ama okunur (renk noktası tam
  görünür). Dokunma/sürükleme şeridi adım kadar (62 taşta 42 px; 812 genişlikte ~27 CSS px — 60'lık normalin %70'i).
- **Neyi etkilemez:** 45 ve altı (adım 60, birebir bugünkü); taş boyu; ray/ıstaka yeri; atma yuvası; seçilen
  taşın öne/yukarı çıkması (seçilince tam görünür); otomatik diz (seri/küt) mantığı.
- Değerlendirme: hiçbir taş gizlenmez, 62'lik en kötü el bile tek bakışta görülür.

### Seçenek C — kaydırma (yedek, kodlanmasın)
Sıralar 15'te kalır, ıstaka yatay kaydırılır (ok düğmeleri / kaydırma). Taşlar ekran dışında kalır, yani "hiçbir
taş gizlenmez" şartını karşılamaz; sürükleme ile kaydırma çatışır. B, 72 taşa kadar adım ≥37 ile yettiği için
gerek yok. Benzetimdeki en büyük el 62. **Öneri:** C'yi kodlamayalım; B'de adımı 34'ün altına indirmeyen bir
taban koyalım (≈78 taşa denk; ulaşılması pratikte imkânsız), tabana gelinirse taşlar yine üst üste değil sıkışık
durur.

**(b) önerisi: B.** 46–50 arasında A ile B neredeyse aynı (adım 56–52); 52'den sonra A raydaki taşları
okunmaz kılıyor, B ise yükü üç sıraya yayıp 62'de bile 42 px adımda tutuyor.

---

## c) Üst ray ↔ soldaki atılan taş çakışması

**Bugünkü hâl (`i69-c0-22-bugun-surukle`, `i69-1-22-ray-bos-acik`):** 22+ taşta bir taş sürüklenirken ray
bırakma yeri olarak boş açılıyor. §52'deki "soldaki atma yuvası yukarı kayar" yalnız rayda taş varken
(`railShift = stepUsed()`) çalışıyor; boş açılan rayda kaymıyor. Sonuç: soldaki atılan taş (rakibin attığı "12")
rayın üstüne biniyor, altın yuva çerçevesinin alt yarısı rayın altında kalıyor. Kullanıcının gördüğü bu. Rayda
taş varken (`i69-2-31`, `i69-3-*`) sorun yok: yuva yukarıda. Kendi "AT" yuvası raya değmiyor (ray x 932'de
bitiyor, yuva 1074'te).

### C1 — rayın açılabileceği eşikte yuva önceden kalkar (önerilen)
Kayma koşulu `stepUsed()` yerine `stepUsed() || el ≥ 22`. El 22'ye çıkınca (ray daha görünmeden) soldaki yuva,
dokunma alanı, soldaki per alanı ve hazırlık şeridi §52'deki aynı yere, aynı animasyonla kalkar. Sürüklerken hiçbir
şey kıpırdamaz (el sayısı sürüklerken değişmez). İnip kalkmanın tur tur tekrarlamaması için eşik **çift yönlü**:
22'de kalkar, 20'ye inince iner (21↔22 gidip gelen elde yuva durur).

Görüntüler: `i69-c1-22-ray-kapali` (ray kapalı, yuva yukarıda), `i69-c1-22-ray-acik-surukle` (ray açık, yuva
rayın üstünde, çerçeve tam).

- **Neyi etkiler:** yalnız el 22+ iken (normal oyunda %0,2): soldaki atma yuvası 28 px yukarıda durur (rayda taş
  varken bugün de durduğu yer), soldaki per alanı 20 px kısalır, hazırlık şeridi 22 px yukarıda.
- **Neyi etkilemez:** 21 ve altı (hiç 22'ye çıkmamış her el birebir bugünkü gibi); taş boyu; yuvanın dokunma
  alanı (aynı boyda, birlikte kalkar); soldaki taşı ıstakaya sürükleme; ray, ıstaka ve "AT" yuvası; sürükleme
  sırasında hiçbir şey kaymaz.

### C2 — yuva rayla birlikte, yalnız ray açıkken kalkar
Kayma koşulu `stepUsed() || stepOpen`; sürüklerken ray belirince yuva da kalkar, bırakınca geri iner. Açık
hâldeki görüntü C1 açık ile aynı (`i69-c1-22-ray-acik-surukle`); kapalı hâli bugünkü (`i69-1-22-ray-acik`).

- **Neyi etkiler:** 22+ taşta her sürüklemede soldaki yuva yukarı-aşağı oynar (§52'de "sürüklerken titremesin"
  diye bilerek kaçınılan hareket); göz sürüklenen taştan kayar.
- **Neyi etkilemez:** sürükleme dışında hiçbir şey; 21 ve altı.

### C3 — ray yuvanın sağından başlar (kısa ray)
Ray x 256'dan başlar, yuva ile hiç kesişmez. Görüntü: `i69-c3-22-kisa-ray-surukle` (geçici ölçekleme ile
taklit).

- **Neyi etkiler:** rayın sütunları ıstakanınkilerle hizalı olmak zorunda; soldaki 4 sütun gider → ray 15 değil
  11 taş alır, ıstaka 45 değil 41 taş. Ray/ıstaka hizası bozulur, §39 A tasarımı değişir. B'nin hesapları da kötüleşir.
- **Neyi etkilemez:** atma yuvasının yeri.
- Ayrıca derinlik (yuvayı rayın üstüne çizmek) bugünkü hâlin kendisi: taş zaten rayın üstünde, ama raya binmiş
  görünüyor. Çakışmayı gidermiyor, §52'ye aykırı; seçenek olarak alınmadı.

**(c) önerisi: C1** (çift yönlü eşikle). Bugün rayda taş varken kullanılan yerleşimi, rayın açılabileceği andan
itibaren kullanır. Yeni yer yok, yeni hareket yok, sürüklerken hareket yok.

---

## Önerilen kod planı (onay gelirse)

Tümü `apps/client/src/scenes/TableScene.ts` (+ küçük bir yardımcı `layout.ts`'te); `packages/core` değişmez.

1. **C1:** `updateStep()` içinde `railZone` bayrağı: `el ≥ STEP_OPEN_AT` → açık, `el ≤ STEP_OPEN_AT − 2` → kapalı
   (arada önceki değer). `setRailShift(this.stepUsed() || this.railZone, …)`; sürükleme koruması aynen kalır. El
   başında/sonunda bayrak sıfırlanır.
2. **B:** `rackCols(n) = 15 + max(0, ⌈(n − 45)/3⌉)`, `rackStep(n) = max(34, min(60, 840/(cols − 1)))`.
   - `slotPos(i)`: i < 45 aynı sıra/sütun; i ≥ 45 → k = i − 45, sıra = ⌊k/ek⌋, sütun = 15 + k mod ek;
     x = x0 + 30 + sütun × adım. 45 ve altında adım 60, formül bugünküyle birebir aynı sonucu verir.
   - `slotAt(x, y)`: sütun = x'ten adıma göre; sütun ≥ 15 ise 45 + sıra × ek + (sütun − 15) yuvası (sürükle-bırak
     ek sütunlara da çalışır).
   - Çizim derinliği sıra+sütundan (sağdaki taş solun üstünde; ray sırası 1. sıranın arkasında kalır).
   - Otomatik diz (`packBest`/`arrange`) 45'i aşınca ek sütunları da doldurur; "EK +N" ray sırasındaki ek taşları da sayar.
3. Doğrulama: 14/22/31/45/46/52/58/62 taşta 812 ve 1280 görüntüleri; 45 ve altında piksel farkı olmadığını
   göstermek için bugünkü görüntülerle karşılaştırma; sürükle-bırak ve dokunma her sırada ve ek sütunlarda;
   vitest (core) yeşil.

## Görüntü listesi

| dosya | ne |
|---|---|
| i69-0-14-ray-kapali | 14 taş, bugünkü |
| i69-1-22-ray-acik | 22 taş, ray kapalı, bugünkü |
| i69-1-22-ray-bos-acik / i69-c0-22-bugun-surukle | 22 taş, sürüklerken boş ray açık: **çakışma** |
| i69-2-31 | 31 taş, rayda taş, yuva yukarıda (bugün sorun yok) |
| i69-3-45 / 46 / 52 / 58 | bugünkü taşma: 45'ten sonrası son yuvada üst üste |
| i69-ba-46 / 52 / 58 / 62 | Seçenek A (yalnız ray sıklaşır) |
| i69-bb-46 / 52 / 58 / 62 | Seçenek B (üç sıra birlikte, önerilen) |
| i69-c1-22-ray-kapali / i69-c1-22-ray-acik-surukle | C1 ray kapalı ↔ açık karşılaştırması (önerilen) |
| i69-c3-22-kisa-ray-surukle | C3 kısa ray (taklit) |

---

## Kod sonucu (onaylandı: B + C1)

Kullanıcı: "Uygun, kodlansın". Kapsam B + C1, ondan geniş değil. Kod: `apps/client/src/scenes/TableScene.ts`; core, sunucu ve protokol değişmedi.

### C1
- El 22'ye ulaşınca soldaki atma yuvası, dokunma alanı, sol per alanı ve hazırlık şeridi §52'deki yerine kalkar (ray görünmeden önce). 20'ye inince iner.
- Tarayıcıda ölçüldü: 22 → kalktı (yuva y 388); 21 → yerinde kaldı; 20 → indi (416).
- Sürüklerken hiçbir şey kaymaz: el sayısı sürüklerken değişmez.
- 21 ve altı (hiç 22'ye çıkmamış el) aynen. Rayda taş varken davranış §52'deki gibi.

### B
- Ek yuvalar 45'ten başlar ve sütun sütun gider: yuva 45 + 3j + sıra.
  - Yeni taş sırayla 1. sıranın, 2. sıranın ve rayın sonuna eklenir; üç sıra eşit uzar.
  - Taşın sırası ve sütunu sonradan değişmez; ilk 45 yuva yerinden oynamaz.
- Sütun sayısı = 15 + ⌈(taş − 45)/3⌉ (kullanılan en sağ ek sütun da sayılır). Adım = 840/(sütun − 1), 15 sütunda 60.
- 45 ve altında yuva konumu, derinlik, dokunma/bırakma ve dizilim formülleri birebir bugünkü. Aynı tohumla alınan 14, 22, 31, 45 görüntülerinde taş yerleri aynı; farklar yalnız taş yüzlerinde, çünkü bu oturumda dağıtım sırası farklı.
- Dokunma, bırakma, blok taşıma ve basılı tutup per kaldırma artık sıra/sütun üzerinden çalışıyor (ek sütunlar dahil).
- Sıklaşmış elde seçilen taş komşularının üstüne çıkar ve tam görünür (`i69-kod-62-secili`).
- Otomatik diz 45'i aşınca üç sırayı soldan sağa boşluksuz doldurur.

### "EK +N" etiketi (istişare şartı)
- Raydaki son taş etiketin altına uzanınca etiket taşların üstüne çıkar: alt kenarı, seçilip 18 birim kalkan ray taşının da üstünde. O sırada kendi per alanının sağ kenarı etikete değmez.
- Bu durum 45 ve altında da raydaki son taş 14. sütuna ulaşınca oluyor (el 44–45). Bugün orada etiket son ray taşının köşesine biniyordu; düzeltme bu yüzden oraya da uygulandı.

### Bindirme ölçümü (gerçek kod, 1280 birimi)

| taş | sütun | adım | ayrı taş yeri | etiket | etiket ↔ taş | etiket ↔ kalkan ray taşı | durum yazısı ↔ taş | durum yazısı ↔ etiket |
|---|---|---|---|---|---|---|---|---|
| 14 | 15 | 60 | 14 | — | — | — | 0 | — |
| 21 | 15 | 60 | 21 | — | — | — | 0 | — |
| 22 (ray kapalı / sürüklerken) | 15 | 60 | 22 | — | — | — | 0 | — |
| 31 | 15 | 60 | 31 | yerinde | 0 | 0 | 0 | yok |
| 45 | 15 | 60 | 45 | kalktı | 0 | 0 | 0 | yok |
| 46 | 16 | 56 | 46 | yerinde | 0 | 0 | 0 | yok |
| 52 | 18 | 49,4 | 52 | kalktı | 0 | 0 | 0 | yok |
| 58 | 20 | 44,2 | 58 | kalktı | 0 | 0 | 0 | yok |
| 62 | 21 | 42 | 62 | kalktı | 0 | 0 | 0 | yok |

- 46+ elde durum yazısı ince hâle geçip ray taşlarının üstünde duruyor (y 411–437, taşların üst kenarı 442). Etiket x 833'ten başlıyor, durum yazısı 810'da bitiyor.
- §66 uyarı şeridi ("Son 5 taş…", 58 taş) etiketten ~12 birim solda bitiyor (görüntüden ölçüldü).

### Tarayıcıda dokunma ve sürükleme (62 taş, sütun 21, adım 42)

Tuvale gerçek fare olayları (mousedown / mousemove / mouseup) gönderildi; oyunun kendi giriş yolu kullanıldı.
- 1. sıra 16. sütundaki sıklaşmış taşın görünen şeridine dokunuldu: o taş seçildi; yeniden dokununca bırakıldı. Komşusuna (17. sütun) dokununca yalnız komşu seçildi.
- O taş 2. sıra 4. sütuna sürüklendi: oraya oturdu. Sıra dolu olduğu için oradaki taşla yer değiştirdi (bugünkü kural).
- Ray 19. sütundaki taş 1. sıra 6. sütuna sürüklendi: oraya oturdu. Toplam 62 taş, 62 ayrı yuva.
- Yan taş alındı (63 taş). 2. sıra 18. sütundaki sıklaşmış taş "AT" yuvasına sürüklendi: atıldı, el 62'ye indi.

### İzleme, "Istakayı gör", online dizilim
- 45'i aşan el geniş dizilim olarak gider: `{ cols: 21, slots: 42, step: 21 }`.
  - Sunucunun `cleanRack`'i aynen kabul etti (cols ≤ 40, step ≤ 40). Eski sunucular da aynı sınırları kullanıyor.
  - `rackRows` üç sıra × 21 sütun verdi: 62 taşın hepsi, tekrarsız.
- İzleme (SpectateScene) ve "Istakayı gör" bu dizilimi zaten okuyor; geniş dizilimde taşları küçültüyor. "Istakayı gör" 62 taşla görüntülendi (`i69-kod-62-istakayi-gor`): hepsi görünüyor, binme yok.
  - Bu görüntüde "+10 XP" yazısı başlık satırının üstünden geçiyor. Bu el sonu kazanç animasyonu, §69 ile ilgisi yok ve geçici; ayrıca bakılabilir.
- 45 ve altında gönderilen dizilim bugünküyle aynı (`cols 15, slots 30, step 15`). Eski istemcinin dizilimini yeni izleyici, yeni istemcininkini eski izleyici aynen okur; `rackRows` değişmedi.

### Görüntüler (812- ve 1280-)

| dosya | ne |
|---|---|
| i69-kod-14, i69-kod-21 | değişmeyen eller |
| i69-kod-22-ray-kapali | C1: ray kapalı, soldaki yuva kalkmış |
| i69-kod-22-surukle | C1: sürüklerken boş ray açık, yuva rayın üstünde, çerçeve tam |
| i69-kod-31, i69-kod-45 | rayda taş; 45'te etiket kalkmış |
| i69-kod-46, i69-kod-52, i69-kod-58, i69-kod-62 | B: üç sıra birlikte |
| i69-kod-62-secili | sıklaşmış elde seçili taş öne çıkar |
| i69-kod-62-istakayi-gor | el sonu "Istakayı gör", 62 taş |

### Denetim ve kapsam
- typecheck (core, client, server, worker) temiz; `vite build` temiz; core vitest 317/317; sunucu 14/14.
- İstemcinin birim testi yok; doğrulama tarayıcıda yapıldı.
- Denenmedi:
  - telefonda gerçek parmakla dokunma;
  - gerçek online oyunda 46+ el (dizilim gönderme kodla ve sunucu temizleyicisiyle denendi);
  - izleme ekranında gerçek oda (aynı `rackRows` yolu "Istakayı gör"de denendi).
