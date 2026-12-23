// Küt: Kural Okey içerik sitesi — elle oynatılan sahneler (§78 ek). Adımlar radyo düğmeleriyle değişir
// (dokunma, fare, klavyede ok tuşları); betik gerekmez. N32: sahnede `surukle` tanımlı adımlarda public/sahne.js
// taşı basılı tutup sürükleyerek oynatır; betik yoksa ya da hareketi azalt açıksa düğmeler aynen çalışır. build.mjs, parçadaki <!--sahne:KİMLİK--> yerine sahneyi ve o sahnenin
// durum CSS'ini koyar. Her sahne gerçek oyun koduna (packages/core) göre kurulur; kaynaklar README tablosunda.
//
// Konumlar: x = masa genişliğinin yüzdesi (cqw), y = masa yüksekliğinin yüzdesi. Taş genişliği 9cqw.

const GAME = 'https://thorehan.github.io/kut-americano/';
const C = { K: 'red', Y: 'yellow', M: 'blue', S: 'black' };
const AD = { K: 'kırmızı', Y: 'sarı', M: 'mavi', S: 'siyah' };
const src = (t) => (t === 'O' ? '/taslar/joker.png' : t === 'B' ? '/taslar/back.png' : `/taslar/${C[t[0]]}-${t.slice(1)}.png`);
const alt = (t) => (t === 'O' ? 'okey' : t === 'B' ? '' : `${AD[t[0]]} ${t.slice(1)}`);
export const tileImg = (t, cls = 'tas', style = '') => `<img class="${cls}" src="${src(t)}" alt="${alt(t)}"${style ? ` style="${style}"` : ''}>`;

/** Masada duran, adımla değişmeyen ya da yalnız bazı adımlarda görünen öğeler. */
const deste = (x, y) => ({ cls: 'deste', css: `left:${x}cqw;top:${y}%`, html: [0, 1, 2].map((i) => tileImg('B', `tas d${i}`)).join('') });
// Koltuklar: sen (alt) → sağ → üst → sol (oyunda layout.ts SEAT_ANCHOR). Sahnelerde sağ Zeynep, üst Mehmet, sol Ayşe.
const rakipler = (ust, sol, sag, yan = 47) => [
  { cls: 'rakip', css: 'top:3%;left:50%;transform:translateX(-50%)', text: ust },
  { cls: 'rakip', css: `top:${yan}%;left:2cqw`, text: sol },
  { cls: 'rakip', css: `top:${yan}%;right:2cqw`, text: sag },
  // yan = 3: üç ad üst sırada (masanın ortasında soru kartına yer kalsın)
];
const sabitTaslar = (list, x0, y, step = 9.6) => list.map((t, i) => ({ cls: 'sabit', css: `left:${x0 + i * step}cqw;top:${y}%`, img: t }));
const istaka = { cls: 'istaka' };
// ıstakada dokunulan tek taşlar (n taşlık sırada i.): geniş masada 9,6 cqw arayla, dar masada aralarında en az 44 px (K25)
const elx = (i, n, c = 50) => c + (i - (n - 1) / 2) * 9.6 - 4.5;
const el = (i, n, c = 50, y = 76) => [c + (i - (n - 1) / 2) * 9.6 - 4.5, y, { el: [i, n, c] }];
// sırası olmayan oyuncuya gelen soru (oyundaki istek kartının sade hâli): taş, başlık, "evet" bir sonraki adımı seçer;
// "Pas" yalnız ne olacağını söyler (betik gerekmez)
const soru = (id, show, tas, baslik, evet, pasNot) => ({
  cls: 'soru', css: 'left:50%;top:19%;transform:translateX(-50%)', show,
  html: `${tileImg(tas, 'soru-tas')}<span class="soru-g"><input type="checkbox" class="pas-r" id="${id}-pas" tabindex="-1"><b>${baslik}</b><span class="pas-not">${pasNot}</span><span class="soru-d"><label class="evet" for="${id}-2">${evet}</label><label class="hayir" for="${id}-pas">Pas</label></span></span>`,
});
const sayi = (x, y, n, show) => ({ cls: 'sayi', css: `left:${x}cqw;top:${y}%`, text: String(n), show });

export const SAHNELER = {
  // ---------------------------------------------------------------- okeyle bitiş (ana sayfa)
  'okey-bitis': {
    dulYok: true,
    aria: 'Okeyle bitiş: elle oynatılan örnek el',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep'),
      // dar masada etiket taştan en az ~6 px yukarıda kalsın (taşlar %20'de; Mehmet etiketi sağda, çakışmaz)
      { cls: 'etiket', css: 'left:12cqw;top:min(12.5%, calc(20% - 22px))', text: 'Yerdeki perin' },
      ...sabitTaslar(['K9', 'Y9', 'M9', 'S9'], 12, 20),
      deste(38, 44),
      { cls: 'halka', css: 'left:38cqw;top:44%', show: [1] },
      { cls: 'ipucu', css: 'left:42.5cqw;top:62%', text: 'Ortadan çek', show: [1] },
      { cls: 'yer-hedef', css: 'left:53cqw;top:16%;width:33cqw;height:24%', show: [2] },
      { cls: 'isinlar', css: 'left:60.5cqw;top:47%', show: [4] },
      { cls: 'hedef', css: 'left:53cqw;top:37%', show: [3] },
      { cls: 'hedef isik', css: 'left:53cqw;top:37%', show: [4, 5] },
      { cls: 'kivilcim', css: 'left:60.5cqw;top:47%', html: Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36 + 8}deg"></i>`).join('') },
      istaka,
      { cls: 'parilti' },
      { cls: 'rozet', css: 'left:50%;top:61%', text: 'Okeyle bitti!', show: [4, 5] },
      { cls: 'damga', css: 'left:45.5cqw;top:75%', text: '×2', show: [4, 5] },
    ],
    // 4. adımda kısa kutlama: okey ortaya oturur, ışınlar açılır, masa parlar ve sarsılır, ×2 damgası iner (oyundaki
    // okeyle bitiş kutlamasının sade yankısı; TableScene okeyCelebration). Hareketi azaltta yok.
    kutla: 4,
    // dokunma alanı: 2. adımda ıstakadaki dört taş, dar masada aralarında en az 44 px olacak kadar açılır (geniş masada 9,6 cqw, değişmez)
    aralik: { adim: 2, taslar: [0, 1, 2, 3], merkez: 50.9 },
    // taş: her adımda [x, y] ya da [x, y, { o: saydamlık, s: büyütme, r: döndürme }]
    tiles: [
      { t: 'Y5', pos: [[32, 76], [32, 76], [55.5, 20], [55.5, 20], [55.5, 20]] },
      { t: 'Y6', pos: [[41.6, 76], [41.6, 76], [65.1, 20], [65.1, 20], [65.1, 20]] },
      { t: 'O', pos: [[51.2, 76], [51.2, 76], [45.5, 76], [56, 40, { s: 1.12, r: -6 }], [56, 40, { s: 1.12, r: -6 }]] },
      { t: 'Y7', pos: [[38.6, 44, { o: 0 }], [60.8, 76], [74.7, 20], [74.7, 20], [74.7, 20]] },
    ],
    steps: [
      { b: 'Senin sıran', p: "Kuralı önceki sıranda açtın: 4'lü küt yerde. Elinde sarı 5, sarı 6 ve okey var. Ortadan bir taş çek.", ileri: 'Ortadan çek',
        surukle: { kaynak: '.deste', tasi: '.k3', hedef: '.istaka', yuva: [60.8, 76], ipucu: 'Desteye dokun, bir taş çek.', dokunur: true } },
      { b: 'Sarı 7 geldi', p: 'Sarı 5, 6 ve 7 artık bir seri. Kuralı açmış olduğun için yere dizebilirsin.', ileri: 'Seriyi diz',
        surukle: { kaynak: '.k0,.k1,.k3', tasi: '.k0,.k1,.k3', hedef: '.yer-hedef', ipucu: "Sarı 5, 6 ve 7'ye dokunup seç, sonra yere koy.",
          // N36: per seçme. Taşlar tek tek seçilir; yanlış taş sallanır; üçü seçilince yere sürüklenir ya da yere dokunulur
          sec: { yanlis: '.k2', uyari: "Okeyi sona sakla: sarı 5, 6 ve 7'yi seç.", sayac: '{n} taş seçtin, {k} taş daha.', hazir: 'Seri hazır: yere sürükle ya da yere dokun.', dokunur: true } } },
      { b: 'Seri yerde', p: 'Elinde tek taş kaldı: okey. Son taş yana atılmaz, ortaya vurulur.', ileri: 'Okeyi ortaya vur',
        surukle: { kaynak: '.k2', tasi: '.k2', hedef: '.hedef', ipucu: 'Okeyi basılı tut, ortaya sürükleyip bırak.', dokun: 'Dokunmak yetmez: okeyi basılı tut, ortaya sürükle.', titre: true } },
      { b: 'Okeyle bitiş', p: 'Son vurulan taş okey olduğu için bu okeyle bitiş: sen −100 alırsın, diğerleri ellerinde kalanın iki katını yazar.', ileri: 'Puanları gör' },
      {
        b: 'Puanlar',
        html: `<table class="puan">
          <tr><th scope="row">Sen</th><td>okeyle bitiş</td><td class="s">−100</td></tr>
          <tr><th scope="row">Ayşe</th><td>7 + 10 + 10 = 27, iki&nbsp;katı</td><td class="s">54</td></tr>
          <tr><th scope="row">Mehmet</th><td>elde okey: 25 × 2, +50&nbsp;okey&nbsp;cezası</td><td class="s">100</td></tr>
          <tr><th scope="row">Zeynep</th><td>3 + 4 = 7, iki&nbsp;katı</td><td class="s">14</td></tr>
        </table>`,
      },
    ],
  },

  // ---------------------------------------------------------------- el açma (Nasıl oynanır › Elin kuralını açmak)
  // 3. el kuralı 3'lü Küt + 3'lü Seri (contracts.ts). Açılışta yalnız kural iner, açtığın sırada işleme yok (game.ts:735-741,
  // 838); sonraki sırada kütte eksik renk işlenir (melds.ts addPosition).
  'el-acma': {
    dulYok: true,
    aria: 'El açma: elle oynatılan örnek el',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep'),
      { cls: 'yuvalar', css: 'left:4.5cqw;top:19.5%;width:76.5cqw;height:26.5%', show: [3] },
      { cls: 'slot slot-kut', css: 'left:4.5cqw;top:19.5%;width:40cqw;height:26.5%', html: "<i>3'lü küt</i>" },
      { cls: 'slot slot-seri', css: 'left:50.5cqw;top:19.5%;width:30.5cqw;height:26.5%', html: "<i>3'lü seri</i>" },
      deste(26, 49),
      { cls: 'atik', css: 'left:50cqw;top:49%', show: [3] },
      istaka,
    ],
    tiles: [
      { t: 'Y9', pos: [[6.5, 76], [6, 29], [6, 29], [6, 29], [6, 29]] },
      { t: 'M9', pos: [[15.7, 76], [15.2, 29], [15.2, 29], [15.2, 29], [15.2, 29]] },
      { t: 'S9', pos: [[24.9, 76], [24.4, 29], [24.4, 29], [24.4, 29], [24.4, 29]] },
      { t: 'K3', pos: [[35.5, 76], [35.5, 76], [52, 29], [52, 29], [52, 29]] },
      { t: 'K4', pos: [[44.7, 76], [44.7, 76], [61.2, 29], [61.2, 29], [61.2, 29]] },
      { t: 'K5', pos: [[53.9, 76], [53.9, 76], [70.4, 29], [70.4, 29], [70.4, 29]] },
      { t: 'K9', pos: [[66, 76], [66, 76], [66, 76], [66, 76], [33.6, 29]] },
      { t: 'M12', pos: [[83.5, 76], [83.5, 76], [83.5, 76], [50, 49, { o: 0.5 }], [50, 49, { o: 0.5 }]] },
      { t: 'S2', pos: [[26, 49, { o: 0 }], [26, 49, { o: 0 }], [26, 49, { o: 0 }], [83.5, 76], [83.5, 76]] },
    ],
    steps: [
      { b: 'Kuralı aç', p: "3. elin kuralı 3'lü küt + 3'lü seri. Taşını çektin, ikisi de elinde. Kuralı açmak için ikisini de tam bu boyda yere koyarsın.", ileri: 'Kütü koy',
        surukle: { kaynak: '.k0,.k1,.k2', tasi: '.k0,.k1,.k2', hedef: '.slot-kut', ipucu: "Üç 9'u birlikte \"3'lü küt\" yazan yere sürükle." } },
      { b: 'Küt yerinde', p: 'Şimdi seri: kırmızı 3, 4, 5. İkisi de yerini bulunca kural açılır.', ileri: 'Seriyi koy',
        surukle: { kaynak: '.k3,.k4,.k5', tasi: '.k3,.k4,.k5', hedef: '.slot-seri', ipucu: "Kırmızı 3, 4, 5'i \"3'lü seri\" yazan yere sürükle." } },
      { b: 'Kural açıldı', p: 'Açtığın sırada yalnız kural iner: başka per dizilmez, işleme yapılmaz, okey alınmaz. Sıranı bir taş atarak bitirirsin.', ileri: "Mavi 12'yi at",
        surukle: { kaynak: '.k7', tasi: '.k7', hedef: '.atik', ipucu: "Mavi 12'yi yana sürükle.",
          yanlis: { kaynak: '.k6', uyari: "Açtığın sırada işleme yapılmaz: kırmızı 9'u sonraki sıranda işlersin." } } },
      { b: 'Sonraki sıran', p: 'Sıra sana döndü, taşını çektin. Artık işleyebilirsin: kırmızı 9 kütündeki eksik renk.', ileri: "Kırmızı 9'u işle",
        surukle: { kaynak: '.k6', tasi: '.k6', hedef: '.slot-kut', ipucu: "Kırmızı 9'u kütüne sürükle." } },
      { b: "4'lü küt", p: 'Kütün 4 taş oldu. Kütte yalnız eksik renk işlenir; küt en çok 4 taş olur.' },
    ],
  },

  // ---------------------------------------------------------------- işleme ve okeyi alma (Nasıl oynanır › İşlemek)
  // Herkesin perine işlenir; aynı sırada aynı uca en fazla 2 taş (game.ts:20, 833-860). Okey, yerini tuttuğu taşla alınır;
  // 4'lü kütte eksik renkle; rakibin perinden alınca perin sahibine +50 (game.ts:804-820).
  'isleme-okey': {
    dulYok: true,
    aria: 'İşleme ve okeyi alma: elle oynatılan örnek el',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep'),
      { cls: 'per-ad', css: 'left:4.5cqw;top:19.5%', text: 'Senin serin' },
      { cls: 'per-ad', css: 'left:53.5cqw;top:19.5%', text: "Ayşe'nin kütü" },
      { cls: 'uc u1', css: 'left:32.1cqw;top:28%', show: [1] },
      { cls: 'uc u2', css: 'left:41.3cqw;top:28%', show: [2] },
      { cls: 'okey-yer', css: 'left:81.1cqw;top:28%', show: [3] },
      deste(58, 49),
      istaka,
      { cls: 'ceza', css: 'left:23cqw;top:47.5%', text: '+50 ceza', show: [4] },
    ],
    tiles: [
      ...['M4', 'M5', 'M6'].map((t, i) => ({ t, pos: Array(4).fill([4.5 + i * 9.2, 28]) })),
      { t: 'K7', pos: Array(4).fill([53.5, 28]) },
      { t: 'Y7', pos: Array(4).fill([62.7, 28]) },
      { t: 'M7', pos: Array(4).fill([71.9, 28]) },
      { t: 'O', pos: [[81.1, 28], [81.1, 28], [81.1, 28], el(3, 5)] },
      { t: 'M7', pos: [el(0, 5), [32.1, 28], [32.1, 28], [32.1, 28]] },
      { t: 'M8', pos: [el(1, 5), el(1, 5), [41.3, 28], [41.3, 28]] },
      { t: 'M9', pos: [el(2, 5), el(2, 5), el(2, 5), el(2, 5)] },
      { t: 'S7', pos: [el(3, 5), el(3, 5), el(3, 5), [81.1, 28]] },
      { t: 'K2', pos: [el(4, 5), el(4, 5), el(4, 5), el(4, 5)] },
    ],
    steps: [
      { b: 'Senin sıran', p: 'Kuralı önceki sıranda açtın, taşını da çektin. Artık yerdeki herkesin perlerine taş işleyebilirsin. Mavi 7 serinin ucuna uyuyor.', ileri: "Mavi 7'yi işle",
        surukle: { kaynak: '.k7', tasi: '.k7', hedef: '.u1', ipucu: "Mavi 7'yi serinin sağ ucuna sürükle." } },
      { b: 'Seri uzadı', p: 'Mavi 8 de aynı uca uyuyor.', ileri: "Mavi 8'i işle",
        surukle: { kaynak: '.k8', tasi: '.k8', hedef: '.u2', ipucu: "Mavi 8'i serinin ucuna sürükle." } },
      { b: 'Okeyi al', p: "Bu uca bu sırada 2 taş işledin; mavi 9 sonraki sıranı bekler. Ayşe'nin kütündeki okey siyah 7'nin yerinde ve siyah 7 sende.", ileri: 'Okeyi al',
        surukle: { kaynak: '.k10', tasi: '.k10', hedef: '.okey-yer', ipucu: "Siyah 7'yi okeyin üstüne sürükle.",
          yanlis: { kaynak: '.k9', uyari: "Bu uca bu sırada 2 taş işledin: mavi 9'u sonraki sıranda işlersin." } } },
      { b: 'Okey sende', p: "Siyah 7 okeyin yerine geçti, okey eline geldi. Okeyi alınan Ayşe'ye +50 ceza hemen yazılır. Kendi ya da ortağının perinden almak cezasızdır." },
    ],
  },

  // ---------------------------------------------------------------- istek (Nasıl oynanır › İstek)
  // Sıradaki almazsa taş, atandan ve sıradakinden sonra gelenlere sorulur; isteyen yan taş + ortadan 1 taş alır; ortada
  // 5 ya da daha az taş kalınca istek kapanır (game.ts:104-110, 585-604, 635-660). Mehmet atar, sıradaki Ayşe, sonra sen.
  istek: {
    dulYok: true,
    aria: 'İstek: elle oynatılan örnek',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep', 3),
      deste(45.5, 42),
      sayi(52.5, 38.5, 22, [2]), sayi(52.5, 38.5, 5, [3]),
      soru('istek', [1], 'Y8', "Mehmet'in taşı", 'İste', "Pas: taş Zeynep'e geçer."),
      { cls: 'kilit', css: 'left:50%;top:21%;transform:translateX(-50%)', text: 'İstek kapalı', show: [3] },
      istaka,
    ],
    tiles: [
      { t: 'Y8', pos: [[12, 18, { o: 0 }], [elx(2, 7), 76], [elx(2, 7), 76]] },
      { t: 'Y6', pos: [[elx(0, 5), 76], [elx(0, 7), 76], [elx(0, 7), 76]] },
      { t: 'Y7', pos: [[elx(1, 5), 76], [elx(1, 7), 76], [elx(1, 7), 76]] },
      { t: 'K11', pos: [[elx(2, 5), 76], [elx(3, 7), 76], [elx(3, 7), 76]] },
      { t: 'M3', pos: [[elx(3, 5), 76], [elx(4, 7), 76], [elx(4, 7), 76]] },
      { t: 'S10', pos: [[elx(4, 5), 76], [elx(5, 7), 76], [elx(5, 7), 76]] },
      { t: 'M10', pos: [[45.5, 42, { o: 0 }], [elx(6, 7), 76], [elx(6, 7), 76]] },
    ],
    steps: [
      { b: 'Mehmet sarı 8 attı', p: 'Sıradaki Ayşe yan taşı almadı, ortadan çekecek. Ayşe çekmeden önce taş öbür oyunculara sorulur: önce sana. Sarı 6 ve 7 sende.', ileri: 'İste' },
      { b: 'İstedin', p: "Sarı 8'i ortadaki üst taşla birlikte aldın, eline 2 taş girdi. Sıra Ayşe'de kaldı: istek bitince o ortadan çeker. İstek sayısında sınır yoktur.", ileri: 'Son 5 taş' },
      { b: 'İstek kapandı', p: 'Ortada 5 ya da daha az taş kalınca istek kapanır: sıradaki yan taşı alır ya da ortadan çeker, başkasına sorulmaz.' },
    ],
  },

  // ---------------------------------------------------------------- çifti bende (Eller › Çift Eli)
  // Çift Eli'nde atılan taşın eşi sıradakinden başkasındaysa önce ona sorulur; alırsa yan taş + ortadan 1 taş, sıra
  // sıradakinde kalır; Pas derse sıradaki normal oynar (game.ts:665-704, 934-940). Zeynep atar, sıradaki Mehmet.
  'cifti-bende': {
    dulYok: true,
    aria: 'Çifti bende: elle oynatılan örnek',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep', 3),
      deste(45.5, 42),
      soru('cifti-bende', [1], 'M4', 'Çifti sende!', 'Çifti bende', 'Pas: taşı Mehmet alabilir.'),
      { cls: 'cift-isik', css: `left:${elx(4, 9) - 0.6}cqw;top:74.5%;width:19.4cqw`, show: [2] },
      istaka,
    ],
    tiles: [
      { t: 'M4', pos: [[12, 18, { o: 0 }], [elx(5, 9), 76], [elx(5, 9), 76]] },
      ...['K1', 'K1', 'Y9', 'Y9', 'M4'].map((t, i) => ({ t, pos: [[elx(i, 7), 76], [elx(i, 9), 76], [elx(i, 9), 76]] })),
      { t: 'S12', pos: [[elx(5, 7), 76], [elx(6, 9), 76], [elx(6, 9), 76]] },
      { t: 'K6', pos: [[elx(6, 7), 76], [elx(7, 9), 76], [elx(7, 9), 76]] },
      { t: 'Y3', pos: [[45.5, 42, { o: 0 }], [elx(8, 9), 76], [elx(8, 9), 76]] },
    ],
    steps: [
      { b: 'Zeynep mavi 4 attı', p: "Çift Eli'ndesin. Sıradaki Mehmet, ama mavi 4'ün eşi sende: soru Mehmet'ten önce sana gelir.", ileri: 'Çifti bende' },
      { b: 'Çifti bende!', p: "Mavi 4'ü ve ortadan 1 taşı aldın; mavi 4 çiftin tamam. Sıra Mehmet'te kaldı.", ileri: 'Pas deseydin?' },
      { b: 'Pas deseydin', p: "Mehmet normal oynardı: mavi 4'ü o alabilirdi. Ortada 5 ya da daha az taş kalınca bu soru da kapanır." },
    ],
  },

  // ---------------------------------------------------------------- işlek cezası (Nasıl oynanır › İşlek taş cezası)
  // Yerdeki bir pere işlenebilen taşı yana atan: taş eline döner, ortadan 1 taş çeker, +50 hemen yazılır (N6), sıra
  // geçer; son taş ortaya vurulur, ceza yok (game.ts:894-916, 411-418, 472-476).
  islek: {
    dulYok: true,
    aria: 'İşlek taş cezası: elle oynatılan örnek',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep'),
      { cls: 'per-ad', css: 'left:4.5cqw;top:19.5%', text: "Zeynep'in serisi" },
      ...sabitTaslar(['S3', 'S4', 'S5'], 4.5, 28, 9.2),
      { cls: 'puanim', css: 'right:3cqw;top:19.5%', html: 'Puanın <b>0</b>', show: [1, 3, 4] },
      { cls: 'puanim ceza-var', css: 'right:3cqw;top:19.5%', html: 'Puanın <b>50</b>', show: [2] },
      deste(36, 45),
      { cls: 'atik', css: 'left:56cqw;top:46%', show: [1, 3] },
      istaka,
      { cls: 'ceza', css: 'left:50%;top:62.3%;transform:translateX(-50%)', text: '+50 ceza', show: [2] },
    ],
    tiles: [
      { t: 'S6', pos: [el(0, 4), el(0, 5), el(0, 4), el(0, 4)] },
      { t: 'Y11', pos: [el(1, 4), el(1, 5), el(1, 4), [56, 46]] },
      { t: 'K1', pos: [el(2, 4), el(2, 5), el(2, 4), el(2, 4)] },
      { t: 'M13', pos: [el(3, 4), el(3, 5), el(3, 4), el(3, 4)] },
      { t: 'K8', pos: [[36, 45, { o: 0 }], el(4, 5), [36, 45, { o: 0 }], [36, 45, { o: 0 }]] },
    ],
    steps: [
      { b: 'Taş atacaksın', p: "Yerde Zeynep'in siyah 3-4-5 serisi var. Sıranı bir taş atarak bitireceksin. Siyah 6'yı at ve ne olduğunu gör.", ileri: "Siyah 6'yı at",
        surukle: { kaynak: '.k0', tasi: '.k0', hedef: '.atik', ipucu: "Siyah 6'yı yana sürükle." } },
      { b: 'İşlek taş!', p: "Siyah 6 Zeynep'in serisine işlenebilir, yani işlek. Taş eline döndü, ortadan 1 taş çektin, +50 ceza hemen puanına yazıldı ve sıra Zeynep'e geçti.", ileri: 'Doğrusunu dene' },
      { b: 'Aynı sıra, doğru taş', p: 'İşlek taşı elinde tut; kuralı açtıysan işle. Yerdeki perlere uymayan bir taş at: sarı 11.', ileri: "Sarı 11'i at",
        surukle: { kaynak: '.k1', tasi: '.k1', hedef: '.atik', ipucu: "Sarı 11'i yana sürükle." } },
      { b: 'Ceza yok', p: "Sarı 11 işlek değil: taş yere düştü, sıra Zeynep'e geçti. Son taşın işlek olsa da ortaya vurulur ve ceza yazılmaz." },
    ],
  },
};

/** Sahnenin HTML'i ve durum CSS'i. */
export function renderSahne(id, { baslik } = {}) {
  const s = SAHNELER[id];
  // sahnelerde (dulYok) paragrafın ve ipucunun son satırı tek kelime kalmasın (son iki kelime bölünmez)
  const dul = (t) => (s.dulYok && typeof t === 'string' ? t.replace(/ (\S+)$/, '\u00a0$1') : t);
  if (s.dulYok) for (const st of s.steps) {
    st.p = dul(st.p);
    const u = st.surukle;
    if (u) {
      u.ipucu = dul(u.ipucu); u.dokun = dul(u.dokun);
      if (u.yanlis) u.yanlis.uyari = dul(u.yanlis.uyari);
      if (u.sec) for (const k of ['uyari', 'sayac', 'hazir']) u.sec[k] = dul(u.sec[k]);
    }
  }
  if (!s) throw new Error(`sahne yok: ${id}`);
  const n = s.steps.length;
  const r = (i) => `${id}-${i}`;
  const radios = s.steps.map((st, i) => `<input type="radio" name="${id}" id="${r(i + 1)}" class="adim-r a${i + 1}"${i === 0 ? ' checked' : ''} aria-label="${i + 1}. adım: ${st.b}">`).join('\n    ');
  const decor = s.decor
    .map((d, i) => {
      const cls = `${d.cls}${d.show ? ` g g${i}` : ''}`;
      const style = d.css ? ` style="${d.css}"` : '';
      if (d.img) return tileImg(d.img, `tas ${cls}`, d.css);
      return `<span class="${cls}"${style}${d.text ? '' : ' aria-hidden="true"'}>${d.html ?? d.text ?? ''}</span>`;
    })
    .join('\n      ');
  const tiles = s.tiles.map((t, i) => tileImg(t.t, `tas oyn k${i}`)).join('');
  const noktalar = s.steps.map((st, i) => `<label class="nokta d${i + 1}" for="${r(i + 1)}" title="${st.b}">${i + 1}</label>`).join('');
  const dugmeler = s.steps
    .map((st, i) => {
      const k = i + 1;
      const geri = k > 1 ? `<label class="dug geri" for="${r(k - 1)}">Geri</label>` : '';
      const ileri = k < n ? `<label class="dug ileri" for="${r(k + 1)}">${st.ileri}</label>` : `<label class="dug ileri" for="${r(1)}">Baştan oynat</label><a class="play" href="${GAME}">Kendin oyna</a>`;
      return `<div class="dugmeler b${k}">${geri}${ileri}</div>`;
    })
    .join('');
  const yazilar = s.steps.map((st, i) => `<div class="yazi y${i + 1}"><b>${st.b}</b>${st.html ?? `<p>${st.p}</p>`}${st.surukle ? `<p class="el-ipucu" aria-live="polite">${st.surukle.ipucu}</p>` : ''}${i > 0 ? `<label class="onceki" for="${r(i)}">‹ Önceki adım</label>` : ''}</div>`).join('\n      ');
  const surukle = s.steps.some((st) => st.surukle) ? JSON.stringify(s.steps.map((st) => st.surukle ?? null)).replace(/"/g, '&quot;') : '';
  const html = `<section class="sahne s-${id}" aria-label="${s.aria}"${surukle ? ` data-surukle="${surukle}"` : ''}>
    ${baslik ? `<h2 class="sahne-baslik">${baslik}</h2>` : ''}
    ${radios}
    <div class="masa">
      ${decor}
      ${tiles}
    </div>
    <div class="kontrol">
      <div class="kontrol-ust"><div class="noktalar">${noktalar}</div>${dugmeler}</div>
      ${yazilar}
    </div>
  </section>`;

  // durum CSS'i
  const S = `.s-${id}`;
  const css = [];
  for (let k = 1; k <= n; k++) {
    const on = `${S} .a${k}:checked ~`;
    s.tiles.forEach((t, i) => {
      const [x, y, fx = {}] = t.pos[k - 1];
      const tr = fx.s || fx.r ? `;transform:scale(${fx.s ?? 1}) rotate(${fx.r ?? 0}deg)` : '';
      css.push(`${on} .masa .k${i}{--x:${x};--y:${y}%${fx.o !== undefined ? `;opacity:${fx.o}` : ''}${tr}}`);
      // ıstakada dokunulan tek taş: dar masada aralar 44 px'ten küçülmez
      if (fx.el) css.push(`${on} .masa .k${i}{left:calc(${fx.el[2]}cqw + ${fx.el[0] - (fx.el[1] - 1) / 2} * max(9.6cqw, 44px) - 4.5cqw)}`);
    });
    s.decor.forEach((d, i) => {
      if (d.show?.includes(k)) css.push(`${on} .masa .g${i}{opacity:1;--on:1;visibility:visible}`);
    });
    css.push(`${on} .kontrol .y${k},${on} .kontrol .b${k}{display:flex}`);
    css.push(`${on} .kontrol .d${k}{background:var(--gold);color:#3a2a00;border-color:var(--gold)}`);
    css.push(`${S} .a${k}:focus-visible ~ .kontrol .d${k}{outline:3px solid var(--gold);outline-offset:2px}`);
  }
  if (s.aralik) {
    const { adim, taslar, merkez } = s.aralik;
    const orta = (taslar.length - 1) / 2;
    taslar.forEach((t, i) => css.push(`${S} .a${adim}:checked ~ .masa .k${t}{left:calc(${merkez}cqw + ${i - orta} * max(9.6cqw, 44px) - 4.5cqw)}`));
  }
  const ikincil = s.steps.map((st, i) => (st.surukle ? `${S}.js-hazir .b${i + 1} .dug.ileri` : '')).filter(Boolean);
  if (ikincil.length) css.push(`${ikincil.join(',')}{background:transparent;color:var(--cream);border:2px solid var(--gold);box-shadow:none;padding:9px 14px}`);
  if (s.kutla) {
    const on = `${S} .a${s.kutla}:checked ~`;
    css.push(
      `${on} .masa{animation:sars .36s .5s both}`,
      `${on} .masa .k${s.tiles.findIndex((t) => t.t === 'O')}{animation:vur .56s .42s both}`,
      `${on} .masa .isinlar{animation:isin 3.6s ease-out .45s both}`,
      `${on} .masa .parilti{animation:parla .7s .5s both}`,
      `${on} .masa .kivilcim i{animation:kivil .9s cubic-bezier(.2,.7,.3,1) .5s both}`,
      `${on} .masa .damga{animation:damga .34s cubic-bezier(.5,0,.8,.6) 1s both}`,
    );
  }
  return { html, css: css.join('\n'), js: !!surukle };
}

// ---------------------------------------------------------------- 15 el şeridi (Eller sayfası)
// Örnek taşlar her elin açılış kuralına uyar (contracts.ts:25-40); sıra tam oyun sırası (FULL_ORDER).
const ELLER = [
  ["3'lü Küt", '3 taş', 'K8 M8 S8'],
  ["3'lü Seri", '3 taş', 'M4 M5 M6'],
  ["3'lü Küt + 3'lü Seri", '6 taş', 'Y9 M9 S9|K3 K4 K5'],
  ["4'lü Küt", '4 taş', 'K9 Y9 M9 S9'],
  ["4'lü Seri", '4 taş', 'Y8 Y9 Y10 Y11'],
  ["4'lü Küt + 3'lü Seri", '7 taş', 'K7 Y7 M7 S7|M2 M3 M4'],
  ["4'lü Seri + 3'lü Küt", '7 taş', 'S5 S6 S7 S8|K12 Y12 M12'],
  ["4'lü Küt + 4'lü Seri", '8 taş', 'K11 Y11 M11 S11|Y3 Y4 Y5 Y6'],
  ["İki 4'lü Küt", '8 taş', 'K6 Y6 M6 S6|K10 Y10 M10 S10'],
  ["İki 4'lü Seri", '8 taş', 'K1 K2 K3 K4|M10 M11 M12 M13'],
  ["5'li Seri", '5 taş', 'K3 K4 K5 K6 K7'],
  ["5'li Seri + 3'lü Küt", '8 taş', 'Y9 Y10 Y11 Y12 Y13|K2 M2 S2'],
  ["5'li Seri + 4'lü Küt", '9 taş', 'M5 M6 M7 M8 M9|K13 Y13 M13 S13'],
  ['Çift Eli', '5 çift', 'K4 K4|Y9 Y9|M12 M12|S1 S1|Y6 O', 'Okey bir taşın yerine geçer: sarı 6 ile okey de bir çifttir.'],
  ['Elden Bitme', 'hiç açmadan, tek sırada', 'Y1 Y2 Y3|K9 M9 S9|S10 S11 S12 S13', 'Tek sırada elinin biri hariç hepsini dizer, kalan taşı ortaya vurursun. Örnekte dizilişin bir kısmı var.'],
];

export function renderSerit() {
  const id = 'el';
  const radios = ELLER.map((e, i) => `<input type="radio" name="${id}" id="${id}-${i + 1}" class="adim-r e${i + 1}"${i === 0 ? ' checked' : ''} aria-label="${i + 1}. el: ${e[0]}">`).join('\n    ');
  const grup = (ts) => `<span class="grup">${ts.split(' ').map((t) => tileImg(t)).join('')}</span>`;
  const kartlar = ELLER.map(
    ([ad, ac, ts, not], i) => `<div class="el-kart k${i + 1}">
        <div class="el-ust"><span class="el-no">${i + 1}. el</span><b>${ad}</b><span class="el-ac">Açmak için ${ac}</span></div>
        <div class="el-taslar">${ts.split('|').map(grup).join('')}</div>${not ? `\n        <p class="el-not">${not}</p>` : ''}
      </div>`,
  ).join('\n      ');
  const serit = ELLER.map(([ad], i) => `<label for="${id}-${i + 1}" class="elc c${i + 1}${i > 12 ? ' ozel' : ''}"><span>${i + 1}</span>${ad}</label>`).join('');
  const html = `<section class="el-serit" aria-label="15 el: bir el seç, açılış örneğini gör">
    ${radios}
    <div class="serit">${serit}</div>
    <div class="el-alan">
      ${kartlar}
    </div>
  </section>`;
  const S = '.el-serit';
  const css = ELLER.map((_, i) => {
    const k = i + 1;
    return `${S} .e${k}:checked ~ .el-alan .k${k}{display:block}\n${S} .e${k}:checked ~ .serit .c${k}{background:var(--gold);border-color:#c99a1c;color:#3a2600}\n${S} .e${k}:focus-visible ~ .serit .c${k}{outline:3px solid #0f3438;outline-offset:2px}`;
  }).join('\n');
  return { html, css };
}

// ---------------------------------------------------------------- dizilen ıstaka (Nasıl oynanır sayfası)
// 14 taş önce karışık durur, sayfa açılınca iki katlı ıstakada küt ve serilere dizilir. "Yeniden diz" tekrar oynatır.
const IST = [
  // [taş, başlangıç kat, başlangıç yuva, son kat, son x (cqw)]
  ['K7', 1, 3, 0, 6], ['Y7', 0, 5, 0, 17.5], ['M7', 1, 0, 0, 29], ['S7', 0, 1, 0, 40.5],
  ['Y4', 1, 6, 0, 57], ['Y5', 0, 3, 0, 68.5], ['Y6', 1, 4, 0, 80],
  ['M10', 0, 2, 1, 6], ['M11', 0, 0, 1, 17.5], ['M12', 1, 2, 1, 29], ['M13', 0, 6, 1, 40.5],
  ['O', 1, 1, 1, 57], ['K2', 0, 4, 1, 71], ['S9', 1, 5, 1, 83.5],
];

export function renderIstaka() {
  const tiles = IST.map(([t, fk, fy, tk, tx], i) => tileImg(t, 'tas', `--fx:${3 + fy * 13.6};--fk:${fk};--tx:${tx};--tk:${tk};--d:${i * 70}ms`)).join('');
  const html = `<figure class="istaka-kutu">
    <input type="checkbox" id="yeniden-diz" class="yeniden-r" aria-label="Istakayı yeniden diz">
    <div class="raf" role="img" aria-label="Istakada 14 taş: üst katta 4'lü küt ve 3'lü seri, alt katta 4'lü seri, okey ve iki tek taş">
      <div class="kat k0"></div><div class="kat k1"></div>
      ${tiles}
    </div>
    <figcaption class="raf-not">Elindeki taşları ıstakanda küt ve seri olarak dizersin. Bu 14 taşlık elde üst katta 4'lü küt ve 3'lü seri, alt katta 4'lü seri, okey ve iki tek taş var. <label for="yeniden-diz" class="yeniden">Yeniden diz</label></figcaption>
  </figure>`;
  return { html, css: '' };
}

// ---------------------------------------------------------------- 15 kuralın örneği (Nasıl oynanır sayfası)
// Her kural için yere açılmış örnek taşlar; sıra tam oyun sırası (FULL_ORDER). Örnekler kural motorundan geçti (README).
// Tür: k küt, s seri, c çift. Rengi yalnız renkle anlatmamak için her örneğin altında taşların adı yazılır.
export const KURALLAR = [
  ["3'lü Küt", 'k:K7 Y7 M7'],
  ["3'lü Seri", 's:M4 M5 M6'],
  ["3'lü Küt + 3'lü Seri", 'k:K9 Y9 S9|s:Y2 Y3 Y4'],
  ["4'lü Küt", 'k:K9 Y9 M9 S9'],
  ["4'lü Seri", 's:Y8 Y9 Y10 Y11'],
  ["4'lü Küt + 3'lü Seri", 'k:K5 Y5 M5 S5|s:K10 K11 K12'],
  ["4'lü Seri + 3'lü Küt", 's:S1 S2 S3 S4|k:K12 Y12 M12'],
  ["4'lü Küt + 4'lü Seri", 'k:K3 Y3 M3 S3|s:M9 M10 M11 M12'],
  ["İki 4'lü Küt", 'k:K6 Y6 M6 S6|k:K11 Y11 M11 S11'],
  ["İki 4'lü Seri", 's:K2 K3 K4 K5|s:S9 S10 S11 S12'],
  ["5'li Seri", 's:K3 K4 K5 K6 K7'],
  ["5'li Seri + 3'lü Küt", 's:M1 M2 M3 M4 M5|k:Y8 K8 S8'],
  ["5'li Seri + 4'lü Küt", 's:Y6 Y7 Y8 Y9 Y10|k:K13 Y13 M13 S13'],
  ['Çift Eli', 'c:K3 K3|c:Y8 Y8|c:M11 M11|c:S1 S1|c:K13 K13'],
  ['Elden Bitme', 's:K1 K2 K3 K4|k:M7 Y7 S7|s:S10 S11 S12 S13|k:K5 Y5 M5', 'Tek sırada 14 taşı dizersin, kalan son taşı ortaya&nbsp;vurursun.'],
];
const TUR = { k: 'Küt', s: 'Seri', c: 'Çift' };
/** "K7 Y7 M7" → "kırmızı, sarı, mavi 7" · "M4 M5 M6" → "mavi 4-5-6" · çift → "kırmızı 3" */
const perAdi = (tur, ts) => (tur === 's' ? `${AD[ts[0][0]]} ${ts.map((t) => t.slice(1)).join('-')}` : tur === 'k' ? `${ts.map((t) => AD[t[0]]).join(', ')} ${ts[0].slice(1)}` : alt(ts[0]));

/** Kural seç, örneği gör: Eller sayfasındaki şeridin düzeni, 15 kuralın örnek listesiyle ve taşların adıyla. Açılışta 1. el seçili.
    Radyo düğmeleri: ok tuşlarıyla ve ekran okuyucuyla seçilir; aria-live alanı yeni örneği okutur. */
export function renderKuralSeridi() {
  const id = 'kural', S = '.kural-serit';
  const TAS = (perler) => perler.split('|').reduce((n, p) => n + p.slice(2).split(' ').length, 0);
  const ac = (perler, i) => (i === 13 ? 'Açmak için 5 çift' : i === 14 ? 'Hiç açmadan, 14 taş tek&nbsp;sırada' : `Açmak için ${TAS(perler)} taş`);
  const bagli = (ad) => ad.replace(/'(lü|li) /g, "'$1&nbsp;"); // "3'lü Küt" satır sonunda bölünmesin
  const radios = KURALLAR.map(([ad], i) => `<input type="radio" name="${id}" id="${id}-${i + 1}" class="adim-r e${i + 1}"${i === 0 ? ' checked' : ''} aria-label="${i + 1}. el: ${ad}">`).join('\n    ');
  const kart = KURALLAR.map(([ad, perler, not], i) => {
    const P = perler.split('|').map((p) => ({ tur: p[0], ts: p.slice(2).split(' ') }));
    const yazi = P[0].tur === 'c' ? `Çiftler: ${P.map(({ tur, ts }) => perAdi(tur, ts).replace(' ', '&nbsp;')).join(', ').replace(/, (?=[^,]*$)/, ',&nbsp;')}` : P.map(({ tur, ts }) => `<span>${TUR[tur]}: ${perAdi(tur, ts)}</span>`).join(' ');
    return `<div class="el-kart k${i + 1}">
        <div class="el-ust"><span class="el-no">${i + 1}. el</span><b>${bagli(ad)}</b><span class="el-ac">${ac(perler, i)}</span></div>
        <div class="el-taslar">${P.map(({ tur, ts }) => `<span class="grup" role="img" aria-label="${TUR[tur]}: ${ts.map(alt).join(', ')}">${ts.map((t) => tileImg(t).replace(/alt="[^"]*"/, 'alt=""')).join('')}</span>`).join('')}</div>
        <p class="el-not kural-yazi" aria-hidden="true">${yazi}</p>${not ? `\n        <p class="el-not">${not}</p>` : ''}
      </div>`;
  }).join('\n      ');
  const serit = KURALLAR.map(([ad], i) => `<label for="${id}-${i + 1}" class="elc c${i + 1}${i > 12 ? ' ozel' : ''}"><span>${i + 1}</span>${bagli(ad)}</label>`).join('');
  const css = KURALLAR.map((_, i) => {
    const k = i + 1;
    return `${S} .e${k}:checked ~ .el-alan .k${k}{display:block}\n${S} .e${k}:checked ~ .serit .c${k}{background:var(--gold);border-color:#c99a1c;color:#3a2600}\n${S} .e${k}:focus-visible ~ .serit .c${k}{outline:3px solid #0f3438;outline-offset:2px}`;
  }).join('\n');
  return { html: `<section class="el-serit kural-serit" aria-label="15 kural: birini seç, açılış örneğini gör">
    ${radios}
    <div class="serit">${serit}</div>
    <div class="el-alan" aria-live="polite">
      ${kart}
    </div>
  </section>`, css };
}

/** Parçadaki <!--tür:kimlik--> işaretini çözer. */
export function renderParca(tur, id) {
  if (tur === 'sahne') return renderSahne(id);
  if (tur === 'serit' && id === 'eller') return renderSerit();
  if (tur === 'istaka' && id === 'dizilir') return renderIstaka();
  if (tur === 'ornek' && id === 'kurallar') return renderKuralSeridi();
  throw new Error(`bilinmeyen parça: ${tur}:${id}`);
}
