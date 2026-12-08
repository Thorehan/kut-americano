# §72 B kod — Küt Pass (ücretsiz yol), Kış Masalı

Görüntüler çalışan koddan: yerel sunucu (`apps/server`, `KUT_PASS_PREVIEW=kis`) + Vite istemci, `pass-72-kod` dalı,
1280×720 ve 812×457 (`1280-*` / `812-*`). Ölçüm: `k72.gaps(4)` (yazı mürekkebi, görünür düğme, küçük görseller arasında
en az 4 px). Pass ekranlarında ve yeni pencerelerde sonuç **boş**.

| Görüntü | Ne gösteriyor |
|---|---|
| `menu` | Menüde Pass kartı (sağ üst): ay teması, kademe, çubuk |
| `menu-hesapsiz` | Hesap yokken kart: "Hesabını bağla · puanlar hesapta tutulur" |
| `pass-hesapsiz` | Pass ekranı hesap yokken: "Bağlan" hesabı açar, görünüm gelince ekran yeniden çizilir (çalışan sunucuyla denendi) |
| `pass-gercek` | Sunucunun gerçekten saydığı puanla ekran (bot 48 = H2 ilk hak, 3 günlük + 3 haftalık görev → 288 puan, kademe 2) |
| `al-sonrasi` | Kademe 1 "Al": sunucu onayladı, +60 KP; tekrar basmak "zaten alındı", KP değişmez |
| `pass-12`, `pass-son`, `pass-30` | Sayfalar (6'lı) ve son ödül sütunu: set çizimi, başlık, "Al"/durum, 30 düğümü yolun üstünde |
| `parca`, `set` | Parça kazanıldı ("Tak") ve set tamamlandı ("Seti tak") pencereleri |
| `puan` | "Puanlar": puan kaynakları, günlük bot sınırı |
| `yakinda` | Ücretli yol: yalnız gösterim, "Mobil uygulamayla gelecek" |
| `magaza-*` | Mağaza sekmelerinde Kış Masalı parçaları: "Küt Pass", satın alınamaz ("Pass'te kazanılır") |
| `magaza-set`, `set-onizle` | Setler: alınmamış parça "Pass · kademe 30" (eskiden "0 KP" yazıyordu, düzeltildi) |
| `masa-kis` | Beş parça takılı oyun masası (ilk dokular; çizim turu sonrası için `../pass-72-cizim/`) |
| `tepki-tepsisi` | Pass tepkileri (⛄ ❄️) yalnız sahibine görünür; hücreler sekize sığacak kadar daraldı |
| `kapali-menu`, `kapali-pass` | Pass olmayan ay (gerçek takvim, Aralık; `KUT_PASS_PREVIEW` yok): menüde kart **yok**; Pass ekranı (karttan açılmaz, doğrudan açıldı) "Bu ay pass yok · Sıradaki pass: Ocak" |
| `el-sonu`, `oyun-sonu` | Botlu masada gerçek el (kendi koltuğum çekirdeğin bot kararıyla oynatıldı): el sonu cihazdaki bot puanı 0 → 2; 15. elden başlayan oyunun sonunda 2 → 14 (+2 el, +10 oyun; birinci değil). Sunucu ikisini de aldı (bugün bot 14) |

Bu dalın dokunmadığı ölçümler: masada mini ıstaka ↔ "14" 0 px ve kural kartı ↔ "fazlalık" 0,5 px (kullanıcı kararını
bekleyen cila adayı); menüde alt çubuk simge ↔ yazı 2–3 px ve rozet sayıları (bilerek üst üste duran rozetler).

## Kurallar (kodda)

- Ay İstanbul saatiyle (UTC+3); takvim `PASS_SCHEDULE = { 1: 'kis' }` (her ocak; ilk Ocak 2027, şubat boş). Yerelde `KUT_PASS_PREVIEW` ile açılır.
- Puan: el 2, oyun 10, birinci +10, okey +5, günlük görev 20 (günde ≤3), haftalık 60 (haftada ≤3). 30 kademe × 100.
- H1: botla günde en çok 120 puan. H2: sunucu saatine göre jeton kovası (ilk 48, her 4 dakikada 24).
- Görev kimlikleri sunucuda o günün/haftanın havuzuyla doğrulanır (istemci ile aynı karıştırma).
- Çevrimiçi oyun puanı sunucuda oyun bitince yazılır (referans sayacıyla aynı kayıtta).
- Ücretsiz yol: 6 taş · 12 taş arkası · 18 ıstaka · 24 masa · 30 çerçeve; 5 ve 15 tepki; 10/20/25 KP; diğerleri KP.
- Hesap kaydında `pass` ve `passItems` profilin **dışında**; eski istemci profili yazınca eşyalar kaybolmaz.
- Wrangler göçü gerekmez (yeni Durable Object sınıfı yok).

## Yerel worker (workerd) denemesi

`apps/worker/test-local-72.ts` (yalnız yerel; `--remote` yok, deploy yok, Cloudflare ayarı yok):

- `kapali` (gerçek giriş, gerçek takvim): PUT 200 ve pass kapalı, olaylar puan yazmaz, sıradaki ay 2027-01;
  GET /v1/pass ve /v1/profile görünüm taşır; ödül alma 404; anahtarsız 401; yanıtlarda anahtar yok → 8/8.
- `acik` (`test-local-72-entry.ts`: pass açık + oyun sonu tetiği): bot 999 → 48 (H2) + 3 günlük + 3 haftalık = 288,
  kademe 2; aynı olaylar tekrar sayılmaz; 409'da olay uygulanmaz; kademe 1 +60 KP, tekrar "zaten", 5 → 403, ücretli
  yol 403, 99 → 400, anahtarsız 401; çevrimiçi oyun sonu (5 el, birinci, 1 okey) +35, eski oda (oyun bilgisi yok)
  değiştirmez; pass profilin dışında → 17/17.
