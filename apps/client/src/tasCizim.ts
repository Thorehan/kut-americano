/**
 * Yeni ıstakaların eşi olan taş yüzleri ve taş arkaları. Sade çizim dili: bir eşyada tek süs, en çok üç renk,
 * telefonda seçilmeyen ayrıntı yok. Taş süsü yüzün dış hattından en çok 8 piksel içeri girer (köşe süsü 22);
 * sayı, renk noktası ve okey serbest kalır. Hepsi durağan. Ölçüler 104 × 144 taş dokusunun pikselidir.
 */
type Ctx = CanvasRenderingContext2D;
type Dolgu = string | CanvasGradient;
type Nokta = readonly [number, number];

const TAM = Math.PI * 2;
// taş yüzünün dış hattı (textures.ts tileBody ile aynı)
export const X = 4, Y = 3, W = 96, H = 130;

/** Renkler çizgi boyunca eşit aralıkla dizilir. */
export const gecis = (c: Ctx, x0: number, y0: number, x1: number, y1: number, ...renk: string[]) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  renk.forEach((k, i) => g.addColorStop(i / (renk.length - 1), k));
  return g;
};
export const daire = (c: Ctx, x: number, y: number, r: number, f: Dolgu) => {
  c.beginPath();
  c.arc(x, y, r, 0, TAM);
  c.fillStyle = f;
  c.fill();
};
export const cokgen = (c: Ctx, l: readonly Nokta[], f: Dolgu) => {
  c.beginPath();
  l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = f;
  c.fill();
};
/** n uçlu yıldızın köşeleri; ic: iç yarıçapın dışa oranı. */
const yildiz = (x: number, y: number, R: number, ic: number, n: number): Nokta[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? R * ic : R;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
  });

/** Yüzün dış hattının t piksel içindeki yuvarlak köşeli yol (yola eklenir). */
const hat = (c: Ctx, t: number) => {
  const x = X + t, y = Y + t, w = W - 2 * t, h = H - 2 * t, r = t ? Math.max(6, 14 - t * 0.8) : 14;
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};
/** Dış hattan t piksel içeri giren halka. */
export const halka = (c: Ctx, t: number, f: Dolgu) => {
  c.beginPath();
  hat(c, 0);
  hat(c, t);
  c.fillStyle = f;
  c.fill('evenodd');
};
export const cizgi = (c: Ctx, t: number, renk: string, en: number) => {
  c.beginPath();
  hat(c, t);
  c.strokeStyle = renk;
  c.lineWidth = en;
  c.stroke();
};
/** Dört köşeye aynalayarak çizer (köşe yerelde 0,0; içeri doğru artı). */
const koseler = (c: Ctx, ciz: () => void) => {
  for (const [x, y, sx, sy] of [[X, Y, 1, 1], [X + W, Y, -1, 1], [X, Y + H, 1, -1], [X + W, Y + H, -1, -1]]) {
    c.save();
    c.translate(x, y);
    c.scale(sx, sy);
    ciz();
    c.restore();
  }
};

// ───── taş yüzleri

/** Ceviz halka, ince açık çizgi, köşelerde birer üçgen kakma. */
export function kundekariTas(c: Ctx) {
  halka(c, 6, '#7a4623');
  cizgi(c, 6, '#e6bd84', 1.4);
  koseler(c, () => cokgen(c, [[6, 6], [17, 6], [6, 17]], '#7a4623'));
}
/** Mor halka, gümüş tel, köşelerde birer gümüş boncuk. */
export function telkariTas(c: Ctx) {
  halka(c, 5.5, '#4e3160');
  cizgi(c, 6.4, '#c3cad6', 2);
  koseler(c, () => {
    daire(c, 9, 9, 4.4, '#c3cad6');
    daire(c, 9, 9, 3, '#ffffff');
  });
}
/** Turkuaz halka, altın çizgi, köşelerde birer altın kelebek köşebent. */
export function firuzeTas(c: Ctx) {
  halka(c, 6.5, gecis(c, 0, Y, 0, Y + H, '#3cc9c2', '#1b9a98'));
  cizgi(c, 7, '#d9b25a', 1.6);
  c.save();
  c.beginPath();
  hat(c, 0);
  c.clip();
  koseler(c, () => {
    c.beginPath();
    c.moveTo(-2, 21);
    c.quadraticCurveTo(7, 20, 9, 9);
    c.quadraticCurveTo(20, 7, 21, -2);
    c.lineTo(-2, -2);
    c.closePath();
    c.fillStyle = gecis(c, 0, 0, 16, 16, '#f8e2a0', '#cf9f3e');
    c.fill();
    c.strokeStyle = '#8a6420';
    c.lineWidth = 1.2;
    c.stroke();
  });
  c.restore();
}
/** Kehribar halka, köşelerde boncuktan çıkan ikişer yaprak. */
export function kehribarTas(c: Ctx) {
  halka(c, 6.5, gecis(c, X, Y, X + W, Y + H, '#ffc04e', '#ee9526', '#c9620f'));
  cizgi(c, 2.2, 'rgba(255,246,206,0.75)', 1.2);
  koseler(c, () => {
    for (const [a, b] of [[0.12, 1], [Math.PI / 2 - 0.12, -1]]) {
      c.save();
      c.translate(7, 7);
      c.rotate(a);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(7, -5.4 * b, 15, 0);
      c.quadraticCurveTo(7, 3.4 * b, 0, 0);
      c.closePath();
      c.fillStyle = '#e0831c';
      c.fill();
      c.strokeStyle = '#9a4a0c';
      c.lineWidth = 1;
      c.stroke();
      c.restore();
    }
    daire(c, 8, 8, 3.2, '#ffcf70');
    c.strokeStyle = '#9a4a0c';
    c.lineWidth = 1;
    c.stroke();
  });
}
/** Gece moru yüz, altın kenar, köşelerde birer dört uçlu yıldız. */
export function samanyoluTas(c: Ctx) {
  halka(c, 5, '#5a48b8');
  cizgi(c, 0.9, '#f0ce78', 1.6);
  koseler(c, () => cokgen(c, yildiz(10, 10, 7.5, 0.32, 4), '#ffe7a0'));
}

// ───── taş arkaları: panoya kırpılmış bağlamda (x 12–92, y 11–125; ortası 52, 68), düz zemin üstünde tek motif

/** İç içe sekiz köşeli kakma yıldız. */
export function kundekariArka(c: Ctx) {
  cokgen(c, yildiz(52, 68, 33, 0.72, 8), '#e8c08a');
  cokgen(c, yildiz(52, 68, 26.5, 0.72, 8), '#6c3d1e');
  cokgen(c, yildiz(52, 68, 13, 0.62, 8), '#e8c08a');
}
/** Basamaklı kilim göbeği. */
export function kilimArka(c: Ctx) {
  const basamak = (n: number, renk: string) => {
    c.fillStyle = renk;
    for (let i = -n; i <= n; i++) {
      const g = ((n - Math.abs(i)) * 2 + 1) * 8;
      c.fillRect(52 - g / 2, 68 + (i - 0.5) * 8, g, 8.3);
    }
  };
  basamak(4, '#f3e3c2');
  basamak(3, '#274a78');
  basamak(1, '#f3e3c2');
}
/** Gümüş telden altı yapraklı çiçek. */
export function telkariArka(c: Ctx) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = '#dfe4ec';
  c.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    c.save();
    c.translate(52, 68);
    c.rotate((i * TAM) / 6);
    c.beginPath();
    c.moveTo(0, -7);
    c.bezierCurveTo(-14, -15, -11, -28, 0, -32);
    c.bezierCurveTo(11, -28, 14, -15, 0, -7);
    c.stroke();
    c.restore();
  }
  daire(c, 52, 68, 6.5, '#dfe4ec');
}
/** Üç ebru dalgası. */
export function ebruArka(c: Ctx) {
  c.fillStyle = gecis(c, 0, 11, 0, 125, '#226874', '#174f5a');
  c.fillRect(8, 8, 90, 122);
  const dalga = (y: number, k: number, renk: string) => {
    const alt = y + k;
    c.beginPath();
    c.moveTo(4, y);
    c.bezierCurveTo(30, y - 26, 48, y + 24, 100, y - 14);
    c.lineTo(100, alt - 14);
    c.bezierCurveTo(48, alt + 24, 30, alt - 26, 4, alt);
    c.closePath();
    c.fillStyle = renk;
    c.fill();
  };
  dalga(40, 15, '#4fb3aa');
  dalga(62, 6, '#f1e4c6');
  dalga(82, 20, '#4fb3aa');
}
/** Turkuaz su, köpük çizgisi, kumsal. */
export function koyArka(c: Ctx) {
  c.fillStyle = gecis(c, 12, 11, 60, 125, '#14809c', '#46c3bd');
  c.fillRect(8, 8, 90, 122);
  const kiyi = (d: number, renk: string) => {
    c.beginPath();
    c.moveTo(100, 134);
    c.lineTo(6, 134);
    c.lineTo(6, 104 + d);
    c.bezierCurveTo(36, 110 + d, 58, 74 + d, 100, 66 + d);
    c.closePath();
    c.fillStyle = renk;
    c.fill();
  };
  kiyi(-6, '#ffffff');
  kiyi(0, '#f0d7a2');
}
/** İki kollu gökada. */
export function samanyoluArka(c: Ctx) {
  c.save();
  c.translate(52, 68);
  c.rotate(-0.55);
  c.scale(1, 0.6);
  for (const s of [0, Math.PI])
    for (let i = 0; i < 90; i++) {
      const q = i / 89, a = s + q * 3.5, R = 8 + q * 27;
      daire(c, Math.cos(a) * R, Math.sin(a) * R, 5.4 * (1 - q) + 1.6, '#b9b4f2');
    }
  daire(c, 0, 0, 13.5, '#ffe3a0');
  c.restore();
}
