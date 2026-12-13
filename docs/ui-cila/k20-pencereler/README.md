# K20 (N28) — açılır pencereler oyunun dilinde: kod

Karar: "Evet, kodlansın" → öneri A (yalnız görünüm; davranış aynı). Tasarım paketi: dal `pencere-dokumu-k20` (ba59ee3).
Bu dal (`pencere-k20-kod`) 2fe2371'den.

![1280](kod-1280.jpg)

## Değişen

- `apps/client/src/ui/htmlPrompt.ts` — yedi pencerenin tek kaynağı:
  - panel = `panel()` (turkuaz kenar, koyu dış hat, üst ışık bandı, köşe yıldızları);
  - başlık = `header()` (safran şerit panelin üst kenarına oturur; yüz 38 px + 6 px dudak; BÜYÜK HARF);
  - düğmeler = `Button` görünümü (İptal turkuaz cam 128 px; ana eylem yeşil, hesap silmede kırmızı; sığmazsa 18 → 15 px);
  - giriş = oluk (koyu iç, turkuaz kenar, altın imleç); öneri çipleri küçük turkuaz düğme.
  - Panel en az şerit + 60 px (ekranın %92'sini geçmez); üstte 26 px pay (klavye açıkken şerit kesilmez).
- `apps/client/src/scenes/MenuScene.ts` — SON ONAY çağrısına `danger: true` (kırmızı "Hesabı Sil").
- Klavye, yapıştırma, şifre gizleme, canlı ad denetimi, Esc/Enter, dışarı dokununca kapanma: değişmedi (DOM'da).

## Ortalama (yeni ilke)

Tasarım maketindeki hata ("SON ONAY" şeridin yukarısında): CSS satır kutusu iniş payı da ayırdığı için büyük harfler yukarıda kalıyordu.
Kodda her yazı (başlık, düğmeler, öneri çipleri) pencere açılınca ölçülüp yüzünde ortalanır (`centerInk`):
taban çizgisi DOM'dan, mürekkep yazı tipinden; dikeyde Türkçe işaretler (İ noktası, Ş/Ç çengeli) hesaba katılmaz, yatayda harf yan boşlukları düzeltilir.

- Ölçüm (8 pencere × 1280×720 ve 812×375): başlık dx −0.2…0.1, düğmeler dx −0.1…0.2; dikey (işaretsiz) 0. İşaretli hâlde İ'li yazılar (İptal, İstek, İzle) −2, Ç/Ş'li başlıklar +2 — fark yalnız işaretin kendisi.
- Bağımsız denetim (ekran görüntüsünün pikselleri, 812×375, 1:1): SON ONAY şeridi yüz y 10–48 (orta 29.0), yazı + kontur y 18–39 (orta 28.5) → −0.5 px. `kod-serit-ortalama.jpg`.

![şerit](kod-serit-ortalama.jpg)

## Diğer ölçümler

Her iki boyutta, 8 pencere: kesilme 0 (ilk koşuda "ARKADAŞININ OYUN ADI" kesiliyordu: panel genişliği şeridin kısılmış genişliğinden hesaplanıyordu → yazının kendi genişliği; düzeldi), bindirme 0, pencere ve şerit ekranda, şerit panelin içinde, öğeler arası en dar boşluk 6 px.

## Dokunulmayan

- `index.html` açılış ekranı ("Yeniden dene") — tasarım paketinde isteğe bağlıydı, karar yok.
- Phaser pencereleri zaten oyunun dilinde.

Görseller: `kod-1280.jpg`, `kod-812.jpg`, `kod-serit-ortalama.jpg`. Ölçüm betiği: `olcum-k20.js` (tarayıcıda, menü açıkken: `k20b.open(ad)` → `k20b.measure()`).
