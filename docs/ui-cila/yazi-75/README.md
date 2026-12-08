# §75 Yazılarda kesilme — kök neden, düzeltme, tarama

## Kök neden

Phaser bir yazının satır kutusunu **sabit bir sınama dizgisine** göre ölçer:
`TextStyle.testString = '|MÉqgy'`. `MeasureText` bu dizginin gerçek üst ve alt uzantısını
(actualBoundingBoxAscent/Descent) alır ve tuvalin yüksekliğini buna göre belirler:
`yükseklik = ascent + descent + strokeThickness (+ padding)`. Taban çizgisi
`strokeThickness/2 + ascent + padding.top` konumundadır.

Bu dizginin dışına taşan her şey kendi tuvalinden taşar ve kesilir:

| Taşan | Nerede | Ne kadar (mantıksal px) |
|---|---|---|
| Ç, Ş, ç, ş çengeli | alt | 1 |
| İ noktası, Ğ şapkası (büyük boyda) | üst | 1 |
| Düğme etiketinin kontur gölgesi (`Button.styleLabel` → `setShadow(0, 2, …, stroke=true)`) | alt | +2 |
| Gölgeli düz yazı (`setShadow(0, 2, …, blur 2)`) | alt | +4 |

En kötü durum, çengelli harf ve gölgeli düğmenin birleştiği yerdir. "Odadan Çık" bunun örneğidir:
Ç çengeli ile gölge birlikte 3 px kesiliyordu.

**Cihaz piksel oranı:** yazılar sabit `TEXT_RES = 2` ile çizilir (oyun tuvali `RENDER_SCALE = 1.5`,
Scale.FIT). Kesilme mantıksal birimdedir ve DPR'den bağımsızdır. Bu yüzden DPR 1/2/3'te aynı yazı aynı
miktarda kesilir, düzeltme de üçünde aynı çalışır. Tarayıcı bölmesi DPR'yi değiştiremediği için
ayrı DPR görüntüsü yoktur. 812 ve 1280 görüntüleri, tuvalin o boya küçültülmüş hâlidir.

## Düzeltme (tek yer)

Düzeltme `apps/client/src/ui/inkFit.ts` dosyasındadır. `installInkFit()` oyun kurulmadan önce
`main.ts` içinden bir kez çağrılır. Bütün `Phaser.GameObjects.Text` nesneleri buna dahildir: `txt()`,
`header()`, `Button` etiketi ve doğrudan `scene.add.text` ile yaratılanlar.

- Yazı her yeniden çizilirken asıl metnin gerçek mürekkep sınırı ölçülür (harfler + kontur + gölge
  kayması + bulanıklık).
- Satır kutusunu aşıyorsa, **yalnız aşan kadar** üst/alt boşluk (padding) eklenir. Tuval yarım piksele
  yuvarlandığı için +0.5 pay bırakılır.
- Çapa (`displayOriginY`), eklenen boşluk kadar düzeltilir. Böylece mürekkep ekranda aynı yerde kalır.
- Aşmayan yazıya hiç dokunulmaz. Satır aralığı değişmez. `fixedHeight` verilmiş yazıya dokunulmaz.
- Çağıranın kendi `setPadding`'i esastır. Eklenen boşluk onun üstüne gelir ve `setPadding`
  çağrılınca sıfırlanır.

## Otomatik tarama

Tarama `tarama.js` ile yapıldı: görünen bütün yazılar tek tek gezilir ve her birinde mürekkep sınırı
kutu sınırıyla karşılaştırılır. Aynı tur hem main'de (önce) hem yazi-75'te (sonra) koşuldu.

31 ekran tarandı:
- menü;
- profil 0/1/2;
- mağaza ×5;
- lobi, oda, önizleme;
- masa, masa menüsü, puanlar, oyuncu kartı, atılan taşlar;
- el sonu, ıstakayı gör, oyun sonu;
- ayarlar, online seçimi, bot ayarı;
- arkadaşlar, arkadaş ekle, davet;
- deneyim, öğretici seçimi, nasıl oynanır 1/2, Küt teklifi.

| | Önce (main) | Sonra (yazi-75) |
|---|---|---|
| Taranan yazı satırı | 1.252 | 1.177 |
| **Kesilen yazı** | **139** (55 ayrı metin) | **0** |

Satır sayıları farklıdır, çünkü iki sekmenin kayıtlı profili farklıdır. Örneğin main'de "yarım kalan
oyun" kartı açıktı.

**Sınama dizgisi** "ÇŞĞİÖÜ çşğıöü gjpqy" 11 biçimde denendi: `txt` 16/22/30 düz, 20/26 çizgili, 18
gölgeli, `header`, 3 renk `Button` 22 px ve `Button` 16 px.
- Önce: 8/11 kesik. Üstten kesilen de vardı: 30 px'de İ noktası.
- Sonra: 0/11.

**Konum kayması:** iki taramada ekran + metin ile eşleşen 906 yazının taban çizgisi karşılaştırıldı.
Durağan yazıların hepsi ±0.01 px içinde. Kıpırdayan tek yazılar kendiliğinden canlanan öğelerdir:
menü kartlarının nefes alması (Arkadaşla, Öğretici, YENİ) ve puan şeridindeki ▾. Bunlar anlık
görüntünün zamanlamasından kaynaklanır. Karşılaştırma `karsilastir.cjs` ile yapıldı, girdileri
`tarama-once.json` ve `tarama-sonra.json`.

## Görüntüler

- `y75-kanit-1280.jpg`, `y75-kanit-812.jpg`: Odadan Çık + taramadaki en kötü 5 örnek, önce | sonra
  yakın görüntü.
  - Maç Ara: ç + gölge, 3 px.
  - Botlarla Oyna: gölge, 2 px.
  - Mağaza: ğ + gölge, 2 px.
  - Taş Arkası: ş, 2 px.
  - Okey ile bitiş ×2: ş, 2 px.
- Tek tek kırpıntılar: `{1280,812}-y75-{once,sonra}-z*.jpg`.
- `y75-kanit-sinama.jpg`: sınama dizgisi, önce | sonra.
- Tam ekran: `{1280,812}-y75-{once,sonra}-{oda,el-sonu}.jpg`.

Not: yakın görüntülerde kırpma kutusu yazının sınırlarına göre alınır. Sonra'da yazının kutusu
eklenen boşluk kadar uzadığı için kırpıntı biraz daha yüksektir. Yazının ekrandaki yeri değişmez (bkz.
konum kayması).

## Bilinen yan etki

Kesilen yazının `height` / `getBounds()` değeri eklenen boşluk kadar (1–5 px) büyür. Bu, `Text`'in
kendi etkileşim alanını da kapsar. Taranan 31 ekranda başka yazıların taban çizgileri sabit kaldı,
yani yazıyı `height`'ına göre dizen yerler kaymadı. Yazı boyuna göre çizilen panellerin konumu ayrıca
ölçülmedi. Görüntülerde fark görülmedi.
