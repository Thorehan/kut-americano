# §68 Oyun sonu: kendi takımın net görünsün — tasarım (KOD YOK)

**Durum:** C onaylandı (şartlı) ve kodlandı — bkz. §5. Aşağıdaki 1–4 tasarım aşamasının kaydı.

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

## 5. Kod sonucu (C, şartlı onay)

**Kullanıcının şartı:** "C yapalım ama metinleri düzeltelim, mesela taş üstüne tazmışız 2'nin üstüne gelmiş, görüntü olarak bütün ui'da buna dikkat etmeliyiz, örnek olarak burada illa taşın üstünde yazacak diye bir kulal yok alan geniş"

Tasarımdaki C'den farkı: ad bandı artık basamağın **içinde değil, altındaki boş alanda**. Sıra rakamı basamakta tek başına.

Yalnız `TableScene.showFinal` değişti:
- **Takım modu, kendi takımın:**
  - Basamak kalın altın çerçeveli. Çerçeve yükselme animasyonunda basamakla birlikte büyür.
  - Avatarın üstündeki etiket "SENİN TAKIMIN".
  - Basamağın altında takım renginde dolu, altın kenarlı bant: "Sen + Ortak", beyaz, 16 px.
- **Rakip takım:** aynı yerde açık bej bant, koyu kahve yazı. Çerçeve yok.
- **Uzun adlar (online):** sığmazsa "+"dan iki satıra bölünür (15 px), o da sığmazsa küçülür. Bant genişliği en çok 216, iki bant arasında ≥44 boşluk.
- **İsim ve avatar:** isim basamağın (çerçevenin) tepesinden ayrıldı; avatar ismin üstünde, aralarında boşluk var. Işınlar avatarı ortalar.
- **Tekli mod:** bant yok. Aynı aralık kuralı uygulandı:
  - isim basamağa değmiyor;
  - alçak 3. basamakta rakam puana değmiyor;
  - "4. …" satırı basamak gölgesinden ayrıldı.
- Bant ve puan basamak yerine oturunca birlikte belirir. "Animasyon: az"da hepsi anında.

### Bindirme ölçümü

Ölçüm gerçek koddan, oyun birimiyle yapıldı (1280 genişlik = 1 birim; 812'de ×0,63). Bütün yazıların sınır kutuları birbiriyle karşılaştırıldı: **dört durumda ve uzun adlarda yazı-yazı bindirmesi 0.**

Dikey aralıklar (yukarıdan aşağı, en dar olanlar):

| | etiket→avatar | avatar→ad | ad→basamak/çerçeve | çerçeve→bant | rakam→puan |
|---|---|---|---|---|---|
| Takım, kaybedince / kazanınca (kendi) | 4 | 9 | 8 | 10 | 6 / 13,5 |
| Takım, rakip | — | 9 | 9 | 17 | 13,5 / 6 |
| Tekli (3 basamak) | 4 | 9 | 9 | — | 6 / 13,5 / 4,5 |

Diğer ölçümler:
- Tekli modda basamak gölgesi→"4." satırı: 9,5.
- İki satırlı uzun ad bandının altı ile ödül şeridi arası >10.
- Bugünkü kodda ayrıca: rakam ile puan yazısı 3. basamakta −3,5 (biniyordu); "Takım A" çerçeveye değiyordu (C taslağı).

### Görüntüler (gerçek kod, 812- ve 1280-)

Puanlar elle verildi; kürsü oyunun kendi koduyla çizildi.

| Dosya | Ne |
|---|---|
| `t68-kod-kaybedince` | Takım, 2. oldun (ödül şeridi açık) |
| `t68-kod-kazaninca` | Takım, 1. oldun (ışınlar) |
| `t68-kod-uzun-adlar` | Takım, rakip adları uzun → iki satır |
| `t68-kod-tekli-kaybedince` / `-kazaninca` | Tekli mod, 4 oyuncu |

**Denetim:**
- tsc (istemci) temiz, `vite build` temiz.
- core'a dokunulmadı.
- Denenmedi: gerçek online oyunda gerçek uzun adlar, telefon, ekran okuyucu.
