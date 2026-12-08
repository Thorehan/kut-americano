# §72 B çizim turu — Kış Masalı beş parça + üstün sürümler

Görüntüler çalışan koddan (yerel sunucu `KUT_PASS_PREVIEW=kis` + Vite, `pass-72-kod` dalı). `once-*` bu turdan önceki
kod (değişiklikler geçici olarak kenara alınıp aynı adımlarla çekildi), `sonra-*` bu tur. 1280×720 ve 812×457;
`*-yakin-*` ve `z-*` büyütülmüş yakın görünümler. Ölçüm `k72.gaps(4)`: Pass ekranı (5 sayfa), parça/set/yakında
pencereleri, atlaslar ve masa için **boş**. Menüde kalan 8 ölçüm öncekiyle birebir aynı (alt çubuk simge ↔ yazı
2–3 px, rozet sayısı, avatar ↔ seviye; bu turun dışı).

| Önce / sonra | Ne değişti |
|---|---|
| `once-atlas` / `sonra-atlas` | Mağaza önizlemesi, beş parça (önce görüntüsünde üstte bir rozet şeridi var, çizimle ilgisiz) |
| `sonra-atlas-ustun` | Yeni: üstün sürümler (pass yolu; satılmaz, şimdilik yalnız gösterim) |
| `z-tas` | Taş: yüzün altı buz mavisi, üst kenarda buz saçağı (sayıdan uzak), kar taneleri biraz büyük |
| `once/sonra-yakin-arka` | Taş arkası: ortadaki tanenin arkasında soluk ışık, çerçeve köşelerinde küçük taneler |
| `once/sonra-yakin-masa`, `*-masa` | Masa: üst üçte birde kuzey ışığı (yeşilden mora iki yumuşak dalga), kenar taneleri önizlemede de seçiliyor |
| `once/sonra-yakin-istaka` | Istaka: kalın kar örtüsü, altında buz mavisi gölge, aralıklı buz sarkıtları; alttaki taneler büyük |
| `once/sonra-yakin-cerceve`, `z-cerceve`, `z-cerceve-ustun` | Çerçeve: iki tonlu buz halkası, halka boyunca beş buz kristali, tepede kar tanesi madalyonu (taşma eskisi kadar) |
| `once/sonra-pass-6…30` | Pass ekranı: elle çizilmiş taslak simgeler yerine oyundaki gerçek dokular (mağaza önizlemesiyle aynı); pass yolunda üstün dokular |
| `once/sonra-parca-*`, `*-set`, `*-yakinda` | Parça / set / "yakında" pencereleri aynı önizlemelerle; set kolajı küçük bir masa: masa arkada, ıstaka önde, taş ve arka üst köşelerde, çerçeve ortada |

Üstün sürümler (`tile-kis-ustun`, `back-kis-ustun`, `felt-kis-ustun`, `rack-kis-ustun`, `frame-kis-ustun`):
fildişi yüz ve altın kar (taş), altın çizgi ve taneler (arka), güçlü kuzey ışığı ve altın buz çizgisi (masa), gece
laciverti tahta ve altın kenar (ıstaka), altın halka, mor hale ve altın madalyon (çerçeve). Yalnız istemci dokusu: core
katalogda yok, botlar seçmez, mağazada görünmez, sunucu vermez.

Kod: `apps/client/src/textures.ts` (taş deseni `kar`, arka `kar`, masa `kar`/`karAltin`, ıstaka `kar`/`karAltin`),
`apps/client/src/ui/hud.ts` (`frame-kis`, `frame-kis-ustun`), `apps/client/src/ui/pass.ts` (`drawPiece`/`drawSet`
artık `themeThumb` ile gerçek doku).
