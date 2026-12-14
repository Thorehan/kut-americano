# Arama denetimi: kuralokey.com (2026-12-14, dal site-ilk-ekran)

Yalnız rapor ve mekanik düzeltme. Metin ve başlık değişiklikleri **uygulanmadı**; aşağıdaki öneri tablosu istişarenin kararını bekliyor.

## Bugünkü durum

| Sayfa | title (karakter) | description | h1 |
|---|---|---|---|
| `/` | 69 | 144 | Küt nasıl oynanır? Bir eli sen bitir. |
| `/kut-nasil-oynanir` | 55 | 150 | Küt nasıl oynanır? |
| `/kut-elleri` | 72 | 149 | Küt'te 15 el |
| `/kut-puan-hesaplama` | 76 | 165 | Küt puan hesaplama |
| `/kutte-okey-ve-yaygin-yanlislar` | 89 | 147 | Küt'te okey nasıl olur? Yaygın yanlışlar |
| `/esli-kut` | 71 | 152 | Eşli Küt |
| `/kut-terimleri` | 68 | 157 | Küt terimleri |
| `/sik-sorulanlar` | 77 | 142 | Küt hakkında sık sorulanlar |
| `/kutte-ne-var-ne-yok` | 51 | 154 | Küt'te ne var, ne yok |

- Her sayfada tek h1, `canonical`, `lang="tr"`, `og:*` var. 404'te `noindex` var, `canonical` ve `og:url` yok.
- Görsellerin hepsinde `alt` var (sayfa başına 0–126 görsel, eksik 0).
- `sitemap.xml`: 9 adres; 404 yok. `robots.txt`: hepsine izin ve sitemap satırı.
- İç bağlantılar: her sayfa alt bilgiden bütün sayfalara bağlı. Gövdeden gelen bağlantı en az Terimler'de ve Ne var ne yok'ta (2'şer).
- Adres çeşitleri: `/kut-elleri.html` ve `/kut-elleri/` geçici yönlendirme (307) ile `/kut-elleri`'ye gidiyor (Cloudflare'in varsayılan davranışı; canonical doğru olduğu için sorun yok). `http://` 301 ile `https://`'ye gidiyor.

## Yapılan mekanik düzeltmeler

- `og:image` (+ tür, 1200×630, açıklama), `twitter:card=summary_large_image`, `twitter:site=@kuralokey`: bütün sayfalarda.
- Ana sayfada `WebSite` + `Organization` JSON-LD (`sameAs`: dört hesap).
- 8 rehber sayfasında `BreadcrumbList` JSON-LD (görünen "Ana sayfa › …" satırından üretiliyor).
- 404'ten `og:url` kaldırıldı.

## Öneri: başlıklar (önce / sonra), karar istişarede

Google arama sonucunda yaklaşık 55–60 karakter gösteriyor. Bugün 9 başlıktan 7'si bunu aşıyor; sondaki "· Küt: Kural Okey" kesiliyor. Ayrıca ana sayfa ile Nasıl oynanır aynı aramayı ("küt nasıl oynanır") hedefliyor. Ana sayfanın "küt okey" araması için ayrılması öneriliyor.

| Sayfa | Bugün | Öneri | Karakter |
|---|---|---|---|
| `/` | Küt nasıl oynanır? Gerçek Küt (Amerikano) kuralları · Küt: Kural Okey | Küt okey: 15 el, her elde bir kural · Küt: Kural Okey | 69 → 53 |
| `/kut-nasil-oynanir` | Küt nasıl oynanır? Adım adım kurallar · Küt: Kural Okey | Küt nasıl oynanır? Küt okey kuralları adım adım | 55 → 47 |
| `/kut-elleri` | Küt'te 15 el: her elin kuralı ve açmak için gerekenler · Küt: Kural Okey | Küt'te 15 el: her elin kuralı, açmak için gerekenler | 72 → 52 |
| `/kut-puan-hesaplama` | Küt puan hesaplama: bitiş, okeyle bitiş, katlar ve cezalar · Küt: Kural Okey | Küt puan hesaplama: bitiş, okey, katlar, cezalar | 76 → 48 |
| `/kutte-okey-ve-yaygin-yanlislar` | Küt'te okey nasıl olur? Gösterge, sahte okey, 12-13-1: yaygın yanlışlar · Küt: Kural Okey | Küt'te okey nasıl olur? Gösterge, sahte okey, 12-13-1 | 89 → 53 |
| `/esli-kut` | Eşli Küt: takım oyunu nasıl işler, puan nasıl yazılır · Küt: Kural Okey | Eşli Küt: takım oyunu nasıl işler, puan nasıl yazılır | 71 → 54 |
| `/kut-terimleri` | Küt terimleri: per, küt, seri, işlek, istek, açmak · Küt: Kural Okey | Küt terimleri: per, seri, işlek, istek, açmak | 68 → 45 |
| `/sik-sorulanlar` | Küt hakkında sık sorulanlar: gösterge, 12-13-1, işlek, okey · Küt: Kural Okey | Küt okey sık sorulanlar: gösterge, 12-13-1, işlek | 77 → 49 |
| `/kutte-ne-var-ne-yok` | Küt'te ne var, ne yok: kısa liste · Küt: Kural Okey | aynı kalsın | 51 |

- Ana sayfanın h1'i de aynı çakışmayı taşıyor. Öneri: "Küt okey nasıl oynanır? Bir eli sen bitir." Görünen bir başlık değişikliği, bu yüzden ayrıca karar gerekir.
- Puan sayfasının açıklaması 165 karakter, telefonda kesilir. Öneri: "Küt okeyde puan nasıl yazılır? Normal bitiş −50, okeyle −100, çift okeyle −200; diğerleri elde kalanı katlarıyla yazar." (≈125).
- "küt okey" ifadesi sayfa gövdelerinde neredeyse hiç geçmiyor: ana sayfada 0, bütün sitede 2 kez. Başlıklarda geçmesi yeterli bir başlangıç olur.

## Hedef aramalar

| Arama | Karşılayan sayfa | Durum |
|---|---|---|
| küt okey | `/` | Başlıkta ve h1'de geçmiyor (öneri yukarıda) |
| küt nasıl oynanır | `/kut-nasil-oynanir` | İyi. Ana sayfa da aynı başlığı taşıyor (çakışma) |
| küt okey kuralları | `/kut-nasil-oynanir` | Önerilen başlıkla karşılanır |
| küt puan hesaplama | `/kut-puan-hesaplama` | İyi. Sayfa kısa (≈300 kelime); bir örnek daha eklenebilir |
| eşli küt | `/esli-kut` | İyi. Sayfa kısa (≈190 kelime) |
| amerikan okey | — | Sitede "Amerikano" 8 sayfanın açıklamasında ya da metninde geçiyor, "Amerikan okey" hiç geçmiyor. Oyunda ve ISTISARE'de de yok (ISTISARE yalnız "Amerikano" diyor; ad kararında, satır 200, bu adın tek başına ad olarak kullanılmaması yazıyor). Bu aramanın aynı oyunu mu kastettiğini doğrulayamadım. Önerim: karar verilene kadar yazılmasın. Uygun görülürse sık sorulanlara tek bir soru ("Küt'e Amerikan okey de denir mi?") eklenebilir. |

## Yapılandırılmış veri

- **Eklendi:** WebSite, Organization (sameAs), BreadcrumbList.
- **FAQPage:** sık sorulanlarda zaten var, 8 soru görünen metinle birebir aynı. Görünen 9. soru ("Oyunu nerede oynarım?") yok; büyük olasılıkla bilerek çıkarılmış, dokunmadım. Google 2023'ten beri SSS zengin sonucunu yalnız resmî ve sağlık sitelerinde gösteriyor; yine de zararı yok.
- **HowTo:** önerilmez (Google bu zengin sonucu kaldırdı).
- **Article:** isteğe bağlı. Kurallar sayfaları için `Article` (başlık, dil, yayıncı) eklenebilir ama görünür bir kazanç beklenmez. Önerim eklememek.
- **VideoGame / SoftwareApplication:** mağaza yayınında, mağaza bağlantılarıyla birlikte düşünülmeli.

## Bu dalın yapamadığı (panel ya da karar gerekiyor)

- **`www.kuralokey.com` 200 dönüyor.** Ana adrese yönlendirilmiyor, yani aynı site iki adreste. Canonical bunu kısmen çözüyor; asıl çözüm Cloudflare'de www → kuralokey.com için 301 yönlendirme kuralı. Panel işi; bu dala yasak.
- **Simge (favicon) yok:** `/favicon.ico` 404 dönüyor. Google telefondaki sonuçlarda site simgesini gösterir; simge yoksa genel bir dünya simgesi çıkar. Öneri: K-Ü-T taşından sade bir simge (`favicon.ico` 32 px + 48 px'in katı PNG/SVG + `apple-touch-icon` 180 px). Görünen bir tasarım, karar gerekir.
- **Google Search Console:** site doğrulama ve `sitemap.xml` gönderimi (README "Yayın ve kurulum" madde 6). Hesap işi.
- **Sosyal profil yazıları:** Instagram ve TikTok profillerinde "Ücretsiz ve reklamsız" yazıyor. Sitede bu söz olmayacak kararıyla çelişiyor; profiller kullanıcının elinde.

## Eksik sayfa önerileri (yazılmadı)

1. **Her el için ayrı sayfa:** `/kut-elleri/3lu-kut` gibi 15 sayfa, ya da hiç değilse Eller sayfasında her ele kalıcı çapa ve kısa örnek. "küt 4'lü seri", "küt çift eli" gibi aramaları karşılar. Çapalarla başlamak daha ucuz.
2. **Eşli Küt taktikleri:** ortağın okeyi, kimin bitireceği, işlek tutma. "eşli küt taktikleri" araması için.
3. **Küt puan çizelgesi (yazdırılabilir):** 15 el × 4 oyuncu boş tablo. Kâğıtla oynayanlar arar ("küt puan tablosu"); paylaşılmaya en yatkın sayfa.
4. **Küt'te kazanma ipuçları:** hangi taşı tutmalı, ne zaman açmalı. Oyunun gerçek kurallarıyla sınırlı kalmalı.
5. **Arkadaşlarla online Küt:** oda kurma ve katılma, eşli masa. Oyunun bugünkü akışıyla yazılmalı.

Hepsi yalnız Küt'ü anlatır; 101 ve düz okeyle karşılaştırma sayfası önerilmez (kural).
