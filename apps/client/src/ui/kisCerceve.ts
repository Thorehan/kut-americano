import type Phaser from 'phaser';

/**
 * Küt Pass ücretli yolunun set dışı kış çerçeveleri (hud.ts `avatar` çizer): (x, y) dairenin ortası, r yarıçapı, w halka
 * birimi. Halkanın dışına yalnız yukarı ve aşağı taşar; yanlarda oyuncu adına değmez (test/kisCerceve.test.ts).
 */
type G = Phaser.GameObjects.Graphics;
type Nokta = Phaser.Types.Math.Vector2Like;

const K = 0x06191b;
const rad = (d: number) => (d * Math.PI) / 180;
/** Halkaya göre nokta: a açısında, halkadan `uz` birim dışarıda, `yan` birim kenarda. */
const nokta = (x: number, y: number, r: number, w: number) => (a: number, uz: number, yan: number): Nokta => ({
  x: x + Math.cos(a) * (r + w * uz) - Math.sin(a) * w * yan,
  y: y + Math.sin(a) * (r + w * uz) + Math.cos(a) * w * yan,
});

/** Buz tüyleri: halkadaki yeri (derece), yönü (derece), boyu, yarı eni (birim). */
const TUYLER = [[-21, -44, 2.8, 0.95], [-34, -54, 4.1, 1.1], [-49, -67, 5.0, 1.15]];

/** Buz Kanadı: iki yanda yukarı açılan üçer buz tüyü, gümüş halka, tepede safir. */
function buzKanadi(g: G, x: number, y: number, r: number, w: number) {
  const u = nokta(x, y, r, w);
  for (const s of [-1, 1])
    for (const [yer, yon, boy, en] of TUYLER) {
      const a = rad(yer);
      const b = rad(yon);
      const bx = x + s * Math.cos(a) * (r + w * 0.7);
      const by = y + Math.sin(a) * (r + w * 0.7);
      const dx = s * Math.cos(b);
      const dy = Math.sin(b);
      const n = (uz: number, yan: number): Nokta => ({ x: bx + dx * w * uz - dy * s * w * yan, y: by + dy * w * uz + dx * s * w * yan });
      const tuy = (k: number) => [n(-0.4, -en * 0.7 - k), n(boy * 0.45, -en - k), n(boy * 0.8, -en * 0.72 - k), n(boy + k * 1.7, -en * 0.05), n(boy * 0.72, en * 0.78 + k), n(boy * 0.35, en + k), n(-0.4, en * 0.7 + k)];
      g.fillStyle(K, 1).fillPoints(tuy(0.36), true);
      g.fillStyle(0x7fb8ea, 1).fillPoints(tuy(0), true);
      g.fillStyle(0xe8f6ff, 1).fillPoints([n(-0.4, -en * 0.7), n(boy * 0.45, -en), n(boy * 0.8, -en * 0.72), n(boy, -en * 0.05), n(-0.4, 0)], true);
    }
  for (const [renk, d] of [[K, 2.25], [0x5d7390, 1.9], [0xeef4fd, 1.7], [0x8fa6c4, 0.95], [0x12306b, 0.62]]) g.fillStyle(renk, 1).fillCircle(x, y, r + w * d);
  g.fillStyle(0x12306b, 1);
  for (let i = 0; i < 12; i++) if (i % 12) g.fillCircle(x + Math.cos(rad(i * 30 - 90)) * (r + w * 1.32), y + Math.sin(rad(i * 30 - 90)) * (r + w * 1.32), w * 0.2);
  const t = -Math.PI / 2;
  const tas = (k: number) => [u(t, 0.2 - k, 0), u(t, 1.4, 0.95 + k), u(t, 2.7 + k, 0), u(t, 1.4, -0.95 - k)];
  g.fillStyle(K, 1).fillPoints(tas(0.42), true);
  g.fillStyle(0x2f86e0, 1).fillPoints(tas(0), true);
  g.fillStyle(0xbfe3ff, 1).fillPoints([u(t, 1.4, -0.95), u(t, 2.7, 0), u(t, 1.4, 0)], true);
}

/** Kuzey Işığı: gece halkasının üstünde yeşilden mora ışınlar, altında halkaya oturan karlı dağlar. */
function kuzeyCerceve(g: G, x: number, y: number, r: number, w: number) {
  const u = nokta(x, y, r, w);
  const D = [[0x3f, 0xe0, 0xa4], [0x57, 0xd6, 0xd8], [0x7c, 0x8c, 0xff], [0xc0, 0x7a, 0xff]];
  const renk = (p: number, ak = 0) => { const k = Math.min(0.9999, p) * 3; const j = Math.floor(k); const q = D[j].map((v, m) => { const z = v + (D[j + 1][m] - v) * (k - j); return Math.round(z + (255 - z) * ak); }); return (q[0] << 16) | (q[1] << 8) | q[2]; };
  const n = 17;
  const boy = (i: number) => 1.5 + 2.3 * Math.sin(((i + 0.5) / n) * Math.PI) ** 0.8 - (i % 2 ? 0.75 : 0);
  const isin = (i: number, k: number) => { const a = rad(-180 + ((i + 0.5) / n) * 180); const e = rad(90 / n); const uz = boy(i) + k; return [u(a - e - k * 0.03, 1, 0), u(a - e * 0.8 - k * 0.03, uz - 0.5, 0), u(a, uz + k * 0.3, 0), u(a + e * 0.8 + k * 0.03, uz - 0.5, 0), u(a + e + k * 0.03, 1, 0)]; };
  for (let i = 0; i < n; i++) g.fillStyle(K, 1).fillPoints(isin(i, 0.38), true);
  for (let i = 0; i < n; i++) {
    const a = rad(-180 + ((i + 0.5) / n) * 180);
    const e = rad(90 / n);
    g.fillStyle(renk((i + 0.5) / n), 1).fillPoints(isin(i, 0), true);
    g.fillStyle(renk((i + 0.5) / n, 0.5), 1).fillPoints([u(a - e * 0.45, 1, 0), u(a, boy(i) - 0.35, 0), u(a + e * 0.1, 1, 0)], true);
  }
  for (const [c, d] of [[K, 2.05], [0x16235a, 1.7], [0xcfe0ff, 0.62], [0x16235a, 0.38]]) g.fillStyle(c, 1).fillCircle(x, y, r + w * d);
  for (let i = 0; i < 11; i++) { const a = rad(-187 + i * 19.4); g.fillStyle(i % 2 ? 0xcfe0ff : 0xffffff, 1).fillCircle(x + Math.cos(a) * (r + w * 1.15), y + Math.sin(a) * (r + w * 1.15), w * (i % 2 ? 0.15 : 0.28)); }
  // dağ sırası: tabanı halkanın dış kenarında, tepeleri içe bakar
  const dag = [[-54, 1.1], [54, 1.1], [-36, 1.45], [36, 1.45], [-18, 1.3], [18, 1.3], [0, 1.95]];
  const tepe = (d: number, b: number, k: number) => { const a = rad(90 - d); return [u(a, 2.35 + k, -1.85 - k), u(a, 2.35 - b - k * 1.3, 0), u(a, 2.35 + k, 1.85 + k), u(a, 2.62 + k, 0)]; };
  for (const [d, b] of dag) g.fillStyle(K, 1).fillPoints(tepe(d, b, 0.36), true);
  for (const [d, b] of dag) {
    const a = rad(90 - d);
    const s = 2.35;
    g.fillStyle(0x4d74b8, 1).fillPoints(tepe(d, b, 0), true);
    g.fillStyle(0x86ace6, 1).fillPoints([u(a, s, 1.85), u(a, s - b, 0), u(a, s + 0.27, 0)], true);
    g.fillStyle(0xffffff, 1).fillPoints([u(a, s - b * 0.45, 1.02), u(a, s - b, 0), u(a, s - b * 0.45, -1.02), u(a, s - b * 0.62, -0.35), u(a, s - b * 0.36, 0.05), u(a, s - b * 0.62, 0.45)], true);
  }
}

type Yer = (a: number, uz: number, yan?: number) => Nokta;
const yer = (x: number, y: number, r: number, w: number): Yer => {
  const u = nokta(x, y, r, w);
  return (a, uz, yan = 0) => u(a, uz, yan);
};
const halka = (g: G, x: number, y: number, r: number, w: number, l: [number, number][]) => {
  for (const [c, d] of l) g.fillStyle(c, 1).fillCircle(x, y, r + w * d);
};

/** Tek parça kar yığını: önce kontur, altta mavi gölge, üstte kesintisiz beyaz. */
function karYigini(g: G, u: Yer, w: number, l: [number, number][]) {
  const kat = (c: number, ek: number, uz: number) => {
    g.fillStyle(c, 1);
    for (const [d, b] of l) { const p = u(rad(d), uz); g.fillCircle(p.x, p.y, w * (b + ek)); }
    for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [e, f] = l[i]; g.fillPoints([u(rad(a), uz - b * 0.8 - ek), u(rad(a), uz + b * 0.55 + ek), u(rad(e), uz + f * 0.55 + ek), u(rad(e), uz - f * 0.8 - ek)], true); }
  };
  kat(K, 0.34, 1.7); kat(0xb9d8ec, 0, 1.62); kat(0xffffff, -0.06, 1.9);
}

/** Çam Dalı: iğne yapraklı halka, üstte kar, altta kırmızı yemişler. */
function camDali(g: G, x: number, y: number, r: number, w: number) {
  const u = yer(x, y, r, w);
  halka(g, x, y, r, w, [[K, 2.15], [0x0f4a2c, 1.85]]);
  const n = 30;
  for (const [kat, renk, ic, uc] of [[0, 0x1b6e40, 0.5, 2.15], [1, 0x35a062, 0.35, 1.5]] as const)
    for (let i = 0; i < n; i++) {
      const a = rad(-90 + ((i + kat * 0.5) / n) * 360);
      const s = Math.cos(a) >= 0 ? 1 : -1; // iki yandan yukarı doğru yatar
      const e = -s * 0.13 * (r / (r + w)) * 1.4;
      g.fillStyle(renk, 1).fillPoints([u(a, ic, -0.5), u(a + e * 0.6, (ic + uc) / 2 + 0.1, -0.62), u(a + e, uc, 0), u(a + e * 0.6, (ic + uc) / 2 + 0.1, 0.62), u(a, ic, 0.5)], true);
    }
  halka(g, x, y, r, w, [[0x0b3a22, 0.5]]);
  // kar: üst yayda öbekler
  karYigini(g, u, w, [[-154, 0.45], [-146, 0.7], [-136, 0.95], [-125, 0.8], [-113, 1.15], [-99, 1.0], [-85, 1.3], [-71, 1.0], [-59, 1.12], [-47, 0.8], [-37, 0.88], [-28, 0.5]]);
  // yemişler: altta üçlü, iki yanda ikişer
  const yemis = [[90, 1.75, 0.95], [76, 1.15, 0.85], [104, 1.15, 0.85], [22, 1.2, 0.62], [10, 0.95, 0.52], [158, 1.2, 0.62], [170, 0.95, 0.52]];
  for (const [d, uz, b] of yemis) { const p = u(rad(d), uz); g.fillStyle(K, 1).fillCircle(p.x, p.y, w * (b + 0.3)); g.fillStyle(0xd8323a, 1).fillCircle(p.x, p.y, w * b); g.fillStyle(0xff9c94, 1).fillCircle(p.x - w * b * 0.3, p.y - w * b * 0.35, w * b * 0.3); }
}

/** Kar Parsı: benekli kürk halka, üstte iki kulak, altta halkayı tutan iki pati. */
function karParsi(g: G, x: number, y: number, r: number, w: number) {
  const u = yer(x, y, r, w);
  for (const d of [-127, -53]) {
    const p = u(rad(d), 1.9);
    g.fillStyle(K, 1).fillCircle(p.x, p.y, w * 2.85);
    g.fillStyle(0x4b5563, 1).fillCircle(p.x, p.y, w * 2.5);
    g.fillStyle(0xeaf0f5, 1).fillCircle(p.x, p.y, w * 2.05);
    const q = u(rad(d), 2.2);
    g.fillStyle(0xf0b9b4, 1).fillCircle(q.x, q.y, w * 1.3);
  }
  halka(g, x, y, r, w, [[K, 2.2], [0xb9c6d2, 1.85], [0xeaf0f5, 1.6], [0x4b5563, 0.55]]);
  // benek: halkaya yatık, ortası kum rengi; aralarda küçük noktalar
  const leke = (a: number, uz: number, en: number, boy: number, c: number) => { const l: Nokta[] = []; for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; const k = i % 3 ? 1 : 0.84; l.push(u(a, uz + Math.sin(t) * boy * k, Math.cos(t) * en * k)); } g.fillStyle(c, 1).fillPoints(l, true); };
  for (const s of [-1, 1]) {
    for (const [d, uz, en] of [[0, 1.12, 0.95], [22, 1.0, 0.8], [66, 1.12, 0.95], [88, 1.0, 0.85], [111, 1.15, 0.95], [133, 1.02, 0.7]]) {
      if (d === 0 && s < 0) continue;
      const a = rad(-90 + s * d); leke(a, uz, en, 0.46, 0x3f4855); leke(a, uz, en * 0.5, 0.2, 0xc9ab84);
    }
    for (const [d, uz] of [[11, 1.4], [77, 1.42], [99, 0.8], [122, 1.42], [56, 0.8]]) { const p = u(rad(-90 + s * d), uz); g.fillStyle(0x59636f, 1).fillCircle(p.x, p.y, w * 0.2); }
  }
  for (const d of [66, 114]) {
    const a = rad(d);
    const top = (uz: number, yan: number, b: number, c: number) => { const p = u(a, uz, yan); g.fillStyle(c, 1).fillCircle(p.x, p.y, w * b); };
    const tirnak: [number, number][] = [[0.35, -0.95], [0.05, 0], [0.35, 0.95]];
    top(1.5, 0, 1.72, K); for (const [uz, yan] of tirnak) top(uz, yan, 0.92, K);
    top(1.5, 0, 1.38, 0xf6f9fb); for (const [uz, yan] of tirnak) top(uz, yan, 0.6, 0xf6f9fb);
    top(1.75, 0, 0.5, 0x8c98a5);
  }
}

/** Kış Feneri: ahşap halka, çevresinde küçük ışıklar, tepede yanan fener. */
function kisFeneri(g: G, x: number, y: number, r: number, w: number) {
  const u = yer(x, y, r, w);
  halka(g, x, y, r, w, [[K, 2.15], [0x4a2a14, 1.82], [0x7b4a24, 1.58], [0x5a3318, 1.0], [0x2b170a, 0.55], [0xf2b84b, 0.32]]);
  const n = 14;
  for (let i = 1; i < n; i++) {
    const p = u(rad(-90 + (i / n) * 360), 1.18);
    g.fillStyle(0xffb43a, 0.35).fillCircle(p.x, p.y, w * 0.78);
    g.fillStyle(0xffd873, 1).fillCircle(p.x, p.y, w * 0.42);
    g.fillStyle(0xfffbe6, 1).fillCircle(p.x, p.y, w * 0.2);
  }
  // omuzlarda kar
  for (const s of [-1, 1]) karYigini(g, u, w, ([[17, 0.6], [25, 0.95], [35, 0.72], [44, 0.82], [53, 0.45]] as [number, number][]).map(([d, b]) => [-90 + s * d, b]));
  // fener
  const t = -Math.PI / 2;
  const q = (uz: number, yan: number) => u(t, uz * 0.92, yan);
  for (const [b, c] of [[2.2, 0.16], [1.7, 0.2]]) { const p = q(2.2, 0); g.fillStyle(0xffc14d, c).fillCircle(p.x, p.y, w * b); }
  const kutu = (a: number, b: number, e1: number, e2: number, c: number) => g.fillStyle(c, 1).fillPoints([q(a, -e1), q(b, -e2), q(b, e2), q(a, e1)], true);
  const p = q(4.05, 0);
  g.fillStyle(K, 1).fillCircle(p.x, p.y, w * 0.62);
  kutu(0.2, 3.5, 1.65, 1.5, K); kutu(2.85, 4.1, 2.0, 0.75, K);
  g.fillStyle(0xd9a441, 1).fillCircle(p.x, p.y, w * 0.34);
  kutu(0.5, 1.0, 1.4, 1.4, 0xb67a1e); kutu(1.0, 3.0, 1.12, 1.12, 0xffd261); kutu(3.0, 3.85, 1.65, 0.6, 0xd9a441);
  g.fillStyle(0xfff6cf, 1).fillPoints([q(1.05, -0.5), q(1.7, -0.62), q(2.75, 0), q(1.7, 0.62), q(1.05, 0.5)], true);
  g.fillStyle(0xff8a2a, 1).fillPoints([q(1.05, -0.28), q(1.5, -0.34), q(2.15, 0), q(1.5, 0.34), q(1.05, 0.28)], true);
}

/** Ateş ve Buz: solda alev dilleri, sağda buz kristalleri; halka da ikiye bölünür. */
function atesBuz(g: G, x: number, y: number, r: number, w: number) {
  const u = yer(x, y, r, w);
  const boy = (d: number) => 1.5 + 2.5 * Math.sin(rad(d)) ** 1.25; // d: yataydan yukarı derece
  const dizi = [24, 39, 54, 69, 82];
  const alev = (d: number, k: number, kis = 1) => { const a = rad(180 + d); const b = 1.2 + (boy(d) - 1.2) * kis + k; const e = 0.95 * kis + k; return [u(a, 0.9, -e), u(a, 1.35 + (b - 1.35) * 0.4, -e * 1.05), u(a + 0.05, 1.35 + (b - 1.35) * 0.72, -e * 0.35), u(a + 0.09, b, 0.15), u(a + 0.02, 1.35 + (b - 1.35) * 0.62, e * 0.7), u(a, 1.35 + (b - 1.35) * 0.3, e), u(a, 0.9, e)]; };
  const buz = (d: number, k: number) => { const a = rad(-d); const b = boy(d) + k; const e = 0.82 + k; return [u(a, 0.9, -e), u(a, b - 0.75, -e), u(a, b + k * 0.3, -0.12), u(a, b - 0.95, e), u(a, 0.9, e)]; };
  for (const d of dizi) g.fillStyle(K, 1).fillPoints(alev(d, 0.36), true).fillPoints(buz(d, 0.36), true);
  for (const d of dizi) {
    g.fillStyle(0xe2431e, 1).fillPoints(alev(d, 0), true);
    g.fillStyle(0xff9a2e, 1).fillPoints(alev(d, 0, 0.66), true);
    g.fillStyle(0x6fb4ee, 1).fillPoints(buz(d, 0), true);
    const a = rad(-d); const b = boy(d);
    g.fillStyle(0xe6f6ff, 1).fillPoints([u(a, 0.9, -0.82), u(a, b - 0.75, -0.82), u(a, b, -0.12), u(a, 0.9, -0.05)], true);
  }
  halka(g, x, y, r, w, [[K, 2.12]]);
  const yari = (s: number, d: number, c: number) => { const l: Nokta[] = []; for (let i = 0; i <= 40; i++) l.push(u(-Math.PI / 2 + s * (i / 40) * Math.PI, d)); g.fillStyle(c, 1).fillPoints(l, true); };
  for (const [d, a, b] of [[1.78, 0xa8230f, 0x2a62b8], [1.5, 0xf0641f, 0x7cc0f3], [0.98, 0xffb53a, 0xdff3ff], [0.6, 0x6a1408, 0x143a78]]) { yari(-1, d, a); yari(1, d, b); }
  const t = Math.PI / 2;
  const tas = (k: number) => [u(t, 0.1 - k), u(t, 1.25, 1.05 + k), u(t, 2.4 + k), u(t, 1.25, -1.05 - k)];
  g.fillStyle(K, 1).fillPoints(tas(0.4), true);
  g.fillStyle(0xffb53a, 1).fillPoints([u(t, 0.1), u(t, 1.25, 1.05), u(t, 2.4)], true);
  g.fillStyle(0x9fd6ff, 1).fillPoints([u(t, 0.1), u(t, 1.25, -1.05), u(t, 2.4)], true);
}

/** Kış çerçevelerinin çizimi (kimlik → çizim). */
export const KIS_CERCEVE: Readonly<Record<string, (g: G, x: number, y: number, r: number, w: number) => void>> = {
  'frame-kis-cam': camDali,
  'frame-kis-pars': karParsi,
  'frame-kis-isik': kuzeyCerceve,
  'frame-kis-fener': kisFeneri,
  'frame-kis-atesbuz': atesBuz,
  'frame-kis-kanat': buzKanadi,
};
