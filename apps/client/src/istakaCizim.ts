/**
 * Yeni ıstakalar (KP ile alınan sekiz ıstaka): gövdesi, süsü ve rafları kendi çizimidir. drawRackBoard (textures.ts)
 * bu kimliklerde buraya geçer; her boyda (kendi masan, koltuk şeridi, oyuncu kartı, mağaza) aynı çizim kullanılır.
 */

type Ctx = CanvasRenderingContext2D;
type Dolgu = string | CanvasGradient;
type Duraklar = [number, string][];

const ALTIN: Duraklar = [[0, '#fff0b4'], [0.35, '#e8bf57'], [0.6, '#b98524'], [1, '#f0cf74']];
const GUMUS: Duraklar = [[0, '#ffffff'], [0.35, '#c9d2dc'], [0.62, '#8592a0'], [1, '#e3e9ef']];
const PIRINC: Duraklar = [[0, '#ffe9ad'], [0.4, '#cf9f45'], [0.65, '#8f6420'], [1, '#e0b862']];
const TAM = Math.PI * 2;

/** Çizim araçları: k = boy katsayısı (kendi masanda 1), alt/ah = en alttaki rafın altında kalan taban şeridi. */
function araclar(ctx: Ctx, w: number, h: number, k: number, shelves: number[], rnd: () => number) {
  const lin = (x0: number, y0: number, x1: number, y1: number, s: Duraklar) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [q, c] of s) g.addColorStop(q, c);
    return g;
  };
  /** (x, y) merkezli, r yarıçaplı yuvarlak geçiş. */
  const rad = (x: number, y: number, r: number, s: Duraklar) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [q, c] of s) g.addColorStop(q, c);
    return g;
  };
  const kutu = (f: Dolgu) => {
    ctx.fillStyle = f;
    ctx.fillRect(0, 0, w, h);
  };
  const daire = (x: number, y: number, r: number, f: Dolgu) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAM);
    ctx.fillStyle = f;
    ctx.fill();
  };
  /** Boydan boya dalgalı çizgi. */
  const egri = (y: number, a: number, f: number, p: number, renk: string, lw: number) => {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8 * k) {
      const yy = y + Math.sin(x * f + p) * a + Math.sin(x * f * 2.3 + p * 1.7) * a * 0.4;
      if (x) ctx.lineTo(x, yy);
      else ctx.moveTo(x, yy);
    }
    ctx.strokeStyle = renk;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  /** Boydan boya metal şerit. */
  const serit = (y: number, b: number, m: Duraklar) => {
    ctx.fillStyle = lin(0, y, 0, y + b, m);
    ctx.fillRect(0, y, w, b);
  };
  /** İki uçtaki metal kapak, ikişer perçinle. */
  const uclar = (e: number, m: Duraklar, koyu: string) => {
    for (const x of [0, w - e]) {
      ctx.fillStyle = lin(x, 0, x + e, 0, m);
      ctx.fillRect(x, 0, e, h);
      ctx.fillStyle = koyu;
      ctx.fillRect(x ? x : x + e - 1.2 * k, 0, 1.2 * k, h);
      for (const y of [h * 0.16, h * 0.84]) {
        const cx = x + e / 2;
        daire(cx, y + 0.8 * k, 3.1 * k, 'rgba(0,0,0,0.45)');
        daire(cx, y, 2.8 * k, rad(cx - k, y - k, 3 * k, [[0, '#fff'], [1, m[2][1]]]));
      }
    }
  };
  /** Metal yuvada parlak taş. */
  const mucevher = (x: number, y: number, r: number, acik: string, koyu: string, m: Duraklar) => {
    daire(x, y + 0.8 * k, r * 1.42, 'rgba(0,0,0,0.4)');
    daire(x, y, r * 1.35, lin(x, y - r, x, y + r, m));
    daire(x, y, r, rad(x - r * 0.35, y - r * 0.4, r * 1.3, [[0, acik], [1, koyu]]));
    daire(x - r * 0.35, y - r * 0.38, r * 0.26, 'rgba(255,255,255,0.85)');
  };
  const alt = Math.min((shelves.length ? Math.max(...shelves) : h) + 1, h - Math.max(5, 10 * k));
  return { ctx, w, h, k, rnd, lin, rad, kutu, daire, egri, serit, uclar, mucevher, alt, ah: h - alt, bant: Math.max(3, 10 * k) };
}
type Arac = ReturnType<typeof araclar>;

interface Istaka {
  ciz(a: Arac): void;
  /** Raf oyuğu (üst, alt), rafın üst kenarındaki parlak çizgi, tahtanın dış kenarı. */
  raf: [string, string];
  dudak: string;
  kenar: Duraklar;
  /** Üstünden ara sıra ışık şeridi geçer (en pahalı dördü). */
  isik?: true;
}

/** Zeytin kökü: ur damarları, budaklar, iki ince pirinç kakma. */
function zeytin({ ctx, w, h, k, rnd, lin, kutu, daire, egri, serit }: Arac) {
  kutu(lin(0, 0, 0, h, [[0, '#c79a4c'], [0.5, '#a87632'], [1, '#76491d']]));
  for (let i = 0; i < 26 * Math.max(0.5, w / 924); i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const R = (12 + rnd() * 34) * k;
    for (let j = 8; j > 0; j--) {
      ctx.beginPath();
      for (let a = 0; a <= 24; a++) {
        const t = (a / 24) * TAM;
        const q = ((R * j) / 8) * (1 + 0.18 * Math.sin(t * 3 + i) + 0.1 * Math.sin(t * 5 + j));
        const px = x + Math.cos(t) * q * 1.7;
        const py = y + Math.sin(t) * q * 0.75;
        if (a) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = j % 2 ? 'rgba(74,40,12,0.34)' : 'rgba(255,220,140,0.2)';
      ctx.lineWidth = 1.5 * k;
      ctx.stroke();
    }
    daire(x, y, 2.6 * k, 'rgba(52,26,8,0.75)');
  }
  for (let i = 0; i < 16; i++) egri(rnd() * h, 5 * k, 0.012 / k, rnd() * 6, 'rgba(70,38,12,0.22)', 1.2 * k);
  serit(5 * k, 2.4 * k, PIRINC);
  serit(h - 7 * k, 2.4 * k, PIRINC);
}

/** Kara mermer: beyaz ve altın damarlar, pirinç taban ve uçlar. */
function mermer({ ctx, w, h, k, rnd, lin, kutu, daire, serit, uclar, alt, ah }: Arac) {
  kutu(lin(0, 0, w, h, [[0, '#2b2d33'], [0.5, '#15161a'], [1, '#26282e']]));
  for (let i = 0; i < 9; i++) daire(rnd() * w, rnd() * h, (60 + rnd() * 90) * k, 'rgba(120,130,150,0.05)');
  for (let i = 0; i < 15 * Math.max(0.5, w / 924); i++) {
    const x = rnd() * w;
    let y = rnd() < 0.5 ? 0 : rnd() * h;
    const altin = rnd() < 0.35;
    for (let d = 0; d < 2; d++) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      let px = x;
      let py = y;
      for (let j = 0; j < 9; j++) {
        px += (14 + rnd() * 26) * k;
        py += (rnd() * 34 - 8) * k;
        ctx.lineTo(px, py);
      }
      ctx.strokeStyle = altin ? 'rgba(226,184,92,0.75)' : `rgba(236,240,248,${0.5 - d * 0.28})`;
      ctx.lineWidth = (altin ? 1.5 : 1.9 - d) * k;
      ctx.stroke();
      y += 6 * k;
    }
  }
  serit(0, 3 * k, PIRINC);
  serit(alt, ah, PIRINC);
  uclar(13 * k, PIRINC, 'rgba(60,36,6,0.8)');
}

/** Su desenli çelik: katman katman dalga, bakır taban ve perçinler. */
function celik({ ctx, w, h, k, lin, rad, kutu, daire, egri, serit, alt, ah }: Arac) {
  kutu(lin(0, 0, 0, h, [[0, '#8d99a6'], [0.5, '#5f6b78'], [1, '#3c4651']]));
  for (let i = 0; i < h / (2.5 * k); i++) {
    const a = (6 + 5 * Math.sin(i * 0.31)) * k;
    egri(i * 2.6 * k, a, 0.019 / k, Math.sin(i * 0.16) * 2.2, i % 2 ? 'rgba(226,236,246,0.36)' : 'rgba(18,24,32,0.36)', (1 + (i % 3) * 0.35) * k);
  }
  const p = (a: number) => `rgba(255,255,255,${a})`;
  kutu(lin(0, 0, w, 0, [[0, p(0)], [0.3, p(0.16)], [0.5, p(0)], [0.8, p(0.13)], [1, p(0)]]));
  serit(alt, ah, [[0, '#d99a62'], [0.5, '#9a5a2c'], [1, '#6a3816']]);
  const cy = alt + ah / 2;
  for (let x = 30 * k; x < w; x += 58 * k) daire(x, cy, Math.min(3.6 * k, ah * 0.32), rad(x - k, cy - k, 4 * k, [[0, '#ffe2bd'], [1, '#8a4c20']]));
}

/** Gümüş telkâri: koyu patlıcan ahşap, üstte ve altta kıvrım dallı tel örgü. */
function telkari({ ctx, w, h, k, lin, rad, kutu, daire, egri, serit, uclar, ah, bant }: Arac) {
  kutu(lin(0, 0, 0, h, [[0, '#4a2a4e'], [1, '#22102a']]));
  for (let y = 4 * k; y < h; y += 6 * k) egri(y, 2.5 * k, 0.008 / k, y, 'rgba(0,0,0,0.2)', k);
  const altB = Math.max(bant * 1.3, ah);
  for (const [y, b] of [[0, bant * 1.15], [h - altB, altB]]) {
    ctx.fillStyle = 'rgba(16,8,22,0.88)';
    ctx.fillRect(0, y, w, b);
    const c = y + b / 2;
    const a = b * 0.33;
    const adim = b * 1.9;
    for (let x = adim / 2; x < w; x += adim) {
      ctx.lineWidth = Math.max(0.7, 1.35 * k);
      ctx.strokeStyle = lin(0, y, 0, y + b, GUMUS);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        for (let t = 0; t < 15; t++) {
          const q = t / 14;
          const R = a * (1 - q * 0.8);
          const px = x + s * (a * 1.15 + Math.cos(q * 7) * R);
          const py = c + Math.sin(q * 7) * R * s;
          if (t) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      daire(x, c, a * 0.42, rad(x - a * 0.1, c - a * 0.1, a * 0.45, [[0, '#fff'], [1, '#9aa7b5']]));
      daire(x + adim / 2, c, a * 0.24, '#dfe6ee');
    }
    serit(y ? y : y + b - 1.6 * k, 1.8 * k, GUMUS);
  }
  uclar(12 * k, GUMUS, 'rgba(30,34,44,0.8)');
}

/** Kehribar: içten ışıyan reçine, hava kabarcıkları, altın kapak. */
function kehribar({ ctx, w, h, k, rnd, lin, rad, kutu, daire, egri, serit, uclar, alt, ah }: Arac) {
  kutu(lin(0, 0, 0, h, [[0, '#f0a432'], [0.45, '#cc6a12'], [1, '#7a2f06']]));
  for (let i = 0; i < 9 * Math.max(0.6, w / 924); i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const R = (50 + rnd() * 90) * k;
    daire(x, y, R, rad(x, y, R, [[0, 'rgba(255,214,110,0.5)'], [1, 'rgba(255,190,70,0)']]));
  }
  for (let i = 0; i < 12; i++) egri(rnd() * h, 9 * k, 0.007 / k, rnd() * 6, 'rgba(110,36,4,0.2)', (2 + rnd() * 5) * k);
  for (let i = 0; i < 110 * Math.max(0.3, w / 924); i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = (0.8 + rnd() * 2.6) * k;
    ctx.beginPath();
    ctx.arc(x, y, a, 0, TAM);
    ctx.strokeStyle = 'rgba(255,240,190,0.55)';
    ctx.lineWidth = 0.7 * k;
    ctx.stroke();
    daire(x - a * 0.3, y - a * 0.3, a * 0.3, 'rgba(255,255,255,0.8)');
  }
  ctx.fillStyle = lin(0, 0, 0, h * 0.2, [[0, 'rgba(255,248,210,0.7)'], [1, 'rgba(255,248,210,0)']]);
  ctx.fillRect(0, 0, w, h * 0.2);
  serit(alt, ah, ALTIN);
  uclar(13 * k, ALTIN, 'rgba(90,44,4,0.7)');
}

/** Zümrüt mine: ışınlı oyma üstüne saydam yeşil mine, baklava kakmalı altın şeritler. */
function zumrut({ ctx, w, h, k, lin, kutu, serit, uclar, mucevher, alt, ah, bant }: Arac) {
  kutu(lin(0, 0, 0, h, [[0, '#13906a'], [0.5, '#086248'], [1, '#033a2c']]));
  const adim = 116 * k;
  for (let c = adim / 2; c < w + adim; c += adim) {
    for (let j = 0; j < 36; j++) {
      const t = (j / 36) * TAM;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(t) * 5 * k, h / 2 + Math.sin(t) * 5 * k);
      for (let q = 1; q <= 6; q++) {
        const R = (q / 6) * h * 0.62;
        const u = t + Math.sin(q * 1.1) * 0.1;
        ctx.lineTo(c + Math.cos(u) * R * 0.95, h / 2 + Math.sin(u) * R);
      }
      ctx.strokeStyle = j % 2 ? 'rgba(160,255,214,0.17)' : 'rgba(0,20,14,0.24)';
      ctx.lineWidth = 1.3 * k;
      ctx.stroke();
    }
  }
  for (const y of [0, alt]) {
    const b = y ? ah : bant * 0.8;
    serit(y, b, ALTIN);
    const q = b * 0.36;
    ctx.fillStyle = '#0a7a58';
    for (let x = 9 * k; x < w; x += 18 * k) {
      ctx.save();
      ctx.translate(x, y + b / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-q / 2, -q / 2, q, q);
      ctx.restore();
    }
  }
  uclar(14 * k, ALTIN, 'rgba(70,44,4,0.8)');
  for (const x of [7 * k, w - 7 * k]) mucevher(x, h / 2, 4.6 * k, '#b6ffe0', '#067a52', ALTIN);
}

/** Yakut hazine: bordo lake, altın kabartma dal deseni, taş dizili altın taban. */
function yakut({ ctx, w, h, k, lin, kutu, serit, uclar, mucevher, ah, bant }: Arac) {
  kutu(lin(0, 0, 0, h, [[0, '#8e1230'], [0.5, '#5c0820'], [1, '#2c0210']]));
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = 'rgba(255,170,150,0.5)';
  ctx.lineWidth = 0.9 * k;
  for (let y = 14 * k, s = 0; y < h; y += 26 * k, s++)
    for (let x = (s % 2) * 23 * k; x < w; x += 46 * k) {
      ctx.beginPath();
      ctx.moveTo(x, y - 13 * k);
      ctx.quadraticCurveTo(x + 7 * k, y, x, y + 13 * k);
      ctx.quadraticCurveTo(x - 7 * k, y, x, y - 13 * k);
      ctx.moveTo(x - 23 * k, y);
      ctx.quadraticCurveTo(x, y - 6 * k, x + 23 * k, y);
      ctx.stroke();
    }
  ctx.globalAlpha = 1;
  const b = Math.max(ah, bant * 1.25);
  serit(0, bant * 0.75, ALTIN);
  serit(h - b, b, ALTIN);
  ctx.fillStyle = 'rgba(70,6,22,0.9)';
  ctx.fillRect(0, h - b + 2 * k, w, b - 4 * k);
  for (let x = 22 * k, i = 0; x < w - 14 * k; x += 26 * k, i++) {
    if (i % 2) mucevher(x, h - b / 2, b * 0.25, '#e9fff6', '#8ed6c0', ALTIN);
    else mucevher(x, h - b / 2, b * 0.29, '#ff9aa8', '#c00a34', ALTIN);
  }
  uclar(15 * k, ALTIN, 'rgba(60,10,10,0.8)');
  for (const x of [7.5 * k, w - 7.5 * k]) mucevher(x, h / 2, 5.2 * k, '#ff9aa8', '#b80830', ALTIN);
}

/** Samanyolu: gece camı, bulutsu, altın takımyıldızları, tabanda ayın evreleri. */
function samanyolu({ ctx, w, h, k, rnd, lin, rad, kutu, daire, serit, alt, ah }: Arac) {
  kutu(lin(0, 0, w, h, [[0, '#120a2e'], [0.5, '#1c1048'], [1, '#0a0820']]));
  // küçük kartta aynı 30 bulut dar yere sığışıp tahtayı açık mora çevirmesin; masadaki boyda 1'dir
  const sis = 0.3 * Math.min(1, w / (700 * k * k));
  for (let i = 0; i < 30; i++) {
    const x = (i / 30) * w + rnd() * 30 * k;
    const y = h * (0.72 - 0.44 * (i / 30)) + (rnd() - 0.5) * 60 * k;
    const R = (34 + rnd() * 60) * k;
    const c = ['255,120,200', '120,150,255', '90,220,240', '190,120,255'][i % 4];
    daire(x, y, R, rad(x, y, R, [[0, `rgba(${c},${sis})`], [1, `rgba(${c},0)`]]));
  }
  for (let i = 0; i < 420 * Math.max(0.15, (w * h) / 183000); i++) {
    const y = rnd() * h;
    daire(rnd() * w, y, (0.4 + rnd() * rnd() * 1.7) * k, `rgba(255,255,255,${0.35 + rnd() * 0.65})`);
  }
  for (let g = 0; g < 6; g++) {
    let x = w * (0.06 + g * 0.165);
    let y = h * (0.25 + rnd() * 0.5);
    const p: [number, number][] = [];
    for (let j = 0; j < 5; j++) {
      p.push([x, y]);
      x += (16 + rnd() * 20) * k;
      y = Math.max(16 * k, Math.min(h - 26 * k, y + (rnd() - 0.5) * 70 * k));
    }
    ctx.beginPath();
    p.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.strokeStyle = 'rgba(248,214,122,0.7)';
    ctx.lineWidth = 1.1 * k;
    ctx.stroke();
    ctx.fillStyle = '#ffe7a0';
    for (const [px, py] of p) {
      ctx.beginPath();
      for (let a = 0; a < 8; a++) {
        const t = (a / 8) * TAM;
        const R = (a % 2 ? 1.5 : 5) * k;
        ctx.lineTo(px + Math.cos(t) * R, py + Math.sin(t) * R);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  serit(0, 2.6 * k, ALTIN);
  serit(alt, ah, [[0, '#ffe9a8'], [0.25, '#d9a944'], [0.3, '#1a0f40'], [0.78, '#1a0f40'], [0.82, '#c9973a'], [1, '#f0cf74']]);
  const a = Math.min(3.8 * k, ah * 0.22);
  const y = alt + ah * 0.54;
  for (let x = 24 * k, i = 0; x < w; x += 32 * k, i++) {
    const evre = (i % 8) / 4 - 1;
    daire(x, y, a, '#fff3c8');
    if (Math.abs(evre) < 0.99) daire(x + a * 1.7 * evre, y, a * 0.98, '#1a0f40');
  }
}

const ISTAKALAR: Record<string, Istaka> = {
  'rack-zeytin': { ciz: zeytin, raf: ['#4a2c10', '#2c1806'], dudak: 'rgba(255,226,150,0.55)', kenar: PIRINC },
  'rack-mermer': { ciz: mermer, raf: ['#050506', '#000'], dudak: 'rgba(226,184,92,0.9)', kenar: PIRINC },
  'rack-celik': { ciz: celik, raf: ['#1c232b', '#0d1115'], dudak: 'rgba(236,244,252,0.65)', kenar: GUMUS },
  'rack-telkari': { ciz: telkari, raf: ['#1a0c20', '#0c0510'], dudak: 'rgba(224,232,242,0.85)', kenar: GUMUS },
  'rack-kehribar': { ciz: kehribar, raf: ['#6a2806', '#3c1402'], dudak: 'rgba(255,232,150,0.85)', kenar: ALTIN, isik: true },
  'rack-zumrut': { ciz: zumrut, raf: ['#02251c', '#01120d'], dudak: 'rgba(244,212,120,0.95)', kenar: ALTIN, isik: true },
  'rack-yakut': { ciz: yakut, raf: ['#22020c', '#0e0005'], dudak: 'rgba(250,216,124,1)', kenar: ALTIN, isik: true },
  'rack-samanyolu': { ciz: samanyolu, raf: ['#0a0620', '#04020e'], dudak: 'rgba(250,220,140,0.95)', kenar: ALTIN, isik: true },
};

export const YENI_ISTAKA_IDS = Object.keys(ISTAKALAR);

/** Bu ıstakanın çizimi burada mı. */
export const yeniIstaka = (id: string | undefined): boolean => !!ISTAKALAR[id ?? ''];

/** Desenin tohumu: kullanıcının onayladığı görüntüdeki damar ve yıldız dizilişi bu yazıyla çıkar; değiştirilmez. */
export const istakaTohumu = (id: string): string => (yeniIstaka(id) ? id.replace('rack-', 'rack-y-') : id === 'rack-turkuaz' ? 'rack-koy' : id);

/** Üstünden ara sıra ışık şeridi geçen ıstaka mı. */
export const isikliIstaka = (id: string | undefined): boolean => yeniIstaka(id) && !!ISTAKALAR[id!].isik;

/** Istaka tahtası (yol ve rastgelelik drawRackBoard'dan gelir: `yol` tahtanın yuvarlak köşeli sınırını açar). */
export function yeniIstakaCiz(ctx: Ctx, w: number, h: number, id: string, shelves: number[], rnd: () => number, yol: (x: number, y: number, w: number, h: number, r: number) => void, r: number) {
  const t = ISTAKALAR[id];
  const k = Math.min(1, h / 198 + 0.25);
  const a = araclar(ctx, w, h, k, shelves, rnd);
  yol(0, 0, w, h, r);
  ctx.save();
  ctx.clip();
  t.ciz(a);
  const rh = Math.max(2, Math.round(9 * k));
  const pay = Math.max(3, 16 * k);
  for (const y of shelves) {
    ctx.fillStyle = a.lin(0, y, 0, y + rh, [[0, t.raf[0]], [1, t.raf[1]]]);
    yol(pay, y, w - 2 * pay, rh, Math.min(4, rh / 2));
    ctx.fill();
    ctx.fillStyle = t.dudak;
    ctx.fillRect(pay, y, w - 2 * pay, Math.max(1, rh * 0.17));
  }
  ctx.restore();
  ctx.lineWidth = Math.max(1, 2.6 * k);
  ctx.strokeStyle = a.lin(0, 0, 0, h, t.kenar);
  yol(1.2, 1.2, w - 2.4, h - 2.4, r);
  ctx.stroke();
}
