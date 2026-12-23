/**
 * Gövdesi baştan başa desen olan ıstakalar: Hasır Örgü, Kündekâri, Kilim, Ebru, Turkuaz Koy, Tombak.
 * Hepsi tek seferde çizilen DURAĞAN dokudur: hareket, yanıp sönme, büyüyüp küçülme yok
 * ("Animasyon: az" ile normal kip arasında fark yoktur). "Işık çizgisi" de dokuya boyanmış sabit bir parlamadır.
 *
 * Pahalıyı pahalı gösteren üç şey:
 *  1) gövdenin tamamı malzemedir (taş, maden, lake), yalnız kenar şeridi değil: boş yuvalarda da görünür;
 *  2) çift kenar (pah): dışta açık, içte ince ikinci çizgi → tahta kalın ve işlenmiş durur;
 *  3) köşebent + rafın üstünde ince maden çizgi + sabit ışık çizgisi.
 */

type Ctx = CanvasRenderingContext2D;
type Rnd = () => number;

export type RackBody = 'hasir' | 'kundekari' | 'kilim' | 'ebru' | 'koy' | 'tombak';

export interface RackLux {
  /** İçteki ikinci kenar çizgisi. */
  rim2: string;
  /** Köşebent (maden) rengi: [açık, koyu]. */
  caps?: [string, string];
  /** Sabit ışık çizgisinin gücü (0–1). */
  sheen?: number;
  /** Rafın üst kenarındaki ince maden çizgi. */
  shelfLine?: string;
}

const TAU = Math.PI * 2;

function blot(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function star8(ctx: Ctx, cx: number, cy: number, R: number) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 ? R * 0.56 : R;
    const a = (i / 16) * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** Gövde malzemesi: tahtanın tamamına çizilir (çağıran tahtanın biçimine kırpmıştır). */
export function drawRackBody(ctx: Ctx, w: number, h: number, body: RackBody, k: number, rnd: Rnd) {
  if (body === 'kundekari') {
    // ceviz üstüne geçme sekiz köşeli yıldızlar: açık armut ve koyu ceviz dolgu, kemik göbek
    const c = Math.max(14, 44 * k);
    let row = 0;
    for (let cy = c * 0.5; cy < h + c; cy += c, row++) {
      for (let cx = (row % 2 ? c : c * 0.5) - c; cx < w + c; cx += c) {
        const R = c * 0.47;
        star8(ctx, cx, cy, R);
        ctx.fillStyle = (Math.round(cx / c) + row) % 2 ? 'rgba(232,186,124,0.34)' : 'rgba(36,16,5,0.3)';
        ctx.fill();
        ctx.lineWidth = Math.max(0.6, 1.3 * k);
        ctx.strokeStyle = 'rgba(28,12,3,0.6)';
        ctx.stroke();
        star8(ctx, cx - 0.7 * k, cy - 0.7 * k, R);
        ctx.lineWidth = Math.max(0.4, 0.7 * k);
        ctx.strokeStyle = 'rgba(255,226,180,0.28)';
        ctx.stroke();
        ctx.fillStyle = '#efe3c8';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(0.7, 2.1 * k), 0, TAU);
        ctx.fill();
      }
    }
  } else if (body === 'ebru') {
    // ebru: koyu petrol zeminde akan boya şeritleri (faz satırdan satıra kayar → su üstünde akmış gibi), lake parlaklığı
    const cols = ['rgba(226,168,62,0.85)', 'rgba(240,228,198,0.75)', 'rgba(70,190,176,0.75)', 'rgba(176,62,48,0.8)'];
    const gap = Math.max(3.5, 7 * k);
    let i = 0;
    let ph = rnd() * 6;
    let ph2 = rnd() * 6;
    for (let y = -gap * 4; y < h + gap * 4; y += gap, i++) {
      ph += 0.22 + rnd() * 0.2;
      ph2 -= 0.12 + rnd() * 0.1;
      ctx.strokeStyle = cols[i % cols.length];
      ctx.lineWidth = Math.max(0.6, (0.8 + rnd() * 2.2) * k);
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += Math.max(3, 6 * k)) {
        const u = x / k;
        const yy = y + (Math.sin(u * 0.021 + ph) * 15 + Math.sin(u * 0.053 + ph2) * 6 + Math.sin(u * 0.006 + i * 0.1) * 12) * k;
        if (x === -10) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // boya damlaları: iç içe halkalar
    for (let d = 0; d < Math.max(4, Math.round(w / (120 * k))); d++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const R = (7 + rnd() * 9) * k;
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = j === 1 ? '#0c3f49' : cols[(d + j) % cols.length];
        ctx.beginPath();
        ctx.ellipse(x, y, R * (1 - j * 0.3), R * 0.7 * (1 - j * 0.3), 0, 0, TAU);
        ctx.fill();
      }
    }
    const gl = ctx.createLinearGradient(0, 0, 0, h);
    gl.addColorStop(0, 'rgba(4,28,34,0.15)');
    gl.addColorStop(0.5, 'rgba(4,28,34,0.4)');
    gl.addColorStop(1, 'rgba(2,16,20,0.6)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, w, h);
  } else if (body === 'tombak') {
    // tombak (altın yaldızlı bakır): kalemle işlenmiş balık pulu, üstte ve altta boncuk dizisi
    const c = Math.max(8, 20 * k);
    let row = 0;
    for (let y = 0; y < h + c; y += c * 0.5, row++) {
      for (let x = (row % 2 ? c * 0.5 : 0) - c; x < w + c; x += c) {
        ctx.beginPath();
        ctx.arc(x, y, c * 0.5, 0, Math.PI);
        ctx.lineWidth = Math.max(0.5, 1.1 * k);
        ctx.strokeStyle = 'rgba(92,40,8,0.42)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y + 0.9 * k, c * 0.5, 0.15, Math.PI - 0.15);
        ctx.lineWidth = Math.max(0.4, 0.7 * k);
        ctx.strokeStyle = 'rgba(255,238,190,0.42)';
        ctx.stroke();
      }
    }
    const band = Math.max(3, 9 * k);
    for (const y0 of [0, h - band]) {
      const bg = ctx.createLinearGradient(0, y0, 0, y0 + band);
      bg.addColorStop(0, '#f6d27a');
      bg.addColorStop(1, '#b06e26');
      ctx.fillStyle = bg;
      ctx.fillRect(0, y0, w, band);
      for (let x = band * 0.6; x < w; x += band * 1.05) {
        const dg = ctx.createRadialGradient(x - band * 0.12, y0 + band * 0.38, 0, x, y0 + band / 2, band * 0.36);
        dg.addColorStop(0, '#fff6d0');
        dg.addColorStop(1, '#9a5a1c');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(x, y0 + band / 2, band * 0.34, 0, TAU);
        ctx.fill();
      }
    }
  } else if (body === 'hasir') {
    // hasır örgü: bir alttan bir üstten geçen saz şeritleri; üstte ve altta dikişli deri kenar
    const c = Math.max(6, 15 * k);
    let j = 0;
    for (let y = 0; y < h; y += c, j++) {
      let i = 0;
      for (let x = 0; x < w; x += c, i++) {
        const yatay = (i + j) % 2 === 0;
        const ton = rnd() * 0.12;
        const g = yatay ? ctx.createLinearGradient(0, y, 0, y + c) : ctx.createLinearGradient(x, 0, x + c, 0);
        g.addColorStop(0, `rgba(${Math.round(240 - ton * 200)},${Math.round(212 - ton * 200)},${Math.round(150 - ton * 200)},1)`);
        g.addColorStop(0.55, '#cfa45c');
        g.addColorStop(1, '#8e6426');
        ctx.fillStyle = g;
        const m = Math.max(0.6, 1.3 * k);
        if (yatay) ctx.fillRect(x - 0.5, y + m, c + 1, c - 2 * m);
        else ctx.fillRect(x + m, y - 0.5, c - 2 * m, c + 1);
        // lif çizgisi
        ctx.strokeStyle = 'rgba(96,60,16,0.3)';
        ctx.lineWidth = Math.max(0.4, 0.6 * k);
        ctx.beginPath();
        if (yatay) {
          ctx.moveTo(x, y + c * 0.5);
          ctx.lineTo(x + c, y + c * 0.5);
        } else {
          ctx.moveTo(x + c * 0.5, y);
          ctx.lineTo(x + c * 0.5, y + c);
        }
        ctx.stroke();
      }
    }
    const band = Math.max(4, 12 * k);
    for (const y0 of [0, h - band]) {
      const bg = ctx.createLinearGradient(0, y0, 0, y0 + band);
      bg.addColorStop(0, '#7a4a24');
      bg.addColorStop(1, '#4a2810');
      ctx.fillStyle = bg;
      ctx.fillRect(0, y0, w, band);
      ctx.strokeStyle = '#f0dfb8';
      ctx.lineWidth = Math.max(0.7, 1.5 * k);
      ctx.setLineDash([5 * k, 4 * k]);
      ctx.beginPath();
      ctx.moveTo(0, y0 + band / 2);
      ctx.lineTo(w, y0 + band / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (body === 'kilim') {
    // kilim: kök boya kırmızı zeminde basamaklı baklavalar (çivit, çam yeşili), krem kontur, hardal göbek; kenarda testere dişi
    const u = Math.max(1.6, 4.4 * k);
    const elmas = (cx: number, cy: number, n: number, color: string) => {
      ctx.fillStyle = color;
      for (let i = -n; i <= n; i++) {
        const half = (n - Math.abs(i) + 0.5) * u * 1.25;
        ctx.fillRect(cx - half, cy + i * u - u / 2 - 0.3, half * 2, u + 0.6);
      }
    };
    const cw = u * 16;
    const chh = u * 15;
    let row = 0;
    for (let cy = chh * 0.5; cy < h + chh; cy += chh, row++) {
      let col = 0;
      for (let cx = (row % 2 ? cw : cw * 0.5) - cw; cx < w + cw; cx += cw, col++) {
        elmas(cx, cy, 6, '#ecdcb8');
        elmas(cx, cy, 5, (col + row) % 2 ? '#1f2f5c' : '#24523f');
        elmas(cx, cy, 2, '#d9a437');
        elmas(cx, cy, 0, '#7a1e16');
        elmas(cx + cw / 2, cy + chh / 2, 1, '#d9a437');
        elmas(cx + cw / 2, cy, 1, '#ecdcb8');
      }
    }
    const band = Math.max(4, 11 * k);
    for (const y0 of [0, h - band]) {
      ctx.fillStyle = '#1f2f5c';
      ctx.fillRect(0, y0, w, band);
      ctx.fillStyle = '#ecdcb8';
      const t = band * 0.9;
      for (let x = 0; x < w + t; x += t) {
        ctx.beginPath();
        if (y0 === 0) {
          ctx.moveTo(x, band);
          ctx.lineTo(x + t / 2, band * 0.2);
          ctx.lineTo(x + t, band);
        } else {
          ctx.moveTo(x, y0);
          ctx.lineTo(x + t / 2, y0 + band * 0.8);
          ctx.lineTo(x + t, y0);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    // dokuma: ince çözgü çizgileri
    ctx.strokeStyle = 'rgba(0,0,0,0.13)';
    ctx.lineWidth = Math.max(0.4, 0.6 * k);
    for (let x = 0; x < w; x += Math.max(1.6, 2.6 * k)) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  } else {
    // turkuaz koy: sığ deniz; dipte açık kum lekeleri, üstünde güneşin su altına düşen ışık ağı
    for (let i = 0; i < Math.max(8, Math.round(w / (40 * k))); i++) {
      const light = rnd() < 0.6;
      blot(ctx, rnd() * w, rnd() * h, (40 + rnd() * 80) * k, (16 + rnd() * 26) * k, light ? 'rgba(206,255,240,1)' : 'rgba(2,60,96,1)', light ? 0.3 : 0.32);
    }
    ctx.lineJoin = 'round';
    const n = Math.min(520, Math.round((w * h) / (620 * k * k)));
    for (let i = 0; i < n; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const R = (9 + rnd() * 15) * k;
      const sides = 5 + Math.floor(rnd() * 3);
      const a0 = rnd() * TAU;
      ctx.beginPath();
      for (let s = 0; s <= sides; s++) {
        const a = a0 + (s / sides) * TAU;
        const rr2 = R * (0.75 + rnd() * 0.5);
        const px = x + Math.cos(a) * rr2 * 1.5;
        const py = y + Math.sin(a) * rr2 * 0.8;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.quadraticCurveTo(x + Math.cos(a - Math.PI / sides) * rr2 * 1.2, y + Math.sin(a - Math.PI / sides) * rr2 * 0.62, px, py);
      }
      ctx.strokeStyle = `rgba(236,255,250,${0.1 + rnd() * 0.2})`;
      ctx.lineWidth = Math.max(0.5, (0.7 + rnd() * 1.3) * k);
      ctx.stroke();
    }
  }
}

/** Sabit ışık çizgisi: gövdenin üstüne boyanmış iki eğik parlama (hareket etmez). Raflardan önce çizilir. */
export function drawRackSheen(ctx: Ctx, w: number, h: number, a: number) {
  // üst yarıda cila yansıması
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.5);
  top.addColorStop(0, `rgba(255,255,255,${a * 0.9})`);
  top.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * 0.5);
  const slant = h * 0.55;
  for (const [x0, bw, aa] of [
    [w * 0.16, h * 0.5, a],
    [w * 0.16 + h * 0.72, h * 0.14, a * 0.75],
    [w * 0.74, h * 0.22, a * 0.6],
  ] as const) {
    const g = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${aa})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.transform(1, 0, -slant / h, 1, slant, 0);
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, bw, h);
    ctx.restore();
  }
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Çift kenar (pah) ve köşebentler. En son, kenar çizgisinden sonra çizilir. */
export function drawRackLux(ctx: Ctx, w: number, h: number, r: number, k: number, lux: RackLux) {
  const inset = Math.max(2.5, 5 * k);
  // pah gölgesi + içteki ikinci çizgi
  ctx.lineWidth = Math.max(0.8, 1.4 * k);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, inset + 0.8 * k, inset + 0.8 * k, w - 2 * inset - 1.6 * k, h - 2 * inset - 1.6 * k, Math.max(2, r - inset));
  ctx.stroke();
  ctx.lineWidth = Math.max(0.7, 1.1 * k);
  ctx.strokeStyle = lux.rim2;
  rr(ctx, inset, inset, w - 2 * inset, h - 2 * inset, Math.max(2, r - inset));
  ctx.stroke();
  if (!lux.caps) return;
  // köşebent: köşeyi saran maden levha, üstünde perçin
  const s = Math.max(9, 30 * k);
  const t = Math.max(3.5, 10 * k);
  ctx.save();
  rr(ctx, 0, 0, w, h, r);
  ctx.clip();
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    ctx.save();
    ctx.translate(sx ? w : 0, sy ? h : 0);
    ctx.scale(sx ? -1 : 1, sy ? -1 : 1);
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, lux.caps[0]);
    g.addColorStop(1, lux.caps[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.quadraticCurveTo(s - t * 0.2, t, s - t * 1.1, t);
    ctx.lineTo(t * 1.6, t);
    ctx.quadraticCurveTo(t, t, t, t * 1.6);
    ctx.lineTo(t, s - t * 1.1);
    ctx.quadraticCurveTo(t, s - t * 0.2, 0, s);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(0.5, 0.9 * k);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();
    for (const [px, py] of [[s * 0.72, t * 0.5], [t * 0.5, s * 0.72]] as const) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(px + 0.5 * k, py + 0.5 * k, Math.max(0.7, 1.7 * k), 0, TAU);
      ctx.fill();
      ctx.fillStyle = lux.caps[0];
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.6, 1.4 * k), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
