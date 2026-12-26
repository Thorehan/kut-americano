import Phaser from 'phaser';
import { COLORS, Color, Tile } from '@kut/core';
import { FONT, GAME_H, GAME_W, RACK, RENDER_SCALE, TABLE } from './layout';
import { profile } from './profile';
import { kenarCiz } from './masaKenar';
import { masaUygula } from './masaGorunumu';
import { golIstaka, golIstakaCiz, golTohumu } from './golIstaka';
import { istakaTohumu, yeniIstaka, yeniIstakaCiz } from './istakaCizim';
import { ThemeFields, textureParts, withThemePreview } from './themePreview';
import { masaIsigi } from './ui/cila';
import { createIcons } from './ui/icons';
import { RackBody, RackLux, drawRackBody, drawRackLux, drawRackSheen } from './rackLux';
import { bademArka, bademMasa, bademTas, baharDaliMasa, cayirMasa, cemreIstaka, cemreIstakaCiz, eriyenTas, korArka, leylekArka, yagmurArka } from './cemreEsya';
import { ayazArka, golMasa, kutupArka } from './kisEsya';
import { ebruArka, firuzeTas, kehribarTas, kilimArka, koyArka, kundekariArka, kundekariTas, samanyoluArka, samanyoluTas, telkariArka, telkariTas } from './tasCizim';
import { sarayArka, sarayCuha, sarayTabanlik, sarayTas } from './kisSarayi';

/** Taş yüzü temaları (profilde KP ile açılır). */
type TilePattern = 'frame' | 'dots' | 'tulip' | 'cup' | 'telkari' | 'nar' | 'kar';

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
   * frame: ince çift çerçeve · dots: alt bantta nokta dizisi · tulip: altta küçük lale
   * · cup: köşelerde kahve fincanı motifi
   */
  pattern?: { kind: TilePattern; color: string };
  /**
   * Malzemeden ince çerçeve: yüzün dış hattından en çok 8 piksel içeri girer (siluet değişmez), sayı, renk noktası
   * ve okey serbest kalır. Bütün taşlarda aynıdır, taşın değerini belli etmez.
   */
  frame?: 'altin' | 'cini' | 'sedef' | 'saray';
  /** Kendi çizimi olan yüz süsü (tasCizim.ts); parlamanın üstüne çizilir. */
  ciz?: (ctx: CanvasRenderingContext2D) => void;
}

const BASE_COLORS: Record<Color, string> = { red: '#d0352b', yellow: '#d89a00', blue: '#1f63c4', black: '#1d1d1f' };

/**
 * Her tema yerdeki küçük taşta da (per 0,28–0,36 ölçek, telefonda ≈20 px) tanınmalı (§37 A1):
 * ince desen o boyda kaybolur, kimliği yüz tonu ve kenar (gövde + çizgi) rengi taşır.
 */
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
    body: '#6b7682',
    face: ['#ffffff', '#eef1f4', '#dde2e8'],
    stroke: 'rgba(80,90,100,0.6)',
    shine: 0.6,
    colors: BASE_COLORS,
    okey: '#18924f',
    vein: 'rgba(95,105,118,0.38)',
  },
  'tile-altin': {
    body: '#9c7417',
    face: ['#fff2bf', '#f4d576', '#e2b84a'],
    stroke: 'rgba(120,80,0,0.6)',
    shine: 0.5,
    colors: { red: '#a01018', yellow: '#b06a00', blue: '#16489a', black: '#1c1301' },
    okey: '#0f6e3a',
    frame: 'altin',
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
    body: '#1d4f9a',
    face: ['#ffffff', '#eef4fc', '#dce8f7'],
    stroke: 'rgba(29,91,184,0.85)',
    shine: 0.6,
    colors: { red: '#c8352b', yellow: '#cf8f00', blue: '#1d5bb8', black: '#16263d' },
    okey: '#18924f',
    frame: 'cini',
  },
  'tile-lale': {
    body: '#a3262a',
    face: ['#fffbe6', '#fbeec2', '#f3dc9c'],
    stroke: 'rgba(170,40,40,0.75)',
    shine: 0.55,
    colors: BASE_COLORS,
    okey: '#18924f',
    pattern: { kind: 'tulip', color: 'rgba(200,53,43,0.65)' },
  },
  'tile-saray': {
    body: '#262a5c',
    face: ['#fffaf0', '#f5ead2', '#e9d8b2'],
    stroke: 'rgba(38,42,92,0.85)',
    shine: 0.6,
    colors: { red: '#b52a1f', yellow: '#d08600', blue: '#1a4b9a', black: '#2a1d02' },
    okey: '#0f6e3a',
    pattern: { kind: 'frame', color: 'rgba(176,128,30,0.85)' },
  },
  'tile-buz': {
    body: '#3f75a0',
    face: ['#eef9ff', '#d4ecfa', '#b9dcf2'],
    stroke: 'rgba(60,120,170,0.7)',
    shine: 0.7,
    colors: { red: '#d0352b', yellow: '#c78a00', blue: '#1f63c4', black: '#14202b' },
    okey: '#18924f',
    pattern: { kind: 'frame', color: 'rgba(90,140,180,0.45)' },
  },
  // Türk Kahvesi: krem yüz, kahve kenar ve sayılar, köşelerde fincan (eskisi koyu kahveydi, okunmuyordu)
  'tile-kahve': {
    body: '#4a2c18',
    face: ['#f6e6cf', '#e9cfad', '#dbb98f'],
    stroke: 'rgba(90,55,30,0.7)',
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
    colors: { red: '#ffb596', yellow: '#ffde5a', blue: '#9fd0ff', black: '#ffffff' },
    okey: '#8dffb6',
  },
  // §72 A usta setleri ve KP setlerinin yeni parçaları
  // Lale Devri seti: fildişi yüz, zümrüt gövde, altın çift çerçeve, köşelerde yakut lale
  'tile-usta-lale': {
    body: '#0d5a3b',
    face: ['#fffbf0', '#f8efd8', '#efe0bb'],
    stroke: 'rgba(13,90,59,0.9)',
    shine: 0.55,
    colors: { red: '#c0262e', yellow: '#c98200', blue: '#1a4a94', black: '#1d1d1f' },
    okey: '#0f6e3a',
    pattern: { kind: 'telkari', color: '#b8892a' },
  },
  // Saray seti: sedef yüz, gece laciverti gövde, altın çerçevede sedef dilimler
  'tile-usta-saray': {
    body: '#18224d',
    face: ['#fbfaff', '#eceff8', '#dce4ef'],
    stroke: 'rgba(196,150,60,0.95)',
    shine: 0.65,
    colors: BASE_COLORS,
    okey: '#18924f',
    frame: 'sedef',
  },
  // §72 KP Nar seti: nar kırmızısı gövde, pembe-krem yüz, altta küçük nar
  'tile-nar': {
    body: '#8a1c24',
    face: ['#fff6f1', '#fde4dc', '#f6cdc2'],
    stroke: 'rgba(160,40,50,0.6)',
    shine: 0.55,
    colors: BASE_COLORS,
    okey: '#18924f',
    pattern: { kind: 'nar', color: '#b8303a' },
  },
  // §72 B Küt Pass · Kış Masalı (ücretsiz, sade): buz beyazı yüz (altı buz mavisi), gece laciverti gövde, altta iki
  // kar tanesi (okeyde yok)
  'tile-kis': {
    body: '#1d3f7a',
    face: ['#f7fbff', '#ffffff', '#d3e6fa'],
    stroke: 'rgba(29,63,122,0.85)',
    shine: 0.7,
    colors: BASE_COLORS,
    okey: '#18924f',
    pattern: { kind: 'kar', color: 'rgba(60,122,200,0.8)' },
  },
  // Kış Sarayı (pass yolu; satılmaz, henüz kazanılmaz): sedef yüz, lacivert gövde, altın çerçeve, köşelerde kristal
  'tile-kis-ustun': {
    body: '#14235a',
    face: ['#fffdfb', '#faf7fc', '#e6e2f2'],
    stroke: 'rgba(122,84,16,0.95)',
    shine: 0.6,
    colors: BASE_COLORS,
    okey: '#18924f',
    frame: 'saray',
  },
  // yeni ıstakaların eşleri (sade çizim dili)
  'tile-kundekari': {
    body: '#5a3216',
    face: ['#fff8ea', '#faeed6', '#f1deb9'],
    stroke: 'rgba(74,40,18,0.9)',
    shine: 0.5,
    colors: { red: '#b3201c', yellow: '#cc8800', blue: '#1f63c4', black: '#1d1d1f' },
    okey: '#14783f',
    ciz: kundekariTas,
  },
  'tile-telkari': {
    body: '#3a2246',
    face: ['#ffffff', '#f6f6fb', '#e4e5ef'],
    stroke: 'rgba(44,24,54,0.95)',
    shine: 0.6,
    colors: { red: '#c22a22', yellow: '#cf8f00', blue: '#1f63c4', black: '#1d1d1f' },
    okey: '#14783f',
    ciz: telkariTas,
  },
  'tile-firuze': {
    body: '#0f6f73',
    face: ['#ffffff', '#f5fbfb', '#dff2f0'],
    stroke: 'rgba(8,76,80,0.9)',
    shine: 0.6,
    colors: { red: '#c22a22', yellow: '#cf8f00', blue: '#1f63c4', black: '#1d1d1f' },
    okey: '#14783f',
    ciz: firuzeTas,
  },
  'tile-kehribar': {
    body: '#8a3c0a',
    face: ['#fffcf4', '#fff3da', '#fce3b4'],
    stroke: 'rgba(122,47,6,0.9)',
    shine: 0.55,
    colors: { red: '#a81a18', yellow: '#c98200', blue: '#1a56ac', black: '#241408' },
    okey: '#0f6e3a',
    ciz: kehribarTas,
  },
  'tile-samanyolu': {
    body: '#0a0520',
    face: ['#2a2060', '#1f1850', '#160f3a'],
    stroke: 'rgba(240,206,120,0.95)',
    shine: 0.08,
    colors: { red: '#ff8072', yellow: '#ffd24a', blue: '#66c4ff', black: '#f6f3ff' },
    okey: '#62f0a6',
    ciz: samanyoluTas,
  },
  // Küt Pass · Cemre: ücretsiz yolun taşı ve ücretli yolun Badem Çiçeği taşı (cemreEsya.ts)
  'tile-cemre': {
    body: '#3f6b52',
    face: ['#ffffff', '#f7faf4', '#e6eedc'],
    stroke: 'rgba(38,84,62,0.9)',
    shine: 0.6,
    colors: { red: '#c22a22', yellow: '#cf8f00', blue: '#1f63c4', black: '#1d1d1f' },
    okey: '#14783f',
    ciz: eriyenTas,
  },
  'tile-cemre-ustun': {
    body: '#8f4460',
    face: ['#ffffff', '#fffafb', '#fbe9ee'],
    stroke: 'rgba(120,48,76,0.9)',
    shine: 0.6,
    colors: { red: '#c22a22', yellow: '#cf8f00', blue: '#1f63c4', black: '#1d1d1f' },
    okey: '#14783f',
    ciz: bademTas,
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
  'felt-usta-lale': ['#1f7a54', '#145a3d', '#0a3525'],
  'felt-usta-saray': ['#2a3f86', '#1b2b62', '#0e173c'],
  // §72 B Kış Masalı: gece mavisi, üstte kuzey ışığı, seyrek kar
  'felt-kis': ['#3f6fae', '#27508a', '#142d58'],
  // Kış Sarayı (pass yolu): derin gece, belirgin kuzey ışığı, altın işleme
  'felt-kis-ustun': ['#2b4c94', '#182f69', '#0a1538'],
  // Donmuş Göl (pass yolu, set dışı): buz mavisi
  'felt-kis-gol': ['#4f9fb8', '#2b6f8c', '#133e56'],
  // Küt Pass · Cemre: Bahar Çayırı, Badem Çiçeği, Bahar Dalı
  'felt-cemre': ['#7fa86a', '#658f58', '#4c7547'],
  'felt-cemre-ustun': ['#5b98a0', '#437d88', '#2f6070'],
  'felt-cemre-dere': ['#3f8872', '#2e6d5b', '#1e5044'],
};

/** Atma yuvasının altındaki "AT" yazısının rengi: kenarı açık renkli çuhalarda koyu, yoksa soluk beyaz. */
const FELT_AT: Record<string, string> = { 'felt-cemre': 'rgba(34,66,42,0.8)', 'felt-cemre-ustun': 'rgba(14,42,52,0.85)' };
export const atRengi = (felt: string): string => FELT_AT[felt] ?? 'rgba(255,255,255,0.45)';

export type FeltDeco = 'kadife' | 'hali' | 'kar' | 'saray' | 'gol' | 'cayir' | 'badem' | 'bahar';
/** Bu çuhanın çizimi var mı. */
export const feltVar = (id: string): boolean => !!FELT_STYLES[id];

/** §72 usta çuhaları: renge ek işleme. */
export const FELT_DECO: Record<string, FeltDeco> = { 'felt-usta-lale': 'kadife', 'felt-usta-saray': 'hali', 'felt-kis': 'kar', 'felt-kis-ustun': 'saray', 'felt-kis-gol': 'gol', 'felt-cemre': 'cayir', 'felt-cemre-ustun': 'badem', 'felt-cemre-dere': 'bahar' };

/** §72 B Kış Masalı: altı kollu kar tanesi (çizgi). */
export function snowflake(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, lw = 1.2) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const ex = cx + Math.cos(a) * r;
    const ey = cy + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    // kolun üstünde iki küçük dal
    const mx = cx + Math.cos(a) * r * 0.58;
    const my = cy + Math.sin(a) * r * 0.58;
    for (const d of [-0.62, 0.62]) {
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(a + d) * r * 0.32, my + Math.sin(a + d) * r * 0.32);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function star8Path(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner = 0.62) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** §72 usta çuhası işlemesi (çuhanın içinde, kırpılmış bağlamda çizilir). k: ölçek. */
/** Atılan taş yuvaları (masa koordinatı): kenar süsü bunların içinde kesilir (yuva ve "AT" yazısı temiz kalır). */
const FELT_HOLES: [number, number, number, number][] = [
  [1040, 376, 68, 98],
  [1040, 92, 68, 82],
  [172, 92, 68, 82],
  [172, 376, 68, 82],
];
function inHole(px: number, py: number, k: number) {
  if (k !== 1) return false;
  return FELT_HOLES.some(([hx, hy, hw, hh]) => px > hx - 8 && px < hx + hw + 8 && py > hy - 8 && py < hy + hh + 8);
}

/** Küçük lale (yakut çanak, altın kenar, zümrüt sap). */
function tulipPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, gold = 'rgba(240,204,110,0.95)') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = '#7fd19a';
  ctx.beginPath();
  ctx.ellipse(-3.4, 6, 3, 1.3, -0.5, 0, Math.PI * 2);
  ctx.ellipse(3.4, 6, 3, 1.3, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-0.6, 3, 1.2, 6);
  ctx.fillStyle = '#d0303c';
  ctx.beginPath();
  ctx.moveTo(0, 4.5);
  ctx.bezierCurveTo(-6, 3, -6, -3, -4, -6.5);
  ctx.lineTo(-1.8, -2.5);
  ctx.lineTo(0, -7);
  ctx.lineTo(1.8, -2.5);
  ctx.lineTo(4, -6.5);
  ctx.bezierCurveTo(6, -3, 6, 3, 0, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

export function drawFeltDeco(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, deco: FeltDeco, k = 1) {
  if (deco === 'saray') return sarayCuha(ctx, x, y, w, h, r, k, k === 1 ? FELT_HOLES : []);
  if (deco === 'cayir') return cayirMasa(ctx, x, y, w, h, k);
  if (deco === 'badem') return bademMasa(ctx, x, y, w, h, r, k);
  if (deco === 'bahar') return baharDaliMasa(ctx, x, y, w, h, r, k, k === 1 ? FELT_HOLES[0] : null);
  if (deco === 'gol') return golMasa(ctx, x, y, w, h, k, k === 1 ? FELT_HOLES : []);
  if (deco === 'kar') {
    // §72 B Kış Masalı: yukarıdan soluk ay ışığı, seyrek kar noktaları, kenarda ince buz çizgisi (ücretsiz, sade).
    const moon = ctx.createRadialGradient(x + w * 0.5, y - h * 0.1, 10, x + w * 0.5, y, w * 0.7);
    moon.addColorStop(0, 'rgba(220,236,255,0.18)');
    moon.addColorStop(1, 'rgba(220,236,255,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(x, y, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = Math.round((w * h) / (5200 * k * k));
    for (let i = 0; i < n; i++) {
      const px = x + rnd() * w;
      const py = y + rnd() * h;
      if (inHole(px, py, k)) continue;
      ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.2})`;
      ctx.beginPath();
      ctx.arc(px, py, (1 + rnd() * 1.8) * k, 0, Math.PI * 2);
      ctx.fill();
    }
    const i1 = 16 * k;
    ctx.strokeStyle = 'rgba(207,233,255,0.5)';
    ctx.lineWidth = Math.max(0.8, 1.4 * k);
    roundRect(ctx, x + i1, y + i1, w - 2 * i1, h - 2 * i1, Math.max(4, r - i1));
    ctx.stroke();
    return;
  }
  if (deco === 'kadife') {
    // kadife parıltısı: çapraz yumuşak ışık
    const sh = ctx.createLinearGradient(x, y, x + w, y + h);
    sh.addColorStop(0, 'rgba(255,255,255,0.07)');
    sh.addColorStop(0.45, 'rgba(255,255,255,0)');
    sh.addColorStop(0.55, 'rgba(255,255,255,0.05)');
    sh.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = sh;
    ctx.fillRect(x, y, w, h);
    // altın sırma nakış: çift ince çizgi + aralarda yıldız
    const i1 = 18 * k;
    const i2 = 28 * k;
    ctx.strokeStyle = 'rgba(232,192,96,0.55)';
    ctx.lineWidth = Math.max(0.8, 1.6 * k);
    ctx.setLineDash([6 * k, 4 * k]);
    roundRect(ctx, x + i1, y + i1, w - 2 * i1, h - 2 * i1, Math.max(4, r - i1));
    ctx.stroke();
    ctx.setLineDash([]);
    roundRect(ctx, x + i2, y + i2, w - 2 * i2, h - 2 * i2, Math.max(4, r - i2));
    ctx.stroke();
    // Lale Devri: sırma şeridin üstünde aralıklı laleler (yuvaların yanında kesilir)
    const m = (i1 + i2) / 2;
    const step = 64 * k;
    const tl = (px: number, py: number) => {
      if (!inHole(px, py, k)) tulipPath(ctx, px, py, 1.05 * k);
    };
    for (let xx = x + m + step; xx < x + w - m - step / 2; xx += step) {
      tl(xx, y + m);
      tl(xx, y + h - m);
    }
    for (let yy = y + m + step; yy < y + h - m - step / 2; yy += step) {
      tl(x + m, yy);
      tl(x + w - m, yy);
    }
    // köşelerde hilal-yıldız
    return;
  }
  // halı: kenar şeridi (baklava dizisi) + ortada soluk madalyon
  const b0 = 6 * k;
  const bw = 22 * k;
  ctx.fillStyle = 'rgba(6,10,30,0.32)';
  roundRect(ctx, x + b0, y + b0, w - 2 * b0, h - 2 * b0, Math.max(4, r - b0));
  ctx.fill();
  ctx.fillStyle = (() => {
    const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, w * 0.6);
    g.addColorStop(0, '#2a3f86');
    g.addColorStop(1, '#101a40');
    return g;
  })();
  roundRect(ctx, x + b0 + bw, y + b0 + bw, w - 2 * (b0 + bw), h - 2 * (b0 + bw), Math.max(4, r - b0 - bw));
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,192,96,0.55)';
  ctx.lineWidth = Math.max(0.8, 1.5 * k);
  roundRect(ctx, x + b0, y + b0, w - 2 * b0, h - 2 * b0, Math.max(4, r - b0));
  ctx.stroke();
  roundRect(ctx, x + b0 + bw, y + b0 + bw, w - 2 * (b0 + bw), h - 2 * (b0 + bw), Math.max(4, r - b0 - bw));
  ctx.stroke();
  const mid = b0 + bw / 2;
  const cell = 30 * k;
  const loz = (cx: number, cy: number) => {
    if (inHole(cx, cy, k)) return;
    ctx.beginPath();
    ctx.moveTo(cx, cy - bw * 0.36);
    ctx.lineTo(cx + cell * 0.32, cy);
    ctx.lineTo(cx, cy + bw * 0.36);
    ctx.lineTo(cx - cell * 0.32, cy);
    ctx.closePath();
    const pg = ctx.createLinearGradient(cx - cell * 0.3, cy - bw * 0.36, cx + cell * 0.3, cy + bw * 0.36);
    pg.addColorStop(0, 'rgba(253,251,255,0.85)');
    pg.addColorStop(0.5, 'rgba(220,205,240,0.8)');
    pg.addColorStop(1, 'rgba(196,236,230,0.8)');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,204,110,0.6)';
    ctx.stroke();
  };
  for (let xx = x + mid + cell; xx < x + w - mid - cell / 2; xx += cell) {
    loz(xx, y + mid);
    loz(xx, y + h - mid);
  }
  for (let yy = y + mid + cell; yy < y + h - mid - cell / 2; yy += cell) {
    loz(x + mid, yy);
    loz(x + w - mid, yy);
  }
  // madalyon (çok soluk; ortadaki taşların okunuşunu bozmaz)
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.fillStyle = 'rgba(6,10,30,0.18)';
  star8Path(ctx, cx, cy, 150 * k, 0.72);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,192,96,0.22)';
  ctx.lineWidth = Math.max(0.8, 2 * k);
  ctx.stroke();
  star8Path(ctx, cx, cy, 96 * k, 0.72);
  ctx.stroke();
}

let style: TileStyle = TILE_STYLES['tile-klasik'];

/** K8 N12: şu an çizili taş görünümü (kural kartı aynı malzemeyle çizilir). */
export function currentTileStyle(): TileStyle {
  return style;
}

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

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  addRoundRect(ctx, x, y, w, h, r);
}

/** Açık yola yuvarlak köşeli dikdörtgen ekler (beginPath çağırmaz). */
function addRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Var olan tuval dokusu aynı boydaysa temizleyip üstüne çizer (true); değilse dokunmaz (false). */
export function redrawCanvas(tex: unknown, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): boolean {
  const t = tex as Partial<Pick<Phaser.Textures.CanvasTexture, 'canvas' | 'getContext' | 'refresh'>> | null;
  if (!t?.canvas || !t.getContext || !t.refresh || t.canvas.width !== w || t.canvas.height !== h) return false;
  t.canvas.width = w; // boyu yeniden yazmak tuvali temizler, dönüşüm ve süzgeçleri sıfırlar
  draw(t.getContext());
  t.refresh();
  return true;
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  // Doku silinip yeniden kurulmaz, aynı dokunun üstüne çizilir: silinen dokuyu kullanan açık bir nesne
  // (ör. menüdeki K-Ü-T logosu) çizimde hata verir ve oyunun bütün çizimi durur. Üstelik açık sahne
  // yeni görünümü kendiliğinden gösterir.
  if (redrawCanvas(scene.textures.exists(key) ? scene.textures.get(key) : null, w, h, draw)) return;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

/** Taş gövdesi ve yüzü. okey: okey taşının yüzü (yazısına değen süs çizilmez). */
function tileBody(ctx: CanvasRenderingContext2D, okey = false) {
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
  if (style.pattern) drawTilePattern(ctx, style.pattern.kind, style.pattern.color, okey && style.pattern.kind === 'kar');
  // üst parlama
  roundRect(ctx, 10, 7, w - 20, 18, 9);
  ctx.fillStyle = `rgba(255,255,255,${style.shine})`;
  ctx.fill();
  if (style.frame) drawTileFrame(ctx, style.frame);
  style.ciz?.(ctx);
}

/** Taş çerçevesi (bkz. TileStyle.frame). Yüzle aynı dış hat; ölçüler taş dokusunun pikseli. */
function drawTileFrame(ctx: CanvasRenderingContext2D, kind: NonNullable<TileStyle['frame']>) {
  const x = 4;
  const y = 3;
  const w = TILE_W - 8;
  const h = TILE_H - 14;
  const grad = (x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [at, color] of stops) g.addColorStop(at, color);
    return g;
  };
  /** Dış hattan t piksel içeri giren halka. */
  const ring = (t: number, fill: CanvasGradient) => {
    ctx.beginPath();
    addRoundRect(ctx, x, y, w, h, 14);
    addRoundRect(ctx, x + t, y + t, w - 2 * t, h - 2 * t, Math.max(5, 14 - t * 0.9));
    ctx.fillStyle = fill;
    ctx.fill('evenodd');
  };
  const line = (inset: number, color: string, lw: number) => {
    roundRect(ctx, x + inset, y + inset, w - 2 * inset, h - 2 * inset, Math.max(5, 14 - inset * 0.8));
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  const dot = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  /** Köşeleri aynalayarak çizer (köşe yerelde 0,0; içeri doğru artı). */
  const corners = (draw: () => void, onlyTop = false) => {
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      if (onlyTop && sy < 0) continue;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      draw();
      ctx.restore();
    }
  };
  if (kind === 'saray') sarayTas(ctx, x, y, w, h);
  else if (kind === 'altin') {
    ring(7, grad(x, y, x + w, y + h, [[0, '#fff3b8'], [0.18, '#dda437'], [0.45, '#935f0e'], [0.6, '#f9dc80'], [0.8, '#a97118'], [1, '#6d440a']]));
    line(0.8, '#7a5010', 1.8);
    line(7, '#7a5010', 1.6);
    line(8.6, 'rgba(255,252,230,0.8)', 1.2);
    corners(() => {
      ctx.beginPath();
      ctx.moveTo(6, 6);
      ctx.lineTo(21, 6);
      ctx.quadraticCurveTo(9, 9, 6, 21);
      ctx.closePath();
      ctx.fillStyle = '#c48e2a';
      ctx.fill();
      ctx.strokeStyle = '#7a5010';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
  } else if (kind === 'cini') {
    ring(7, grad(0, y, 0, y + h, [[0, '#2c74d2'], [1, '#174a96']]));
    line(0.8, '#0f3672', 1.6);
    line(7.4, '#1fa39b', 1.8);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) for (const cy of [y + 3.6, y + h - 3.6]) dot(x + 24 + (i * (w - 48)) / 4, cy, 1.9);
    for (let i = 0; i < 8; i++) for (const cx of [x + 3.6, x + w - 3.6]) dot(cx, y + 24 + (i * (h - 48)) / 7, 1.9);
    corners(() => {
      ctx.beginPath();
      ctx.moveTo(4, 4);
      ctx.lineTo(20, 4);
      ctx.quadraticCurveTo(19, 11, 13, 13);
      ctx.quadraticCurveTo(11, 19, 4, 20);
      ctx.closePath();
      ctx.fillStyle = '#1d5bb8';
      ctx.fill();
      star8Path(ctx, 9, 9, 5.2, 0.6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.fillStyle = '#c8352b';
      dot(9, 9, 1.8);
    });
  } else {
    // sedef yüz: köşelerden yanardöner açık lekeler
    ctx.save();
    roundRect(ctx, x, y, w, h, 14);
    ctx.clip();
    const spots: [number, number, number, string][] = [
      [14, 20, 52, 'rgba(255,170,210,0.5)'],
      [w, 48, 54, 'rgba(130,224,216,0.5)'],
      [16, h - 20, 52, 'rgba(186,168,255,0.5)'],
      [w - 8, h - 12, 44, 'rgba(255,220,160,0.5)'],
    ];
    for (const [sx, sy, r, color] of spots) {
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, TILE_W, TILE_H);
    }
    ctx.restore();
    ring(8, grad(x, y, x + w, y + h, [[0, '#fff0b8'], [0.35, '#e9bf57'], [0.7, '#b9842a'], [1, '#8a5c14']]));
    line(0.8, '#6d4a10', 1.6);
    line(8, '#8a6118', 1.3);
    // altın yuvada sedef dilimler
    const slip = (cx: number, cy: number, sw: number, sh: number, i: number) => {
      roundRect(ctx, cx - sw / 2, cy - sh / 2, sw, sh, 1.8);
      ctx.fillStyle = ['#fdf6ff', '#d9f5ee', '#ffe4ee'][i % 3];
      ctx.fill();
      ctx.strokeStyle = 'rgba(110,74,16,0.7)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    };
    for (let i = 0; i < 5; i++) for (const cy of [y + 4.2, y + h - 4.2]) slip(x + 24 + (i * (w - 48)) / 4, cy, 10, 4, i);
    for (let i = 0; i < 7; i++) for (const cx of [x + 4.2, x + w - 4.2]) slip(cx, y + 25 + (i * (h - 50)) / 6, 4, 11, i + 1);
    corners(() => {
      ctx.beginPath();
      ctx.moveTo(10.5, 2.5);
      ctx.lineTo(18.5, 10.5);
      ctx.lineTo(10.5, 18.5);
      ctx.lineTo(2.5, 10.5);
      ctx.closePath();
      ctx.fillStyle = grad(2.5, 2.5, 18.5, 18.5, [[0, '#ffffff'], [0.45, '#e3d2f5'], [1, '#b9ece4']]);
      ctx.fill();
      ctx.strokeStyle = '#6d4a10';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
  }
}

/** §72 usta taş yüzü (Lale Devri): altın çift iç çerçeve, köşelerde telkâri kıvrım ve yakut lale. */
function drawUstaTile(ctx: CanvasRenderingContext2D, color: string) {
  const w = TILE_W;
  const h = TILE_H;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  roundRect(ctx, 9, 8, w - 18, h - 24, 10);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.65;
  roundRect(ctx, 12.5, 11.5, w - 25, h - 31, 7.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const corners: [number, number, number, number][] = [
    [9, 8, 1, 1],
    [w - 9, 8, -1, 1],
    [9, h - 16, 1, -1],
    [w - 9, h - 16, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + sx * 3, cy + sy * 18);
    ctx.quadraticCurveTo(cx + sx * 3, cy + sy * 3, cx + sx * 18, cy + sy * 3);
    ctx.stroke();
    tulipPath(ctx, cx + sx * 11, cy + sy * 11, 1.05, color);
  }
}

/** Taş yüzünde hafif desen (sayının ve renk noktasının çevresini boş bırakır). */
function drawTilePattern(ctx: CanvasRenderingContext2D, kind: TilePattern, color: string, noFlakes = false) {
  if (kind === 'telkari') return drawUstaTile(ctx, color);
  const w = TILE_W;
  const h = TILE_H;
  ctx.save();
  roundRect(ctx, 4, 3, w - 8, h - 14, 14);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === 'frame') {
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
  } else if (kind === 'kar') {
    // renk noktasının iki yanında kar taneleri
    if (!noFlakes) for (const x of [24, w - 24]) snowflake(ctx, x, h - 28, 8, color, 1.8);
  } else if (kind === 'nar') {
    // altta, renk noktasının iki yanında küçük nar (taçlı)
    for (const x of [24, w - 24]) {
      const y = h - 28;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 5);
      ctx.lineTo(x - 2.5, y - 10);
      ctx.lineTo(x, y - 7);
      ctx.lineTo(x + 2.5, y - 10);
      ctx.lineTo(x + 4, y - 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,230,0.8)';
      ctx.beginPath();
      ctx.arc(x - 2.2, y - 1.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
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

/** Çizili dokuların hangi temayla çizildiği; değişen grup yeniden çizilir (§70: yalnız değişen). */
let drawn: ThemeFields | null = null;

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
  /** §72 usta deseni. */
  deco?: 'lale' | 'usta' | 'kar' | 'saray' | 'ayaz' | 'kutup';
  /** Panoyu dolduran kendi çizimi (tasCizim.ts, kisEsya.ts): iç çizgi yok. */
  ciz?: (ctx: CanvasRenderingContext2D) => void;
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
  'back-usta-lale': { top: '#1d7a50', bottom: '#0b4a31', edge: '#05291b', motif: 'rgba(240,200,110,0.9)', deco: 'lale' },
  'back-usta-saray': { top: '#26377a', bottom: '#0c1434', edge: '#050a1c', motif: 'rgba(222,178,86,0.95)', deco: 'usta' },
  // §72 B Kış Masalı: gece mavisi pano, ortada ışıyan büyük kar tanesi, köşelerde küçükleri, seyrek kar
  'back-kis': { top: '#3f74c0', bottom: '#132c5c', edge: '#081a3a', motif: 'rgba(214,236,255,0.9)', deco: 'kar' },
  // Kış Sarayı (pass yolu): lacivert mine, altın kafes, kuzey ışıklı saray penceresi, kristal kar tanesi
  'back-kis-ustun': { top: '#23408f', bottom: '#0a1334', edge: '#050a1c', motif: '#e6bd5c', deco: 'saray' },
  // pass yolunun set dışı arkaları: iç çizgi yok, desen panoyu doldurur (kisEsya.ts)
  'back-kis-ayaz': { top: '#8fd0f2', bottom: '#2f78b8', edge: '#174a78', motif: '#ffffff', deco: 'ayaz' },
  'back-kis-yildiz': { top: '#1b2f6e', bottom: '#0b1538', edge: '#050a1c', motif: '#ffffff', deco: 'kutup' },
  // yeni ıstakaların eşleri (sade çizim dili): düz zemin, tek motif
  'back-kundekari': { top: '#8a5430', bottom: '#6c3d1e', edge: '#3a1c0a', motif: '#e8c08a', ciz: kundekariArka },
  'back-kilim': { top: '#ae3032', bottom: '#8a1f28', edge: '#4a0f16', motif: '#f3e3c2', ciz: kilimArka },
  'back-telkari': { top: '#573468', bottom: '#38204a', edge: '#1c0e26', motif: '#dfe4ec', ciz: telkariArka },
  'back-ebru': { top: '#226874', bottom: '#174f5a', edge: '#0a2c34', motif: '#4fb3aa', ciz: ebruArka },
  'back-koy': { top: '#1a93a8', bottom: '#1a93a8', edge: '#0a5a68', motif: '#f0d7a2', ciz: koyArka },
  'back-samanyolu': { top: '#33246e', bottom: '#1a1144', edge: '#0a0520', motif: '#b9b4f2', ciz: samanyoluArka },
  // Küt Pass · Cemre (cemreEsya.ts)
  'back-cemre': { top: '#2f5f83', bottom: '#25496b', edge: '#122a42', motif: '#ffb04e', ciz: korArka },
  'back-cemre-ustun': { top: '#3f7a8c', bottom: '#2f6470', edge: '#17333c', motif: '#ffe3eb', ciz: bademArka },
  'back-cemre-yagmur': { top: '#5d6f96', bottom: '#46577d', edge: '#232d47', motif: '#f2f7ff', ciz: yagmurArka },
  'back-cemre-leylek': { top: '#5fa9b5', bottom: '#478e9c', edge: '#1d4650', motif: '#ffffff', ciz: leylekArka },
};

/** §72 usta taş arkası: telkâri nokta kenarı + karşılıklı lale ya da sedef yıldız. */
function drawUstaBack(ctx: CanvasRenderingContext2D, b: BackStyle) {
  const w = TILE_W;
  const h = TILE_H;
  const cx = w / 2;
  const cy = h / 2 - 6;
  ctx.fillStyle = b.motif;
  const dot = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let x = 24; x <= w - 24; x += 5.5) {
    dot(x, 21.5);
    dot(x, h - 30.5);
  }
  for (let y = 28; y <= h - 36; y += 5.5) {
    dot(23.5, y);
    dot(w - 23.5, y);
  }
  if (b.deco === 'lale') {
    const tulip = (y0: number, s: number) => {
      ctx.save();
      ctx.translate(cx, y0);
      ctx.scale(1, s);
      ctx.strokeStyle = '#8fd39a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(0, 15);
      ctx.stroke();
      ctx.fillStyle = '#8fd39a';
      ctx.beginPath();
      ctx.ellipse(-6, 12, 5, 2.2, -0.5, 0, Math.PI * 2);
      ctx.ellipse(6, 12, 5, 2.2, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8483c';
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-12, 6, -12, -6, -8, -13);
      ctx.lineTo(-3.5, -5);
      ctx.lineTo(0, -14);
      ctx.lineTo(3.5, -5);
      ctx.lineTo(8, -13);
      ctx.bezierCurveTo(12, -6, 12, 6, 0, 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = b.motif;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    };
    tulip(cy - 16, 1);
    tulip(cy + 16, -1);
    ctx.fillStyle = b.motif;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
    return;
  }
  // sedef sekiz köşeli yıldız, altın kenar, ortada küçük okey gülü
  const pg = ctx.createLinearGradient(cx - 26, cy - 26, cx + 26, cy + 26);
  pg.addColorStop(0, '#fdfbff');
  pg.addColorStop(0.35, '#e9dcf5');
  pg.addColorStop(0.7, '#d2f0ec');
  pg.addColorStop(1, '#fbe9d2');
  star8Path(ctx, cx, cy, 27, 0.66);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = b.motif;
  ctx.lineWidth = 2;
  ctx.stroke();
  star8Path(ctx, cx, cy, 15, 0.66);
  ctx.strokeStyle = 'rgba(160,120,50,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // ortada altın hilal (Saray mührü)
  ctx.fillStyle = '#e2b24a';
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9dcf5';
  ctx.beginPath();
  ctx.arc(cx + 2.4, cy - 1, 5, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Taş arkası iki kozmetikten birlikte çizilir (§37 A): gövde (kalınlık şeridi, dış çerçeve, kenar
 * çizgisi) seçili taş görünümünden (`st`), içteki pano ve desen taş arkası kozmetiğinden (`b`).
 * Böylece ortadaki deste ve kapalı taşlar da alınan taş görünümünün malzemesiyle görünür.
 */
/** Sayılı taş yüzü (o anki taş görünümüyle). */
function drawTileFace(ctx: CanvasRenderingContext2D, color: Color, v: number) {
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
}

/** Okey taşının yüzü (o anki taş görünümüyle). */
function drawOkeyFace(ctx: CanvasRenderingContext2D) {
  tileBody(ctx, true);
  drawRosette(ctx, TILE_W / 2, 60, 42, style.okey, style.face[0]);
  ctx.fillStyle = style.okey;
  ctx.font = `900 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OKEY', TILE_W / 2, 115);
}

function drawTileBack(ctx: CanvasRenderingContext2D, b: BackStyle, st: TileStyle = style) {
  const w = TILE_W;
  const h = TILE_H;
  // gövde kalınlığı: taş görünümünün gövde rengi
  roundRect(ctx, 4, 9, w - 8, h - 11, 14);
  ctx.fillStyle = st.body;
  ctx.fill();
  // dış çerçeve: taş görünümünün yüzü
  roundRect(ctx, 4, 3, w - 8, h - 14, 14);
  const fg = ctx.createLinearGradient(0, 0, 0, h);
  fg.addColorStop(0, st.face[0]);
  fg.addColorStop(0.7, st.face[1]);
  fg.addColorStop(1, st.face[2]);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = st.stroke;
  ctx.stroke();
  // iç pano: taş arkası kozmetiği
  roundRect(ctx, 11, 10, w - 22, h - 28, 10);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, b.top);
  g.addColorStop(1, b.bottom);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = b.edge;
  ctx.stroke();
  const ciz = b.ciz ?? (b.deco === 'ayaz' ? ayazArka : b.deco === 'kutup' ? kutupArka : undefined);
  if (ciz) {
    ctx.save();
    roundRect(ctx, 12, 11, w - 24, h - 30, 9);
    ctx.clip();
    ciz(ctx);
    ctx.restore();
    return;
  }
  ctx.strokeStyle = b.motif;
  ctx.lineWidth = b.deco === 'kar' ? 1.4 : 2.5;
  roundRect(ctx, 17, 16, w - 34, h - 40, 7);
  ctx.stroke();
  if (b.deco === 'saray') return sarayArka(ctx, w, h);
  if (b.deco === 'kar') {
    const cx = TILE_W / 2;
    const cy = TILE_H / 2 - 6;
    snowflake(ctx, cx, cy, 22, b.motif, 2.8);
    return;
  }
  if (b.deco) return drawUstaBack(ctx, b);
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

/**
 * Menü zemini (oyun koordinatlarında): renk geçişi + logonun arkasında safran parıltı + kenar karartma.
 * K24: aynı çizim tuvalin dışına da uzatılır (pageBackdrop.ts); verilen dikdörtgen 0..GAME_W dışına taşabilir.
 */
/** K31: menü zemini dokusunun çözünürlüğü (dünya px başına doku px). */
export const MENU_BG_RES = 0.5;

export function paintMenuBg(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const bg = ctx.createRadialGradient(GAME_W / 2, 200, 40, GAME_W / 2, GAME_H / 2, GAME_W * 0.78);
  bg.addColorStop(0, '#1f6b70');
  bg.addColorStop(0.5, '#0f3e43');
  bg.addColorStop(1, '#061d20');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  // logonun arkasında safran parıltı
  const glow = ctx.createRadialGradient(GAME_W / 2, 175, 10, GAME_W / 2, 175, 330);
  glow.addColorStop(0, 'rgba(255,200,69,0.22)');
  glow.addColorStop(1, 'rgba(255,200,69,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);
  // kenar karartma
  const vig = ctx.createRadialGradient(GAME_W / 2, GAME_H / 2, GAME_H * 0.45, GAME_W / 2, GAME_H / 2, GAME_W * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
  masaIsigi(ctx, x, y, w, h);
}

/** Masanın çevre zemini (çuha ve ahşap kenarın dışı); K24: tuvalin dışına da uzatılır. */
export function paintTableOuter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const bg = ctx.createRadialGradient(GAME_W / 2, GAME_H / 2, 100, GAME_W / 2, GAME_H / 2, GAME_W * 0.75);
  bg.addColorStop(0, '#123a2c');
  bg.addColorStop(1, '#071d15');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
}

/** K31: masa zemini (table-bg, 2,1 Mpx) menüde çizilmez; ilk gereken sahnede ya da menü açıldıktan sonra boşta. */
let tableBgStale = false;

export function createTextures(scene: Phaser.Scene, opts: { tableBg?: boolean } = {}) {
  createIcons(scene);
  const wantTable = opts.tableBg !== false;
  // §70: mağaza önizlemesi açıkken önizlenen görünümle çizilir (profil değişmez)
  // açık online masada kurucunun çuhası ya da seviyenin kenarı (yalnız masa zemini)
  const p = masaUygula(withThemePreview(profile()));
  const parts = textureParts(scene.textures.exists('tile-back') ? drawn : null, p);
  // temaya bağlı olmayan dokular (jeton, kıvılcım, gölge, menü arka planı) bir kez çizilir:
  // önizleme açıp kapamak açık sahnelerdeki nesnelerin dokusunu silmesin
  const base = !scene.textures.exists('coin');
  if (!base && !parts.tile && !parts.back && !parts.felt && !parts.rack && !(wantTable && tableBgStale)) return;
  drawn = p;
  const felt = FELT_STYLES[p.feltTheme] ?? FELT_STYLES['felt-yesil'];

  if (parts.tile) {
    style = TILE_STYLES[p.tileTheme] ?? TILE_STYLES['tile-klasik'];
    // taş arkası önizlemeleri taş görünümünün gövdesini taşır: görünüm değişince yeniden çizilsin
    // (silinmez, yerinde çizilir: önizlemeler o an ekranda olabilir)
    for (const [id, b] of Object.entries(BACK_STYLES)) if (scene.textures.exists(`preview-${id}`)) canvas(scene, `preview-${id}`, TILE_W, TILE_H, (ctx) => drawTileBack(ctx, b));

    for (const color of COLORS) {
      for (let v = 1; v <= 13; v++) {
        canvas(scene, `tile-${color}-${v}`, TILE_W, TILE_H, (ctx) => drawTileFace(ctx, color, v));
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
    canvas(scene, 'tile-joker', TILE_W, TILE_H, drawOkeyFace);
  }

  if (parts.back) canvas(scene, 'tile-back', TILE_W, TILE_H, (ctx) => drawTileBack(ctx, BACK_STYLES[p.backTheme] ?? BACK_STYLES['back-cini']));

  if (base) {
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
  }

  const S = RENDER_SCALE;

  // Arka plan + masa
  if (parts.felt && !wantTable) tableBgStale = true;
  else if (parts.felt || (wantTable && tableBgStale)) {
    tableBgStale = false;
    canvas(scene, 'table-bg', GAME_W * S, GAME_H * S, (ctx) => {
      ctx.scale(S, S);
      paintTableOuter(ctx, 0, 0, GAME_W, GAME_H);

      const { x, y, w, h, r } = TABLE;
      // ahşap kenar
      kenarCiz(ctx, TABLE, p.kenar ?? 'caylak', roundRect);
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
      const fd = FELT_DECO[p.feltTheme];
      if (fd) drawFeltDeco(ctx, x, y, w, h, r, fd, 1);
      ctx.restore();
      // ince altın çizgi
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(245,196,81,0.28)';
      roundRect(ctx, x + 10, y + 10, w - 20, h - 20, r - 8);
      ctx.stroke();
      // orta deste yuvası
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(GAME_W / 2, 286, 62, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  // Menü arka planı: gece turkuazı + logonun arkasında ışık. Çini deseni ayrı döşeme dokusunda
  // ('cini-tile', ui/hud.ts menuBackdrop): ana menüde çok yavaş kayar (§26 G2).
  if (base) {
    canvas(scene, 'cini-tile', CINI_CELL * S, CINI_CELL * 1.5 * S, (ctx) => {
      ctx.scale(S, S);
      // kenardan taşan şekiller de çizilsin diye bir hücre geriden başla (dikişsiz döşenir)
      ctx.translate(-CINI_CELL, -CINI_CELL * 1.5);
      drawCiniPattern(ctx, CINI_CELL * 3, CINI_CELL * 4.5, CINI_CELL, 'rgba(255,244,220,0.055)');
    });
    // K31: yalnız yumuşak geçişler (kenar yok): yarım çözünürlükte çizilip büyütülünce aynı görünür,
    // 1920×1080 yerine 640×360 (ilk açılışta en pahalı doku buydu). Görüntü setDisplaySize ile tam ekran.
    canvas(scene, 'menu-bg', GAME_W * MENU_BG_RES, GAME_H * MENU_BG_RES, (ctx) => {
      ctx.scale(MENU_BG_RES, MENU_BG_RES);
      paintMenuBg(ctx, 0, 0, GAME_W, GAME_H);
    });
  }

  // Ahşap ıstaka (K11: seçilen ıstaka görünümü)
  const B = RACK.board;
  if (parts.rack) {
    canvas(scene, 'rack', B.w * S, B.h * S, (ctx) => {
      ctx.scale(S, S);
      drawRackBoard(ctx, B.w, B.h, p.rackTheme, RACK.rowY.map((ry) => ry - B.y + 44), 20);
    });
  }
}

// ------------------------------------------------------------------ ıstaka görünümleri (K11)

interface RackStyle {
  top: string;
  bottom: string;
  grain: string;
  grainA: number;
  shelfTop: string;
  shelfBot: string;
  rim: string;
  deco?: 'worn' | 'gold' | 'sedef' | 'leaf' | 'telkari' | 'rose';
  /** Tabanlık: tahtanın üstünde ve çevresinde süs yoktur, kimlik taşların altındaki ince şeritten gelir. */
  base?: 'cini' | 'baklava' | 'dovme' | 'kizak' | 'saray';
  /** Gövdenin tamamı desen (rackLux.ts). */
  body?: RackBody;
  /** Çift kenar, köşebent, sabit ışık çizgisi, raf çizgisi (rackLux.ts). */
  lux?: RackLux;
}

export const RACK_STYLES: Record<string, RackStyle> = {
  'rack-ceviz': { top: '#a56b38', bottom: '#6a3c1b', grain: '#2b1505', grainA: 0.13, shelfTop: '#3e220c', shelfBot: '#2a1607', rim: 'rgba(255,220,170,0.25)' },
  'rack-mese': { top: '#e2b77c', bottom: '#b9844a', grain: '#7a4f22', grainA: 0.16, shelfTop: '#7a4f24', shelfBot: '#5a3816', rim: 'rgba(255,244,220,0.4)' },
  'rack-kiraz': { top: '#b84a32', bottom: '#7c2416', grain: '#3a0c05', grainA: 0.16, shelfTop: '#4a150b', shelfBot: '#320c05', rim: 'rgba(255,200,180,0.3)' },
  'rack-kahvehane': { top: '#3f7d5c', bottom: '#295640', grain: '#0f2a1c', grainA: 0.12, shelfTop: '#1d3b2b', shelfBot: '#132a1e', rim: 'rgba(200,240,215,0.3)', deco: 'worn' },
  'rack-abanoz': { top: '#2e2622', bottom: '#151110', grain: '#000000', grainA: 0.3, shelfTop: '#0d0a09', shelfBot: '#050404', rim: 'rgba(216,180,90,0.75)', deco: 'gold' },
  'rack-cini': { top: '#a56b38', bottom: '#6a3c1b', grain: '#2b1505', grainA: 0.13, shelfTop: '#3e220c', shelfBot: '#2a1607', rim: 'rgba(255,255,255,0.12)', base: 'cini' },
  'rack-sedef': { top: '#6e4222', bottom: '#3e2311', grain: '#1a0b03', grainA: 0.18, shelfTop: '#2a1607', shelfBot: '#1a0c03', rim: 'rgba(240,230,255,0.35)', deco: 'sedef' },
  'rack-bakir': { top: '#d47e4e', bottom: '#8e4424', grain: '#5a2410', grainA: 0.08, shelfTop: '#5a2a14', shelfBot: '#3e1c0c', rim: 'rgba(255,255,255,0.12)', base: 'dovme' },
  'rack-usta-lale': { top: '#8f5e34', bottom: '#4f2d14', grain: '#22100a', grainA: 0.14, shelfTop: '#0b3a27', shelfBot: '#05241a', rim: 'rgba(236,196,98,0.9)', deco: 'telkari' },
  'rack-gul': { top: '#b4707c', bottom: '#74384a', grain: '#3e1220', grainA: 0.14, shelfTop: '#4a1a28', shelfBot: '#30101a', rim: 'rgba(255,214,226,0.45)', deco: 'rose' },
  'rack-usta-saray': { top: '#222b50', bottom: '#0b0f22', grain: '#000000', grainA: 0.25, shelfTop: '#0a0708', shelfBot: '#030203', rim: 'rgba(255,255,255,0.12)', base: 'baklava' },
  // §72 B Kış Masalı: buzlu mavi kızak tahtası, ahşap tabanlık ve gümüş kızak demiri
  'rack-kis': { top: '#8fb4dc', bottom: '#4f79ab', grain: '#22406a', grainA: 0.12, shelfTop: '#1d3f7a', shelfBot: '#122a57', rim: 'rgba(255,255,255,0.12)', base: 'kizak' },
  // Kış Sarayı (pass yolu): lacivert lake, gümüş kenar ve ray, tabanlıkta kristal ve altın kar taneleri
  'rack-kis-ustun': { top: '#3350ac', bottom: '#101b4a', grain: '#000000', grainA: 0.05, shelfTop: '#0a1232', shelfBot: '#050a1c', rim: 'rgba(238,244,253,0.95)', base: 'saray', lux: { rim2: 'rgba(150,176,214,0.7)', caps: ['#fdfeff', '#9fb4d2'], sheen: 0.14, shelfLine: 'rgba(236,243,253,0.95)' } },
  // gövdesi baştan başa desen olan altı ıstaka (hepsi durağan)
  'rack-hasir': { top: '#b8904c', bottom: '#7a5622', grain: '#000000', grainA: 0, shelfTop: '#4a2810', shelfBot: '#2e1808', rim: 'rgba(240,223,184,0.6)', body: 'hasir', lux: { rim2: 'rgba(60,32,12,0.75)', caps: ['#9a6436', '#4a2810'], sheen: 0.05 } },
  'rack-kundekari': { top: '#9a6234', bottom: '#5c3316', grain: '#2b1505', grainA: 0.1, shelfTop: '#2e1808', shelfBot: '#1c0d03', rim: 'rgba(255,226,180,0.45)', body: 'kundekari', lux: { rim2: 'rgba(239,227,200,0.55)', sheen: 0.05 } },
  'rack-kilim': { top: '#9a2e20', bottom: '#74201a', grain: '#000000', grainA: 0, shelfTop: '#3a100c', shelfBot: '#240806', rim: 'rgba(236,220,184,0.75)', body: 'kilim', lux: { rim2: 'rgba(217,164,55,0.9)', shelfLine: 'rgba(217,164,55,0.85)' } },
  'rack-ebru': { top: '#12525e', bottom: '#082c36', grain: '#000000', grainA: 0, shelfTop: '#06222a', shelfBot: '#03141a', rim: 'rgba(240,228,198,0.6)', body: 'ebru', lux: { rim2: 'rgba(226,168,62,0.85)', caps: ['#f0d08a', '#8a6420'], sheen: 0.1, shelfLine: 'rgba(226,168,62,0.8)' } },
  'rack-turkuaz': { top: '#3ccfc4', bottom: '#0e6f92', grain: '#000000', grainA: 0, shelfTop: '#0a4460', shelfBot: '#062c40', rim: 'rgba(250,255,255,0.85)', body: 'koy', lux: { rim2: 'rgba(214,244,240,0.8)', caps: ['#fdfbff', '#b9cfe0'], sheen: 0.14, shelfLine: 'rgba(240,255,252,0.85)' } },
  'rack-tombak': { top: '#eab45a', bottom: '#a8602a', grain: '#5a2410', grainA: 0, shelfTop: '#6a3412', shelfBot: '#46200a', rim: 'rgba(255,244,206,0.8)', body: 'tombak', lux: { rim2: 'rgba(110,50,12,0.7)', caps: ['#fff0c0', '#b8772a'], sheen: 0.16, shelfLine: 'rgba(255,232,170,0.9)' } },
  'rack-altin': { top: '#eccb63', bottom: '#b58a24', grain: '#8a6414', grainA: 0.12, shelfTop: '#8a6414', shelfBot: '#634610', rim: 'rgba(255,250,225,0.65)', deco: 'leaf' },
};

/** Bu kimliğin çizimi var mı (yoksa Ceviz çizilir). */
export const rackVar = (id: string | undefined): boolean => !!RACK_STYLES[id ?? ''] || yeniIstaka(id) || golIstaka(id) || cemreIstaka(id);

/** Desen sabit kalsın diye küçük tohumlu rastgele (ıstaka kimliğine göre). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Istaka tabanlığı: alttaki rafın üst kenarından tahtanın altına kadar inen ince şerit (taşların altında görünür).
 * Raf verilmeyen küçük boylarda tahtanın altındaki birkaç birim.
 */
function drawRackBase(ctx: CanvasRenderingContext2D, w: number, h: number, base: NonNullable<RackStyle['base']>, k: number, rnd: () => number, shelves: number[], r: number) {
  const y0 = Math.min((shelves.length ? Math.max(...shelves) : h) - 1, h - Math.max(5, Math.round(10 * k)));
  const bh = h - y0;
  const cy = y0 + bh / 2;
  const fill = (top: string, bottom: string) => {
    const g = ctx.createLinearGradient(0, y0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, w, bh);
  };
  const topLine = (color: string, lw: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, lw * k);
    ctx.beginPath();
    ctx.moveTo(0, y0 + 0.5);
    ctx.lineTo(w, y0 + 0.5);
    ctx.stroke();
  };
  const dot = (x: number, y: number, rr: number) => {
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  };
  const diamond = (x: number, rx: number) => {
    const ry = bh * 0.34;
    ctx.beginPath();
    ctx.moveTo(x, cy - ry);
    ctx.lineTo(x + rx, cy);
    ctx.lineTo(x, cy + ry);
    ctx.lineTo(x - rx, cy);
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  roundRect(ctx, 0, 0, w, h, r);
  ctx.clip();
  if (base === 'cini') {
    // Çini Kakma: boydan boya çini şerit (beyaz zemin, mavi baklava, kırmızı nokta)
    fill('#f6f1e4', '#e7dcc6');
    const cell = bh * 1.5;
    for (let x = cell / 2; x < w + cell; x += cell) {
      ctx.fillStyle = '#1f5fa8';
      diamond(x, cell * 0.3);
      ctx.fillStyle = '#c2352b';
      dot(x + cell / 2, cy, Math.max(0.8, bh * 0.1));
    }
    topLine('rgba(31,95,168,0.9)', 1.6);
  } else if (base === 'baklava') {
    // Padişah Sedefi: siyah lake, sedef baklava dizisi, üstünde ince altın çizgi
    fill('#0c0a10', '#020103');
    const cell = bh * 1.3;
    for (let x = cell / 2; x < w; x += cell) {
      const pearl = ctx.createLinearGradient(x - cell / 3, y0, x + cell / 3, h);
      pearl.addColorStop(0, '#fdfbff');
      pearl.addColorStop(0.5, '#e2d6f2');
      pearl.addColorStop(1, '#cdeee9');
      ctx.fillStyle = pearl;
      diamond(x, cell * 0.3);
    }
    topLine('rgba(232,192,96,0.95)', 1.4);
  } else if (base === 'dovme') {
    // Dövme Bakır: tahta düz; koyu bakır tabanlıkta dövme izleri ve aralıklı perçin
    fill('#7a3a1c', '#4e2210');
    const n = Math.min(600, Math.round(w / (3 * k)));
    for (let i = 0; i < n; i++) {
      const x = rnd() * w;
      const y = y0 + rnd() * bh;
      const rr = (1.5 + rnd() * 3) * k;
      const lg = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.3, 0, x, y, rr);
      lg.addColorStop(0, 'rgba(255,200,160,0.3)');
      lg.addColorStop(1, 'rgba(40,12,4,0.15)');
      ctx.fillStyle = lg;
      dot(x, y, rr);
    }
    const step = 80 * k;
    for (let x = step / 2; x < w; x += step) {
      ctx.fillStyle = 'rgba(30,10,3,0.6)';
      dot(x + 0.6 * k, cy + 0.6 * k, Math.max(1, 2.6 * k));
      ctx.fillStyle = '#e8a878';
      dot(x, cy, Math.max(0.9, 2.2 * k));
    }
    topLine('rgba(30,10,3,0.45)', 1.2);
  } else if (base === 'saray') {
    sarayTabanlik(ctx, w, y0, bh, k);
  } else {
    // Kızak: açık ahşap tabanlık, altında uçları yukarı kıvrık gümüş kızak demiri
    fill('#d8c3a0', '#a98a5e');
    const ry = h - Math.max(1.5, 3 * k);
    const y1 = y0 + bh * 0.15;
    ctx.strokeStyle = '#e8eef6';
    ctx.lineWidth = Math.max(1.2, 3 * k);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.9, y1);
    ctx.quadraticCurveTo(r * 0.5, ry, r * 1.8, ry);
    ctx.lineTo(w - r * 1.8, ry);
    ctx.quadraticCurveTo(w - r * 0.5, ry, w - r * 0.9, y1);
    ctx.stroke();
    ctx.lineCap = 'butt';
    topLine('rgba(60,40,20,0.35)', 1);
  }
  ctx.restore();
}

/**
 * Istaka tahtası: gövde, damar, (varsa) süs, raflar, (varsa) tabanlık ve kenar. Her boyda aynı görünüm:
 * kendi masan (924×198), "Istakayı gör", izleyici, oyuncu kartı, koltuk şeridi, mağaza.
 * shelves: rafların üst kenarı (tahta içi y); küçük boylarda boş bırakılabilir.
 */
export function drawRackBoard(ctx: CanvasRenderingContext2D, w: number, h: number, id: string | undefined, shelves: number[], r: number) {
  const rnd = seeded([...(golIstaka(id) ? golTohumu(id!) : istakaTohumu(id ?? 'x'))].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  if (golIstaka(id)) return golIstakaCiz(ctx, w, h, id!, shelves, rnd, (...a) => roundRect(ctx, ...a), r);
  if (cemreIstaka(id)) return cemreIstakaCiz(ctx, w, h, id!, shelves, (...a) => roundRect(ctx, ...a), r);
  if (yeniIstaka(id)) return yeniIstakaCiz(ctx, w, h, id!, shelves, rnd, (...a) => roundRect(ctx, ...a), r);
  const st = RACK_STYLES[id ?? ''] ?? RACK_STYLES['rack-ceviz'];
  const k = Math.min(1, h / 198 + 0.25);
  roundRect(ctx, 0, 0, w, h, r);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, st.top);
  g.addColorStop(1, st.bottom);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  roundRect(ctx, 0, 0, w, h, r);
  ctx.clip();
  // damar
  ctx.globalAlpha = st.grainA;
  ctx.strokeStyle = st.grain;
  ctx.lineWidth = Math.max(0.6, k);
  const step = Math.max(3, 6 * k);
  for (let yy = step * 0.7; yy < h; yy += step) {
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.bezierCurveTo(w * 0.33, yy + 4 * k, w * 0.66, yy - 4 * k, w, yy + 2 * k);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (st.body) drawRackBody(ctx, w, h, st.body, k, rnd);
  if (st.lux?.sheen) drawRackSheen(ctx, w, h, st.lux.sheen);
  const band = Math.max(3, Math.round(12 * k));
  if (st.deco === 'worn') {
    // boyası kenarlardan aşınmış: açık ahşap lekeleri
    for (let i = 0; i < Math.max(6, Math.round(w / 40)); i++) {
      const edge = rnd() < 0.5;
      const x = rnd() * w;
      const y = edge ? rnd() * h * 0.14 : h - rnd() * h * 0.14;
      ctx.fillStyle = `rgba(196,150,96,${0.25 + rnd() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(x, y, (8 + rnd() * 26) * k, (2 + rnd() * 5) * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < Math.max(4, Math.round(w / 90)); i++) {
      ctx.fillStyle = 'rgba(140,200,165,0.18)';
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, (10 + rnd() * 30) * k, (3 + rnd() * 6) * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (st.deco === 'gold') {
    // altın çizgi: üstte ve altta ince
    ctx.strokeStyle = 'rgba(222,186,96,0.85)';
    ctx.lineWidth = Math.max(1, 2 * k);
    const inset = Math.max(3, 7 * k);
    ctx.beginPath();
    ctx.moveTo(r * 0.8, inset);
    ctx.lineTo(w - r * 0.8, inset);
    ctx.moveTo(r * 0.8, h - inset);
    ctx.lineTo(w - r * 0.8, h - inset);
    ctx.stroke();
  } else if (st.deco === 'sedef') {
    // üst kenarda sedef baklava dizisi
    const cell = band * 1.5;
    for (let x = cell / 2; x < w; x += cell) {
      const pearl = ctx.createLinearGradient(x - cell / 3, 0, x + cell / 3, band);
      pearl.addColorStop(0, '#fdfbff');
      pearl.addColorStop(0.5, '#e6dcf0');
      pearl.addColorStop(1, '#d8ecea');
      ctx.fillStyle = pearl;
      ctx.beginPath();
      ctx.moveTo(x, band * 0.12);
      ctx.lineTo(x + cell * 0.3, band * 0.55);
      ctx.lineTo(x, band * 0.98);
      ctx.lineTo(x - cell * 0.3, band * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(253,251,255,0.75)';
      ctx.beginPath();
      ctx.arc(x + cell / 2, band * 0.55, Math.max(0.6, band * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (st.deco === 'telkari') {
    // §72 Lale Devri: üst ve alt kenarda zümrüt şerit, üstünde yakut lale + altın nokta
    const lineC = 'rgba(232,192,96,0.95)';
    for (const y0 of [0, h - band]) {
      ctx.fillStyle = 'rgba(6,50,32,0.75)';
      ctx.fillRect(0, y0, w, band);
      ctx.strokeStyle = lineC;
      ctx.lineWidth = Math.max(0.6, 1.1 * k);
      ctx.beginPath();
      ctx.moveTo(0, y0 + 0.5);
      ctx.lineTo(w, y0 + 0.5);
      ctx.moveTo(0, y0 + band - 0.5);
      ctx.lineTo(w, y0 + band - 0.5);
      ctx.stroke();
      const cell = band * 1.15;
      for (let x = cell / 2; x < w; x += cell) {
        tulipPath(ctx, x, y0 + band / 2, band * 0.062, lineC);
        ctx.beginPath();
        ctx.arc(x + cell / 2, y0 + band / 2, Math.max(0.5, band * 0.08), 0, Math.PI * 2);
        ctx.fillStyle = lineC;
        ctx.fill();
      }
    }
  } else if (st.deco === 'rose') {
    // §72 Gül Ağacı: üst kenarda gül dalı (yaprak + pembe gül), aralıklı
    const step = 38 * k;
    for (const yy of [Math.max(4, 9 * k), h - Math.max(4, 9 * k)])
    for (let x = step / 2; x < w; x += step) {
      ctx.fillStyle = 'rgba(120,180,120,0.75)';
      ctx.beginPath();
      ctx.ellipse(x - 9 * k, yy + 1 * k, 5 * k, 2.2 * k, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + 9 * k, yy + 1 * k, 5 * k, 2.2 * k, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8789a';
      ctx.beginPath();
      ctx.arc(x, yy, 5.6 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc2d4';
      ctx.beginPath();
      ctx.arc(x - 1 * k, yy - 1 * k, 2.6 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (st.deco === 'leaf') {
    // altın varak pulları
    const n = Math.round((w * h) / (520 * k * k + 1));
    for (let i = 0; i < Math.min(n, 700); i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const s = (2 + rnd() * 5) * k;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * Math.PI);
      ctx.fillStyle = rnd() < 0.6 ? 'rgba(255,246,200,0.55)' : 'rgba(150,104,20,0.35)';
      ctx.fillRect(-s / 2, -s / 2, s, s * (0.6 + rnd() * 0.6));
      ctx.restore();
    }
  }
  ctx.restore();
  // raflar
  const sh = Math.max(2, Math.round(9 * k));
  for (const sy of shelves) {
    const sg = ctx.createLinearGradient(0, sy, 0, sy + sh);
    sg.addColorStop(0, st.shelfTop);
    sg.addColorStop(1, st.shelfBot);
    ctx.fillStyle = sg;
    roundRect(ctx, Math.max(3, 10 * k), sy, w - 2 * Math.max(3, 10 * k), sh, Math.min(4, sh / 2));
    ctx.fill();
    if (st.lux?.shelfLine) {
      ctx.fillStyle = st.lux.shelfLine;
      ctx.fillRect(Math.max(3, 10 * k), sy, w - 2 * Math.max(3, 10 * k), Math.max(1, sh * 0.18));
    }
    if (st.deco === 'gold') {
      ctx.fillStyle = 'rgba(222,186,96,0.8)';
      ctx.fillRect(Math.max(3, 10 * k), sy, w - 2 * Math.max(3, 10 * k), Math.max(1, sh * 0.18));
    }
  }
  if (st.base) drawRackBase(ctx, w, h, st.base, k, rnd, shelves, r);
  ctx.lineWidth = Math.max(1, 2 * k);
  ctx.strokeStyle = st.rim;
  roundRect(ctx, 1, 1, w - 2, h - 2, r);
  ctx.stroke();
  if (st.lux) drawRackLux(ctx, w, h, r, k, st.lux);
}

/**
 * Belirli boyda ıstaka dokusu (önbellekli). Dönen anahtar `setScale(1 / RENDER_SCALE)` ile
 * dünya birimine iner. shelves tahta içi y (dünya birimi).
 */
export function rackTexture(scene: Phaser.Scene, id: string | undefined, w: number, h: number, shelves: number[] = [], r = 14): string {
  const sid = rackVar(id) ? (id as string) : 'rack-ceviz';
  const key = `rackbd-${sid}-${Math.round(w)}x${Math.round(h)}-${shelves.map((s) => Math.round(s)).join('.')}-${r}`;
  if (scene.textures.exists(key)) return key;
  const S = RENDER_SCALE;
  canvas(scene, key, Math.ceil(w * S), Math.ceil(h * S), (ctx) => {
    ctx.scale(S, S);
    drawRackBoard(ctx, w, h, sid, shelves, r);
  });
  return key;
}

/** Vitrindeki örnek el: üstte bir seri ve bir küt, altta bir seri, okeyli bir per ve tek taş (sütun, renk, sayı; 0 = okey). */
const VITRIN_EL: [number, Color, number][][] = [
  [[0, 'red', 3], [1, 'red', 4], [2, 'red', 5], [3, 'red', 6], [4, 'red', 7], [6, 'blue', 9], [7, 'black', 9], [8, 'yellow', 9]],
  [[0, 'black', 10], [1, 'black', 11], [2, 'black', 12], [4, 'blue', 5], [5, 'red', 0], [6, 'blue', 7], [8, 'yellow', 1]],
];

/** Oyuncu penceresi: üstünde o oyuncunun taşları duran ıstaka, tek dokuda. */
export function rackLookTexture(scene: Phaser.Scene, rackId: string | undefined, tileId: string, w: number, h: number): string {
  const sid = rackVar(rackId) ? (rackId as string) : 'rack-ceviz';
  const st = TILE_STYLES[tileId] ?? TILE_STYLES['tile-klasik'];
  const key = `look-${sid}-${tileId}-${Math.round(w)}x${Math.round(h)}`;
  if (scene.textures.exists(key)) return key;
  const S = RENDER_SCALE;
  canvas(scene, key, Math.ceil(w * S), Math.ceil(h * S), (ctx) => {
    ctx.scale(S, S);
    const rowH = h / 2;
    const shelves = [rowH - 5, h - 7];
    drawRackBoard(ctx, w, h, sid, shelves, 14);
    const step = (w - 20) / 9;
    const k = Math.min((step - 3) / TILE_W, (rowH - 10) / TILE_H);
    const prev = style;
    style = st;
    VITRIN_EL.forEach((row, r) =>
      row.forEach(([col, color, v]) => {
        ctx.save();
        ctx.translate(10 + step * (col + 0.5) - (TILE_W * k) / 2, shelves[r] + 1 - TILE_H * k);
        ctx.scale(k, k);
        if (v) drawTileFace(ctx, color, v);
        else drawOkeyFace(ctx);
        ctx.restore();
      }),
    );
    style = prev;
  });
  return key;
}

/** Oyuncu penceresi: o oyuncunun taş arkası (gövdesi kendi taş görünümünden). */
export function backLookTexture(scene: Phaser.Scene, backId: string, tileId: string): string {
  const st = TILE_STYLES[tileId] ?? TILE_STYLES['tile-klasik'];
  const key = `look-${backId}-${tileId}`;
  if (!scene.textures.exists(key)) canvas(scene, key, TILE_W, TILE_H, (ctx) => drawTileBack(ctx, BACK_STYLES[backId] ?? BACK_STYLES['back-cini'], st));
  return key;
}

/** Tek büyük taş ya da taş arkası, iki kat keskin (K15 parça resmi). Boyu TILE_W × TILE_H'nin iki katıdır. */
export function tekTasTexture(scene: Phaser.Scene, id: string): string {
  const key = `tek-${id}`;
  if (scene.textures.exists(key)) return key;
  canvas(scene, key, TILE_W * 2, TILE_H * 2, (ctx) => {
    ctx.scale(2, 2);
    const arka = BACK_STYLES[id];
    if (arka) return drawTileBack(ctx, arka);
    const prev = style;
    style = TILE_STYLES[id] ?? TILE_STYLES['tile-klasik'];
    drawTileFace(ctx, 'red', 7);
    style = prev;
  });
  return key;
}

/** Oyuncu penceresi: o oyuncunun masa örtüsünden ahşap kenarlı bir parça (w×h dünya birimi). */
export function feltLookTexture(scene: Phaser.Scene, id: string, w: number, h: number): string {
  const f = FELT_STYLES[id] ?? FELT_STYLES['felt-yesil'];
  const key = `look-${id}-${Math.round(w)}x${Math.round(h)}`;
  if (scene.textures.exists(key)) return key;
  const S = RENDER_SCALE;
  canvas(scene, key, Math.ceil(w * S), Math.ceil(h * S), (ctx) => {
    ctx.scale(S, S);
    roundRect(ctx, 0, 0, w, h, 16);
    ctx.fillStyle = '#5c3416';
    ctx.fill();
    roundRect(ctx, 6, 6, w - 12, h - 12, 12);
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6);
    g.addColorStop(0, f[0]);
    g.addColorStop(0.65, f[1]);
    g.addColorStop(1, f[2]);
    ctx.fillStyle = g;
    ctx.fill();
    const fd = FELT_DECO[id];
    if (fd) {
      ctx.save();
      ctx.clip();
      drawFeltDeco(ctx, 6, 6, w - 12, h - 12, 12, fd, 0.6);
      ctx.restore();
    }
  });
  return key;
}

/** Mağaza önizlemeleri: her taş teması için kırmızı 7, her masa rengi için bir çuha parçası. */
/** Mağaza/pass önizleme dokuları. `only`: yalnız bu kimlikler (K31: menüdeki pass kartı tek parçayı ister). */
export function createThemePreviews(scene: Phaser.Scene, only?: string[]) {
  const skip = (id: string) => (only !== undefined && !only.includes(id)) || scene.textures.exists(`preview-${id}`);
  for (const [id, st] of Object.entries(TILE_STYLES)) {
    const key = `preview-${id}`;
    if (skip(id)) continue;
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
    if (skip(id)) continue;
    canvas(scene, key, TILE_W, TILE_H, (ctx) => drawTileBack(ctx, b));
  }
  for (const [id, f] of Object.entries(FELT_STYLES)) {
    const key = `preview-${id}`;
    if (skip(id)) continue;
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
      const fd = FELT_DECO[id];
      if (fd) {
        ctx.save();
        roundRect(ctx, 8, 8, 184, 104, 12);
        ctx.clip();
        drawFeltDeco(ctx, 8, 8, 184, 104, 12, fd, 0.3);
        ctx.restore();
      }
    });
  }
}
