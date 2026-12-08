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

## Kod (onaydan sonra; tahmini küçük)

- `ui/pass.ts` → `passMenuCard`: pass kapalıyken ve sonraki ay pass ayıysa tanıtım kartını çizer
  (yukarıdaki kural). Kartın adı yine `pass-card`; dokununca `showPass` açılır.
- `ui/pass.ts` → `build`: `!v.active` dalında, sıradaki ay bir sonraki takvim ayıysa kapalı ekranı çizer;
  değilse bugünkü sade panel kalır.
- Gün sayısı: `passMonthStart(next) - now`, yukarı yuvarlanır. Bu sayı açık ekrandaki "gün kaldı"
  hesabıyla aynı biçimde istemci testine eklenir.
- MenuScene değişmez: `buildPassCard` zaten `onPass` ile yeniden çiziyor.
