import Phaser from 'phaser';
import { COLORS, Color, Tile } from '@kut/core';
import { FONT, GAME_H, GAME_W, LAYOUT_NORMAL, LAYOUT_STEP, RACK_BOARD_H, RENDER_SCALE, STEP_SHIFT, TableLayout } from './layout';
import { profile } from './profile';
import { createIcons } from './ui/icons';

/** Taş yüzü temaları (profilde KP ile açılır). */
interface TileStyle {
  body: string;
  face: [string, string, string];
  stroke: string;
  shine: number;
  colors: Record<Color, string>;
  okey: string;
  vein?: string;
  /**
   * Göz yormayan desen: yalnız yüzün kenarlarında/köşelerinde, sayıya ve renk noktasına değmez.
   * cini: köşelerde küçük çini yıldızları · frame: ince çift çerçeve · dots: alt bantta nokta dizisi
   * · tulip: altta küçük lale · cup: köşelerde kahve fincanı motifi
   */
  pattern?: { kind: 'cini' | 'frame' | 'dots' | 'tulip' | 'cup'; color: string };
}

const BASE_COLORS: Record<Color, string> = { red: '#d0352b', yellow: '#d89a00', blue: '#1f63c4', black: '#1d1d1f' };

export const TILE_STYLES: Record<string, TileStyle> = {
  'tile-klasik': { body: '#b39a6a', face: ['#fffdf7', '#f6edd6', '#ecdfbf'], stroke: 'rgba(140,115,70,0.55)', shine: 0.55, colors: BASE_COLORS, okey: '#18924f' },
  'tile-gece': {
    body: '#0b0f14',
    face: ['#33404e', '#26313d', '#1c242d'],
    stroke: 'rgba(255,255,255,0.18)',
    shine: 0.1,
    colors: { red: '#ff6b5e', yellow: '#ffc93d', blue: '#62b0ff', black: '#eef2f6' },
    okey: '#3ddc84',
  },
  'tile-mermer': {
    body: '#8f99a3',
    face: ['#ffffff', '#f3f5f7', '#e4e8ec'],
    stroke: 'rgba(90,100,110,0.45)',
    shine: 0.6,
    colors: BASE_COLORS,
    okey: '#18924f',
    vein: 'rgba(120,130,140,0.22)',
  },
  'tile-altin': {
    body: '#9c7417',
    face: ['#fff2bf', '#f4d576', '#e2b84a'],
    stroke: 'rgba(120,80,0,0.6)',
    shine: 0.5,
    colors: { red: '#b8231a', yellow: '#7a4b00', blue: '#16489a', black: '#2a1d02' },
    okey: '#0f6e3a',
  },
  'tile-gul': {
    body: '#a85a6a',
    face: ['#fff6f8', '#ffe4eb', '#f6cfd9'],
    stroke: 'rgba(150,70,90,0.45)',
    shine: 0.55,
    colors: BASE_COLORS,
    okey: '#18924f',
    pattern: { kind: 'dots', color: 'rgba(190,80,110,0.35)' },
  },
  'tile-cini': {
    body: '#7d93ad',
    face: ['#ffffff', '#f4f8fc', '#e6eef6'],
    stroke: 'rgba(40,80,140,0.4)',
    shine: 0.6,
    colors: { red: '#c8352b', yellow: '#cf8f00', blue: '#1d5bb8', black: '#16263d' },
    okey: '#18924f',
    pattern: { kind: 'cini', color: 'rgba(29,91,184,0.42)' },
  },
  'tile-lale': {
    body: '#b09166',
    face: ['#fffaf0', '#f8edda', '#efdfc1'],
    stroke: 'rgba(140,105,60,0.45)',
    shine: 0.55,
    colors: BASE_COLORS,
    okey: '#18924f',
    pattern: { kind: 'tulip', color: 'rgba(200,53,43,0.5)' },
  },
  'tile-saray': {
    body: '#8a6a2a',
    face: ['#fffbea', '#f7edcf', '#ecdcae'],
    stroke: 'rgba(150,110,30,0.6)',
    shine: 0.6,
    colors: { red: '#b52a1f', yellow: '#a86b00', blue: '#1a4b9a', black: '#2a1d02' },
    okey: '#0f6e3a',
    pattern: { kind: 'frame', color: 'rgba(176,128,30,0.65)' },
  },
  'tile-buz': {
    body: '#6d8fa8',
    face: ['#f6fcff', '#e3f2fb', '#cfe5f4'],
    stroke: 'rgba(80,120,150,0.45)',
    shine: 0.7,
    colors: { red: '#d0352b', yellow: '#c78a00', blue: '#1f63c4', black: '#14202b' },
    okey: '#18924f',
    pattern: { kind: 'frame', color: 'rgba(90,140,180,0.45)' },
  },
  // Türk Kahvesi: krem yüz, kahve kenar ve sayılar, köşelerde fincan (eskisi koyu kahveydi, okunmuyordu)
  'tile-kahve': {
    body: '#6b4327',
    face: ['#fbf3e6', '#f3e4cd', '#e8d4b3'],
    stroke: 'rgba(107,67,39,0.55)',
    shine: 0.5,
    colors: { red: '#a8321f', yellow: '#b8790a', blue: '#1f4f8a', black: '#3b2414' },
    okey: '#1f7a45',
    pattern: { kind: 'cup', color: 'rgba(107,67,39,0.38)' },
  },
  'tile-zumrut': {
    body: '#083d29',
    face: ['#2fa877', '#1f8a5f', '#167049'],
    stroke: 'rgba(220,255,235,0.25)',
    shine: 0.3,
    colors: { red: '#ffd0c8', yellow: '#ffe28a', blue: '#cfe6ff', black: '#062016' },
    okey: '#fff3b0',
  },
  'tile-yakut': {
    body: '#4a0910',
    face: ['#c0303f', '#9c1f2e', '#7d1622'],
    stroke: 'rgba(255,220,220,0.25)',
    shine: 0.25,
    colors: { red: '#ffd6c2', yellow: '#ffd75e', blue: '#a9d4ff', black: '#fff6ea' },
    okey: '#8dffb6',
  },
};

/** Masa çuhası renkleri: [orta, ara, kenar]. */
export const FELT_STYLES: Record<string, [string, string, string]> = {
  'felt-yesil': ['#27935f', '#1b7349', '#125536'],
  'felt-lacivert': ['#2f6bb0', '#1f4c84', '#13315a'],
  'felt-bordo': ['#a83a4a', '#7a2333', '#4d1220'],
  'felt-mor': ['#7a4cb5', '#58338a', '#371f5a'],
  'felt-turkuaz': ['#22a3a0', '#167a78', '#0d5352'],
  'felt-kahve': ['#8a5a36', '#6b4327', '#4a2d19'],
  'felt-gul': ['#c0587a', '#984160', '#6a2b43'],
  'felt-gece': ['#34404f', '#232c38', '#151b23'],
  'felt-altin': ['#c9a227', '#9c7a14', '#6b520a'],
};

let style: TileStyle = TILE_STYLES['tile-klasik'];

/** Taş dokuları büyük çizilir, ekranda küçültülerek gösterilir (keskinlik için). */
export const TILE_W = 104;
export const TILE_H = 144;

export const COLOR_HEX: Record<Color, string> = {
  red: '#d0352b',
  yellow: '#d89a00',
  blue: '#1f63c4',
  black: '#1d1d1f',
};

export function tileKey(t: Tile): string {
  return t.joker ? 'tile-joker' : `tile-${t.color}-${t.value}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

function tileBody(ctx: CanvasRenderingContext2D) {
  const w = TILE_W;
  const h = TILE_H;
  // gövde kalınlığı
  roundRect(ctx, 4, 9, w - 8, h - 11, 14);
  ctx.fillStyle = style.body;
  ctx.fill();
  // yüz
  roundRect(ctx, 4, 3, w - 8, h - 14, 14);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, style.face[0]);
  g.addColorStop(0.7, style.face[1]);
  g.addColorStop(1, style.face[2]);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = style.stroke;
  ctx.stroke();
  if (style.vein) {
    // mermer damarları (her taşta aynı desen — sabit tohum)
    ctx.save();
    roundRect(ctx, 4, 3, w - 8, h - 14, 14);
    ctx.clip();
    ctx.strokeStyle = style.vein;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(4, 20 + i * 32);
      ctx.bezierCurveTo(40, 10 + i * 30, 60, 50 + i * 25, w - 4, 30 + i * 30);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (style.pattern) drawTilePattern(ctx, style.pattern.kind, style.pattern.color);
  // üst parlama
  roundRect(ctx, 10, 7, w - 20, 18, 9);
  ctx.fillStyle = `rgba(255,255,255,${style.shine})`;
  ctx.fill();
}

/** Taş yüzünde hafif desen (sayının ve renk noktasının çevresini boş bırakır). */
function drawTilePattern(ctx: CanvasRenderingContext2D, kind: 'cini' | 'frame' | 'dots' | 'tulip' | 'cup', color: string) {
  const w = TILE_W;
  const h = TILE_H;
  ctx.save();
  roundRect(ctx, 4, 3, w - 8, h - 14, 14);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const star = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.55;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  if (kind === 'cini') {
    for (const [x, y] of [
      [16, 30],
      [w - 16, 30],
      [16, h - 26],
      [w - 16, h - 26],
    ])
      star(x, y, 7);
  } else if (kind === 'frame') {
    ctx.lineWidth = 1.5;
    roundRect(ctx, 9, 8, w - 18, h - 24, 10);
    ctx.stroke();
    ctx.lineWidth = 1;
    roundRect(ctx, 13, 12, w - 26, h - 32, 8);
    ctx.stroke();
  } else if (kind === 'dots') {
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(20 + i * ((w - 40) / 6), h - 22, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tulip') {
    // altta, renk noktasının iki yanında küçük laleler
    for (const x of [24, w - 24]) {
      const y = h - 30;
      ctx.beginPath();
      ctx.ellipse(x, y, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - 5, y + 1, 3.5, 6.5, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + 5, y + 1, 3.5, 6.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 0.8, y + 6, 1.6, 8);
    }
  } else if (kind === 'cup') {
    // köşelerde küçük kahve fincanı (tabak + fincan + buhar)
    for (const x of [20, w - 20]) {
      const y = h - 28;
      ctx.beginPath();
      ctx.ellipse(x, y + 7, 9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      roundRect(ctx, x - 6, y - 3, 12, 9, 3);
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x + 7, y + 1, 2.6, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 6);
      ctx.quadraticCurveTo(x - 4, y - 10, x - 1, y - 13);
      ctx.moveTo(x + 2, y - 6);
      ctx.quadraticCurveTo(x, y - 10, x + 3, y - 13);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRosette(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, center = '#fffdf7') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.56, r * 0.22, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = center;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** Çizili dokuların hangi temayla çizildiği; tema değişince yeniden çizilir. */
let drawnSig = '';

/**
 * Çini yıldız kafesi: her ızgara noktasında 8 köşeli yıldız, aralarında baklava bağlantılar.
 * (Klasik geometrik desenin sade, kendi çizimimiz olan yorumu.)
 */
/** Menü çini deseninin hücresi (desen x'te 1, y'de 1.5 hücrede bir tekrarlar). */
export const CINI_CELL = 96;

export function drawCiniPattern(ctx: CanvasRenderingContext2D, w: number, h: number, cell: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const r = cell * 0.27;
  for (let gy = 0; gy <= h / cell + 1; gy++) {
    for (let gx = 0; gx <= w / cell + 1; gx++) {
      const cx = gx * cell + (gy % 2 ? cell / 2 : 0);
      const cy = gy * cell * 0.75;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8 - Math.PI / 2;
        const rr = i % 2 === 0 ? r : r * 0.62;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      // sağdaki ve alttaki komşuya baklava bağlantı
      ctx.beginPath();
      ctx.moveTo(cx + r, cy);
      ctx.lineTo(cx + cell / 2, cy - r * 0.45);
      ctx.lineTo(cx + cell - r, cy);
      ctx.lineTo(cx + cell / 2, cy + r * 0.45);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Taş arkası desenleri (mağazada kozmetik). */
interface BackStyle {
  top: string;
  bottom: string;
  edge: string;
  motif: string;
  star?: boolean;
}

export const BACK_STYLES: Record<string, BackStyle> = {
  'back-cini': { top: '#2f8a6c', bottom: '#1b5a47', edge: '#0f3a2e', motif: 'rgba(255,255,255,0.32)' },
  'back-lacivert': { top: '#3a6fc4', bottom: '#183c7a', edge: '#0d2148', motif: 'rgba(255,255,255,0.4)', star: true },
  'back-nar': { top: '#cf4a40', bottom: '#7a1f26', edge: '#4a0f14', motif: 'rgba(255,235,210,0.38)' },
  'back-altin': { top: '#f2cd6a', bottom: '#b07a1e', edge: '#6a4508', motif: 'rgba(90,51,0,0.45)', star: true },
  'back-turkuaz': { top: '#3fc6c0', bottom: '#1a8582', edge: '#0d4d4b', motif: 'rgba(255,255,255,0.4)' },
  'back-mor': { top: '#9a6ad6', bottom: '#5a338f', edge: '#331a57', motif: 'rgba(255,255,255,0.38)', star: true },
  'back-gul': { top: '#f08aa6', bottom: '#b4486a', edge: '#6e2340', motif: 'rgba(255,255,255,0.42)' },
  'back-gece': { top: '#2c3a4c', bottom: '#121a25', edge: '#070b10', motif: 'rgba(255,200,69,0.55)', star: true },
  'back-sultan': { top: '#a3192c', bottom: '#5c0a17', edge: '#33040b', motif: 'rgba(255,205,90,0.6)', star: true },
};

function drawTileBack(ctx: CanvasRenderingContext2D, b: BackStyle) {
  roundRect(ctx, 4, 9, TILE_W - 8, TILE_H - 11, 14);
  ctx.fillStyle = b.edge;
  ctx.fill();
  roundRect(ctx, 4, 3, TILE_W - 8, TILE_H - 14, 14);
  const g = ctx.createLinearGradient(0, 0, TILE_W, TILE_H);
  g.addColorStop(0, b.top);
  g.addColorStop(1, b.bottom);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = b.motif;
  ctx.lineWidth = 3;
  roundRect(ctx, 15, 14, TILE_W - 30, TILE_H - 38, 9);
  ctx.stroke();
  if (b.star) {
    // 8 köşeli çini yıldızı
    const cx = TILE_W / 2;
    const cy = TILE_H / 2 - 6;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? 24 : 15;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = b.motif;
    ctx.fill();
  } else {
    drawRosette(ctx, TILE_W / 2, TILE_H / 2 - 6, 24, b.motif, 'rgba(0,0,0,0)');
  }
}

export function createTextures(scene: Phaser.Scene) {
  createIcons(scene);
  const p = profile();
  const sig = `${p.tileTheme}|${p.feltTheme}|${p.backTheme}`;
  if (scene.textures.exists('tile-back') && sig === drawnSig) return;
  drawnSig = sig;
  style = TILE_STYLES[p.tileTheme] ?? TILE_STYLES['tile-klasik'];
  const felt = FELT_STYLES[p.feltTheme] ?? FELT_STYLES['felt-yesil'];

  for (const color of COLORS) {
    for (let v = 1; v <= 13; v++) {
      canvas(scene, `tile-${color}-${v}`, TILE_W, TILE_H, (ctx) => {
        tileBody(ctx);
        ctx.fillStyle = style.colors[color];
        ctx.font = `900 ${v >= 10 ? 62 : 72}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v), TILE_W / 2, 60);
        // okey taşı simgesi (küçük damla)
        ctx.beginPath();
        ctx.arc(TILE_W / 2, 108, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(TILE_W / 2 - 3, 105, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fill();
      });
    }
  }

  // Logo: K-Ü-T harfleri basılı üç okey taşı (sayının yerinde harf, damlanın yerinde çini yıldızı)
  const LOGO: [string, Color][] = [
    ['K', 'red'],
    ['Ü', 'blue'],
    ['T', 'black'],
  ];
  for (const [ch, col] of LOGO) {
    canvas(scene, `logo-${ch}`, TILE_W, TILE_H, (ctx) => {
      tileBody(ctx);
      ctx.fillStyle = style.colors[col];
      ctx.font = `900 ${ch === 'Ü' ? 70 : 76}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, TILE_W / 2, ch === 'Ü' ? 66 : 62);
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8 - Math.PI / 2;
        const r = i % 2 === 0 ? 11 : 7;
        const px = TILE_W / 2 + Math.cos(a) * r;
        const py = 112 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    });
  }

  // Okey = sahte okey simgeli taş
  canvas(scene, 'tile-joker', TILE_W, TILE_H, (ctx) => {
    tileBody(ctx);
    drawRosette(ctx, TILE_W / 2, 60, 42, style.okey, style.face[0]);
    ctx.fillStyle = style.okey;
    ctx.font = `900 19px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OKEY', TILE_W / 2, 115);
  });

  canvas(scene, 'tile-back', TILE_W, TILE_H, (ctx) => drawTileBack(ctx, BACK_STYLES[p.backTheme] ?? BACK_STYLES['back-cini']));

  // Küt Puanı jetonu
  canvas(scene, 'coin', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(24, 22, 4, 32, 32, 30);
    g.addColorStop(0, '#fff3b0');
    g.addColorStop(0.55, '#f5c451');
    g.addColorStop(1, '#b8860b');
    ctx.beginPath();
    ctx.arc(32, 32, 29, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8a6200';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(32, 32, 21, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(138,98,0,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a5200';
    ctx.font = `900 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('K', 32, 34);
  });

  // Kıvılcım (okeyle bitiş kutlaması)
  canvas(scene, 'spark', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,214,102,0.95)');
    g.addColorStop(1, 'rgba(255,170,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });

  // Gölge (sürüklenen / uçan taşın altında)
  canvas(scene, 'tile-shadow', TILE_W + 24, TILE_H + 24, (ctx) => {
    ctx.filter = 'blur(8px)';
    roundRect(ctx, 14, 16, TILE_W - 4, TILE_H - 8, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
  });

  const S = RENDER_SCALE;

  // Arka plan + masa. İki hâl (§28 F): normal masa tam ekran; basamak açıkken kısalan masa, üst
  // bandı (0–STEP_BG_H) kaplayan ayrı doku olarak normalin üstünde açılıp kapanır.
  const drawTable = (ctx: CanvasRenderingContext2D, L: Readonly<TableLayout>) => {
    const bg = ctx.createRadialGradient(GAME_W / 2, GAME_H / 2, 100, GAME_W / 2, GAME_H / 2, GAME_W * 0.75);
    bg.addColorStop(0, '#123a2c');
    bg.addColorStop(1, '#071d15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, GAME_W, GAME_H);

    const { x, y, w, h, r } = L.table;
    // ahşap kenar
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    roundRect(ctx, x - 12, y - 12, w + 24, h + 24, r + 12);
    const wood = ctx.createLinearGradient(0, y - 12, 0, y + h + 12);
    wood.addColorStop(0, '#7a4a22');
    wood.addColorStop(0.5, '#5c3416');
    wood.addColorStop(1, '#45260f');
    ctx.fillStyle = wood;
    ctx.fill();
    ctx.restore();
    // çuha
    roundRect(ctx, x, y, w, h, r);
    const feltG = ctx.createRadialGradient(GAME_W / 2, y + h / 2, 40, GAME_W / 2, y + h / 2, w * 0.62);
    feltG.addColorStop(0, felt[0]);
    feltG.addColorStop(0.65, felt[1]);
    feltG.addColorStop(1, felt[2]);
    ctx.fillStyle = feltG;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.045;
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 2 ? '#000' : '#fff';
      ctx.fillRect(x + Math.random() * w, y + Math.random() * h, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
    // iç gölge
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, x + 4, y + 4, w - 8, h - 8, r - 4);
    ctx.stroke();
    ctx.restore();
    // ince altın çizgi
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(245,196,81,0.28)';
    roundRect(ctx, x + 10, y + 10, w - 20, h - 20, r - 8);
    ctx.stroke();
    // orta deste yuvası (basamak açıkken sayı destenin yanında: halka desteyi ortalar)
    const step = L === LAYOUT_STEP;
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(L.deck.x, L.deck.y + (step ? 0 : 14), step ? 56 : 62, 0, Math.PI * 2);
    ctx.stroke();
  };
  canvas(scene, 'table-bg', GAME_W * S, GAME_H * S, (ctx) => {
    ctx.scale(S, S);
    drawTable(ctx, LAYOUT_NORMAL);
  });
  canvas(scene, 'table-bg-step', GAME_W * S, STEP_BG_H * S, (ctx) => {
    ctx.scale(S, S);
    drawTable(ctx, LAYOUT_STEP);
  });

  // Menü arka planı: gece turkuazı + logonun arkasında ışık. Çini deseni ayrı döşeme dokusunda
  // ('cini-tile', ui/hud.ts menuBackdrop): ana menüde çok yavaş kayar (§26 G2).
  canvas(scene, 'cini-tile', CINI_CELL * S, CINI_CELL * 1.5 * S, (ctx) => {
    ctx.scale(S, S);
    // kenardan taşan şekiller de çizilsin diye bir hücre geriden başla (dikişsiz döşenir)
    ctx.translate(-CINI_CELL, -CINI_CELL * 1.5);
    drawCiniPattern(ctx, CINI_CELL * 3, CINI_CELL * 4.5, CINI_CELL, 'rgba(255,244,220,0.055)');
  });
  canvas(scene, 'menu-bg', GAME_W * S, GAME_H * S, (ctx) => {
    ctx.scale(S, S);
    const bg = ctx.createRadialGradient(GAME_W / 2, 200, 40, GAME_W / 2, GAME_H / 2, GAME_W * 0.78);
    bg.addColorStop(0, '#1f6b70');
    bg.addColorStop(0.5, '#0f3e43');
    bg.addColorStop(1, '#061d20');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
    // logonun arkasında safran parıltı
    const glow = ctx.createRadialGradient(GAME_W / 2, 175, 10, GAME_W / 2, 175, 330);
    glow.addColorStop(0, 'rgba(255,200,69,0.22)');
    glow.addColorStop(1, 'rgba(255,200,69,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
    // kenar karartma
    const vig = ctx.createRadialGradient(GAME_W / 2, GAME_H / 2, GAME_H * 0.45, GAME_W / 2, GAME_H / 2, GAME_W * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
  });

  // Ahşap ıstaka (üst tahta: iki sıra; yeri düzen hâline göre değişir, doku aynı)
  const B = LAYOUT_NORMAL.board;
  const shelf = (ctx: CanvasRenderingContext2D, y: number, w: number) => {
    const sg = ctx.createLinearGradient(0, y, 0, y + 9);
    sg.addColorStop(0, '#3e220c');
    sg.addColorStop(1, '#2a1607');
    ctx.fillStyle = sg;
    roundRect(ctx, 10, y, w - 20, 9, 4);
    ctx.fill();
  };
  const grain = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.13;
    ctx.strokeStyle = '#2b1505';
    for (let yy = 4; yy < h; yy += 6) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(w * 0.33, yy + 4, w * 0.66, yy - 4, w, yy + 2);
      ctx.stroke();
    }
    ctx.restore();
  };
  canvas(scene, 'rack', B.w * S, RACK_BOARD_H * S, (ctx) => {
    ctx.scale(S, S);
    roundRect(ctx, 0, 0, B.w, RACK_BOARD_H, 20);
    const g = ctx.createLinearGradient(0, 0, 0, RACK_BOARD_H);
    g.addColorStop(0, '#a56b38');
    g.addColorStop(1, '#6a3c1b');
    ctx.fillStyle = g;
    ctx.fill();
    grain(ctx, B.w, RACK_BOARD_H);
    // raflar
    for (const ry of LAYOUT_NORMAL.rowY.slice(0, 2)) shelf(ctx, ry - B.y + 44, B.w);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,220,170,0.25)';
    roundRect(ctx, 1, 1, B.w - 2, RACK_BOARD_H - 2, 20);
    ctx.stroke();
  });
  // Alt basamak (§28 F): üst tahtanın altından merdiven basamağı gibi öne çıkan üçüncü sıra.
  // Üst kenarı tahtanın altına girer (RACK_STEP_LIP); üst tahtanın gölgesi basamağa düşer.
  const SH = STEP_SHIFT + RACK_STEP_LIP;
  canvas(scene, 'rack-step', B.w * S, SH * S, (ctx) => {
    ctx.scale(S, S);
    roundRect(ctx, 0, 0, B.w, SH, 18);
    const g = ctx.createLinearGradient(0, 0, 0, SH);
    g.addColorStop(0, '#8a5529');
    g.addColorStop(1, '#5a3115');
    ctx.fillStyle = g;
    ctx.fill();
    grain(ctx, B.w, SH);
    // üst tahtanın düşürdüğü gölge
    const sh = ctx.createLinearGradient(0, RACK_STEP_LIP, 0, RACK_STEP_LIP + 16);
    sh.addColorStop(0, 'rgba(20,8,0,0.55)');
    sh.addColorStop(1, 'rgba(20,8,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, RACK_STEP_LIP, B.w, 16);
    shelf(ctx, SH - 10, B.w);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,220,170,0.22)';
    roundRect(ctx, 1, 1, B.w - 2, SH - 2, 18);
    ctx.stroke();
  });
}

/** Basamak açıkkenki masa dokusunun yüksekliği (normal masanın gölgesi dahil üstünü örter). */
export const STEP_BG_H = 540;
/** Basamağın üst tahtanın altına giren payı. */
export const RACK_STEP_LIP = 10;

/** Mağaza önizlemeleri: her taş teması için kırmızı 7, her masa rengi için bir çuha parçası. */
export function createThemePreviews(scene: Phaser.Scene) {
  for (const [id, st] of Object.entries(TILE_STYLES)) {
    const key = `preview-${id}`;
    if (scene.textures.exists(key)) continue;
    canvas(scene, key, TILE_W, TILE_H, (ctx) => {
      const prev = style;
      style = st;
      tileBody(ctx);
      ctx.fillStyle = st.colors.red;
      ctx.font = `900 72px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('7', TILE_W / 2, 60);
      ctx.beginPath();
      ctx.arc(TILE_W / 2, 108, 9.5, 0, Math.PI * 2);
      ctx.fill();
      style = prev;
    });
  }
  for (const [id, b] of Object.entries(BACK_STYLES)) {
    const key = `preview-${id}`;
    if (scene.textures.exists(key)) continue;
    canvas(scene, key, TILE_W, TILE_H, (ctx) => drawTileBack(ctx, b));
  }
  for (const [id, f] of Object.entries(FELT_STYLES)) {
    const key = `preview-${id}`;
    if (scene.textures.exists(key)) continue;
    canvas(scene, key, 200, 120, (ctx) => {
      roundRect(ctx, 0, 0, 200, 120, 16);
      ctx.fillStyle = '#5c3416';
      ctx.fill();
      roundRect(ctx, 8, 8, 184, 104, 12);
      const g = ctx.createRadialGradient(100, 60, 10, 100, 60, 110);
      g.addColorStop(0, f[0]);
      g.addColorStop(0.65, f[1]);
      g.addColorStop(1, f[2]);
      ctx.fillStyle = g;
      ctx.fill();
    });
  }
}
