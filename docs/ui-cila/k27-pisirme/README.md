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

## Adım 2: durağan masa parçaları (`ui/bake.ts`)

Ortak yardımcı `ui/bake.ts`: çizim Phaser'ın kendi Graphics komutlarıyla yapılır, `generateTexture` ile bir kez tuval dokusuna (RENDER_SCALE) geçer, görüntü 1/RENDER_SCALE ölçekle aynı yere konur. Anahtarla önbellekli; tuval dokusu bağlam yenilenmesinde geri yüklenir.

Piksel ızgarası: dokunun pikselleri oyun tuvalinin pikselleriyle çakışmazsa görüntü bulanıklaşıyordu (ör. sağ koltuk dünya y 273,5 → tuval 410,25; ilk denemede kenarlar yumuşadı). Dokunun sol üstü tuval pikseline oturtulup çizim kalan kesir kadar doku içinde kaydırılıyor; çizgiler eski Graphics'le aynı yerde. Adım 1'in yığın/deste dokularına da uygulandı.

Pişirilenler:
- koltuk kartı zemini (`panel()`; takım oyununda takım rengi kenarla ayrı doku);
- avatar dairesi (renk başına);
- masadaki sabit atma yuvaları ve per alanları: alt, sağ, üst. Soldakiler ray yüzünden kayabildiği için Graphics kaldı. Adım 1'de "ıstaka arkası 358" diye yazdığım kalem aslında buydu;
- kural şeridi zemini ve ▾ düğmesi.

Kural kartı (435) ve ray kutusu (601) masada gizliyken çizilmiyor; sayımda görünenler esas alındı. Durum şeridi (169) her yazı değişiminde yeniden boyutlanıyor; dokunulmadı.

| Ölçü (masa, tekli, seed 44) | önce | adım 1 | adım 2 |
|---|---|---|---|
| karede çizilen Graphics komutu | 9.682 | 2.633 | 1.031 |
| masa kare/sn, yavaşlatmasız, DPR 1 | 19,2 | 42,4 | 117,7 |
| masa kare/sn, CPU 2×, DPR 3 | 8,9 | 12,5 | 73,0 |
| masa kare/sn, CPU 4×, DPR 3 | 2,8 | 11,3 | **34,3** |
| masa kare/sn, CPU 4×, DPR 1 | – | – | 33,3 |

Bütçe (CPU 4× ≥ 30) tutuyor. Ara ölçüm: yalnız koltuk zeminleri pişmişken CPU 4× 20,7 idi.

Görünüm (önce = K27'den önceki kod, aynı durum):
- yalnız yuvarlak kenarlarda kenar yumuşatma farkı var (tuval ile WebGL üçgeni):
  - per alanları en çok 13/255;
  - yuvalar 37/255;
  - avatar dairesi 26/255;
  - kural şeridinin köşeleri 89/255, bir iki piksellik şerit;
- kart içinde rozet ve puan farkı 0;
- ıstaka şeritleri her koşuda rastgele seçildiği için farklı (koda bağlı değil).

Görüntüler:
- `masa2-once-sonra.jpg`: masa;
- `koltuk-once-sonra.png`: sağ koltuk, 2× büyütme;
- `serit-once-sonra.png`: kural şeridi, 2× büyütme;
- `takim-sonra.jpg`: takım oyununda kenar renkleri (dağıtma sürerken).
