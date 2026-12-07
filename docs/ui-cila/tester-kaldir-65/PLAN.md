# §65 Test oyuncusunu elle kaldırma — tasarım, plan ve uygulama

**Durum:** kararlar alındı (ISTISARE "Kararlar §65"), plan aşağıdaki gibi uygulandı. Görüntüler GERÇEK koddan, yerel Node sunucusu + Vite ile çekildi (812 ve 1280). Yalnız test oyuncusu kodu sahte: gerçek kod depoda yok, sahte kod yalnız yerel düzenek sürecindeydi.

| Commit | Ne |
|---|---|
| 9969537 | Ad penceresi: kendi mevcut adında nötr "Şu anki adın" |
| 4903da4 | core + yerel sunucu: kaldır / geri ver, kod reddi, testler |
| ac3c500 | Worker uçları + "Kaldırılanlar" deposu, yerel workerd R5 |
| ddef286 | İstemci: "Kaldır" + onay, "Kaldırılanlar", "Geri ver" |

| Dosya | Ne gösteriyor |
|---|---|
| `k65-1-liste` | Yapımcı sekmesi: her satırın sonunda "Kaldır" düğmesi; üstte "Oyuncular · N \| Ad sayımı · M \| Kaldırılanlar · K" |
| `k65-2-onay` | Onay penceresi (mevcut `confirmTool`: kırmızı başlık, kırmızı onay, Vazgeç) |
| `k65-3-kaldirildi` | Kaldırdıktan sonra: satır listeden düşer, "{ad}: test yetkisi kaldırıldı" bildirimi |
| `k65-4-kaldirilanlar` | "Kaldırılanlar" görünümü: ad (soluk), KİMLİK, KALDIRILDI tarihi, yeşil "Geri ver" |
| `k65-5-kod-reddi` | Kaldırılan hesabın cihazı: açılışta TEST rozeti sessizce gitti, KP duruyor; test kodunu yeniden girince sunucunun ret metni |
| `k65-6-geri-verildi` | "Geri ver" sonrası: "Kaldırılanlar" boşaldı, sekme sayısı yeniden 5 |
| `k65-0-ad-penceresi-sonra` | Ayrı gözlem: ad penceresi artık kendi mevcut adın için "Şu anki adın" yazıyor (9969537) |

## Yerleşim (812)
- Satırdaki "Kaldır" düğmesi 112×52, dokunma alanı 120×84. Sağ uçta duruyor, kimlik, katılma ve görülme sütunları yerinde kalıyor.
- Düğme koyu kırmızı (0x6b3a35), birincil düğmelerden belirgin biçimde sönük.
- Yanlış dokunuşa karşı her kaldırma onay penceresinden geçer.
- Onay metni:
  > {ad} · {kısa kimlik}
  > Test rozeti ve araçları kalkar, listeden düşer.
  > Hesabı, adı ve KP'si silinmez. Test kodunu yeniden giremez; "Kaldırılanlar"dan geri verebilirsin.
- "Kaldırılanlar" boşsa segment yine görünür (· 0).

## Sunucu (yetki yalnız sunucuda)
- **Yeni uçlar:** `POST /v1/owner/testers/remove { ref }` ve `POST /v1/owner/testers/restore { ref }`.
  - Yoklamalar mevcut `ownerRequest` ile aynı: oturum (id + gizli) ve `OWNER_IDS`. Sahip değilse 403, yanlış gizli 401, bilinmeyen ref 404.
  - Yapımcı kendini kaldıramaz; zaten listede de görünmüyor.
- **`ref`:** listede her satırla birlikte gelen opak bir anahtar, örneğin `sha256('tester:'+id)` değerinin ilk 16 karakteri.
  - Kısa kimlik (`K-XXXX`) çakışabileceği için hedef bununla seçilmez.
  - Tam kimlik istemciye hiç gitmez.
  - Sunucu ref'i dizini tarayarak tam kimliğe çevirir; dizin küçük olduğu için bu ucuz.
- **Kaldır:**
  1. Hedef hesap kaydına `testerRevoked: { at }` yazılır.
  2. `isTesterRecord` bu işaret varken `false` döner. Böylece sunucudaki bütün test ayrıcalıkları tek noktadan, birlikte düşer: oda listesi, izleme, TEST işareti, bedava ad, arkadaş sınırı ve dizin eşitlemesi.
  3. Dizinden `tester:<id>` silinir; `revoked:<id>` olarak `{ ad, kısa, at }` saklanır.
  - Worker'da yol şöyle: yapımcının AccountDO'su → hedefin AccountDO'su (iç işlem) → MatchmakerDO('global').
  - Node sunucusunda aynısı bellek deposu üstünde çalışır.
- **Hesap silinmez:** KP, XP, rozetler ve ad olduğu gibi kalır. Verilmiş 100.000 KP geri alınmaz.
  - Kodun özeti (`redeemed`) kayıtta durur. Bu sayede geri verildiğinde KP ikinci kez verilmez.
- **Kod yeniden girilirse:** `redeem` işlemi, test ödüllü kodda `testerRevoked` varsa 403 ve bu metni döner: "Bu hesabın test oyunculuğu yapımcı tarafından kaldırıldı — kod kullanılamaz".
  - Bugün kodu daha önce kullanmış hesap `already: true` alıyor; bu dal o yanıttan önce kesilmeli, yoksa istemci test işaretini geri yakar.
- **Geri ver:** `testerRevoked` silinir, `revoked:<id>` silinir, `syncTesterDir(joined)` ile dizine yeniden yazılır. Liste sırası için katılma tarihi "şimdi" olur.
- **Kaldırılanlar listesi:** mevcut `GET /v1/owner/testers` yanıtına isteğe bağlı `removed: [...]` alanı olarak eklenir. Ayrı istek gerekmez.

## Kaldırılanın cihazında
- R2 (8a7fe25 ve sonrası) istemcilerde: bir sonraki GET'te (uygulama açılışı ya da eşitleme) sunucu `tester: false` der. TEST rozeti, test araçları, ceza muafiyeti ve bedava ad sessizce gider; bu §64 R2 yolu, yeni istemci kodu gerekmez.
- R2 öncesi istemcilerde: yerel rozet, araçlar ve ceza muafiyeti cihazda kalır, ama sunucu ayrıcalıklarının hiçbiri çalışmaz. §64 yayında olduğu için bu sayı küçük.
- O an oyundaysa: koltuğundaki test işareti odaya yeniden girene kadar kalabilir. Zararsız, yalnız görünümü etkiler.
- Tek seferlik "Test oyunculuğun sona erdi — katkın için teşekkürler!" bildirimi isteğe bağlı (karar 2).

## Cihazı kalmamış eski hesaplar
- Kaldırma tamamen sunucuda olur; hedefin cihazına ya da oturumuna ihtiyaç yok. Uzun süredir görülmeyen ve terk edilmiş hesaplar da aynı düğmeyle kaldırılır.
- Kullanıcının "bu benim galiba" dediği uygunsuz adlı satır da böyle düşer.
- "Kaldır" adı değiştirmez. Adın değişmesi ayrı konu: kuru sayım / nameLost.

## Uyum

| Durum | Ne olur |
|---|---|
| Eski istemci, yeni sunucu | Düğme yok, davranış aynı. `removed` ve `ref` alanlarını yok sayar. |
| Yeni istemci, eski sunucu | Satırlarda `ref` yoksa "Kaldır" ve "Kaldırılanlar" gizlenir. Uç 404 dönerse "Sunucu henüz desteklemiyor". |
| Kayıtlar | Yeni alan isteğe bağlı (`testerRevoked`). Göç gerekmez. |

## Free maliyeti
Sınırlar: DO istekleri 100k/gün, yazılan satır 100k/gün, okunan satır 5M/gün.
- Bir kaldırma ya da geri verme yaklaşık 3 DO isteği ve 3–4 satır yazımı tutar.
- Liste açılışında `removed` için K satır okuma eklenir.
- Sürekli bir maliyeti yok. Elle yapılan bir işlem olduğu için günlük kullanım sınırların çok altında kalır.

## Testler
- **core:**
  - kaldırınca `isTesterRecord` false olur ve ayrıcalıklar düşer: bedava ad, arkadaş sınırı, dizin eşitlemesi;
  - kod yeniden girilince 403, KP yeniden verilmez;
  - geri verince yetki döner;
  - sahip değilse 403, yanlış gizli 401, bilinmeyen ref 404;
  - kendini kaldıramaz; kısa kimlik çakışsa da doğru hesap seçilir.
- **Sunucu:** uçtan uca.
- **Yerel workerd:** `test-local-64.mjs` dosyasına R5 adımı. Kaldır → hedef GET `tester: false` → kod reddi → geri ver.
- **İstemci:** 812/1280 görüntüler.

## Kararlar (kullanıcı; hepsi öneriyle aynı)
1. ✅ **Geri verme yolu:** "Kaldırılanlar" + "Geri ver".
2. ✅ **Kaldırılanın cihazında:** sessizce gitsin (teşekkür bildirimi yok).
3. ✅ **Kod yeniden girilirse:** açık ret metni (`k65-5`).
4. 📐 **Düğmenin yeri:** satırda doğrudan "Kaldır" + onay (istişare varsayılanı).

## Ayrıca (aynı dal)
- 9969537: ad penceresinde kutuda kendi mevcut adın dururken ("Oyuncu 892" dahil) artık "ayrılmış" uyarısı çıkmıyor; nötr "Şu anki adın" yazıyor.
  - Yalnız istemci değişti, sunucu değişmedi; uyumlu.
  - Neden: sunucunun verdiği hazır ad süzgeçte ayrılmış sayılıyordu. Kendi adın denetimi artık süzgeçten önce çalışıyor; Kaydet yine pasif.
