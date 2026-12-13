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
