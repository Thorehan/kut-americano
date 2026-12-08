# §68 Oyun sonu: kendi takımın net görünsün — tasarım (KOD YOK)

**Durum:** tasarım paketi. Kullanıcı onayı bekleniyor, kod yazılmadı.

**Kullanıcının sözü:** "oyun sonunda sen + ortak çok silik gözüküyor, hangi takımda olduğumuz daha net belli olsun"

## 1. Bugün

**Oyun sonu kürsüsü** (`TableScene.showFinal`, takım modu):
- Her takım bir basamakta durur. Üstte avatar dairesi ("A"/"B", takım rengi), altında takım adı (19 px), onun altında oyuncu adları.
- Kendi takımında avatarın üstünde küçük "SEN" etiketi var; takım adı altın renginde.
- **Sorun:** oyuncu adları ("Sen + Ortak") 13 px, soluk turkuaz (`UI.muted`). Krem basamağın üst kenarına biniyor: açık zeminde açık yazı, telefonda ≈7 px.
- "SEN" etiketi küçük; oyuncu hangi basamağın kendi takımı olduğunu avatardaki harften çıkarmak zorunda.

**El sonu tablosu** (`showRoundResult`) aynı satırı kullanmıyor:
- Takım bloğunun başlığı takım renginde dolu bir bant: "Takım A (sen) · Sen + Ortak", 16 px.
- Altında iki oyuncu satırı var.
- Okunuyor. Bu iş kapsamında değişiklik önermiyorum; görüntü karşılaştırma için pakette.

## 2. Seçenekler

Üç seçenekte de ortak olanlar:
- Hiçbir bilgi kaldırılmaz, yeri değişmez.
- Oyuncu adları aynı yerde kalır, 13 px yerine 16 px olur.
- Kendi takımının avatarındaki "SEN" etiketi "SENİN TAKIMIN" olur (aynı yer, aynı altın etiket).
- Rakip takım ikincil kalır ama okunur.

| | A — Etiket + ad hapı | B — Vurgu zemini | C — Basamak çerçevesi + ad bandı |
|---|---|---|---|
| Kendi takımın | Adlar koyu hapın içinde beyaz, hapın çerçevesi takım renginde (3 px) | Avatar, ad ve oyuncu adlarının arkasında takım renginde yarı saydam zemin, altın çerçeve | Basamak kalın altın çerçeveli (6 px). Basamağın üstünde takım renginde dolu bant, içinde adlar beyaz |
| Rakip takım | Aynı hap, ince gri çerçeve, açık gri yazı | Zemin yok; adlar açık gri, koyu kenarlı | Bant açık bej, yazı koyu kahve; çerçeve yok |
| Bir bakışta hangisi benim | İyi (etiket + renkli hap) | İyi, ama zemin ışınların ve basamağın üstüne biniyor; rakibin adları krem basamağa biniyor | **En güçlü**: altın çerçeveli basamak uzaktan seçilir; adlar kendi bandında, krem üstünde okunaklı |
| Okunurluk (812) | Adlar okunur | Kendi adları okunur; rakibinki basamağın kenarına biner | İkisi de okunur |
| Kazanınca / kaybedince | Aynı | Zemin ışınlarla karışıyor | Aynı; kaybedince de basamağın kendi takımın olduğu belli |
| Kodda iş | En az | Orta | Orta: basamak çizimine çerçeve ve bant; yükselme animasyonuyla birlikte büyür |

**Öneri: C.**
- Kendi takımın basamağın kendisinden seçilir, etiketi okumaya gerek kalmaz.
- Adlar zemin karşıtlığı sorunu olmadan kendi bandında durur.
- Rakip de aynı bandı açık renkte alır: ikincil ama okunur.

C kodlanırken düzeltilecek iki küçük şey:
1. Büyük sıra rakamı ("2") banda yaklaşıyor; rakam ≈8 birim aşağı alınacak.
2. Kazanınca birinci basamakta takım adı ("Takım A") altın çerçevenin üst kenarına değiyor; ad ≈6 birim yukarı alınacak.

Daha hafif bir değişiklik istenirse **A** yeterli: yalnız adların okunurluğu ve etiket.

## 3. Görüntüler (812- ve 1280- önekli)

Görüntüler gerçek koddan alındı: takım modu, botlarla oynanmış bir el (seed 7).
- `0-*` bugünkü kod.
- A/B/C oyunun kendi çizim kodunda geçici bir anahtarla çizildi. Anahtar commit'lenmedi, kod geri alındı.
- "Kazanınca" görüntülerinde iki takımın puanları yer değiştirildi; kürsü aynı kodla yeniden çizildi.

| Dosya | Ne |
|---|---|
| `t68-0-oyun-sonu-kaybedince` / `-kazaninca` | Bugün: "Sen + Ortak" basamağın kenarında, silik |
| `t68-0-el-sonu` | Bugün el sonu tablosu (takım bandı; değişiklik önerilmiyor) |
| `t68-a-kaybedince` / `-kazaninca` | A: etiket + ad hapı |
| `t68-b-kaybedince` / `-kazaninca` | B: vurgu zemini |
| `t68-c-kaybedince` / `-kazaninca` | **C (öneri)**: basamak çerçevesi + ad bandı |

## 4. Kod planı (onaydan sonra)

- **Yalnız `TableScene.showFinal`:**
  - "SEN" etiketi takım modunda "SENİN TAKIMIN" olur.
  - C için `drawStep` çerçeveyi ve bandı çizer; bant yükselme animasyonunda basamakla birlikte büyür.
  - Adlar bandın içine 16 px yazılır; sıra rakamı biraz aşağı alınır.
- **Tekli mod değişmez.** Orada adlar satırı yok; "SEN" etiketi aynı kalır.
- **Uyumluluk:** yalnız istemci, yalnız görünüm.
