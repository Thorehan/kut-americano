// Küt: Kural Okey içerik sitesi — elle oynatılan sahneler (§78 ek). Betik yok: adımlar radyo düğmeleriyle değişir
// (dokunma, fare, klavyede ok tuşları). build.mjs, parçadaki <!--sahne:KİMLİK--> yerine sahneyi ve o sahnenin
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
const rakipler = (ust, sol, sag) => [
  { cls: 'rakip', css: 'top:3%;left:50%;transform:translateX(-50%)', text: ust },
  { cls: 'rakip', css: 'top:47%;left:2cqw', text: sol },
  { cls: 'rakip', css: 'top:47%;right:2cqw', text: sag },
];
const sabitTaslar = (list, x0, y, step = 9.6) => list.map((t, i) => ({ cls: 'sabit', css: `left:${x0 + i * step}cqw;top:${y}%`, img: t }));
const istaka = { cls: 'istaka' };

export const SAHNELER = {
  // ---------------------------------------------------------------- okeyle bitiş (ana sayfa)
  'okey-bitis': {
    aria: 'Okeyle bitiş: elle oynatılan örnek el',
    decor: [
      ...rakipler('Mehmet', 'Ayşe', 'Zeynep'),
      { cls: 'etiket', css: 'left:12cqw;top:12.5%', text: 'Yerdeki perin' },
      ...sabitTaslar(['K9', 'Y9', 'M9', 'S9'], 12, 20),
      deste(38, 44),
      { cls: 'halka', css: 'left:38cqw;top:44%', show: [1] },
      { cls: 'ipucu', css: 'left:42.5cqw;top:62%', text: 'Ortadan çek', show: [1] },
      { cls: 'hedef', css: 'left:53cqw;top:37%', show: [3] },
      { cls: 'hedef isik', css: 'left:53cqw;top:37%', show: [4, 5] },
      istaka,
      { cls: 'rozet', css: 'left:50%;top:61%', text: 'Okeyle bitiş · ×2', show: [4, 5] },
    ],
    // taş: her adımda [x, y] ya da [x, y, { o: saydamlık, s: büyütme, r: döndürme }]
    tiles: [
      { t: 'Y5', pos: [[32, 76], [32, 76], [55.5, 20], [55.5, 20], [55.5, 20]] },
      { t: 'Y6', pos: [[41.6, 76], [41.6, 76], [65.1, 20], [65.1, 20], [65.1, 20]] },
      { t: 'O', pos: [[51.2, 76], [51.2, 76], [45.5, 76], [56, 40, { s: 1.12, r: -6 }], [56, 40, { s: 1.12, r: -6 }]] },
      { t: 'Y7', pos: [[38.6, 44, { o: 0 }], [60.8, 76], [74.7, 20], [74.7, 20], [74.7, 20]] },
    ],
    steps: [
      { b: 'Senin sıran', p: "Kuralı önceki sıranda açtın: 4'lü küt yerde. Elinde sarı 5, sarı 6 ve okey var. Ortadan bir taş çek.", ileri: 'Ortadan çek' },
      { b: 'Sarı 7 geldi', p: 'Sarı 5, 6 ve 7 artık bir seri. Kuralı açmış olduğun için yere dizebilirsin.', ileri: 'Seriyi diz' },
      { b: 'Seri yerde', p: 'Elinde tek taş kaldı: okey. Son taş yana atılmaz, ortaya vurulur.', ileri: 'Okeyi ortaya vur' },
      { b: 'Okeyle bitiş', p: 'Son vurulan taş okey olduğu için bu okeyle bitiş: sen −100 alırsın, diğerleri elinde kalanı iki katı yazar.', ileri: 'Puanları gör' },
      {
        b: 'Puanlar',
        html: `<table class="puan">
          <tr><th scope="row">Sen</th><td>okeyle bitiş</td><td class="s">−100</td></tr>
          <tr><th scope="row">Ayşe</th><td>7 + 10 + 10 = 27, iki katı</td><td class="s">54</td></tr>
          <tr><th scope="row">Mehmet</th><td>elde okey: 25 × 2, +50 okey cezası</td><td class="s">100</td></tr>
          <tr><th scope="row">Zeynep</th><td>3 + 4 = 7, iki katı</td><td class="s">14</td></tr>
        </table>`,
      },
    ],
  },
};

/** Sahnenin HTML'i ve durum CSS'i. */
export function renderSahne(id, { baslik } = {}) {
  const s = SAHNELER[id];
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
  const yazilar = s.steps.map((st, i) => `<div class="yazi y${i + 1}"><b>${st.b}</b>${st.html ?? `<p>${st.p}</p>`}</div>`).join('\n      ');
  const html = `<section class="sahne s-${id}" aria-label="${s.aria}">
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
    });
    s.decor.forEach((d, i) => {
      if (d.show?.includes(k)) css.push(`${on} .masa .g${i}{opacity:1;--on:1}`);
    });
    css.push(`${on} .kontrol .y${k},${on} .kontrol .b${k}{display:flex}`);
    css.push(`${on} .kontrol .d${k}{background:var(--gold);color:#3a2a00;border-color:var(--gold)}`);
    css.push(`${S} .a${k}:focus-visible ~ .kontrol .d${k}{outline:3px solid #fff;outline-offset:2px}`);
  }
  return { html, css: css.join('\n') };
}
