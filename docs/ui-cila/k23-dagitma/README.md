# K23 (N31): dağıtma her elde kendiliğinden

Kullanıcı kararı: "tıklayarak dağıtma kalkacak, … ayarlardan oto dağıt da kalkacak. Dağıtma sekansı otomatik olsun, oyuncular dağıtıldığını görmesi yeterli".

- Kalkan: dağıtanın taşlara dokunarak dağıtması (sunucu + yerel oyun) ve Ayarlar'daki "Taşları ben dağıtayım" anahtarı ile alt yazısı. Başka bir şey kalkmadı.
- Dağıtma sahnesi her elde bugünkü otomatik süresiyle oynar (online, yerel, Çift Eli; "Animasyon: az" açıkken eskisi gibi kısalır).
- Eski istemci: `dealPref` ile byHand: true gönderse de sunucu dağıtmayı kendiliğinden yapar; `dealTap` yok sayılır.
- Kayıtlı `profile.dealByHand` okunmaz, zararsız.
- Öğretici: dağıtma adımı yok; "dağıtmak için dokun" geçen bir yazı bulunmadı.
- Ayarlar: alttaki satırlar 86 px yukarı, pencere 666 → 580 px; bindirme 0, kesilme 0.

![Ayarlar önce / sonra](k23-ayarlar-once-sonra.jpg)

Testler: core 37 dosya / 349 test, client 38, server 14 geçti; core + client tsc temiz.
Tarayıcıda: yerel oyunda el başında dağıtma baştan `auto` (dokunma beklemiyor). Online akış yerel sunucuyla denenmedi; sunucu testleri (deal.test) doğruluyor.
