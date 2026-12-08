# §63 siyah taş — D1: parıltı GPU efektinden çıktı

## Kök neden (koddan + tarayıcıda ölçüm)

`TileLayer.setGlow` taşa `img.preFX.addGlow(...)` ekliyordu (seçili altın, işlek mavi, öğretici odağı yeşil).
Phaser 3.90'da `addGlow` taşın `pipeline`'ını **FxPipeline** yapar. Parıltı kalkınca çağrılan `preFX.clear()`
efekt listesini boşaltır, `enabled = false` yapar ama **pipeline'ı geri almaz**
(`node_modules/phaser/src/gameobjects/components/FX.js`, `clear`). FxPipeline'daki nesne her karede ayrı bir
çerçeve tamponuna çizilip `copyTexSubImage2D` ile kopyalanarak ekrana basılır (`PreFXPipeline.batchQuad`).
Efekt listesi boş olsa da bu böyledir.

Bu yüzden bir kez seçilen ya da işlek diye parlayan taş, sonra pere inse de el boyunca bu özel yoldan çizilir.
Bazı Android GPU'larında bu yol düz siyah dikdörtgen veriyor (§63 aday; cihazda doğrulanacak).

Ölçüm (`olcum-k63mock.js`, aynı tohum 4242):

| Durum | Eski kod (main 5b05aae) | Yeni kod |
|---|---|---|
| Seçmeden önce | MultiPipeline | MultiPipeline |
| Seçili / işlek / odak | FxPipeline ×3 | MultiPipeline (parıltı ayrı görüntü) |
| Seçim kalktıktan sonra | **FxPipeline ×3** | MultiPipeline |
| 4 taşlık per: 1. taş hiç seçilmedi, 2–4 seçilip bırakıldı, sonra pere indi | **1. MultiPipeline, 2–4 FxPipeline** | dördü MultiPipeline |
| Okey / çift okey kutlaması | jokerler FxPipeline | 149 nesnenin hepsi MultiPipeline |

Fotoğraftaki düzen bu desenle örtüşüyor:
- yalnız oyuncunun kendi taşları siyah, botlarınki değil (botların taşı TileLayer'da hiç parlamaz);
- perde ilk taş normal, yanındaki üç taş siyah;
- tetik dokunma, işlek ya da açma.

Örtüşme için ilk taşın hiç seçilmemiş/parlamamış olması gerekir; oyuncunun gerçekte hangi sırayla
dokunduğunu bilmiyoruz. Taşın siyahlaşmasının bu cihazda bu yoldan geldiği cihazda denenince kesinleşir.

## Düzeltme

- `ui/glow.ts`: taş biçiminde dış parıltı tuvalde bir kez çizilir (renk / yayılma / ölçek başına önbellek, içi oyuk).
  `attachTileGlow` bunu taşın arkasına koyar ve her karede taşın konumunu, ölçeğini, açısını, saydamlığını ve
  derinliğini izler (uçuş, sürükleme, seçimle kalkma). Kabın içindeki taşta aynı kaba, taşın altına eklenir.
- `TileLayer`: seçili altın, işlek mavi, odak yeşil. Renkler ve yayılma eski preFX değerleri. Taş FX'e hiç girmez.
- `TableScene` okey kutlaması: tek okey, çift okey (2 taş) ve Çift Eli damgası. Jokerlerde aynı doku, damgada
  tuval gölge-parıltısı (`setShadow`).
- Koddaki bütün preFX/postFX kullanımı (tarama, main 5b05aae): `TileLayer.ts` 297–306 (taş parıltısı) ve
  `TableScene.ts` 5092, 5108, 5218 (kutlamadaki 3 parıltı). Başka yok: `postFX`, `setPipeline` ve
  `setPostPipeline` kullanılmıyor. Bundan sonrası için `apps/client/test/noFx.test.ts` bekçi test.

## Görüntüler (1280 + 812, çalışan koddan)

- `*-once-parilti` / `*-sonra-parilti`: seçili (6), işlek (1), öğretici odağı (13).
  Yakın karşılaştırma için `yakin-once-ust-sonra-alt.jpg` ve `yakin-812-once-ust-sonra-alt.jpg`; üstte eski,
  altta yeni. 812'de yeni parıltı biraz daha belirgin.
- `*-once-per` / `*-sonra-per`: seçilip bırakılan taşlarla inen per. Masaüstü GPU'da ikisi aynı görünür, fark
  pipeline'da.
- `*-sonra-okey`, `*-sonra-cift-okey`: kutlamalarda parıltı.
- Bindirme ölçümü (`k72.gaps(4)`, yeni kod, per durumu): boş.

## Ek: §69 benzetim testi

Varsayılan `npm test` 3 tohumla koşar (≈4 sn). Önceden 30 tohumla ≈73 sn sürüyordu ve tek test 44 sn
kesintisizdi. Tam benzetim için:

```
npm run test:slow -w @kut/core
```

30 tohum, `--mode slow`. İddialar aynı; 30 tohumun her birinde ayrı ayrı sağlanıyor ("sadece alır" 49–57,
"en kötü" 56–62).
