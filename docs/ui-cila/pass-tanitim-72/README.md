# §72 B Kapalı ay tanıtım kartı — tasarım (kod onaydan sonra)

Pass olmayan ayda (bugün: Aralık 2026) menüde Pass kartının yerinde bir **tanıtım kartı** durur.
Dokununca **Pass ekranının kapalı hâli** açılır. Görüntüler çalışan oyundan alındı: yerel sunucu
gerçek takvimle (kapalı ay: `active:false, next:2027-01`), kart ve ekran yalnızca görüntü betiğiyle
çizildi. Oyunun kodunda değişiklik yok.

## Görüntüler

| Ne | 1280 | 812 |
|---|---|---|
| Şimdiki menü (kapalı ayda kart yok) | [1280](1280-tanitim-once-menu.jpg) | [812](812-tanitim-once-menu.jpg) |
| **Kart B (önerilen): taş + arka** | [1280](1280-tanitim-kartB-menu.jpg) | [812](812-tanitim-kartB-menu.jpg) |
| Kart A: küçük set kolajı | [1280](1280-tanitim-kartA-menu.jpg) | [812](812-tanitim-kartA-menu.jpg) |
| **Dokununca: kapalı Pass ekranı** | [1280](1280-tanitim-kapali-ekran.jpg) | [812](812-tanitim-kapali-ekran.jpg) |

Yakın görünüm (4×): [kart B](yakin-tanitim-kartB.jpg) · [kart A](yakin-tanitim-kartA.jpg).
Şimdiki kapalı Pass ekranı ("Bu ay pass yok"): [../pass-72-kod/1280-kapali-pass.jpg](../pass-72-kod/1280-kapali-pass.jpg).

## Kart

- **Yer ve boy:** Pass kartıyla aynı: menüde (1134, 188), 196×148. Çerçeve, lacivert zemin, altın iç çizgi
  ve köşe kar taneleri aynı. Açık ayda bu yerde Pass kartı, kapalı ayda tanıtım kartı durur; ikisi
  hiçbir zaman birlikte çıkmaz.
- **İçerik (yukarıdan aşağıya):**
  - "KÜT PASS": altın, 19 px.
  - "Kış Masalı": beyaz, 14 px.
  - Set önizlemesi.
  - Altın hap "Ocak'ta başlıyor": koyu yazı, 13 px.
- **Önizleme, iki seçenek:**
  - **B (önerilen):** Kar Taşı üçlüsü ile Kar Tanesi arka üçlüsü yan yana, gerçek dokularla (her biri 74 px).
    812'de taşın "7"si ve arkadaki kar tanesi açıkça okunuyor.
  - **A:** Masa, ıstaka, taş ve arkadan oluşan küçük kolaj (çerçeve, kartın içinde oyuncunun simgesiyle
    çakıştığı için çıkarıldı). 1280'de güzel, 812'de bulanık bir leke gibi kalıyor.
- **Ne zaman görünür:** pass kapalıyken ve sıradaki pass **bir sonraki takvim ayı** ise. Bugün için:
  Aralık'ta görünür, Şubat–Kasım arasında görünmez. Böylece "Ocak'ta başlıyor" on bir ay boyunca durmaz.
  - Hesap varken: `!v.active && v.next === sonrakiAy(v.m)`.
  - Hesap yokken ya da çevrimdışıyken takvimden: `nextPassMonth(passMonthKey(now))` sonraki aya eşitse.
- **Rozet:** kırmızı sayı rozeti çıkmaz, çünkü alınacak bir şey yok.

## Dokununca: kapalı Pass ekranı (öneri A)

Var olan Pass ekranı açılır. Bugünkü sade "Bu ay pass yok · Sıradaki pass: Ocak" paneli, sıradaki ay
bir sonraki takvim ayıysa bu tanıtımla değişir. Başlık düzeni açık ekranla aynıdır.

- **Üst satır:**
  - Sol üst: geri düğmesi, "KÜT PASS", altında "OCAK · KIŞ MASALI".
  - Ortada: takvim simgeli oluk içinde "24 gün sonra başlıyor". Bu, açık ekrandaki "N gün kaldı" ile
    aynı yerdedir.
- **Sol panel "KIŞ MASALI SETİ":**
  - Büyük set kolajı (Pass ekranındaki kolajın aynısı).
  - "5 parça + 2 ay tepkisi".
  - "Ocak boyunca puan topla, kademe atla, ödülleri al."
  - İki tepki çipi: ⛄ Kademe 5 · ❄️ Kademe 15.
- **Sağ panel "ÜCRETSİZ YOL":**
  - Beş parça, sırayla küçük önizleme, ad, tür ve kademe:
    - Kar Taşı · Taş · Kademe 6
    - Kar Tanesi · Taş arkası · Kademe 12
    - Kızak · Istaka · Kademe 18
    - Kış Gecesi · Masa · Kademe 24
    - Kış Halkası · Çerçeve · Kademe 30
  - "Aradaki kademelerde KP ödülleri · toplam 30 kademe".
  - "PUAN NASIL TOPLANIR" başlığı ve üç çip: Botlarla oyun · Günlük/haftalık görev · Çevrimiçi oyun.
- **Alt:** "Tamam" düğmesi. Geri düğmesiyle aynı işi yapar ve menüye döner.
- **Hesap yokken:** aynı ekran açılır, "Tamam"ın üstüne tek satır eklenir: "Puanlar hesabında tutulur —
  internete bağlanınca açılır". Bu satır görüntüde yok; yeri sağ paneldeki çiplerin altı.
- **Seçilmeyen B:** mağazadaki set vitrini (ProfileScene) açılırdı. Daha ağır olurdu ve vitrin "satın al /
  giy" dilinde konuşur; pass parçası satılmadığı için kafa karıştırır.

## Ölçüm

- **Bindirme:** `k72.gaps(4)` ile ölçüldü (yazı, rakam ve simge arası en az 4 px).
  - Kart B, kart A ve kapalı ekran: **0 yeni bindirme.**
  - Menüde ölçülen 8 kayıt öncekilerin aynısı: dock simgesi ile etiket arası 2–3 px, "6" rozeti,
    👑 ile "1" arası. Bunlar kartla ilgisiz.
  - Kart A'nın ilk denemesinde çerçeve önizlemesi ıstakaya 1.3 px yaklaştı; bu yüzden çerçeve küçük
    kolajdan çıkarıldı.
- **Kart içi boşluklar (B):**
  - "Kış Masalı" ile taşlar arası ~10 px.
  - Taşlar ile hap arası ~7 px.
  - Hap ile altın iç çizgi arası ~3 px. Hap çerçevenin içinde kalıyor ve kesilmiyor.
- **Kesilme:** hiçbir yazı kutusunda kesilmiyor. Kartta "Kış Masalı" `fitText` ile 172 px'e sığdırılıyor;
  ekranda uzun alt satır 470 px'e, "Aradaki kademelerde…" satırı 600 px'e sığdırılıyor.
- **Yer değiştirme:** kart eklenmeden önceki ve sonraki menü öğeleri karşılaştırıldı (49 öğe).
  Değişen yalnızca logodaki üç taş; onların sallanma animasyonu ±2 px oynatıyor, düzenle ilgisi yok.
  Var olan hiçbir öğe yer değiştirmiyor.

## Kod (karar 2026-12-08: "B, kodlansın")

Kart B ve dokununca açılan kapalı Pass ekranı kodlandı. Yalnız istemci değişti; MenuScene değişmedi.

- `src/pass.ts`:
  - `passTeaser(now)`: bu ay pass yoksa ve sıradaki pass bir sonraki takvim ayıysa (İstanbul saati)
    ayı, temayı ve kalan günü verir. Kalan gün `ceil((ayın 1'i 00:00 − şimdi) / gün)`, en az 1.
  - `passCardKind(v, hesap, now)`: menü kartının türü: `pass` / `connect` / `teaser` / yok.
- `src/ui/pass.ts`:
  - `passMenuCard`: türe göre çizer. Tanıtım kartında hap `"<Ay>'ta/'da başlıyor"` (bulunma eki).
  - Önceki ayın önbelleği kalmışsa (ör. 1 Ocak'ta Aralık görünümü), sunucudan bir kez tazelenir;
    görünüm gelince kart gerçek Pass kartına döner.
  - `build`: pass açık değilse ve tanıtım varsa `closedTeaser` çizilir; yoksa bugünkü sade panel kalır.
    Hesap yokken ekranın altına bir satır eklenir: "Puanlar hesabında tutulur — internete bağlanınca açılır."
- **Test** (`apps/client/test/pass.test.ts`, 4 yeni, saatler İstanbul):
  - 8 Aralık 10:00 → 24 gün; 1 Aralık → 31; 30 Aralık 12:00 → 2; 31 Aralık 00:00 ve 23:59 → 1.
  - 30 Kasım 23:59 → yok. 1 Ocak 00:00 → tanıtım yok, kart `pass`; hesapsızsa `connect`.
  - Şubat–Kasım → yok; 20 Aralık 2027 → 2028-01, 12 gün.
  - Hesaplı ve hesapsız → `teaser`. Önizleme sunucusunda (her ay açık) → yok.

### Çalışan koddan görüntüler

Yerel sunucu gerçek takvimle çalıştı (bugün 8 Aralık: `active:false, next:2027-01`, 24 gün).

| Ne | 1280 | 812 |
|---|---|---|
| Menü: tanıtım kartı | [1280](1280-kod-tanitim-menu.jpg) | [812](812-kod-tanitim-menu.jpg) |
| Karta dokununca: kapalı Pass ekranı | [1280](1280-kod-kapali-ekran.jpg) | [812](812-kod-kapali-ekran.jpg) |
| Hesapsız menü | [1280](1280-kod-hesapsiz-menu.jpg) | [812](812-kod-hesapsiz-menu.jpg) |
| Hesapsız kapalı ekran (alt satır) | [1280](1280-kod-hesapsiz-ekran.jpg) | [812](812-kod-hesapsiz-ekran.jpg) |

Yakın görünüm: [kart (4×)](kod-tanitim-yakin.jpg) · [hesapsız satır (2×)](kod-hesapsiz-satir.jpg).

### Ölçüm (çalışan kod)

- **Bindirme:** `k72.gaps(4)` ile menüde, kapalı ekranda ve hesapsız ekranda 0 yeni bindirme. Menüdeki
  8 kayıt öncekilerin aynısı.
- **Kart içi boşluklar:**
  - Hap ile iç altın çizgi arası **5 px**: koyu kenarın son pikseliyle altın çizginin ilk pikseli
    arası, 4× görüntüde 21 piksel (istişare şartı ≥4).
  - Taşlar ile hap arası 5 px.
  - "Kış Masalı" ile taşlar arası ~9 px.
- **Hesapsız satır:** çiplerle arası ~12 px, panelin alt kenarıyla arası ~10 px.
- **Kesilme:** yok. Uzun yazılar `fitText` ile sınırlı: hap 134, gün oluğu 174, parça adı 340,
  alt satırlar 470/600 px.
- **Dokunuş:** gerçek işaretçi olayıyla kart → kapalı ekran açıldı. "Tamam" → ekran kapandı, kart yerinde kaldı.
- **Denenmedi:**
  - Açık ay kartının görüntüsü (hesap gerekiyor; davranışı testte `pass`).
  - Gerçek telefon.
