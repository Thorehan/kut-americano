import type Phaser from 'phaser';

/**
 * Küt Pass · Cemre çerçeveleri (hud.ts `avatar` çizer): (x, y) dairenin ortası, r yarıçapı, w halka birimi. Hepsi
 * düz bir halka ile tek süs. Süs yukarı en çok 4,4, aşağı en çok 3,1 birim taşar; yanlarda halkayı geçmez, oyuncu
 * adına değmez (test/kisCerceve.test.ts). Resim çerçevenin üstüne çizilir: süsün halkadan içeri giren yeri görünmez.
 */
type G = Phaser.GameObjects.Graphics;
type Nokta = Phaser.Types.Math.Vector2Like;
type Sekil = readonly [yol: Nokta[], renk: number];
type Ciz = (g: G, x: number, y: number, r: number, w: number) => void;

const TAM = Math.PI * 2;
const UST = -Math.PI / 2;
const K = 0x06191b;
/** Süsün koyu dış çizgisi (birim). */
const KALIN = 0.27;
const rad = (d: number) => (d * Math.PI) / 180;

/** Halkaya göre nokta: a açısında, halkadan `uz` birim dışarıda. */
const nokta = (x: number, y: number, r: number, w: number) => (a: number, uz: number): Nokta => ({ x: x + Math.cos(a) * (r + w * uz), y: y + Math.sin(a) * (r + w * uz) });
const karistir = (a: number, b: number, t: number) => {
  const f = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
/** Üstten alta renk geçişli düz halka, içte ince açık çizgi. */
function halka(g: G, x: number, y: number, r: number, w: number, ust: number, alt: number, ic: number) {
  const u = nokta(x, y, r, w);
  g.fillStyle(K, 1).fillCircle(x, y, r + w * 1.92);
  for (let i = 0; i < 72; i++) {
    const a = rad(-90 + i * 5), b = rad(-90 + i * 5 + 5.5), o = (a + b) / 2;
    g.fillStyle(karistir(ust, alt, (1 - Math.cos(rad(i * 5 + 2.5))) / 2), 1).fillPoints([u(a, 1.6), u(o, 1.6), u(b, 1.6), u(b, -0.4), u(o, -0.4), u(a, -0.4)], true);
  }
  g.fillStyle(ic, 1).fillCircle(x, y, r + w * 0.3);
}
/** Şekilleri ortak koyu dış çizgiyle basar. */
function bas(g: G, l: readonly Sekil[], kalin: number) {
  g.fillStyle(K, 1);
  for (const [p] of l)
    for (let i = 0; i < 10; i++) {
      const dx = Math.cos((i / 10) * TAM) * kalin, dy = Math.sin((i / 10) * TAM) * kalin;
      g.fillPoints(p.map((q) => ({ x: q.x! + dx, y: q.y! + dy })), true);
    }
  for (const [p, renk] of l) g.fillStyle(renk, 1).fillPoints(p, true);
}
const oval = (x: number, y: number, rx: number, ry: number, a = 0): Nokta[] =>
  Array.from({ length: 28 }, (_, i) => {
    const p = Math.cos((i / 28) * TAM) * rx, s = Math.sin((i / 28) * TAM) * ry;
    return { x: x + p * Math.cos(a) - s * Math.sin(a), y: y + p * Math.sin(a) + s * Math.cos(a) };
  });
/** Yaprak: p'den a yönüne; boy, yarı en. */
const yaprak = (p: Nokta, a: number, boy: number, en: number, sivri: number): Nokta[] =>
  [1, -1].flatMap((s) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = s > 0 ? i / 12 : 1 - i / 12, e = s * en * Math.sin(Math.PI * Math.pow(t, sivri));
      return { x: p.x! + Math.cos(a) * boy * t - Math.sin(a) * e, y: p.y! + Math.sin(a) * boy * t + Math.cos(a) * e };
    }),
  );
/** Kor damlası: ucu hep yukarıda. */
const kor = (p: Nokta, k: number): Nokta[] =>
  Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * TAM + UST, ust = Math.max(0, -Math.sin(a));
    return { x: p.x! + Math.cos(a) * k * (1 - 0.5 * ust * ust), y: p.y! + Math.sin(a) * k * (1 + 0.72 * ust ** 6) };
  });
/** Noktalardan geçen kapalı yumuşak eğri. */
const egri = (p: Nokta[]): Nokta[] =>
  p.flatMap((b, i) => {
    const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n];
    return Array.from({ length: 8 }, (_, j) => {
      const t = j / 8;
      const f = (q: 'x' | 'y') => 0.5 * (2 * b[q]! + (c[q]! - a[q]!) * t + (2 * a[q]! - 5 * b[q]! + 4 * c[q]! - d[q]!) * t * t + (3 * b[q]! - a[q]! - 3 * c[q]! + d[q]!) * t * t * t);
      return { x: f('x'), y: f('y') };
    });
  });
/** Süsün kendi ölçüsü (birim) → ekran; a döndürme, s = -1 aynalama. */
const yerel = (t: Nokta, w: number, a = 0, s = 1) => (l: readonly (readonly [number, number])[]): Nokta[] =>
  l.map(([x, y]) => ({ x: t.x! + (x * s * Math.cos(a) - y * Math.sin(a)) * w, y: t.y! + (x * s * Math.sin(a) + y * Math.cos(a)) * w }));

/** Filiz: toprak rengi halka, tepede iki yaprak. */
const filiz: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0xa9794f, 0x6b4632, 0xf3e6cf);
  const t = nokta(x, y, r, w)(UST, 1.2);
  for (const k of [0.3, 0])
    for (const s of [-1, 1]) {
      const a = UST + s * 0.92;
      g.fillStyle(k ? K : s < 0 ? 0x5fb56a : 0x86d083, 1).fillPoints(yaprak({ x: t.x! - Math.cos(a) * w * k, y: t.y! - Math.sin(a) * w * k }, a, w * (4.1 + k * 2), w * (1.05 + k), 0.85), true);
    }
  g.fillStyle(K, 1).fillCircle(t.x!, t.y!, w * 0.75);
  g.fillStyle(0x5fb56a, 1).fillCircle(t.x!, t.y!, w * 0.48);
};
/** Cemre Halkası: buzdan yeşile dönen halka, tepede kor. */
const cemreHalkasi: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0xbfdcf0, 0x4f8f6a, 0xf4fbff);
  const t = nokta(x, y, r, w)(UST, 1.75);
  g.fillStyle(K, 1).fillPoints(kor(t, w * 1.44), true);
  g.fillStyle(0xe2682e, 1).fillPoints(kor(t, w * 1.14), true);
  g.fillStyle(0xffc35e, 1).fillCircle(t.x!, t.y! + w * 0.2, w * 0.66);
};
/** Çiğ Damlası: halkaya yaslanan yaprak, ucunda damla. */
const cigDamlasi: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0xa8d8c0, 0x4d9a86, 0xeefaf5);
  const u = nokta(x, y, r, w);
  const serit = (bas: number, son: number, en: (q: number) => number) =>
    [1, -1].flatMap((s) => Array.from({ length: 25 }, (_, i) => { const q = s > 0 ? i / 24 : 1 - i / 24; return u(rad(-150 + 92 * (bas + (son - bas) * q)), 1.6 + s * en(q)); }));
  bas(g, [[serit(0, 1, (q) => 1.2 * Math.sin(Math.PI * Math.pow(q, 0.8))), 0x5cb368]], w * KALIN);
  g.fillStyle(0xa6e0a0, 1).fillPoints(serit(0.1, 0.76, () => 0.16), true);
  const t = u(rad(-72), 2.5);
  bas(g, [[oval(t.x!, t.y!, w * 1.45, w * 1.45), 0x9fdcff]], w * KALIN);
  g.fillStyle(0xffffff, 1).fillPoints(oval(t.x! - w * 0.5, t.y! - w * 0.5, w * 0.46, w * 0.3, -0.8), true);
};
/** Kelebek: tepeye konmuş turuncu kelebek. */
const kelebek: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0xcabaf4, 0x6d58b4, 0xf5f1ff);
  const t = nokta(x, y, r, w)(UST, 1.95);
  const yanlar = [1, -1].map((s) => yerel(t, w, 0, s));
  bas(g, yanlar.flatMap((q): Sekil[] => [
    [egri(q([[0.1, 0.3], [1.3, 0.25], [2.05, 0.95], [1.55, 1.75], [0.6, 1.35]])), 0xffcf6e],
    [egri(q([[0.1, 0.2], [0.75, -1.3], [2.1, -2.05], [2.95, -1.35], [2.35, 0], [1.1, 0.45]])), 0xff9a3f],
  ]), w * KALIN);
  g.fillStyle(0xffcf6e, 1);
  for (const q of yanlar) g.fillPoints(egri(q([[1.1, -0.55], [1.9, -1.35], [2.4, -1.05], [1.9, -0.25]])), true);
  g.fillStyle(K, 1).fillPoints(oval(t.x!, t.y! + w * 0.15, w * 0.36, w * 1.35), true);
};
/** Kardelen: tepede tek kardelen. */
const kardelen: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0x6fbf83, 0x2f7d50, 0xeaf6ee);
  const t = nokta(x, y, r, w)(UST, 3.48);
  for (const [o, en, renk, boy] of [[-0.66, 1, 0xdfeaf7, 2.7], [0.66, 1, 0xdfeaf7, 2.7], [0, 1.12, 0xffffff, 3.05]]) {
    const a = Math.PI / 2 + o;
    g.fillStyle(K, 1).fillPoints(yaprak({ x: t.x! - Math.cos(a) * w * 0.24, y: t.y! - Math.sin(a) * w * 0.24 }, a, w * (boy + 0.5), w * (en + 0.24), 0.95), true);
    g.fillStyle(renk, 1).fillPoints(yaprak(t, a, w * boy, w * en, 0.95), true);
  }
  g.fillStyle(K, 1).fillCircle(t.x!, t.y!, w * 0.86);
  g.fillStyle(0x6fbf83, 1).fillCircle(t.x!, t.y!, w * 0.62);
};
/** Kırlangıç: tepede süzülen kırlangıç. */
const kirlangic: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0xd4ecf7, 0x6fb0d6, 0xf3fbff);
  const t = nokta(x, y, r, w)(UST, 2.35);
  const q = yerel(t, w, 0.2);
  bas(g, [
    [q([[-0.4, 0.5], [-1.15, 2.05], [0, 1.25], [1.15, 2.05], [0.4, 0.5]]), 0x2f5fb0],
    ...[1, -1].map((s): Sekil => [egri(yerel(t, w, 0.2, s)([[0.1, -0.75], [1.3, -1.35], [2.5, -1.2], [3.7, -0.25], [2.4, -0.45], [1.3, -0.05], [0.4, 0.55]])), 0x2f5fb0]),
    [egri(q([[0, -1.6], [0.62, -0.95], [0.55, 0.3], [0, 1.05], [-0.55, 0.3], [-0.62, -0.95]])), 0xfff3df],
  ], w * KALIN);
  g.fillStyle(0xe2593f, 1).fillPoints(egri(q([[0, -1.6], [0.58, -1.05], [0.42, -0.55], [-0.42, -0.55], [-0.58, -1.05]])), true);
};
/** Gökkuşağı: üç renkli kuşak, altta bulut. */
const gokkusagi: Ciz = (g, x, y, r, w) => {
  for (const [q, renk] of [[1.92, K], [1.6, 0xf0625c], [1.14, 0xffd257], [0.7, 0x4fa8e8], [0.26, 0xffffff]]) g.fillStyle(renk, 1).fillCircle(x, y, r + w * q);
  const u = nokta(x, y, r, w);
  bas(g, [[90, 0.75, 2.05], [75, 0.8, 1.7], [105, 0.8, 1.7], [61, 0.75, 1.5], [119, 0.75, 1.5], [49, 0.7, 1.15], [131, 0.7, 1.15]].map(([d, uz, q]): Sekil => {
    const p = u(rad(d), uz);
    return [oval(p.x!, p.y!, w * q, w * q), 0xffffff];
  }), w * KALIN);
};
/** Nergis: tepede tek nergis. */
const nergis: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0x9bd17c, 0x3f8c4c, 0xf4fae6);
  const t = nokta(x, y, r, w)(UST, 1.95);
  const yapraklar = [0, 2, 4, 1, 3, 5].map((i): Sekil => [yaprak(t, -Math.PI / 3 + (i / 6) * TAM, w * 2.4, w * 0.8, 0.9), 0xffe682]);
  bas(g, yapraklar, w * KALIN);
  for (const q of yapraklar) bas(g, [q], w * 0.1);
  bas(g, [[oval(t.x!, t.y!, w * 0.86, w * 0.86), 0xf28c2e]], w * 0.14);
  g.fillStyle(0xb9531a, 1).fillCircle(t.x!, t.y!, w * 0.4);
};
/** Üç Cemre: havaya, suya, toprağa düşen üç kor. */
const ucCemre: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0x6f7fb5, 0x3a3f70, 0xffe9c4);
  for (const [d, uz] of [[-90, 1.55], [30, 0.95], [150, 0.95]]) {
    const t = nokta(x, y, r, w)(rad(d), uz);
    g.fillStyle(K, 1).fillPoints(kor(t, w * 1.64), true);
    g.fillStyle(0xe2682e, 1).fillPoints(kor(t, w * 1.34), true);
    g.fillStyle(0xffc35e, 1).fillCircle(t.x!, t.y! + w * 0.24, w * 0.76);
  }
};
/** Badem Çiçeği: tepede büyük, iki yanında birer küçük çiçek. */
const bademCicegi: Ciz = (g, x, y, r, w) => {
  halka(g, x, y, r, w, 0xf3b9c9, 0xa9506f, 0xfff2f5);
  for (const [d, uz, s] of [[-128, 1.5, 1.35], [-52, 1.5, 1.35], [-90, 2.2, 1.76]]) {
    const t = nokta(x, y, r, w)(rad(d), uz);
    bas(g, Array.from({ length: 5 }, (_, i): Sekil => {
      const a = UST + (i / 5) * TAM;
      return [oval(t.x! + Math.cos(a) * w * s * 0.56, t.y! + Math.sin(a) * w * s * 0.56, w * s * 0.54, w * s * 0.44, a), 0xffe3eb];
    }), w * KALIN);
    g.fillStyle(0xd2557c, 1).fillCircle(t.x!, t.y!, w * s * 0.27);
  }
};

/** Cemre çerçevelerinin çizimi (kimlik → çizim). */
export const CEMRE_CERCEVE: Readonly<Record<string, Ciz>> = {
  'frame-cemre': cemreHalkasi,
  'frame-cemre-filiz': filiz,
  'frame-cemre-ustun': bademCicegi,
  'frame-cemre-cig': cigDamlasi,
  'frame-cemre-kelebek': kelebek,
  'frame-cemre-kardelen': kardelen,
  'frame-cemre-kirlangic': kirlangic,
  'frame-cemre-gokkusagi': gokkusagi,
  'frame-cemre-nergis': nergis,
  'frame-cemre-uckor': ucCemre,
};
