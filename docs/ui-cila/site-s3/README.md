# S3 tasarım paketi: etkileşim dili (N33)

Bu klasör **öneri**: sitedeki dosyalara henüz bir şey uygulanmadı. `maket/` içindeki CSS'ler
görüntü almak için gerçek sayfaların üstüne eklendi. Karar verilen seçenek `public/site.css`'e
ayrı bir kayıtla geçecek.

## Görüntüler
- `1-dokum-bugun-A-B.jpg`: 16 öğe türü × 4 hâl (normal, üstüne gelince, basılı, klavye odağı); her öğede üç satır var: bugün, A sakin, B canlı. Hepsi gerçek fare ve klavye olayıyla (CDP) çekildi.
- `2-logo-ve-tas-hareketi.jpg`: logonun açılış ve üstüne gelme hareketleri ile Küt ve Okey kartlarındaki taş hareketi, ms ms kare kare.
- `3-buyuk-logo-iki-yer.jpg`: büyük KÜT logosu için iki yer, 1280 / 812 / 390 / 360 / 320 px.
- `kare/`: tekil kareler.

## Döküm: bugün ne var (1280, ana sayfa, Eller ve Puan sayfaları)
| Öğe | Üstüne gelince | Basılı | Klavye odağı |
|---|---|---|---|
| Hemen oyna (`.play`) | yükselir, parıltı geçer (df7b0d0) | iner | altın çerçeve |
| Kuralları oku (`.btn-ghost`) | **yok** | **yok** | tarayıcının beyaz çerçevesi |
| Üst menü (`.nav a`) | açık yeşil zemin | hover ile aynı | beyaz çerçeve |
| Menü çipleri (`.chips a`, telefon) | **yok** | **yok** | beyaz çerçeve |
| İçindekiler (`.toc a`) | açık yeşil zemin | hover ile aynı | beyaz çerçeve |
| Sayfa kartı (`.page-card`) | altın kenar | hover ile aynı | gri-beyaz çerçeve |
| Sonraki sayfalar (`.next a`) | **yok** | **yok** | koyu çerçeve |
| Alt bilgi bağlantıları | **yok** | **yok** | beyaz çerçeve |
| Metin içi bağlantı | **yok** (çizgi hep aynı) | **yok** | koyu çerçeve |
| Yol (breadcrumb) | **yok** | **yok** | koyu çerçeve |
| Logo | **yok** | **yok** | beyaz çerçeve |
| Sahne adım numarası (`.nokta`) | **yok** | **yok** | beyaz halka |
| Sahne adım düğmesi (`.dug`) | **yok** | **yok** | (radyo odağı numarada) |
| El şeridi çipi (`.elc`) | **yok** | **yok** | koyu halka |
| Yeniden diz | **yok** | **yok** | beyaz çerçeve |
| Örnek taş kartları (Küt / Seri / Okey) | **yok** | **yok** | (odaklanmaz) |

**Tutarsızlıklar**
1. Yalnız 4 öğe üstüne gelince tepki veriyor (Hemen oyna, üst menü, içindekiler, sayfa kartı); 12 öğede hiçbir değişim yok.
2. Basma hâli yalnız Hemen oyna'da var.
3. Odak çerçevesi 4 farklı renkte: tarayıcı beyazı, koyu, gri ve altın. Bir öğede birden çok renk de görülüyor.
4. Sayfa kartı üstüne gelince altın kenar alıyor; aynı işi yapan "Sonraki sayfalar" kartları tepkisiz.

## Ortalama ölçümü: eşiği (≤ 1 px) aşanlar
| Öğe | dy (mürekkep) | işaretsiz | Öneri |
|---|---|---|---|
| "✕" yuvarlakları | −1,1 / −1,2 | — | 2 px üst dolgu (ortak.css) |
| El şeridi numaraları 1, 2, 11, 12 | −1,1 | — | 2 px üst dolgu (ortak.css) |
| Sahne "Geri" düğmesi | −1,3 | — | aşağı sarkan harf yok; dokunmuyorum, görsel olarak ortada |
| Logo "Ü" | −3,0 | −1,0 | harf işaretinden; gövde sınırda, dokunmuyorum |
| "İki 4'lü …" (liste, şerit) ve içindekilerde "İ…", "Ö…" | −1,1 … −2,4 | −0,9 … +0,4 | harf işaretinden, gövde ortada |
| Büyük logo K / T (öneri) | −1,2 … −1,5 | — | maketteki 0,06em üst dolguyla eşik içinde (Ü işaretsiz −0,2 / +0,2) |

Not: döndürülmüş (`rotate`) taşlarda araç dönmemiş çerçeveyle ölçtüğü için yatayda yalancı fark
gösteriyor (T −3 px). Büyük logo bu yüzden döndürme kapalıyken ölçüldü.

## İki seçenek
**Ortak (ikisinde de):** odak çerçevesi her yerde aynı (koyu zeminde altın, kâğıt zeminde koyu yeşil, 3 px);
metin içi bağlantıda üstüne gelince alt çizgi koyulaşır; ✕ ve şerit numaralarının ortalaması düzelir.

**A: sakin (`maket/sakin.css`)**: renk ve çizgi değişir, düğme ve kartlar yerinden oynamaz.
- Kuralları oku, çipler, menü, alt bilgi, kartlar: üstüne gelince zemin veya kenar rengi, basınca biraz koyulaşır.
- Logo: sayfa açılınca K-Ü-T taşları bir kez sırayla yerine iner (0,5 s). Üstüne gelince 2 px kalkar.
- Örnek taşlar: üstüne gelinen taş 3 px kalkar.

**B: canlı (`maket/canli.css`)**: düğmeler ve kartlar taş gibi davranır.
- Üstüne gelince 2–3 px kalkar ve altında "taş kalınlığı" gölgesi belirir, basınca iner. Hemen oyna'yla aynı dil.
- Logo: açılışta taşlar hafif dönerek düşüp oturur (0,6 s). Üstüne gelince K-Ü-T dalgası.
- Örnek taşlar: kartın üstüne gelince taşlar sırayla kalkıp eğilir (dalga). Okey kartında okeyler ayrıca altın ışıkla parlayıp döner.
- Dokunmatikte üstüne gelme yok (`hover: hover`); basma hâli var.

İkisinde de hareketi azaltta bütün hareket kapalı. Betik yok, yalnız CSS; tahmini ek boyut A ~1,5 KB, B ~3 KB.

## Büyük KÜT logosu: iki yer
1. **Sayfa sonu "Kuralları oyunda dene" kutusu**: solda büyük taşlar (58 px). 520 px altında taşlar başlığın üstüne geçer (46 px). Her sayfanın sonunda, oyuna çağrının yanında durur.
2. **Alt bilginin başı (imza)**: ortada büyük taşlar (64 px) ve altında "KURAL OKEY". Sayfanın en sonunda marka imzası gibi; çağrı kutusunu kalabalıklaştırmaz.

Ölçüm (Eller sayfası, 5 genişlik × 2 yer): yatay taşma, kesilme, bindirme ve 13 px altı yazı 0.

## Not: dokunma hedefi (K25 cihaz uyumluluğu kapsamında ele alınacak)
- Sahne adım numaraları 32 × 32 px; adım düğmeleri ("Ortadan çek" vb.) 40 px yüksekliğinde. İkisi de 44 px hedefinin altında (kısım 1'den beri).
- 390 px'te numaraları 44 px'e büyütmek (5 × 44 + boşluklar ≈ 236 px) düğmeleri her genişlikte ikinci satıra indirir; ilk ekranda adım düğmesinin yeri değişir.
- Karar (istişare): şimdilik dokunulmuyor.
- Sahnedeki taşlar ve "‹ Önceki adım" bağlantısı görünmez payla en az 44 px.
