# §72 A kod — usta setleri, KP setleri, set rozeti ve ışıltı

Görüntüler çalışan koddan (Vite geliştirme sunucusu, `usta-72-kod` dalı), 1280×720 ve 812×375 (`1280-*` / `812-*`).
Ölçüm: `olcum-k72mock.js` → `k72.gaps(4)`; yazı mürekkebi (dolgu hariç), görünür düğme (bw×bh) ve küçük görsel
çiftleri arasında en az 4 px. Yeni kodun çizdiği her ekranda sonuç **boş** (çakışma yok).

| Görüntü | Ne gösteriyor |
|---|---|
| `kutlama-toplu` | Güncellemeden önce kazanılmış kademeler: ilk açılışta tek seferlik toplu kutlama (oyun içinde değil, menüde, modal boşken) |
| `kutlama-on-parca` | 10 parçanın hepsi birden (2 sıra × 5) |
| `kutlama-tek-hilal` | Tek parça: Kullan / Sonra (Saray Hilali; hilal küçültüldü, kart düzeni aynı) |
| `kutlama-azhareket` | Animasyon: az — parıltı ve ışın dönüşü yok (tam kipte +2 döngü, az kipte 0; ölçüldü) |
| `set-tamam-lale`, `set-tamam-saray` | Beşi açılınca set rozeti + "Seti tak" |
| `setler-s1..s3` | Mağaza › Setler: 2 usta seti + 4 KP seti; kilitli kart + ilerleme çubuğu |
| `set-onizle-lale`, `set-onizle-gul` | Set önizleme (§70 vitrin masası set dokularıyla) |
| `seti-al-gul` | Seti al onayı: sahip olunan parça düşülür, %25 indirim, 50'ye yuvarlanır |
| `seti-al-yetmiyor` | KP yetmez: "KP yetmiyor: N eksik", Al düğmesi kapalı; dokunulursa hiçbir şey değişmez |
| `rozet-acar` | Rozet bilgisi: "Bu rozet şunu açar · satılmaz" |
| `magaza-*-son` | Her mağaza sekmesinde usta parçaları (kilitli kartta rozet ve ilerleme) ve yeni KP parçaları |
| `profil-isilti` | Lale seti beşi takılı: avatar çevresinde ışıltı (kart içinde kalır) + set şeridi |
| `masa-lale` | Oyunda Lale dokuları (taş, masa, arka, ıstaka); botlar usta ıstakası kullanmıyor |
| `masa-kart` | Kendi oyuncu kartımda ışıltı + "LALE DEVRİ SETİ" şeridi |
| `masa-tasma` | §69: 26 taş ıstakada; §71: deste 4 ("İSTEK YOK") — usta dokularıyla bozulma yok |

Bu işin dokunmadığı iki masa ölçümü (bu dalın `TableScene` farkı yalnız `showPlayerCard`; ana dalda ayrıca
ölçülmedi): rakip kutularında mini ıstaka ↔ "14" 0 px, üst rakipte mini ıstaka ↔ "AÇMADI" −0,5 px (yarım piksel
değme) ve kural kartında açıklama ↔ "fazlalık" 0,5 px. Ayrı bir cila işi olarak istişareye bildirildi.

Testler: `apps/client/test/usta.test.ts` (eski katalog anlık görüntüsüyle göç, kutlama bir kez, set fiyatı, KP yetmezse
değişmez, çift alım tek ödeme, usta seti satılmaz, kısmi tak) ve `packages/core/test/cosmetics.test.ts`
(yeni kimlikler, botlar usta ıstakası almaz).
