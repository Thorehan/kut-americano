import type { TableId } from '@kut/core';

/**
 * Maç Ara'da masanın ahşap kenarı seviyeye göre değişir: Çaylak'ta bilinen ceviz (botlarla ve arkadaş odasında da
 * o), Esnaf'ta bal rengi ahşap ve pirinç çiviler, Usta'da abanoz ve sedef kakma, Ağa'da altın kaplama. Kenarın yeri
 * ve kalınlığı hep aynıdır; süsler durağandır.
 */
export const KENAR_KALIN = 12;

interface Kenar {
  ahsap: [string, string, string];
  /** Kenarın ortasından geçen ince çizgi. */
  cizgi?: string;
  /** Dış ve iç kenarı izleyen ince çizgiler. */
  hat?: string;
  /** Aralıklarla dizilen süs: [koyu yatak, yüz]. */
  sus?: { bicim: 'civi' | 'baklava' | 'yildiz'; ara: number; renk: [string, string] };
}

export const MASA_KENAR: Record<TableId, Kenar> = {
  caylak: { ahsap: ['#7a4a22', '#5c3416', '#45260f'] },
  esnaf: { ahsap: ['#c58446', '#9a5d2a', '#6b3c17'], hat: 'rgba(60,28,8,0.45)', sus: { bicim: 'civi', ara: 70, renk: ['#5a3010', '#ffd98a'] } },
  usta: { ahsap: ['#40302a', '#241914', '#120b08'], cizgi: 'rgba(214,226,240,0.5)', sus: { bicim: 'baklava', ara: 70, renk: ['#120b08', '#e6eefa'] } },
  aga: { ahsap: ['#f4d071', '#c8932d', '#8a5a14'], hat: 'rgba(84,46,6,0.7)', cizgi: 'rgba(255,246,208,0.55)', sus: { bicim: 'yildiz', ara: 140, renk: ['#6e430c', '#fff3c4'] } },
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

function susCiz(ctx: CanvasRenderingContext2D, x: number, y: number, s: NonNullable<Kenar['sus']>) {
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

/** Kenar: gölgeli ahşap gövde, çizgiler, süsler. Çuha sonra üstüne çizilir. `yol`: yuvarlak köşeli dikdörtgenin yolu. */
export function kenarCiz(ctx: CanvasRenderingContext2D, yer: Yer, id: TableId, yol: Yol) {
  const k = MASA_KENAR[id] ?? MASA_KENAR.caylak; // bu sürümün tanımadığı seviye
  const { x, y, w, h, r } = yer;
  const e = KENAR_KALIN;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  yol(ctx, x - e, y - e, w + 2 * e, h + 2 * e, r + e);
  const wood = ctx.createLinearGradient(0, y - e, 0, y + h + e);
  k.ahsap.forEach((renk, i) => wood.addColorStop(i / 2, renk));
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.restore();
  const cizgi = (d: number, renk: string, kalin: number) => {
    yol(ctx, x - d, y - d, w + 2 * d, h + 2 * d, r + d);
    ctx.lineWidth = kalin;
    ctx.strokeStyle = renk;
    ctx.stroke();
  };
  if (k.hat) for (const d of [e - 1.5, 1.5]) cizgi(d, k.hat, 1.5);
  if (k.cizgi) cizgi(e / 2, k.cizgi, 1.5);
  if (k.sus) for (const [sx, sy] of susYerleri(yer, k.sus.ara)) susCiz(ctx, sx, sy, k.sus);
}
