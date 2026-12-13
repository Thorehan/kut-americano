# K8 — Küçük iyileştirmeler: kısa tasarım

Dal `kucuk-iyilestirme-k8`. Görüntüler çalışan istemcide maketle (kod tabanına girmeyen geçici çizim) alındı. Onaydan sonra kod yazılır.

## N21 — Sol üst kural kartı: uzun kural + kural kapalı/açık + takım yazısı biniyor

**Bugün (ölçüldü):** kural adı 82–291 px, rozet "Kural kapalı · Takım A" 228–394 px: 63 px üst üste. En uzun adlar ("4'lü Küt + 4'lü Seri" vb.) 199 px; satırın tamamı 306 px (fazlalık taşına kadar).

![N21](n21-kural-karti.jpg)

- **A (öneri):** rozet kısalır: "Kapalı" / "Açık ✓" (60 px); takım, koltuk panellerindeki gibi küçük renkli **A/B yuvarlağı** olarak rozetin sağında. En uzun adla: ad–rozet 8 px, rozet–yuvarlak 4 px, yuvarlak–fazlalık 12 px. Çift Eli ("Tam 5 çiftle aç") ve Elden Bitme ("Tek seferde bit") rozetleri aynı kalır, sığıyor.
- **B:** rozet yalnız simge (gri kilit / yeşil tik); takım: kartın kenarı takım renginde + el numarası yıldızının köşesinde A. Daha sade, ama "kilit" ilk bakışta "kural kapalı" diye okunmayabilir.

## N12 — "Fazlalık" kartı takılı kozmetiğe göre stillensin

Kural kartı (fazlalık taşı dahil) zaten "bir okey taşı yüzü" gibi çizili ama renkleri sabit krem. Öneri: kart, **takılı taş görünümünün** malzemesini alsın: yüz renkleri, alt kalınlık (gövde) rengi, parlaklık. Koyu yüzlü görünümde (Gece) yazılar açık renge döner. El numarası yıldızı ve rozet aynı kalır. Fazlalık taşı zaten takılı taş görünümüyle çizilir (maketteki taş klasik kaldı).

![N12](n12-kozmetik.jpg)

Soru yok; tek seçenek. İstenirse yalnız kenar/gövde (yüz krem kalır) daha hafif bir sürüm olur.

## N18 — Online el sonunda geri sayım

**Kök (koddan):** sunucu el bitince 25 sn sonra yeni eli kendisi başlatıyor (`nextRoundMs`), ama bu süre istemciye gönderilmiyor (durum mesajında yalnız sıra süresi `turnLeft` var; el sonu sayacı da durum gönderildikten sonra kuruluyor). Kod: sunucu el sonunda kalan süreyi gönderir, istemci sayar.

![N18](n18-geri-sayim.jpg)

- **A (öneri):** "Sonraki El · 18": düğmede kalan saniye; son 5 saniyede düğme amber. Yer değişmez, yeni yazı yok.
- **B:** düğmenin altında eriyen çubuk + sağında "18 sn sonra yeni el kendiliğinden başlar".
- Tek oyunculuda (bot masası) yeni el kendiliğinden başlamaz; sayaç yalnız online.

## N11 — Testerlar için ad uzunluğu sınırı

**Bugün:** ad sınırı 16 karakter (sunucu + istemci). Koltuk panelleri adı sığdırmıyor: 16 geniş harf bile (WWW…) panelden taşar; uzun adlar sayıya/rozete biner (görüntüde üstte).

![N11](n11-uzun-ad.jpg)

- **Öneri:** testerlar için sınır **32 karakter** (sınırsız değil: sunucu kaydı ve sohbet/arkadaş listeleri için bir üst sınır şart; isteyen daha yükseğini söyleyebilir). Diğer oyuncular 16'da kalır.
- **Her ekranda sığdırma:** ad yazısı alanına sığmazsa önce küçülür (18 → en az 13 px), sonra "…" ile kesilir; tam ad, panele dokununca açılan profil kartında ve puan tablosunda görünür. Kod, adın göründüğü bütün yerleri tek yardımcıdan geçirir (koltuk, puan tablosu, el sonu, kürsü, arkadaşlar, lobi, izleme) ve her biri 32 karakterlik en geniş adla ölçülür.

## N1 — Küt Pass ödüllerinde bilgi (i)

**Bugün:** hücrelerde yalnız küçük çizim ve ad; ücretli yolda "Unvan", "Ay sözü", "Ay tepkisi" gibi hücreler "?" gösteriyor: ne alınacağı belli değil.

![N1](n1-bilgi-karti.jpg)

- Her hücrenin **sol üst köşesinde (i)** (sağ üst tik/kilit için dolu); hücrenin tamamına dokunmak da açar.
- **Bilgi kartı:** büyük çizim, ad, tür ve set parçası ("Taş görünümü · Kış Masalı seti 1/5"), ne işe yaradığı (tek satır), kademe ve yol, **Masada Önizle** (mağazadaki §70 önizlemesiyle aynı: masayı o görünümle gösterir) ve Tamam. KP ve ay tepkisi için önizleme düğmesi yok.
- **Karar gereken:** ücretli yoldaki "Unvan", "Ay sözü", "Avatar" ödüllerinin içeriği kodda henüz tanımlı değil (yalnız etiket). Bilgi kartı bunların türünü anlatır ("Unvan: profilinde adının altında görünen yazı"); içerik tanımlanınca kart onu gösterir. Pass yolu "yakında" olduğu için bu ilk sürümü bekletmez.

## Onay beklenenler

1. N21: A mı B mi?
2. N12: tam malzeme mi, yalnız kenar/gövde mi?
3. N18: A mı B mi?
4. N11: tester sınırı 32 uygun mu?
5. N1: kart düzeni uygun mu; ücretli içerikler sonra.

## Kararlar ve kod (dal `kucuk-iyilestirme-k8-kod`)

Kullanıcı kararları: N21 "A: kısa rozet + takım yuvarlağı", N12 "Kart + fazlalık taşı birlikte", N11 "32 karakter" (yalnız testerlar), N18 + N1 "Sayım A + bilgi kartı uygun".

- **N21:** rozet "Kapalı" / "Açık ✓"; takımlı oyunda sağında A yuvarlağı (`teamBadge`). Ölçüm (15 kural adı × kapalı/açık + Çift Eli, Elden Bitme rozetleri): ad→rozet ≥ 8 px, rozet→yuvarlak ≥ 4 px, yuvarlak→fazlalık ≥ 12 px; hiçbir adda küçülme gerekmedi (gerekirse ad 22 → 17 px küçülür).
- **N12:** kart takılı taş görünümünün gövde, yüz tonları ve parlaklığını alır; koyu yüzde (Gece, Zümrüt, Yakut) yazılar açık renk. Fazlalık taşı oyundaki taş dokusuyla çizildiği için aynı görünümle gelir (maketteki klasik taş, maketin dokuları yeniden çizmemesindendi). 17 görünümün hepsi: `kod-n12-tum-gorunumler.jpg`. (Bazı karelerdeki altın kenar el başı vurgusu; ▴ düğmesinin olmadığı kareler kartın elle yerine konduğu çekimler.)
- **N11:** `NAME_MAX_TESTER = 32` (sunucu: ad denetimi + kayıt `isTesterRecord`; oda doğrulanmış adı 32'ye, istemcinin gönderdiğini 16'ya keser). Ortak `fitName`: 18 → en az 13 px → "…". Koltuk, el sonu satırı, takım satırı, kürsü, 4. sıra, puan tablosu başlığı, maç bulundu, izleme, arkadaş kartı. Ölçüm: 32 × "W" koltukta 13 px + "…", 113/124 px; Türkçe uzun ad 108/116 px; kısa ad 18 px kalır.
- **N18:** protokol: `state` mesajına isteğe bağlı `nextLeft` (ms; eski istemci yok sayar; worker kodu değişmedi, mesajı olduğu gibi iletir). İstemci: "Sonraki El · 18", son 5 sn amber. **Bulunan hata (düzeltildi):** el sonunda biri bağlanıp kopunca 25 sn baştan başlıyordu; yeni el anı artık el başına bir kez kurulur. Test `k8-sonraki-el.test.ts` (60 tekrar temiz). Tarayıcıda online akış denenmedi (yerel sunucu açılmadı); sunucu testiyle doğrulandı.
- **N1:** her hücrede sol üstte (i), hücreye dokunmak da açar; kart: çizim, ad, tür + set parçası, ne işe yaradığı, kademe ve yol; görünümlerde "Masada Önizle" mağazanın §70 önizlemesini açar, kapanınca Küt Pass ekranına döner. Unvan / Ay sözü / Avatar türünü anlatır (içerik tanımlanınca kart onu gösterir). Tarayıcıda görüntü alınmadı (bu ay pass ekranı tanıtım hâlinde; açık pass görünümü kurulmadı).

![N12 bütün görünümler](kod-n12-tum-gorunumler.jpg)

## Yayın öncesi: tarayıcı görüntüleri ve ortalama ölçümü

Çalışan istemciden (1280×720 tuval; her görüntünün `-1280` ve `-812` hâli var).

- **N1:** `tarayici-n1-kar-tasi-*` (ücretsiz yol, Masada Önizle ile), `tarayici-n1-ustun-tas-*` (ücretli yol), `tarayici-n1-tepki-*` (ay tepkisi). Açık pass görünümü yalnız bu tarayıcıda, yerel deneme değerleriyle kuruldu (Ocak 2027, kademe 6); çekimden sonra silindi.
- **N18:** `tarayici-n18-tekli-sayim-*` ("Sonraki El · 12"), `tarayici-n18-tekli-son5-*` ve `tarayici-n18-esli-son5-*` (son 5 sn amber). El yerel masada bot kararlarıyla bitirildi; denetleyici "online + 12 sn" yapıldı. Gerçek sunucuyla online akış yine sunucu testinde (`k8-sonraki-el.test.ts`).
- **Ortalama** (mürekkep kutusunun ortası ↔ taşıyıcının ortası; eşik ≤ 1 px; parantezde Türkçe harf işaretleri çıkarılmış hâl):
  - Bilgi kartı başlık şeridi: KAR TAŞI dx −0.5 / dy 2.3 (0.3: fark Ş'nin çengeli), ÜSTÜN TAŞ 0 / 0 (0.3), KARDAN ADAM −0.5 / 0.3, 60 KP −0.2 / 0.3.
  - Düğmeler: Tamam −0.5 / 0.5; Masada Önizle 0 / −1.7 (−0.2: fark Ö'nün noktaları).
  - Sonraki El: yazı + oynat simgesi birlikte dx 0, simge dy −0.5, yazı dy 0.7–0.8. El sonu başlığı "EL 1 · 3'LÜ KÜT" 0.5 / −1.9 (0.2: Ü).
  - **Düzeltildi (bu dalda):** kural kartı rozeti "Kapalı" +2 px aşağıdaydı → yazı y 22 → 21: Kapalı 1.0 (0.8), Açık ✓ 0.5, Açtın ✓ 0.5, Tek seferde bit −0.5, Tam 4 çiftle aç 0.8. Takım yuvarlağındaki harf (`teamBadge`, koltuk kartı, kural kartı, el sonu, oyun sonu) +2 px aşağıdaydı → y +1 → −1: A/B 10–13 px'te −0.2 … 0. Görüntü: `ortalama-kural-karti.jpg`.
