/**
 * Üç göl ıstakası: Göl Kıyısı ve Sabah Buzu (mağazada süreli), Gece Gölü (ücretli Pass'in ana ürünü). Üst ve yan
 * kenarlar sade, kimlik alttaki tabanlıkta: kar yığını, çam sırası, yüzen buz. drawRackBoard (textures.ts) bu
 * kimliklerde buraya geçer; her boyda aynı çizim kullanılır.
 */

type Ctx = CanvasRenderingContext2D;
type Duraklar = [number, string][];
type Nokta = [number, number];
type Tur = 'kiyi' | 'sabah' | 'gece';

interface Gol {
  tur: Tur;
  /** Desenin tohumu: onaylanan görüntüdeki çatlak dizilişi bu yazıyla çıkar; değiştirilmez. */
  tohum: string;
  zemin: Duraklar;
  /** Çatlakların rengi ve koyuluğu. */
  catlak: string;
  catlakA: number;
  raf: [string, string];
  dudak: string;
  /** Buzun altındaki iki leke rengi, sırayla; ilki her `aralik` lekede bir. */
  leke: [string, string];
  aralik: number;
  lekeA: number;
}

const GOLLER: Record<string, Gol> = {
  'rack-gol-kiyisi': {
    tur: 'kiyi',
    tohum: 'gol-a',
    zemin: [[0, '#3f9fb4'], [0.5, '#21738f'], [1, '#0f4663']],
    catlak: '236,252,255',
    catlakA: 0.5,
    raf: ['#0a3247', '#051f30'],
    dudak: 'rgba(214,246,252,0.5)',
    leke: ['4,46,74', '150,226,232'],
    aralik: 2,
    lekeA: 0.28,
  },
  'rack-sabah-buzu': {
    tur: 'sabah',
    tohum: 'gol-b2',
    zemin: [[0, '#c49bb0'], [0.42, '#8f9dbd'], [1, '#4f7f9f']],
    catlak: '255,250,250',
    catlakA: 0.62,
    raf: ['#2f4f6c', '#1d3850'],
    dudak: 'rgba(255,240,240,0.55)',
    leke: ['244,196,206', '255,255,255'],
    aralik: 3,
    lekeA: 0.28,
  },
  'rack-kis-gol': {
    tur: 'gece',
    tohum: 'gol-c2',
    zemin: [[0, '#123c4e'], [0.5, '#10273f'], [1, '#081428']],
    catlak: '196,226,255',
    catlakA: 0.3,
    raf: ['#071026', '#030817'],
    dudak: 'rgba(170,214,240,0.4)',
    leke: ['92,96,196', '70,206,176'],
    aralik: 2,
    lekeA: 0.2,
  },
};

export const GOL_ISTAKA_IDS = Object.keys(GOLLER);

/** Bu ıstakanın çizimi burada mı. */
export const golIstaka = (id: string | undefined): boolean => Object.prototype.hasOwnProperty.call(GOLLER, id ?? '');

export const golTohumu = (id: string): string => GOLLER[id].tohum;

const TAM = Math.PI * 2;

/** Istaka tahtası (yol ve rastgelelik drawRackBoard'dan gelir: `yol` tahtanın yuvarlak köşeli sınırını açar). */
export function golIstakaCiz(ctx: Ctx, w: number, h: number, id: string, shelves: number[], rnd: () => number, yol: (x: number, y: number, w: number, h: number, r: number) => void, r: number) {
  const t = GOLLER[id];
  const k = Math.min(1, h / 198 + 0.25);
  const dikey = (y0: number, y1: number, s: Duraklar) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    for (const [q, c] of s) g.addColorStop(q, c);
    return g;
  };
  const leke = (x: number, y: number, rx: number, ry: number, renk: string, a: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${renk},${a})`);
    g.addColorStop(0.5, `rgba(${renk},${a * 0.45})`);
    g.addColorStop(1, `rgba(${renk},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAM);
    ctx.fill();
    ctx.restore();
  };
  const catlak = (a: number) => `rgba(${t.catlak},${t.catlakA * a})`;

  yol(0, 0, w, h, r);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = dikey(0, h, t.zemin);
  ctx.fillRect(0, 0, w, h);
  // buzun altındaki derinlik: geniş, yumuşak lekeler
  const lekeler = Math.max(5, Math.round(w / (90 * k)));
  for (let i = 0; i < lekeler; i++) leke(rnd() * w, rnd() * h, (70 + rnd() * 110) * k, (18 + rnd() * 26) * k, t.leke[i % t.aralik ? 1 : 0], t.lekeA);
  // kuzey ışığı: iki geniş kuşak
  if (t.tur === 'gece') {
    for (const [y, renk, a] of [[0.24, '64,226,170', 0.3], [0.46, '58,170,190', 0.22]] as const) {
      for (let x = -0.05; x < 1.1; x += 0.13) leke(x * w, h * (y + Math.sin(x * 7 + y * 9) * 0.1), 120 * k, 34 * k, renk, a);
    }
  }

  // çatlaklar: göl buzundaki gibi uzun, az kırıklı çizgiler; altlarında buzun kalınlığı görünür
  const kirik = (x: number, y: number, a: number, boy: number): Nokta[] => {
    const p: Nokta[] = [[x, y]];
    for (let g = 0; g < boy; ) {
      const u = (22 + rnd() * 40) * k;
      a += (rnd() - 0.5) * 0.34;
      x += Math.cos(a) * u;
      y += Math.sin(a) * u;
      g += u;
      p.push([x, y]);
    }
    return p;
  };
  const cizgi = (p: Nokta[], kalinlik: number, a: number) => {
    const d = (5 + rnd() * 9) * k;
    ctx.beginPath();
    p.forEach(([x, y]) => ctx.lineTo(x, y));
    [...p].reverse().forEach(([x, y], i) => ctx.lineTo(x + d * 0.5, y + d * (i % 2 ? 1 : 0.55)));
    ctx.closePath();
    ctx.fillStyle = dikey(0, h, [[0, catlak(a * 0.42)], [1, catlak(a * 0.16)]]);
    ctx.fill();
    ctx.beginPath();
    p.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = catlak(a);
    ctx.lineWidth = Math.max(0.5, kalinlik * k);
    ctx.stroke();
  };
  const uzun = Math.max(2, Math.round(w / (300 * k)));
  for (let i = 0; i < uzun; i++) {
    const tek = i % 2;
    const p = kirik(((i - 0.25 + rnd() * 0.3) / uzun) * w, tek ? h * (0.72 + rnd() * 0.2) : h * (0.1 + rnd() * 0.2), (tek ? -1 : 1) * (0.16 + rnd() * 0.14), (w / uzun) * 1.35);
    cizgi(p, 1.8, 1);
    for (let j = 1; j < p.length - 1; j += 2) {
      const yon = rnd() < 0.5 ? -1 : 1;
      cizgi(kirik(p[j][0], p[j][1], yon * (0.9 + rnd() * 0.6), (50 + rnd() * 80) * k), 1, 0.6);
    }
  }
  // buzda kalmış hava kabarcıkları
  const kabarcik = Math.round(w / (26 * k));
  for (let i = 0; i < kabarcik; i++) {
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, (0.8 + rnd() * 1.8) * k, 0, TAM);
    ctx.fillStyle = catlak(0.6);
    ctx.fill();
  }

  const rh = Math.max(2, Math.round(9 * k));
  const pay = Math.max(3, 10 * k);
  for (const y of shelves) {
    ctx.fillStyle = dikey(y, y + rh, [[0, t.raf[0]], [1, t.raf[1]]]);
    yol(pay, y, w - 2 * pay, rh, Math.min(4, rh / 2));
    ctx.fill();
    ctx.fillStyle = t.dudak;
    ctx.fillRect(pay, y, w - 2 * pay, Math.max(1, rh * 0.15));
  }

  // tabanlık: en alttaki rafın altında kalan şerit
  const y0 = Math.min((shelves.length ? Math.max(...shelves) : h) - 1, h - Math.max(5, Math.round(10 * k)));
  const bh = h - y0;
  const kar = (ust: number, gen: number, c1: string, c2: string) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, y0 + bh * (ust + 0.12));
    let x = 0;
    while (x < w) {
      const u = gen * (0.75 + rnd() * 0.6);
      ctx.quadraticCurveTo(x + u / 2, y0 + bh * (ust - 0.18 - rnd() * 0.16), x + u, y0 + bh * (ust + 0.12));
      x += u;
    }
    ctx.lineTo(x, h);
    ctx.closePath();
    ctx.fillStyle = dikey(y0, h, [[0, c1], [1, c2]]);
    ctx.fill();
  };
  const cam = (x: number, b: number, renk: string) => {
    const taban = y0 + bh * 0.98;
    ctx.fillStyle = renk;
    for (const [ty, g, u] of [[0.12, 0.36, 0.44], [0.36, 0.29, 0.38], [0.6, 0.2, 0.4]]) {
      ctx.beginPath();
      ctx.moveTo(x - b * g, taban - b * ty);
      ctx.lineTo(x, taban - b * (ty + u));
      ctx.lineTo(x + b * g, taban - b * ty);
      ctx.closePath();
      ctx.fill();
    }
  };
  if (t.tur === 'sabah') {
    // koyu su, üstünde yüzen buz parçaları
    ctx.fillStyle = dikey(y0, h, [[0, '#1d5f80'], [1, '#0d3a56']]);
    ctx.fillRect(0, y0, w, bh);
    for (let x = -4 * k; x < w; ) {
      const u = (20 + rnd() * 26) * k;
      ctx.beginPath();
      ctx.moveTo(x + 3 * k, y0 + bh * 0.24);
      ctx.lineTo(x + u * 0.6, y0 + bh * 0.16);
      ctx.lineTo(x + u, y0 + bh * (0.34 + rnd() * 0.14));
      ctx.lineTo(x + u - 4 * k, y0 + bh * 0.82);
      ctx.lineTo(x + u * 0.35, y0 + bh * 0.9);
      ctx.lineTo(x, y0 + bh * 0.62);
      ctx.closePath();
      ctx.fillStyle = dikey(y0, h, [[0, '#ffffff'], [1, '#a9d3e4']]);
      ctx.fill();
      x += u + 4 * k;
    }
  } else {
    // kıyıdaki çam sırası: üçerli beşerli öbekler, arada boş kar
    const kiyi = t.tur === 'kiyi';
    const [koyu, acik] = kiyi ? ['#1c5f6b', '#2f8285'] : ['#7fb6cf', '#4f86a8'];
    ctx.fillStyle = dikey(y0, h, kiyi ? [[0, '#f4fbfd'], [1, '#cfe6ef']] : [[0, '#0d2145'], [1, '#050c20']]);
    ctx.fillRect(0, y0, w, bh);
    for (let x = 6 * k; x < w; x += (26 + rnd() * 34) * k) {
      for (let j = 2 + Math.floor(rnd() * 4); j > 0; j--) {
        cam(x, bh * (0.6 + rnd() * 0.36), j % 2 ? koyu : acik);
        x += bh * (0.42 + rnd() * 0.2);
      }
    }
    if (kiyi) kar(0.86, 40 * k, '#ffffff', '#ffffff');
    else kar(0.84, 50 * k, '#eaf4fd', '#b4cde6');
  }
  ctx.fillStyle = t.tur === 'sabah' ? 'rgba(255,255,255,0.75)' : 'rgba(220,246,252,0.35)';
  ctx.fillRect(0, y0, w, Math.max(0.8, k));
  ctx.restore();
  // sade kenar
  ctx.lineWidth = Math.max(1, 2 * k);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  yol(1, 1, w - 2, h - 2, r);
  ctx.stroke();
}
