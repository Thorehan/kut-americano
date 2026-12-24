import type Phaser from 'phaser';

/**
 * Küt Pass ücretli yolunun iki kış çerçevesi (hud.ts `avatar` çizer): (x, y) dairenin ortası, r yarıçapı, w halka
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
export function buzKanadi(g: G, x: number, y: number, r: number, w: number) {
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
export function kuzeyCerceve(g: G, x: number, y: number, r: number, w: number) {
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
