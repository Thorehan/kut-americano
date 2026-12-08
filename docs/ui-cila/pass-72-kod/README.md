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
| `masa-kis` | Beş parça takılı oyun masası (taş, arka, masa, ıstaka; dokular **taslak**) |
| `tepki-tepsisi` | Pass tepkileri (⛄ ❄️) yalnız sahibine görünür; hücreler sekize sığacak kadar daraldı |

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

## Denenmeyenler

- Masada bot eli bitince puan (TableScene kancası) tarayıcıda el oynatılarak denenmedi; birim testte olay toplama var.
- Cloudflare worker yalnız tip denetimi (yerel `wrangler dev` çalıştırılmadı); deploy yok.
