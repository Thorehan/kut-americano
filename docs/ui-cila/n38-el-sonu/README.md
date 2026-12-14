# N38: el sonu penceresi arka plandan dönünce takılı kalıyor

**Belirti** (kullanıcı, canlı 25a1688, telefonda):
- El sonu penceresi açıkken uygulamadan çıkıldı. Dönünce pencere hâlâ açıktı.
- "Sonraki El" düğmesi "El henüz bitmedi" diyordu; yeni el başlamıştı ama görünmüyordu.
- Yan taş sorusu gelince pencere kapandı, ama önceki elin dağılmış taşları ortada kaldı.

**Kök neden** (koddan; online masa, botlu odalar dahil):
- Arka planda bağlantı kopar. Sunucu bu sırada yeni eli 25 sn sonra kendiliğinden başlatır (N18).
- Dönüşte istemci yeniden bağlanır. Sunucu `rejoin` → `broadcastPresence` ile yalnız güncel durumu yollar, olay listesi boştur.
- Masa el sonu penceresini kapatma, önceki elin taşlarını toplama ve dağıtma / kural sekansını kurma işini yalnız `roundStart` olayında yapar. Olay hiç gelmediği için:
  - pencere açık kalır;
  - düğme `nextRound` yollar, sunucu reddeder ("El henüz bitmedi.");
  - yan taş sorusu pencereyi kendi açılışıyla kapatır, ama önceki elin taşları ve dağıtma görüntüsü temizlenmez.

**Düzeltme** (`TableScene.onEvents`):
- Masa kurduğu eli `viewRound` olarak tutar.
- Gelen durum canlı bir el (çekme / oynama / yan taş) ve `roundIndex` farklıysa, `roundStart` gelmediyse olay listesinin başına `roundStart` eklenir.
- Böylece yeni elin tüm kurulumu (pencereyi kapatma, taşları toplama, dağıtma ya da kural sekansı) normal yoldan çalışır.
- Yerel botlu oyun her zaman `roundStart` yollar; orada bir şey değişmez.

**Deneme** (oyunun masa sahnesinde yeniden üretim: el sonu penceresi açıkken durum yeni ele geçirilip olaysız bildirim yollandı):
- önce: pencere `round` açık kalıyor, `nextRound` → "El henüz bitmedi.";
- sonra: pencere kapanıyor, yeni el (2/15) kural kartı ve ıstakayla görünüyor.
- Görüntü: `n38-once-sonra.jpg`.

**Denenmeyen:** gerçek telefonda arka plan + yeniden bağlanma (sunucu gerektirir); yayından sonra kullanıcının denemesi gerekir.
