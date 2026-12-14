# K27: Graphics pişirme (başarım)

K25a ilk koşusunda masa CPU 4×'te 3,2 kare/sn idi (bütçe 30). Profil: karenin yarıya yakını Phaser Graphics'in her karede yeniden üçgenlenmesi (earcut + batchFillPath).

## Adım 1: dağıtma yığınları + ortadaki deste (`view/DealView.ts`)

- Bekleyen beşliler (masada 8 yığın) ve uçan yığınlar: alt katmanlar (taş başına gölge + gövde + kenar) her yığında ~680 Graphics komutuydu. Ortadaki deste tek başına ~1.350 komuttu.
- Artık katman sayısı başına bir kez tuvale çizilen dokular kullanılıyor: `layersTexture`, RENDER_SCALE keskinliğinde, önbellekli. Yığın = bu görüntü + üstte taş arkası. Deste çekildikçe dokusu değişir; boş yuva çizgisi Graphics olarak kaldı (birkaç komut).
- Tuval dokusu seçildi (GPU çerçeve tamponu değil): WebGL bağlamı telefonda arka plandan dönünce yenilenirse doku kendi tuvalinden geri yüklenir.

| Ölçü (masa, tekli, seed 44) | önce | sonra |
|---|---|---|
| görünen Graphics | 38 | 29 |
| karede Graphics komutu | 9.682 | 2.633 |
| masa kare/sn, yavaşlatmasız, DPR 1 | 19,2 | 42,4 |
| masa kare/sn, yavaşlatmasız, DPR 3 (800×360) | 21,3 | 28,2 |
| masa kare/sn, CPU 2×, DPR 3 | 8,9 | 12,5 |
| masa kare/sn, CPU 4×, DPR 3 | 2,8 | 11,3 |

Başsız Chrome, masaüstü i7 + HD 630, VITE_E2E derlemesi. Bütçe (CPU 4× ≥ 30) henüz tutmuyor → adım 2.

Görünüm: önce/sonra aynı durumda (giriş sekansı bittikten sonra) piksel farkı yalnız yığınların kenarlarında, kenar yumuşatma farkı.
- `masa-once-sonra.jpg`: masa;
- `yigin-once-sonra.png`, `deste-once-sonra.png`: 3× büyütülmüş yakın plan.

## Sıradaki (adım 2)

Kalan büyükler (karede komut):
- kural kartı 435;
- ıstaka arkası 358;
- üç koltuk kartı 293 + 104 + 72 (her biri);
- ıstaka kabı 169.

Koltuk kartları duruma göre değişiyor (sıra, AÇMADI rozeti); durum başına önbellekli doku ya da durağan parçayı ayırma gerekir.
