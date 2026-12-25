/**
 * Küt Pass ücretli yolunun set dışı kış eşyaları: iki taş arkası ve bir masa örtüsü (çerçeveler ui/kisCerceve.ts'te,
 * ifadeler ui/kisCiz.ts'te). Hepsi durağan. Taş arkası 104 × 144 taşın panosuna kırpılmış bağlamda çizilir.
 */
type Ctx = CanvasRenderingContext2D;

const rad = (d: number) => (d * Math.PI) / 180;

/** Ayaz taş arkası: buz tutmuş cam; köşelerden içeri uzanan ayaz dalları, ortası sakin. */
export function ayazArka(c: Ctx) {
  const dal = (x: number, y: number, a: number, b: number, kat: number) => {
    const ex = x + Math.cos(a) * b, ey = y + Math.sin(a) * b;
    c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
    if (kat) for (const t of [0.32, 0.55, 0.77]) for (const s of [-1, 1]) dal(x + (ex - x) * t, y + (ey - y) * t, a + s * 0.85, b * 0.36 * (1.25 - t), kat - 1);
  };
  c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.92)';
  c.lineWidth = 1.5;
  for (const [x, y, a, b] of [[13, 13, 62, 50], [13, 13, 24, 40], [91, 124, 242, 50], [91, 124, 204, 40]]) dal(x, y, rad(a), b, 2);
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.1;
  for (const [x, y, a, b] of [[91, 13, 128, 26], [13, 124, 308, 26]]) dal(x, y, rad(a), b, 1);
}
/** Kutup Yıldızı taş arkası: gece göğünde ışık perdesi, ortada parlak yıldız, altta karlı tepe. */
export function kutupArka(c: Ctx) {
  for (const [x0, renk, al] of [[26, '87,224,176', 0.5], [52, '96,214,216', 0.4], [80, '150,130,255', 0.5]] as const) { // yumuşak ışık perdesi
    c.save(); c.translate(x0, 50); c.transform(1, 0, -0.18, 1, 0, 0); c.scale(0.42, 1); const q = c.createRadialGradient(0, 0, 1, 0, 0, 44); q.addColorStop(0, `rgba(${renk},${al})`); q.addColorStop(1, `rgba(${renk},0)`); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.fill(); c.restore();
  }
  c.fillStyle = '#ffffff';
  for (const [x, y, r] of [[26, 30, 1.1], [80, 28, 1.3], [32, 78, 1], [76, 74, 1.1], [64, 24, 0.9], [22, 56, 0.9], [84, 52, 0.9]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  c.fillStyle = '#9cc3ee'; c.beginPath(); c.moveTo(8, 128); c.lineTo(8, 108); c.lineTo(30, 92); c.lineTo(48, 107); c.lineTo(72, 88); c.lineTo(98, 110); c.lineTo(98, 128); c.closePath(); c.fill();
  c.fillStyle = '#ffffff'; for (const l of [[30, 92, 22, 98, 28, 99, 32, 97, 37, 98.5], [72, 88, 62, 96, 69, 98, 74, 95.5, 82, 96.5]]) { c.beginPath(); for (let i = 0; i < l.length; i += 2) c[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]); c.closePath(); c.fill(); }
  const yildiz = (R: number, ic: number, n: number, renk: string, dn = 0) => { c.fillStyle = renk; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + dn + (i * Math.PI) / n, q = i % 2 ? ic : R; c[i ? 'lineTo' : 'moveTo'](52 + Math.cos(a) * q, 56 + Math.sin(a) * q); } c.closePath(); c.fill(); };
  const h = c.createRadialGradient(52, 56, 2, 52, 56, 30); h.addColorStop(0, 'rgba(255,255,255,0.6)'); h.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = h; c.fillRect(20, 24, 64, 64);
  yildiz(13, 3.2, 4, '#bfe3ff', Math.PI / 4); yildiz(25, 4.2, 4, '#ffffff'); yildiz(6, 3, 4, '#ffe7a3');
}

/** Donmuş Göl masası: sakin buz, kenarlardan giren ince çatlaklar, ortası boş. `delikler`: atılan taş yuvaları (çatlak girmez). */
export function golMasa(c: Ctx, x0: number, y0: number, w: number, h: number, k: number, delikler: readonly (readonly [number, number, number, number])[]) {
  c.save();
  c.translate(x0, y0);
  for (const [px, renk, al] of [[0.18, '98,232,190', 0.26], [0.52, '120,215,235', 0.16], [0.86, '165,140,255', 0.24]] as const) { const p = c.createRadialGradient(px * w, -h * 0.12, 2, px * w, -h * 0.12, w * 0.3); p.addColorStop(0, `rgba(${renk},${al})`); p.addColorStop(1, `rgba(${renk},0)`); c.fillStyle = p; c.fillRect(0, 0, w, h); }
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const cat = (x: number, y: number, a: number, b: number, kal: number, kat: number) => {
    const l: number[][] = [[x, y]]; let q = a; const n = 5;
    for (let i = 0; i < n; i++) { q += (rnd() - 0.5) * 0.7; x += Math.cos(q) * (b / n); y += Math.sin(q) * (b / n); l.push([x, y]); if (kat && i && i < 4 && rnd() > 0.35) cat(x, y, q + (rnd() > 0.5 ? 0.8 : -0.8), b * 0.42, kal * 0.65, kat - 1); }
    for (const [dy, renk, m] of [[1.2 * k, 'rgba(4,26,44,0.35)', 1.6], [0, 'rgba(225,246,255,0.42)', 1]] as const) { c.strokeStyle = renk; c.lineWidth = kal * m; c.beginPath(); l.forEach((e, i) => c[i ? 'lineTo' : 'moveTo'](e[0], e[1] + dy)); c.stroke(); }
  };
  c.save();
  if (delikler.length) {
    c.beginPath();
    c.rect(0, 0, w, h);
    for (const [hx, hy, hw, hh] of delikler) c.rect(hx - x0 - 6, hy - y0 - 6, hw + 12, hh + 12);
    c.clip('evenodd');
  }
  for (const [x, y, a, b] of [[0, 0.3, 14, 0.24], [0.16, 0, 62, 0.2], [1, 0.62, 190, 0.25], [0.82, 1, 238, 0.2], [1, 0.12, 156, 0.16], [0, 0.86, -22, 0.17]]) cat(x * w, y * h, rad(a), b * w, 1.5 * k, 2);
  c.restore();
  const v = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62); v.addColorStop(0, 'rgba(235,250,255,0)'); v.addColorStop(1, 'rgba(235,250,255,0.13)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  c.restore();
}
