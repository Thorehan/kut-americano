# K26 uygulaması: düğme büyük harf bandı, ikon grubu, takım rozeti A, başlık

Karar (istişare, K26): 1. büyük harf bandı; araç düğmelerde bandı ölçer; `bilinen.json` yeniden yazılır. 2. Rozet A (r 9, harf 13 px, kontur 3 → 2), kart düzeni aynı. Ölçüm ve öneri: [../k26-dugme-ortalama/](../k26-dugme-ortalama/README.md).

## Değişenler

- `ui/Button.ts`: öneri yaması aynen ([oneri-Button.patch](../k26-dugme-ortalama/oneri-Button.patch)).
  - Yazının büyük harf bandı (taban çizgisi ile 'H' üstü arası) yüz ortasında. Yazı, kontur, renk değişince yeniden hesaplanır. Harfsiz etiket (yalnız simge) eski yerinde.
  - İkonun görünen pikselleri yüz ortasında. İkon + yazı grubu görünen mürekkebe göre yatayda ortalı.
- `ui/text.ts`: `capCenterY(t, cy)`: aynı ölçü düğme dışındaki tek satırlık yazılar için.
  - `header()` başlığı bununla ortalanıyor. 22 px, kontur 6 ile bant zaten tam −3'teydi (kayma 0 px); yazı tipi ya da kontur değişirse ortada kalır.
- `ui/team.ts` + `view/SeatView.ts`: `teamBadge(…, r, size, stroke)`. Harf büyük harf bandıyla yuvarlağa ortalanıyor (eski elle −1 kaydırma kalktı).
  - Koltuk kartı rozeti: r 9, harf 10 → 13 px, kontur 3 → 2. Öbür rozetler (r 10–12) aynı boy, yalnız ortalama ölçüsü.
- Ekran denetimi (`sayfa.js`, README): düğmede dikey ölçü büyük harf bandı; ikonlu düğmede ikon dikeyi de (`dyIkon`) > 1 px ise bulgu.

## Ölçüm (yeni ölçüyle; 17 durum, masaüstü 720 + iPhone mini aynı)

| | Önce | Sonra |
|---|---|---|
| Ortalama bulgusu (düğme-durum) | 93 | **1** |
| Büyük harf bandı dy > 1 px | 91 (en kötü 1,8) | **0** |
| İkon dy > 1 px | 26 (en kötü 1,9) | **0** |
| Grup / yazı dx > 1 px | 36 (en kötü 4,5 "BAŞLA") | **1** ("Animasyon: tam" 1,2) |
| Kesilme / bindirme | 0 / 0 | 0 / 0 |

- Tam matris (13 cihaz, sonra; N41 birleşmiş main üstünde): ortalama 1, kesilme 0, bindirme 0 (aşağıya bkz.), iç boşluk 0, dul satır 0, açılamayan 0, sayfa hatası 0. Küçük yazı 2 → 0 (koltuk rozeti harfi 10 px idi, eşik 13); dokunma 232, yeni 0.
- Kalan 1: "Animasyon: tam" (Ayarlar, ikonsuz) yazı dx 1,2. Ölçüm paketinde de aynıydı. Taban çizgisinde bırakıldı.
- Menüde uçan "+200 KP" ödül yazısı (`showGain`, ekran ortasından yükselir) ONLINE OYNA yazısının üstünden geçer. K26'da yazı ≈1 px aşağı indiği için, görüntü uçuş sırasında alınırsa 0,8–1,7 px bindirme sayılıyordu (6 cihazda). Hareket hâlindeki yazı yerleşim değildir: denetim artık tween'deki yazıyı bindirmede saymıyor; menü iki kez yeniden koşuldu, bindirme 0.

## Görüntüler

- [yakin-botlar-3x.jpg](yakin-botlar-3x.jpg): Botlarla Oyna penceresi, 3×: Tekli, Kısa · 5, BAŞLA, başlık. Önce / sonra denetim görüntülerinden (masaüstü 720).
- [rozet-sonra-3x.jpg](rozet-sonra-3x.jpg): masa eşli, koltuk rozetleri (B, A, B), 3×. Önce: [rozet-once-A-B.png](../k26-dugme-ortalama/rozet-once-A-B.png).
  - Harf mürekkebi 11 px (kontur dahil), 18 px yuvarlakta; ortadan sapma ≤ 0,5 px. "Bot 1/3" adına ve "Takım" yazısına binmiyor (denetim bindirme 0).

## Denenmedi

- Gerçek telefon.
- HTML pencereleri (htmlPrompt): Phaser düğmesi değil, kapsam dışı.
