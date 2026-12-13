# Küt: Kural Okey içerik sitesi (§78) — `apps/site/`

`kuralokey.com` için düz sayfalardan oluşan rehber sitesi: 9 sayfa, 404, `sitemap.xml`, `robots.txt`.

- Oyun paketini yüklemez, betik çalıştırmaz.
- Oyunun adresi değişmez: "Hemen oyna" düğmeleri `https://thorehan.github.io/kut-americano/` adresine gider.

Kararlar (ISTISARE "Durum + kararlar §78"):
- adres kuralokey.com;
- kurallar oyundaki gibi;
- fark sayfası "Yalnız Küt'te ne var, ne yok";
- "Küt (Amerikano)" adı kullanılır.

**Yayın yok.** Cloudflare'de hiçbir ayar değişmedi, `wrangler deploy` yapılmadı. Yayın için kullanıcının panel
adımları en altta.

## Yapı

| Yol | Ne |
|---|---|
| `src/*.html` | Sayfa parçaları. İlk satır `<!--{"title":…,"description":…}-->`, sonrası sayfanın `<main>` bölümü. |
| `build.mjs` | Parçalara ortak üst çubuğu, alt bilgiyi, "Kuralları oyunda dene" kutusunu, sonraki sayfa bağlantılarını ve telefondaki alt çubuğu ekler. `public/` altına yazar; `sitemap.xml` ve `robots.txt`'yi de üretir. Bağımlılık yok. |
| `public/` | Yayınlanan dosyalar: üretilmiş HTML, `site.css` (elle yazılır), `taslar/` (oyunun klasik taş çizimi, 54 PNG), `fonts/` (Nunito 600–900, latin + latin-ext). |
| `wrangler.jsonc` | Yalnız düz dosya sunan Worker (`kut-site`). `html_handling: auto-trailing-slash` → `/kut-elleri` adresi `kut-elleri.html` dosyasını açar. Bilinmeyen adres → `404.html`. |
| `tools/_dar.html` | Yalnız ölçüm için: 390 px görüntü almak için çerçeve. Yayına girmez. |

- **Sayfa ekleme ya da değiştirme:** `src/` altındaki parçayı düzenle, sonra `npm run site` çalıştır; `public/` yenilenir. Üretilmiş HTML depoya girer, yayın hattının ayrıca derleme yapması gerekmez.
- **Yerelde açmak:** `npx wrangler dev --local -c apps/site/wrangler.jsonc --port 8791`

## Sayfalar

| # | Adres | Başlık |
|---|---|---|
| 1 | `/` | Küt nasıl oynanır? Gerçek Küt (Amerikano) kuralları |
| 2 | `/kut-nasil-oynanir` | Küt nasıl oynanır? Adım adım kurallar |
| 3 | `/kut-elleri` | Küt'te 15 el: her elin kuralı ve açmak için gerekenler |
| 4 | `/kut-puan-hesaplama` | Küt puan hesaplama: bitiş, okeyle bitiş, katlar ve cezalar |
| 5 | `/kutte-okey-ve-yaygin-yanlislar` | Küt'te okey nasıl olur? Gösterge, sahte okey, 12-13-1 |
| 6 | `/esli-kut` | Eşli Küt: takım oyunu nasıl işler |
| 7 | `/kut-terimleri` | Küt terimleri: per, küt, seri, işlek, istek, açmak |
| 8 | `/sik-sorulanlar` | Küt hakkında sık sorulanlar (+ `FAQPage` yapısal verisi) |
| 9 | `/kutte-ne-var-ne-yok` | Küt'te ne var, ne yok: kısa liste |

- Her sayfada şunlar var:
  - kendi `title`, `description`, `canonical` ve Open Graph etiketleri;
  - üst çubukta "Hemen oyna";
  - telefonda altta sabit "Hemen oyna · indirme yok" çubuğu;
  - sayfa sonunda "Kuralları oyunda dene" kutusu ve iki sonraki sayfa bağlantısı.
- Rakip adı, metni ve görseli yok.
- 101 ve düz okeyin kuralları yazılmadı (kodumuzda yok; karar "yalnız Küt").
- Gizlilik, destek ve hesap silme sayfaları mağaza adımında ayrıca yazılır (ALAN_ADI.md).

## Kural cümlelerinin kaynağı

Her kural cümlesi `packages/core` kodundan ve ISTISARE'den doğrulandı. 1, 2 ve 5. sayfaların cümle cümle
kaynağı: `docs/ui-cila/site-78/metin.md` (dal site-78). O listedeki "⚑ varsayım" işaretleri §78 kararıyla
kesinleşti. Yeni sayfalarda kullanılanlar, 2026-12-13 koduyla yeniden bakıldı:

| Cümle | Kaynak |
|---|---|
| 106 taş, 2 okey | `tiles.ts:24-37` |
| Taş değeri 1–9 / 10 / okey 25 | `tiles.ts:13,40-41` |
| Bitiş −50; okeyle ×2, çift okeyle ×4; Çift Eli ayrıca ×2 | `game.ts:9,31,900` |
| +50 cezalar katlanmaz (işlek, okey alınması, elde kalan okey) | `game.ts:11-15,909,916-918` |
| Elde kalan okey cezasını biten (eşlide bitiren takım) almaz | `game.ts:906-908` |
| Deste biterse berabere; çarpan 1, herkes elindekini yazar | `game.ts:881-884,900` |
| Eşli: bitiren takım yalnız bitiş puanı; karşı takım iki elin toplamı × kat; puan iki ortağa aynen | `game.ts:919-926` |
| 15 elin sırası (13 normal el, sonra Çift Eli, en son Elden Bitme) | `contracts.ts:25-40,66-70` |
| Kısa oyun 5 el | `contracts.ts:49,57-63` |
| Yalnız Elden Bitme / yalnız Çift Eli türleri (4 el) | `match.ts:54-55` |
| Çift Eli 5 çiftle açılır | `game.ts:100,710-713` |
| Çifti bende sorusu; ortada 5 ve altında kapanır | `game.ts:106-110,645` |
| Seri en fazla 5 taşla dizilir | `melds.ts:33` |
| Seri başa sarmaz | `melds.ts:58-61` |
| Yandan alınan taş aynı sırada atılmaz | `game.ts:579,843` |
| İşlek taş cezası +50 | `game.ts:13,856` |

Örnek hesap (Puan sayfası) koddaki formülle hesaplandı: (7 + 10 + 10) × 2 = 54; 25 × 2 + 50 = 100.

## Ölçüm (2026-12-13, yerel `wrangler dev --local`)

- **Bağlantı denetimi:** 9 sayfa, 47 farklı iç adres (sayfa, taş görseli, CSS, yazı tipi, çapa).
  - Kırık bağlantı 0, kırık çapa 0.
  - Bilinmeyen adres 404 ve 404 sayfası açılıyor.
  - `robots.txt` ve `sitemap.xml` 200.
  - FAQ yapısal verisi geçerli JSON.
- **Yerleşim:** 9 sayfa + 404 × 1280 / 812 / 390 = 30 durum. Ölçülenler:
  - kesilme: kutusundan taşan öğe;
  - yatay taşma;
  - bindirme: yazı satırı ↔ yazı satırı ↔ taş görseli;
  - 13 px altı yazı.

  Sonuç: hepsinde **0**. Sabit üst çubuk ve alt çubuk, kaydırınca içeriğin üstünden geçtiği için akışla karşılaştırılmadı.
- **Aracın sağlaması:** sayfaya bilerek konan bir bindirme, bir kesilme ve 11 px yazı yakalandı.
- **Görüntüler:** `docs/ui-cila/site-78/kod/` (1280, 812, 390; tam sayfa).

## Yayın: kullanıcının yapacakları (Cloudflare paneli)

Önce bu dal main'e alınmalı. Panel adımları yalnız bir kez yapılır; sonra her main gönderiminde site kendiliğinden yenilenir.

**Bugünkü durum (2026-12-13'te ölçüldü):**
- `https://kuralokey.com/` GitHub'ın "Site not found" 404 sayfasını gösteriyor. Alan adının DNS kayıtları GitHub Pages'e bakıyor ama Pages'te alan adı tanımlı değil.
- Oyun `https://thorehan.github.io/kut-americano/` adresinde doğrudan açılıyor.
- Yani köke site konunca oyun etkilenmez.

1. **Siteyi oluştur.**
   - Cloudflare paneli → **Workers & Pages** → **Create** → **Import a repository**.
   - GitHub'dan `Thorehan/kut-americano` deposunu seç.
   - **Project name:** `kut-site`
   - **Root directory:** `apps/site`
   - **Build command:** boş bırak.
   - **Deploy command:** `npx wrangler deploy`
   - **Production branch:** `main`
   - **Deploy**'a bas ve ilk yayının bitmesini bekle.
   - Var olan oyun sunucusu Worker'ına (`kut-americano`, `api.kuralokey.com`) dokunma.
2. **Eski DNS kayıtlarını sil.**
   - Cloudflare → **kuralokey.com** → **DNS** → **Records**.
   - Şunları sil: `@` adındaki dört **A** kaydı (185.199.108.153 / .109.153 / .110.153 / .111.153), varsa dört **AAAA** kaydı (2606:50c0:…) ve `www` → `thorehan.github.io` **CNAME** kaydı.
   - **`api` kaydına dokunma** (oyun sunucusu).
3. **Alan adını siteye bağla.**
   - **Workers & Pages** → `kut-site` → **Settings** → **Domains & Routes** → **Add** → **Custom domain** → `kuralokey.com` → **Add domain**.
   - İstersen aynı yerden `www.kuralokey.com` de eklenir.
4. **GitHub tarafı.** GitHub → depo → **Settings** → **Pages** → **Custom domain** kutusunun boş olduğunu doğrula. Boş değilse temizle; yoksa github.io adresi kuralokey.com'a yönlenir ve oyun açılmaz.
5. **Dene.**
   - `https://kuralokey.com/` açılmalı (birkaç dakika sürebilir).
   - "Hemen oyna" oyunu açmalı.
   - `https://kuralokey.com/kut-elleri` açılmalı.
6. **İsteğe bağlı:** Google Search Console → mülk ekle (`kuralokey.com`) → **Site haritaları** → `sitemap.xml` gönder.

**Geri alma:** `kut-site` → **Domains & Routes**'tan `kuralokey.com` kaldırılır. Oyun bu adımlardan hiç etkilenmez.
