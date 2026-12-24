/**
 * Kış Sarayı: Küt Pass'in ücretli kış setinin çizimleri (kimlikler `…-kis-ustun`). Ücretsiz Kış Masalı'nın altın
 * renklisi değil, ayrı bir set: lacivert mine, sedef, gümüş, kesme kristal, altın işleme ve kuzey ışığı.
 * Hepsi durağandır. Taş, taş arkası, masa ve ıstaka tabanlığı burada; çerçeve ui/hud.ts'te.
 */
type Ctx = CanvasRenderingContext2D;

const ALTIN = '#e6bd5c';
const ALTIN_KOYU = '#8a6414';

function kutuYol(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Kesme kristal: dört yüzlü eşkenar dörtgen (merkez, yarı en, yarı boy, dönüş). */
export function kristal(ctx: Ctx, cx: number, cy: number, en: number, boy: number, aci = 0, kenar = ALTIN_KOYU, kalin = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aci);
  const u: [number, number][] = [[0, -boy], [en, 0], [0, boy], [-en, 0]];
  ['#ffffff', '#5c9fe0', '#a5d4f8', '#d8efff'].forEach((renk, i) => {
    const a = u[[0, 1, 2, 3][i]];
    const b = u[[1, 2, 3, 0][i]];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.closePath();
    ctx.fillStyle = renk;
    ctx.fill();
  });
  ctx.beginPath();
  u.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.strokeStyle = kenar;
  ctx.lineWidth = kalin;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** On iki kollu kar tanesi: altı uzun dallı, altı kısa kol. */
function kristalTane(ctx: Ctx, cx: number, cy: number, r: number, renk: string, kalin: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = renk;
  ctx.lineCap = 'round';
  ctx.lineWidth = kalin;
  for (let i = 0; i < 12; i++) {
    const uzun = i % 2 === 0;
    ctx.save();
    ctx.rotate((i * Math.PI) / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * (uzun ? 1 : 0.5));
    if (uzun)
      for (const [t, b] of [[0.5, 0.3], [0.74, 0.22]])
        for (const s of [-1, 1]) {
          ctx.moveTo(0, -r * t);
          ctx.lineTo(s * r * b * 0.8, -r * (t + b * 0.62));
        }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Kuzey ışığı perdesi: üstü sönen dikey ışınlar, tabanı dalgalı. */
function perde(ctx: Ctx, x: number, w: number, taban: number, boy: number, dalga: number, renk1: number[], renk2: number[], guc: number, faz: number) {
  const n = Math.max(64, Math.round(w / 5));
  const adim = w / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const alt = taban + Math.sin(t * 7 + faz) * dalga + Math.sin(t * 15 + faz * 2) * dalga * 0.3;
    const ust = alt - boy * (0.72 + 0.28 * Math.sin(t * 23 + faz * 3));
    const a = guc * Math.sin(Math.PI * t) * (0.8 + 0.2 * Math.sin(t * 41 + faz));
    const c = renk1.map((v, j) => Math.round(v + (renk2[j] - v) * t)).join(',');
    const g = ctx.createLinearGradient(0, ust, 0, alt);
    g.addColorStop(0, `rgba(${c},0)`);
    g.addColorStop(0.78, `rgba(${c},${a})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x + i * adim, ust, adim + 0.5, alt - ust);
  }
}
const YESIL = [116, 246, 200];
const MOR = [186, 146, 255];
const MAVI = [120, 200, 255];

/** Taş yüzü: sedef parıltısı, ince altın çerçeve, dört köşede kristal. Sayının ve renk noktasının yeri boş kalır. */
export function sarayTas(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  kutuYol(ctx, x, y, w, h, 14);
  ctx.clip();
  const sedef = ctx.createLinearGradient(x, y, x + w, y + h);
  for (const [at, c] of [[0, '255,190,226'], [0.22, '255,255,255'], [0.42, '170,232,228'], [0.6, '255,255,255'], [0.8, '204,184,255'], [1, '170,226,240']] as const) sedef.addColorStop(at, `rgba(${c},0.3)`);
  ctx.fillStyle = sedef;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  const halka = ctx.createLinearGradient(x, y, x + w, y + h);
  for (const [at, c] of [[0, '#fff2ba'], [0.3, '#d9a63a'], [0.5, '#a5741a'], [0.68, '#f6d879'], [1, '#8a5f12']] as const) halka.addColorStop(at, c);
  ctx.beginPath();
  kutuYol(ctx, x, y, w, h, 14);
  kutuYol(ctx, x + 5, y + 5, w - 10, h - 10, 10);
  ctx.fillStyle = halka;
  ctx.fill('evenodd');
  ctx.beginPath();
  kutuYol(ctx, x + 5, y + 5, w - 10, h - 10, 10);
  ctx.strokeStyle = 'rgba(120,82,16,0.75)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const cx = sx ? x + w - 11 : x + 11;
    const cy = sy ? y + h - 11 : y + 11;
    kristal(ctx, cx, cy, 6, 10, (sx === sy ? -1 : 1) * (Math.PI / 4), ALTIN_KOYU, 1.4);
  }
}

/** Taş arkası panosu: altın kafes önünde saray penceresi, camında kuzey ışığı, ortada kristal kar tanesi. */
export function sarayArka(ctx: Ctx, w: number, h: number) {
  const cx = w / 2;
  const x0 = 19;
  const y0 = 18;
  const pw = w - 38;
  const ph = h - 44;
  ctx.save();
  ctx.beginPath();
  kutuYol(ctx, x0, y0, pw, ph, 6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(230,189,92,0.55)';
  ctx.lineWidth = 1.2;
  for (let d = -ph; d < pw + ph; d += 9) {
    ctx.beginPath();
    ctx.moveTo(x0 + d, y0);
    ctx.lineTo(x0 + d + ph, y0 + ph);
    ctx.moveTo(x0 + d, y0 + ph);
    ctx.lineTo(x0 + d + ph, y0);
    ctx.stroke();
  }
  ctx.restore();
  const alt = y0 + ph - 5;
  const pencere = (p: number) => {
    const s = 26 - p;
    ctx.beginPath();
    ctx.moveTo(cx - s, alt - p);
    ctx.lineTo(cx - s, 58);
    ctx.bezierCurveTo(cx - s, 40, cx - 8, 40 + p * 0.6, cx, 23 + p * 1.5);
    ctx.bezierCurveTo(cx + 8, 40 + p * 0.6, cx + s, 40, cx + s, 58);
    ctx.lineTo(cx + s, alt - p);
    ctx.closePath();
  };
  pencere(0);
  const cam = ctx.createLinearGradient(0, 24, 0, alt);
  cam.addColorStop(0, '#0a1440');
  cam.addColorStop(0.6, '#1b3f92');
  cam.addColorStop(1, '#2f63b8');
  ctx.fillStyle = cam;
  ctx.fill();
  ctx.save();
  ctx.clip();
  perde(ctx, cx - 40, 80, 74, 42, 5, YESIL, MOR, 0.75, 0.6);
  perde(ctx, cx - 40, 80, 104, 34, 4, MAVI, MOR, 0.4, 2.1);
  ctx.restore();
  pencere(0);
  ctx.strokeStyle = ALTIN;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke();
  pencere(3.4);
  ctx.strokeStyle = 'rgba(255,240,190,0.7)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  const cy = 76;
  kristalTane(ctx, cx, cy, 21, 'rgba(8,18,56,0.55)', 5);
  kristalTane(ctx, cx, cy, 20.5, '#ffffff', 2.4);
  kristal(ctx, cx, cy, 5, 6.5, 0, '#8fc4ee', 1);
}

/**
 * Masa işlemesi: üstte belirgin kuzey ışığı, kenarda çift altın çizgi arasında altın kar taneleri, köşelerde kristal.
 * Orta alan boş kalır. `delikler`: atılan taş yuvaları (yalnız gerçek masada); işleme içlerine girmez.
 */
export function sarayCuha(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, k: number, delikler: readonly (readonly [number, number, number, number])[]) {
  const ay = ctx.createRadialGradient(x + w * 0.5, y - h * 0.1, 10 * k, x + w * 0.5, y, w * 0.6);
  ay.addColorStop(0, 'rgba(170,200,255,0.2)');
  ay.addColorStop(1, 'rgba(170,200,255,0)');
  ctx.fillStyle = ay;
  ctx.fillRect(x, y, w, h);
  perde(ctx, x, w, y + h * 0.36, h * 0.34, h * 0.035, YESIL, MOR, 0.52, 0.4);
  perde(ctx, x + w * 0.1, w * 0.8, y + h * 0.27, h * 0.26, h * 0.04, MAVI, MOR, 0.36, 2.6);
  let tohum = 11;
  const rnd = () => ((tohum = (tohum * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.4})`;
    ctx.beginPath();
    ctx.arc(x + rnd() * w, y + rnd() * h * 0.32, (0.7 + rnd()) * Math.max(0.5, k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  if (delikler.length) {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    for (const [hx, hy, hw, hh] of delikler) ctx.rect(hx - 6, hy - 6, hw + 12, hh + 12);
    ctx.clip('evenodd');
  }
  const i1 = 11 * k;
  const i2 = 31 * k;
  const ort = (i1 + i2) / 2;
  ctx.fillStyle = 'rgba(8,16,48,0.42)';
  ctx.beginPath();
  kutuYol(ctx, x + i1, y + i1, w - 2 * i1, h - 2 * i1, Math.max(3, r - i1));
  kutuYol(ctx, x + i2, y + i2, w - 2 * i2, h - 2 * i2, Math.max(3, r - i2 * 0.7));
  ctx.fill('evenodd');
  for (const [i, lw, a] of [[i1, 2.2, 0.95], [i2, 1.3, 0.75]]) {
    ctx.beginPath();
    kutuYol(ctx, x + i, y + i, w - 2 * i, h - 2 * i, Math.max(3, r - i * (i === i1 ? 1 : 0.7)));
    ctx.strokeStyle = `rgba(230,189,92,${a})`;
    ctx.lineWidth = Math.max(0.8, lw * k);
    ctx.stroke();
  }
  // kenar işlemesi: kar tanesi ile küçük altın baklava sırayla
  const tane = Math.max(2.6, 7.5 * k);
  const dizi = (uz: number, yer: (t: number) => [number, number]) => {
    const pay = 64 * k;
    const n = Math.max(2, Math.round((uz - 2 * pay) / (58 * k) / 2) * 2);
    for (let i = 0; i <= n; i++) {
      const [px, py] = yer(pay + ((uz - 2 * pay) * i) / n);
      if (i % 2 === 0) kristalTane(ctx, px, py, tane, 'rgba(246,216,132,0.95)', Math.max(0.6, 1.2 * k));
      else {
        ctx.fillStyle = 'rgba(230,189,92,0.85)';
        ctx.beginPath();
        ctx.moveTo(px, py - 4 * k);
        ctx.lineTo(px + 4 * k, py);
        ctx.lineTo(px, py + 4 * k);
        ctx.lineTo(px - 4 * k, py);
        ctx.closePath();
        ctx.fill();
      }
    }
  };
  dizi(w, (t) => [x + t, y + ort]);
  dizi(w, (t) => [x + t, y + h - ort]);
  dizi(h, (t) => [x + ort, y + t]);
  dizi(h, (t) => [x + w - ort, y + t]);
  ctx.restore();
  const kose = i1 + Math.max(3, r - i1) * 0.3 + 7 * k;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]])
    kristal(ctx, sx ? x + w - kose : x + kose, sy ? y + h - kose : y + kose, Math.max(3, 9 * k), Math.max(4.6, 15 * k), (sx === sy ? -1 : 1) * (Math.PI / 4), ALTIN, Math.max(0.8, 1.8 * k));
}

/** Istaka tabanlığı: lacivert lake şeritte kristal ve altın kar tanesi dizisi, üstünde gümüş çizgi. */
export function sarayTabanlik(ctx: Ctx, w: number, y0: number, bh: number, k: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
  g.addColorStop(0, '#1a2c6c');
  g.addColorStop(1, '#070d26');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, w, bh);
  const cy = y0 + bh * 0.53;
  const hucre = Math.max(7, bh * 1.55);
  const n = Math.max(2, Math.floor((w - bh * 2.4) / hucre / 2) * 2);
  const bas = (w - n * hucre) / 2;
  for (let i = 0; i <= n; i++) {
    const x = bas + i * hucre;
    if (i % 2 === 0) kristal(ctx, x, cy, bh * 0.23, bh * 0.36, 0, 'rgba(226,236,250,0.9)', Math.max(0.5, 0.8 * k));
    else kristalTane(ctx, x, cy, bh * 0.36, '#f2d27c', Math.max(0.6, 1.2 * k));
  }
  ctx.fillStyle = 'rgba(236,243,253,0.95)';
  ctx.fillRect(0, y0, w, Math.max(1, 1.8 * k));
}

/** Setin arkasındaki durağan kuzey ışığı (Pass ekranı): kenarları tümüyle sönen ışık. */
export function sarayIsik(ctx: Ctx, w: number, h: number) {
  perde(ctx, 0, w, h * 0.72, h * 0.62, h * 0.07, YESIL, MOR, 0.7, 0.3);
  perde(ctx, w * 0.06, w * 0.88, h * 0.92, h * 0.6, h * 0.06, MAVI, MOR, 0.5, 2.4);
}
