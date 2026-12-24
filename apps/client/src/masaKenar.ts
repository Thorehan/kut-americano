import type { TableId } from '@kut/core';

/**
 * Maç Ara'da masanın ahşap kenarı seviyeye göre değişir: Çaylak'ta bilinen sade ceviz (botlarla ve arkadaş odasında da
 * o), Esnaf'ta bakır, Usta'da gümüş, Ağa'da altın kakma. Ceviz gövde, kenarın yeri ve kalınlığı hep aynıdır; süsler
 * durağandır.
 */
export const KENAR_KALIN = 12;
/** Kakma şeridin genişliği: iki yanında ceviz görünür kalır. */
const KAKMA = 6;
const CEVIZ = ['#7a4a22', '#5c3416', '#45260f'];

interface Kenar {
  /** Kakma metal: [ışık alan üst, orta, alt]. */
  metal: [string, string, string];
  /** Aralıklarla dizilen süs: [koyu yatak, yüz]. */
  sus: { bicim: 'civi' | 'baklava' | 'yildiz'; ara: number; renk: [string, string] };
}

/** Çaylak'ta kakma yok. */
export const MASA_KENAR: Record<TableId, Kenar | null> = {
  caylak: null,
  esnaf: { metal: ['#f0a071', '#cf7443', '#a35228'], sus: { bicim: 'civi', ara: 70, renk: ['#4a2010', '#ffc39c'] } },
  usta: { metal: ['#f1f5fa', '#c3ccd8', '#8f9bab'], sus: { bicim: 'baklava', ara: 70, renk: ['#2c343f', '#ffffff'] } },
  aga: { metal: ['#ffe08a', '#e3ae3c', '#b27c1c'], sus: { bicim: 'yildiz', ara: 140, renk: ['#5a3608', '#fff3c4'] } },
};

type Yol = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => void;
interface Yer {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

/** Süslerin yeri: kenarın ortasında, her düz kenarda ortadan iki yana eşit aralıkla; dört köşede birer tane. */
export function susYerleri({ x, y, w, h, r }: Yer, ara: number): [number, number][] {
  const p = KENAR_KALIN / 2;
  const out: [number, number][] = [];
  const dizi = (boy: number) => {
    const n = Math.floor((boy / 2 - 16) / ara);
    return Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * ara);
  };
  for (const d of dizi(w - 2 * r)) out.push([x + w / 2 + d, y - p], [x + w / 2 + d, y + h + p]);
  for (const d of dizi(h - 2 * r)) out.push([x - p, y + h / 2 + d], [x + w + p, y + h / 2 + d]);
  const k = r - (r + p) * Math.SQRT1_2;
  for (const cx of [x + k, x + w - k]) for (const cy of [y + k, y + h - k]) out.push([cx, cy]);
  return out;
}

function susCiz(ctx: CanvasRenderingContext2D, x: number, y: number, s: Kenar['sus']) {
  const sekil = (b: number, renk: string) => {
    ctx.fillStyle = renk;
    ctx.beginPath();
    if (s.bicim === 'civi') ctx.arc(x, y, b, 0, Math.PI * 2);
    else {
      // baklava: dört köşe · yıldız: sekiz köşe
      const n = s.bicim === 'baklava' ? 4 : 16;
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n - Math.PI / 2;
        const rr = n === 16 && i % 2 ? b * 0.62 : b;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
    }
    ctx.fill();
  };
  sekil(s.bicim === 'civi' ? 3.6 : 5.2, s.renk[0]);
  sekil(s.bicim === 'civi' ? 2.4 : 3.8, s.renk[1]);
}

/** Kenar: gölgeli ceviz gövde, kakma şerit, süsler. Çuha sonra üstüne çizilir. `yol`: yuvarlak köşeli dikdörtgenin yolu. */
export function kenarCiz(ctx: CanvasRenderingContext2D, yer: Yer, id: TableId, yol: Yol) {
  const { x, y, w, h, r } = yer;
  const e = KENAR_KALIN;
  const renkler = (l: string[]) => {
    const g = ctx.createLinearGradient(0, y - e, 0, y + h + e);
    l.forEach((renk, i) => g.addColorStop(i / 2, renk));
    return g;
  };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  yol(ctx, x - e, y - e, w + 2 * e, h + 2 * e, r + e);
  ctx.fillStyle = renkler(CEVIZ);
  ctx.fill();
  ctx.restore();
  const k = MASA_KENAR[id]; // bu sürümün tanımadığı seviyede de kakma yok
  if (!k) return;
  // koyu yatak cevizden ayırır, üstüne metal
  yol(ctx, x - e / 2, y - e / 2, w + e, h + e, r + e / 2);
  for (const [renk, kalin] of [['rgba(24,10,2,0.6)', KAKMA + 2], [renkler(k.metal), KAKMA]] as const) {
    ctx.lineWidth = kalin;
    ctx.strokeStyle = renk;
    ctx.stroke();
  }
  for (const [sx, sy] of susYerleri(yer, k.sus.ara)) susCiz(ctx, sx, sy, k.sus);
}
