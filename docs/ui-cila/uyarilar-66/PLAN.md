# §66 Oyun içi uyarılar oyunu engellemesin — döküm + tasarım (KOD YOK)

**Durum:** onaylandı ("Uygun, kodlansın", 2026-12-08) ve kodlandı (dal `uyarilar-66`); sonuç §6.

**Kullanıcının sözü:** "oyun içinde bir hata yaptığımızda çıkan popup bizim attığımız taşlarımızı görmeyi engelliyor, tamam bir kere tıklayınca kapanıyor ama oyunu bu kadar engelleyen bir sistem olmaması lazım, oyundaki hızı mekaniği kapatıyor"

**Görüntüler nasıl alındı:**
- Hepsi gerçek koddan: yerel Vite + botlu oyun (seed 42, 4. el, "5'li Seri"). Botlar birkaç tur oynadı; masada açılmış perler ve atılmış taşlar var.
- `0-bugun-*` görüntüleri bugünkü kodun kendi kartı.
- A/B/C ve D görüntüleri oyunun içine geçici çizilmiş taslak: aynı yazı tipi, oyunun uyarı renkleri ve koyu zemini. Koda bir şey eklenmedi.
- Her görüntünün iki boyu var: 1280×720 ve 812 (812×457).

## 1. Döküm: oyun sırasında çıkan bildirimler

Bütün masa uyarıları tek bileşenden çıkar: `ui/notice.ts`, §38 "koyu kart", `place: 'table'`.

**Kartın biçimi:**
- Masada, yönlendirme şeridinin hemen üstünde durur: alt kenarı y 450, genişliği 780'e kadar.
- Yazı boyu 25'tir; metin uzunsa 2–3 satıra çıkar.
- Derinliği 4100'dür: el sonu pencerelerinin de üstünde kalır.
- Metnin uzunluğuna göre 2,5–5 sn görünür.

**Sorun:**
1. **Örtme.** Kart y ≈ 388–450 aralığında, kendi per alanının (y 372–462) tam üstüne biner. Açtığın perler kartın altında kalır (`0-bugun-kisa` ile `0-bugun-kartsiz` görüntülerini karşılaştır). Uzun metinde kart x 258–1032'ye yayılır ve iki atma yuvasına birkaç birim kalır.
2. **Dokunuşu yutma.** Kartın kendi dokunma alanı var ve en üstte duruyor. Kartın altındaki pere dokunmak (taş işlemek için) hamle yapmaz, yalnız kartı kapatır. Kullanıcının "bir kere tıklayınca kapanıyor" dediği şey bu: hız kaybı.
3. **Bekleme ve sıra.** Bir uyarı en az 1,1 sn görünür; arkadan gelen farklı uyarı sıraya girer. Hızlı oynayan oyuncu art arda kart görür.

| # | Bildirim | Ne zaman | Bugünkü biçim | Dokunuşu yutar mı | Neyi örter |
|---|---|---|---|---|---|
| 1 | **Yapılamayan hamle** (`showError`, tür: uyarı) | Kural dışı hamle (≈45 motor metni + 26 istemci metni, aşağıda) | Koyu kart, turuncu "!", hafif sallanma, hata sesi + titreşim | **Evet** (kart alanı) | **Kendi perlerin**, alt bölge; uzun metinde masanın alt üçte biri |
| 2 | **Ceza** (tür: ceza, miktar önde) | "Elinde okey kaldı +50", "İşlek taş geri geldi … +50", "{ad} perindeki okeyi aldı +50" | Aynı kart, kırmızı | **Evet** | Aynı |
| 3 | **Bilgi** (tür: bilgi) | "Son 5 taş: yan taş isteği kapandı", "Masa ücreti … −N KP" | Aynı kart, turkuaz | **Evet** | Aynı |
| 4 | **Başarı** (tür: başarı) | "Güncellendi", "Görev tamamlandı: … " (el sonunda, 1,6 sn arayla), "Pot senin!", "Maç bozuldu: iade" | Aynı kart, yeşil | **Evet** | Aynı; el sonu penceresinin üstünde |
| 5 | Online maç bozuldu (`cancelled`) | Sunucu maçı iptal eder | Uyarı kartı, 1,8 sn sonra menüye döner | Evet | Aynı |
| 6 | "Şifre yanlış" | Oyun menüsünde Test düğmesi (yalnız test oyuncusu) | Uyarı kartı, üst çubuğun altı | Evet | Menü penceresinin üstü (karar penceresi zaten açık) |
| 7 | Oyuncu balonları | "Per dizdi", "İşledi", "OKEYİ ALDI!", "İŞLEK! …", "BİTTİ!", ifadeler | Koltuğun yanında küçük balon; kendi balonun masa ortasında, §52'ye göre boş yere kayar; 2,6 sn sonra söner | **Hayır** | Hiçbir şey (§52 kaçınma) |
| 8 | Yönlendirme şeridi | Sürekli ("Sıra sende …", "Öneri 2/3" notu 2,6 sn) | Masa ile ıstaka arasında hap | Hayır | Hiçbir şey (ray açıkken boş yere kayar) |
| 9 | Kural ipucu | İlk oyunda bir kez | Kural hapının altında küçük balon, 3 sn | Hayır (ilk dokunuşta söner, dokunuşu geçirir) | Sol üst köşe |
| 10 | Kamera parlaması | Okeyle / çift okeyle bitiş | 0,25–0,4 sn ekran parlaması | Hayır | — |
| 11 | **Karar pencereleri** | Yan taş isteği (süre çubuklu), okeyin yeri, onaylar (`askConfirm`), el sonu, oyun sonu, skorlar, oyun menüsü, oyuncu kartı, Maçtan Çık onayı, ıstaka görünümü, atılan taş yığını | Pencere (çoğu karartmalı) | Evet, **bilerek** | — |

**Kapsam:** §66 yalnız 1–6 numaralı satırları değiştirir. 7–10 zaten engellemiyor. 11 karar istiyor ve aynı kalır.

**Uyarı metinleri (hiçbiri kaldırılmaz):**
- Motor kuralları (`packages/core/src/game.ts`), örnekler:
  - "Sıra sende değil."
  - "Önce ortadan çek ya da yan taşı al."
  - "Kural sağlanmadı: {kural}. {açıklama} (fazlalık taş o sırada inemez)"
  - "{taş} bu pere işlenemez."
  - "Yandan aldığın taşı bu tur geri atamazsın; başka bir taş at."
  - "Kuralı açtığın sırada işleme yapılmaz; …"
- İstemci (`TableScene.showError`), örnekler:
  - "Sıranı bekle."
  - "Bir seferde tek taş atılır."
  - "İşlek taş! Atarsan geri gelir + ortadan 1 taş, +50 ceza, sıra geçer · yine de atmak için tekrar at"
  - "Elin henüz tek seferde bitmiyor …"
  - "{N} taş bu pere uymadı, elinde kaldı."
- Öğretici kılavuz metinleri de aynı yoldan çıkar.

## 2. Şeridin yeri: üç aday

Üç adayda da şerit aynıdır: yuvarlak köşeli ince şerit, koyu zemin, tür renginde 2 px çerçeve ve küçük simge.
- Yazı boyu 22. Bu, ray açıkken yönlendirme şeridinin kullandığı en küçük okunur boy; telefonda ≈11 px.
- Kısa metinde tek satır, 40 yükseklik. Uzun metinde 2 satır, ≈64 yükseklik.

| | A — Yönlendirme şeridinin yerinde | B — Masanın üst kenarı | C — Destenin altı |
|---|---|---|---|
| Yer | Masa ile ıstaka arasında (y 475); uyarı süresince yönlendirme şeridinin yerini alır | Masanın iç üst kenarı (y 84'ten aşağı) | Masanın ortası, destenin hemen altı (y ≈ 352) |
| Kendi perlerin | Açık. 2 satırlık uzun metinde üst kenar per taşlarının alt ucuna 1–2 birim değiyor (görüntüde gölge); kodda 2 satırda satır aralığı sıkılıp yükseklik 60'a iner (443–503) | Açık | **Üst kısmı örtülür** |
| Atma yuvaları | Açık (genişlik en fazla 790: x 245–1035, yuvalar dışarıda) | Açık | Açık |
| Deste ve kalan taş sayısı | Açık | Açık | **Sayı örtülür** |
| Rakip perleri | Açık | **Üstteki oyuncunun per alanı örtülür** (y 84–176) | **Sağ/sol oyuncunun alt per sırası örtülür** |
| Istaka | Açık (alt kenarı ≈505, ıstaka taşlarının üst ucu ≈507) | Açık | Açık |
| Göz yolu | **Gözün olduğu yer**: oyuncu zaten ıstakaya ve şeride bakıyor | Uzak: oyuncu ıstakaya bakarken görmeyebilir | Orta, ama oyunun kendisinin üstünde |
| Sıra göstergesi | Uyarı süresince yönlendirme yazısı görünmez; koltuk ışığı ve süre çemberi görünür kalır | Açık | Açık |
| Ray (ıstaka eklentisi) açıkken | Yönlendirme şeridinin bugünkü boş yer arayıcısını (`thinStatusSpot`) aynen kullanır: ray taşlarına, atma yuvalarına, "EK +N" etiketine, desteye değmez | Etkilenmez | Ray yukarı itince daha da sıkışır |
| Görüntüler | `a-serit-yerinde-kisa`, `-uzun`, `-ceza` | `b-masa-ustu-kisa`, `-uzun` | `c-deste-alti-kisa`, `-uzun` |

**Öneri: A.**
- Şerit hiçbir oyun nesnesini örtmez.
- Oyuncunun zaten baktığı yerde çıkar.
- Ekranda yeni bir alan kaplamaz.

Tek bedeli: uyarı görünürken (≈2,5 sn) yönlendirme yazısı geri çekilir, uyarı sönünce geri gelir.
- §38 U7 "şerit kendi yazısında kalır" demişti. Bu öneri onu kısa bir süre için değiştirir.
- Sıra bilgisi koltuk ışığı ve süre çemberiyle yine görünür.
- Yönlendirme yazısının uyarı sırasında da kalması istenirse en yakın seçenek B olur, ama B rakip perini örter.

## 3. Davranış (A için; B/C seçilse de aynı)

1. **Dokunuşu yutmaz.** Şeridin dokunma alanı olmaz. Altındaki her şeye dokunulur, sürüklenir, bırakılır. Kapatmak için dokunma gerekmez.
2. **Kendiliğinden söner.**
   - Kısa metin ≈2,5 sn kalır. Uzun metin en fazla ≈4 sn kalır; bugün 5 sn.
   - Belirme 150 ms solma, sönme 180 ms solma. Kayma ya da büyüme yok.
   - Azaltılmış animasyonda da aynısı geçerli.
3. **Yığılma yok.**
   - Yeni uyarı eskisinin yerine hemen geçer; uyarı türünde 1,1 sn bekleme ve sıra kalkar.
   - Aynı uyarı yinelenirse süre uzar ve şerit bir kez hafifçe sallanır (bugünkü gibi).
   - Başarılı hamle uyarıyı hemen kaldırır (bugünkü gibi).
   - Ceza, bilgi ve başarı kaybolmasın diye kendi aralarında bugünkü en az 1,1 sn kuralını korur. Ceza miktarı ("+50") şeritte de önde ve kırmızı durur.
4. **Ses ve titreşim** bugünkü gibi: hata sesi ve hata titreşimi.
5. **Yerinde uyarı** (§66 öneri 3; `d-yerinde-kirmizi`). Hamlenin bir hedefi varsa metin şeritte kalır, hedef de yerinde ≈0,6 sn kırmızı yanar:
   - "… bu pere işlenemez": taş ve per kırmızı çerçeve. Taş zaten ıstakaya geri döner; dönüşte kısa titreme.
   - "Sıranı bekle." / "Taş atmak için sıranı bekle.": sırası olan oyuncunun koltuk ışığı bir kez nabız atar.
   - "Bir seferde tek taş atılır." / "En fazla N taşı yan çevirebilirsin.": fazla seçili taşlar kırmızı yanar.
   - "Yandan aldığın taşı bu tur geri atamazsın": o taş kırmızı yanar.
   - Hedefi olmayanlarda ("Kural sağlanmadı…" gibi) yalnız şerit çıkar.
6. **Karar pencereleri değişmez:** yan taş isteği, okeyin yeri, onaylar, el sonu, oyun sonu, oyun menüsü, Maçtan Çık.
   - Bu pencerelerden biri açıkken çıkan başarı ya da bilgi (ör. el sonundaki "Görev tamamlandı") şeridin aynı yerinde, pencerenin üstünde görünür.
   - Pencereler masayı zaten karartır; şerit yine dokunuşu yutmaz.
7. **Menü, lobi ve profildeki uyarılar** (`place: 'top'`, düğme yanındaki küçük onaylar) bu işin dışında; bugünkü gibi kalır.

## 4. Kod planı (onaydan sonra; bugün kod yok)

- **`ui/notice.ts`:** `place: 'table'` için yeni şerit çizimi:
  - dokunma alanı yok;
  - süre 2,5–4 sn;
  - uyarı türünde sırasız, anında değişim.
  - Kartın kendisi (§38) menü, lobi ve profil için olduğu gibi kalır.
- **`TableScene`:**
  - Şerit yönlendirme şeridinin yerini ve boyunu kullanır; ray açıkken aynı boş yer arayıcısını kullanır.
  - Uyarı süresince `statusBox` gizlenir, sönünce `updateStatus()` çağrılır.
  - `showError(msg, target?)` hedef alır: taş id, per id ya da koltuk. Hedef kırmızı yanar.
- **Değişmeyenler:**
  - `takeNotice` (§46 ceza sayacına dönüşen kart) menüde kalır; masayı etkilemez.
  - Öğretici: şerit karartmanın (1500) üstünde okunur. Öğreticinin kendi kutusu (3200) şeridin yerine binmez; kodda ölçülecek.
- **Uyumluluk:**
  - Yalnız istemci değişir. Sunucu, protokol ve Worker değişmez.
  - Eski ve yeni istemci aynı sunucuyla çalışır.
- **Denetim:**
  - tsc, core ve sunucu testleri (değişmemeli);
  - 812/1280 görüntü: kısa, uzun, ceza, ray açık, öğretici, el sonu;
  - şeridin altındaki pere dokununca hamlenin yapıldığını gösteren tarayıcı denemesi.

## 5. Görüntüler

| Dosya (812- ve 1280- önekli) | Ne |
|---|---|
| `u66-0-bugun-kartsiz` | Bugün, uyarı yokken: kendi 5'li serin (1-OKEY-3-4-5) masanın altında |
| `u66-0-bugun-kisa` | Bugün: "Kırmızı 12 bu pere işlenemez." kartı serinin tam üstünde |
| `u66-0-bugun-uzun` | Bugün: işlek uyarısı 2 satır; masanın alt üçte birini örter |
| `u66-0-bugun-ceza` | Bugün: ceza kartı "+50 İşlek taş geri geldi …" |
| `u66-a-serit-yerinde-kisa` / `-uzun` / `-ceza` | **Aday A (öneri)**: yönlendirme şeridinin yerinde |
| `u66-b-masa-ustu-kisa` / `-uzun` | Aday B: masanın üst kenarı |
| `u66-c-deste-alti-kisa` / `-uzun` | Aday C: destenin altı |
| `u66-d-yerinde-kirmizi` | A + yerinde uyarı: işlenemeyen taş ve hedef per kırmızı çerçeve |

## 6. Kod (onaydan sonra; dal `uyarilar-66`)

**Ne değişti (yalnız istemci):**
- `ui/notice.ts`: `place: 'table'` artık kart değil ince şerit (`buildStrip`).
  - Dokunma alanı yok; 2,5–4 sn (`stripMs`); 150 ms belirme, 180 ms sönme. Uyarı ve cezada bugünkü hafif sallanma (azaltılmış animasyonda yok).
  - Yapılamayan hamle uyarısı sıra beklemez, eskisinin yerine hemen geçer.
  - Ceza, bilgi ve başarı kendi aralarında en az 1,1 sn görünür.
  - "+50" önde ve kırmızı.
  - Yeri sahneden gelir (`setNoticeHost`). Menü, lobi ve profil kartı (`place: 'top'`, `at`) değişmedi.
- `TableScene`:
  - Şerit yönlendirme şeridinin yerinde. Görünürken yönlendirme yazısı gizli, sönünce geri gelir.
  - "Öneri N/M" notu eski uyarıyı kaldırır (başarılı hamle).
  - `showError(msg, hedef)`: hedef taş/per ise ≈0,6 sn kırmızı çerçeve. Çerçeve taşı izler, ıstakaya dönen taşla birlikte gider. Koltuk hedefinde o koltuk bir kez nabız atar ve kırmızı çerçeve yanar.
  - Hedefli uyarılar: işlenemez (taş + per), sıranı bekle (sırası olanın koltuğu), tek taş atılır (seçili taşlar), yan çevirme sınırı (taş), "N taş bu pere uymadı" (kalan taşlar), atılamayan taş (taş).
- Ray açıkken şerit durum yazısıyla aynı kuralı izler:
  1. Rayın son taşının sağına sığıyorsa orada.
  2. Sığmıyorsa ince yazının boş yer arayıcısıyla ray üstünde, gerekirse 2–3 satıra daralarak.
  3. Hiç yer yoksa (ray dolu ve uzun metin, ör. işlek uyarısı) masanın iç üst kenarında: §2 aday B, yalnız bu durumda. Kendi perine, raya, atma yuvasına binmez; üstteki oyuncunun per alanına ≤4 sn biner.
- Tasarımdan küçük sapmalar:
  - Dönen taşta "kısa titreme" yerine çerçeve taşla birlikte döner; ıstakaya dönüş animasyonuyla çakışmasın diye.
  - 2 satırlık şerit 60 değil ≈49 yükseklikte (y 453–502). Kendi per taşlarının alt kenarı 446, ıstaka taşlarının üstü 504: değmiyor.

**Denetim:**
- tsc temiz, istemci build temiz. Core, sunucu ve Worker'a dokunulmadı.
- Tarayıcıda gerçek tıklama: ıstakadan sarı 8 seçildi, şerit perin tam üstüne konuldu, pere şeridin üstünden tıklandı. Taş pere işlendi (4-5-6-OKEY-8), şerit kalktı, yönlendirme yazısı geri geldi.

**Görüntüler (`kod/`, 812- ve 1280-):**

| Dosya | Ne |
|---|---|
| `k66-a-kisa-islenemez` | "Kırmızı 12 bu pere işlenemez." + taş ve per kırmızı (gerçek hamle) |
| `k66-a-kisa-acilis-sirasi` | Açtığın sırada işleme uyarısı + taş ve per kırmızı (gerçek hamle) |
| `k66-a-uzun` | İşlek uyarısı 2 satır; perin altında, ıstakanın üstünde |
| `k66-a-ceza` | "+50 İşlek taş geri geldi …" kırmızı miktar önde |
| `k66-a-sira-bekle` | "Taş atmak için sıranı bekle." + sırası olan Bot 1'in koltuğu kırmızı |
| `k66-ray-0-uyarisiz`, `-kisa`, `-orta`, `-uzun` | Ray açık (8 taş): kısa ve orta rayın sağında; uzun masanın üst kenarında |
| `k66-ogretici-0`, `-uyari` | Öğretici: şerit karartmanın üstünde, öğretici kutusuna değmiyor |

**Denenmeyenler:**
- El sonu ve oyun sonu penceresi açıkken çıkan başarı şeridi (ör. "Görev tamamlandı"). Kod yolu aynı ve derinlik 4100, ama görüntüsü alınmadı.
- Online oyun.
- Gerçek telefon.
- Azaltılmış animasyon.
