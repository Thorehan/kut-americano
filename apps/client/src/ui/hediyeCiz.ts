import Phaser from 'phaser';

type Nokta = [number, number];

/**
 * Hediye simgesi (§ hediyeler): merkez (x, y), yarıçap r (r = 40 ≈ 80 px). Kendi çizimimiz, dış görsel yok.
 * Kimlikler çekirdekteki GIFTS ile aynı; bilinmeyen kimlikte hediye paketi çizilir.
 */
export function hediyeCiz(s: Phaser.Scene, gift: string, x: number, y: number, r = 40): Phaser.GameObjects.Graphics {
  const id = CIZILEN.includes(gift) ? gift : 'paket';
  const g = s.add.graphics();
  const k = r / 40;
  const P = (a: number, b: number): Nokta => [x + a * k, y + b * k];
  const elips = (a: number, b: number, w: number, h: number, c: number, al = 1) => void g.fillStyle(c, al).fillEllipse(...P(a, b), w * k, h * k);
  const daire = (a: number, b: number, rr: number, c: number, al = 1) => void g.fillStyle(c, al).fillCircle(...P(a, b), rr * k);
  const kutu = (a: number, b: number, w: number, h: number, c: number, rr = 4, al = 1) =>
    void g.fillStyle(c, al).fillRoundedRect(...P(a - w / 2, b - h / 2), w * k, h * k, rr * k);
  const cokgen = (pts: Nokta[], c: number, al = 1) => void g.fillStyle(c, al).fillPoints(pts.map(([a, b]) => new Phaser.Math.Vector2(a, b)), true);
  elips(0, 30, 62, 12, 0x000000, 0.25);
  if (id === 'cay') {
    elips(0, 26, 56, 12, 0xd9c7a3);
    elips(0, 24, 50, 9, 0xf3e6c8);
    cokgen([P(-15, -26), P(15, -26), P(9, -6), P(15, 22), P(-15, 22), P(-9, -6)], 0xfff8ea, 0.95);
    cokgen([P(-13, -18), P(13, -18), P(8, -6), P(13, 20), P(-13, 20), P(-8, -6)], 0xb3261e, 1);
    g.fillStyle(0xffffff, 0.45);
    g.fillRect(...P(-10, -14), 3 * k, 30 * k);
    g.lineStyle(2 * k, 0xffffff, 0.5);
    g.strokeEllipse(...P(0, -24), 30 * k, 6 * k);
  }
  if (id === 'simit') {
    g.lineStyle(19 * k, 0x9a4f16, 1).strokeCircle(...P(0, 2), 20.5 * k);
    g.lineStyle(19 * k, 0xc8732a, 1).strokeCircle(...P(0, 0), 20.5 * k);
    g.lineStyle(3 * k, 0x7a3a0c, 0.6);
    g.strokeCircle(...P(0, 0), 21 * k);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, rr = 16 + (i % 3) * 5; daire(Math.cos(a) * rr, Math.sin(a) * rr, 1.8, 0xfff1c9); }
  }
  if (id === 'lokum') {
    for (const [a, b, c] of [[-14, 10, 0xf27fa6], [14, 10, 0xf6a6c1], [0, -10, 0xe8628f]]) { kutu(a, b + 3, 26, 24, 0xb8466c, 6); kutu(a, b, 26, 24, c, 6); kutu(a - 4, b - 6, 12, 5, 0xffffff, 2, 0.55); for (let i = 0; i < 5; i++) daire(a - 9 + i * 4.5, b + 8 - (i % 2) * 12, 1.4, 0xffffff, 0.9); }
  }
  if (id === 'kahve') {
    elips(0, 22, 60, 13, 0xb9d6e6);
    elips(0, 20, 54, 10, 0xe9f3f8);
    kutu(0, 2, 34, 34, 0xffffff, 8);
    g.lineStyle(5 * k, 0xffffff, 1);
    g.strokeCircle(...P(21, 0), 8 * k);
    elips(0, -14, 34, 9, 0x5a2e12);
    elips(-3, -15, 16, 4, 0xc28a52);
    g.lineStyle(2 * k, 0x2f8fbf, 0.9);
    g.lineBetween(...P(-15, 6), ...P(15, 6));
    daire(0, 6, 3, 0x2f8fbf);
  }
  if (id === 'gul') {
    g.lineStyle(4 * k, 0x2f7d32, 1);
    g.lineBetween(...P(0, 0), ...P(2, 32));
    elips(9, 16, 14, 8, 0x3f9a43);
    daire(0, -10, 20, 0x9e1b2c);
    daire(-6, -14, 12, 0xd0263c);
    daire(6, -8, 11, 0xc11f35);
    daire(0, -12, 7, 0x7d1222);
    g.lineStyle(2 * k, 0xff8a9a, 0.6);
    g.strokeCircle(...P(-2, -12), 10 * k);
  }
  if (id === 'lale') {
    for (const [dx, c] of [[-16, 0xe53935], [0, 0xffb300], [16, 0xd81b60]]) { g.lineStyle(3 * k, 0x2f7d32, 1); g.lineBetween(...P(dx, -6), ...P(dx * 0.3, 28)); cokgen([P(dx - 9, -26), P(dx - 3, -18), P(dx, -28), P(dx + 3, -18), P(dx + 9, -26), P(dx + 8, -8), P(dx, -2), P(dx - 8, -8)], c, 1); } kutu(0, 24, 30, 12, 0xffffff, 4);
    g.fillStyle(0xd32f2f, 1);
    g.fillRect(...P(-15, 22), 30 * k, 4 * k);
  }
  if (id === 'ayi') {
    const c = 0xb07a45, d = 0x8a5a2e;
    daire(-17, -22, 9, d);
    daire(17, -22, 9, d);
    daire(0, 14, 22, c);
    daire(0, -10, 18, c);
    daire(-17, -22, 5, 0xe2b48a);
    daire(17, -22, 5, 0xe2b48a);
    elips(0, -4, 16, 11, 0xe2b48a);
    daire(-6, -13, 2.6, 0x2a1406);
    daire(6, -13, 2.6, 0x2a1406);
    daire(0, -6, 3, 0x2a1406);
    daire(-22, 12, 7, d);
    daire(22, 12, 7, d);
    daire(-11, 32, 8, d);
    daire(11, 32, 8, d);
    elips(0, 14, 22, 18, 0xe2b48a);
    g.fillStyle(0xd32f2f, 1);
    g.fillTriangle(...P(-10, 1), ...P(0, 5), ...P(-10, 9));
    g.fillTriangle(...P(10, 1), ...P(0, 5), ...P(10, 9));
  }
  if (id === 'paket') {
    kutu(0, 8, 54, 40, 0x6a3fb5, 5);
    kutu(0, -12, 60, 14, 0x8e5fe0, 4);
    g.fillStyle(0xffd35a, 1);
    g.fillRect(...P(-5, -19), 10 * k, 47 * k);
    g.fillRect(...P(-30, -14), 60 * k, 6 * k);
    elips(-11, -24, 20, 12, 0xffc845);
    elips(11, -24, 20, 12, 0xffc845);
    daire(0, -22, 5, 0xe0a020);
    for (const [a, b] of [[-20, 12], [18, 18], [-8, 22]]) daire(a, b, 2.5, 0xffffff, 0.7);
  }
  if (id === 'nazar') {
    daire(0, 0, 32, 0x1452a8);
    daire(0, 0, 22, 0xffffff);
    daire(0, 0, 14, 0x41b6ff);
    daire(0, 0, 7, 0x0b1a3a);
    daire(-12, -14, 6, 0xffffff, 0.7);
    g.lineStyle(3 * k, 0xd6b25a, 1);
    g.strokeCircle(...P(0, 0), 32 * k);
  }
  if (id === 'altinOkey') {
    kutu(0, 4, 46, 60, 0x9a6a10, 7);
    kutu(0, 0, 46, 60, 0xffc845, 7);
    kutu(0, -2, 38, 50, 0xffe08a, 5);
    const st = (a: number, b: number, rr: number) => { const pts: Nokta[] = []; for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? rr * 0.55 : rr; pts.push(P(a + Math.cos(an) * q, b + Math.sin(an) * q)); } cokgen(pts, 0x1f7a3a); };
    st(0, -4, 15);
    daire(0, -4, 5, 0xffe08a);
    g.lineStyle(2 * k, 0xffffff, 0.7);
    g.lineBetween(...P(-14, -24), ...P(-4, -24));
  }
  if (id === 'semaver') {
    kutu(0, 30, 40, 8, 0x7c8a96, 3);
    kutu(0, 24, 26, 8, 0x9aa8b4, 3);
    elips(0, 6, 46, 40, 0xc9d3dc);
    elips(-6, 0, 18, 22, 0xffffff, 0.55);
    kutu(0, -18, 24, 12, 0xaeb9c4, 3);
    elips(0, -26, 22, 8, 0x8e9ba7);
    kutu(0, -30, 6, 6, 0xffc845, 2);
    g.lineStyle(4 * k, 0x8e9ba7, 1);
    g.strokeEllipse(...P(-27, 4), 10 * k, 18 * k);
    g.strokeEllipse(...P(27, 4), 10 * k, 18 * k);
    kutu(16, 16, 12, 4, 0xffc845, 2);
    elips(0, -38, 18, 8, 0xb3261e);
    elips(0, -40, 14, 5, 0xe57373);
  }
  if (id === 'hali') {
    cokgen([P(-36, -14), P(-12, -20), P(12, -10), P(36, -16), P(36, 14), P(12, 20), P(-12, 10), P(-36, 16)], 0x8b1e2d, 1);
    cokgen([P(-28, -8), P(-12, -12), P(12, -3), P(28, -8), P(28, 8), P(12, 13), P(-12, 4), P(-28, 9)], 0xffc845, 1);
    cokgen([P(-20, -3), P(-12, -5), P(12, 3), P(20, -1), P(20, 3), P(12, 7), P(-12, -1), P(-20, 3)], 0x1452a8, 1);
    g.lineStyle(2 * k, 0xfff1c9, 0.9);
    for (let i = 0; i < 6; i++) { g.lineBetween(...P(-36, -12 + i * 5), ...P(-42, -12 + i * 5)); g.lineBetween(...P(36, -14 + i * 5), ...P(42, -14 + i * 5)); } for (const [a, b] of [[-30, -28], [24, -30], [38, -26]]) daire(a, b, 2, 0xfff1c9, 0.9);
  }
  return g;
}

const CIZILEN = ['cay', 'simit', 'lokum', 'kahve', 'gul', 'lale', 'ayi', 'paket', 'nazar', 'altinOkey', 'semaver', 'hali'];
