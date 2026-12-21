import type Phaser from 'phaser';
import { RENDER_SCALE } from '../layout';

/**
 * Usta: oyuncuyu karşılayan ve ekranları tanıtan kıraathane ustası. Görsel dosyası yok, her şey tuvalde çizilir
 * (kalın koyu kontur, düz renk, tek gölge; ifade çizimleriyle aynı dil). Kaynak ölçü: ayak ucu 0,0, boy yaklaşık 540,
 * en yaklaşık 400. "Usta seti" görünümleriyle (ui/usta.ts) ilgisi yoktur.
 */
type C = CanvasRenderingContext2D;
export type UstaYuz = 'neseli' | 'sakin' | 'anlatan' | 'uzgun';
export type UstaPoz = 'selam' | 'sakin' | 'uzgun';

interface Yuz {
  goz: 'mutlu' | 'kapali' | 'acik' | 'uzgun';
  agiz: 'sen' | 'konus' | 'gulumse' | 'uzgun';
  /** Kaş yüksekliği ve eğimi. */
  kas: [number, number];
  bak?: [number, number];
  egim?: number;
  allik: number;
  gozyasi?: boolean;
}

const INK = '#2b2118';
const TAU = Math.PI * 2;
const K = {
  skin: '#f6c496', skinS: '#e2a271', hair: '#4b2e1e', hairL: '#75503a', vest: '#23805a', vestS: '#176046', shirt: '#fff4dc', shirtS: '#e8d4a6',
  trou: '#5a4030', trouS: '#443024', shoe: '#7a4526', shoeS: '#5b3019', gold: '#ffc845', mouth: '#7a1f22', tongue: '#ff7a8a', blush: '#ff8f7a',
  tea: '#b8441c', teaL: '#e0702c',
};
/** Küçük boyda kontur kalınlaşır. */
let LW = 1;

function P(c: C, d: string, fill: string | null, sw = 5, st = INK) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (!sw) return;
  c.lineWidth = sw * LW;
  c.strokeStyle = st;
  c.lineJoin = c.lineCap = 'round';
  c.stroke(p);
}
/** Gölge: biçimin (dx, dy) kaydırılmış hâlinin dışında kalan ince hilal. */
function shade(c: C, d: string, col: string, dx: number, dy: number) {
  c.save();
  c.clip(new Path2D(d));
  const o = new Path2D('M-900,-900H900V900H-900Z');
  o.addPath(new Path2D(d), new DOMMatrix([1, 0, 0, 1, dx, dy]));
  c.fillStyle = col;
  c.fill(o, 'evenodd');
  c.restore();
}
function dot(c: C, x: number, y: number, r: number, col: string, sw = 0) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = col;
  c.fill();
  if (!sw) return;
  c.lineWidth = sw * LW;
  c.strokeStyle = INK;
  c.stroke();
}
function ell(c: C, x: number, y: number, a: number, b: number, col: string, sw = 0, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, a, b, rot, 0, TAU);
  c.fillStyle = col;
  c.fill();
  if (!sw) return;
  c.lineWidth = sw * LW;
  c.strokeStyle = INK;
  c.stroke();
}
/** Yuvarlak uçlu kalın çizgiler (parmak, kol): önce hepsinin konturu, sonra dolgusu. */
function caps(c: C, list: [number[], number][], col: string) {
  c.lineCap = c.lineJoin = 'round';
  for (const [ex, cc] of [[9 * LW, INK], [0, col]] as const)
    for (const [p, w] of list) {
      c.beginPath();
      c.moveTo(p[0], p[1]);
      if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
      else c.lineTo(p[2], p[3]);
      c.lineWidth = w + ex;
      c.strokeStyle = cc;
      c.stroke();
    }
}
function star8(c: C, x: number, y: number, r: number, col: string, sw: number) {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16 - Math.PI / 2;
    const q = i % 2 ? r * 0.72 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fillStyle = col;
  c.fill();
  c.lineWidth = sw * LW;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
}

const HAIR = 'M-83,8 C-95,-2 -101,-22 -94,-42 C-104,-62 -90,-90 -67,-89 C-66,-113 -36,-127 -8,-118 C14,-135 56,-129 67,-106 C92,-104 105,-78 95,-50 C102,-28 97,-4 83,8 C82,-8 80,-24 75,-36 C67,-45 63,-58 62,-71 C40,-58 4,-61 -18,-85 C-22,-69 -44,-55 -66,-51 C-75,-38 -81,-14 -83,8Z';
const SAC_IZI = ['M-54,-94 C-42,-108 -26,-111 -12,-106', 'M-6,-90 C8,-78 34,-72 54,-82', 'M8,-104 C24,-114 46,-112 56,-100', 'M-84,-50 C-90,-64 -82,-76 -70,-77', 'M84,-46 C90,-62 86,-78 76,-86'];
const YUZ = 'M-76,-44 C-86,-14 -100,12 -97,46 C-92,90 -46,109 0,109 C46,109 92,90 97,46 C100,12 86,-14 76,-44 C68,-92 -68,-92 -76,-44Z';
const BIYIK = 'M0,35 C9,25 28,24 41,36 C49,44 58,43 62,32 C75,47 65,71 41,72 C22,73 8,67 0,58 C-8,67 -22,73 -41,72 C-65,71 -75,47 -62,32 C-58,43 -49,44 -41,36 C-28,24 -9,25 0,35Z';
/** Gülen göz: üstü yuvarlak, altını yanak kaldırır. */
const GOZ_GULEN = 'M-12.5,9 C-17,-21 17,-21 12.5,9 C8,4 -8,4 -12.5,9Z';
const GOZ_OVAL = 'M0,-16 C17,-16 17,15 0,15 C-17,15 -17,-16 0,-16Z';

const YUZLER: Record<UstaYuz, Yuz> = {
  neseli: { goz: 'mutlu', agiz: 'sen', kas: [7, 4], allik: 0.75 },
  sakin: { goz: 'acik', agiz: 'gulumse', kas: [5, 4], allik: 0.65 },
  anlatan: { goz: 'acik', agiz: 'konus', kas: [9, 4], bak: [3, 0], egim: 3, allik: 0.65 },
  uzgun: { goz: 'uzgun', agiz: 'uzgun', kas: [5, 20], bak: [0, 3], egim: 4, allik: 0.5, gozyasi: true },
};

function kafa(c: C, f: Yuz) {
  const ince = LW < 1.6;
  c.save();
  c.rotate(((f.egim ?? 0) * Math.PI) / 180);
  for (const s of [-1, 1]) {
    ell(c, s * 94, 16, 17, 22, K.skin, 5);
    c.beginPath();
    c.arc(s * 94, 16, 9, s > 0 ? -1.2 : Math.PI - 1.4, s > 0 ? 1.4 : Math.PI + 1.2);
    c.lineWidth = 3.5 * LW;
    c.strokeStyle = K.skinS;
    c.stroke();
  }
  P(c, YUZ, K.skin, 0);
  shade(c, YUZ, K.skinS, -4, -7);
  P(c, YUZ, null, 5);
  c.globalAlpha = f.allik;
  for (const s of [-1, 1]) ell(c, s * 67, 34, 17, 11.5, K.blush);
  c.globalAlpha = 1;
  P(c, HAIR, K.hair, 5);
  if (ince) for (const d of SAC_IZI) P(c, d, null, 4, K.hairL);
  const [lx, ly] = f.bak ?? [0, 0];
  for (const s of [-1, 1]) {
    const x = s * 35;
    const y = -3;
    c.strokeStyle = INK;
    c.lineCap = 'round';
    if (f.goz === 'mutlu' || f.goz === 'kapali') {
      c.beginPath();
      if (f.goz === 'mutlu') c.arc(x, y + 7, 14, Math.PI * 1.08, Math.PI * 1.92);
      else c.arc(x, y - 8, 15, Math.PI * 0.18, Math.PI * 0.82);
      c.lineWidth = (f.goz === 'mutlu' ? 6.5 : 6) * LW;
      c.stroke();
    } else {
      const gulen = f.goz === 'acik';
      const G = gulen ? GOZ_GULEN : GOZ_OVAL;
      const g = 1.06 * (LW > 1.2 ? 1.12 : 1);
      c.save();
      c.translate(x + lx, y + ly);
      c.scale(g, g);
      P(c, G, '#23170f', 2.5 / LW, '#23170f');
      c.save();
      c.clip(new Path2D(G));
      ell(c, 0, gulen ? 7 : 12, 10, 6, '#7a4a28');
      c.restore();
      dot(c, 4, -7, LW > 1.2 ? 5 : 4.6, '#fff');
      if (LW <= 1.2) dot(c, -4.5, gulen ? 0 : 5, 2.2, '#fff');
      c.restore();
    }
    c.save();
    c.translate(x + s * 2, -35 - f.kas[0] * 0.8);
    c.scale(s, 1);
    c.rotate((f.kas[1] * Math.PI) / 180);
    P(c, 'M-17,3 Q1,-13 20,4', null, 8.5 / Math.sqrt(LW), K.hair);
    c.restore();
  }
  // ağız (bıyığın altından)
  if (f.agiz === 'sen' || f.agiz === 'konus') {
    const L = f.agiz === 'sen' ? 'M-32,58 C-31,106 31,106 32,58Z' : 'M-24,58 C-23,100 23,100 24,58Z';
    P(c, L, K.mouth, 0);
    c.save();
    c.clip(new Path2D(L));
    ell(c, 0, 91, f.agiz === 'sen' ? 19 : 14, 9, K.tongue);
    c.fillStyle = '#fff';
    c.fillRect(-24, 58, 48, 13);
    c.restore();
    P(c, L, null, 4.5);
  } else P(c, f.agiz === 'uzgun' ? 'M-12,90 C-6,82 6,82 12,90' : 'M-22,75 C-11,94 11,94 22,75', null, 5);
  P(c, BIYIK, K.hair, 5);
  if (ince)
    for (const s of [-1, 1]) {
      P(c, `M${s * 13},42 C${s * 24},36 ${s * 34},42 ${s * 42},50`, null, 3.5, K.hairL);
      P(c, `M${s * 17},57 C${s * 28},61 ${s * 42},62 ${s * 52},56`, null, 3.5, K.hairL);
    }
  P(c, 'M-13,13 C-24,20 -21,37 -8,37 C-3,41 3,41 8,37 C21,37 24,20 13,13', K.skin, 4.5);
  c.globalAlpha = 0.55;
  ell(c, -5, 22, 5, 3, '#fff');
  c.globalAlpha = 1;
  if (f.gozyasi) P(c, 'M60,14 C68,27 68,37 60,37 C52,37 52,27 60,14Z', '#8fd6ff', 3.5);
  c.restore();
}

function acikEl(c: C, x: number, y: number, aci: number) {
  c.save();
  c.translate(x, y);
  c.rotate((aci * Math.PI) / 180);
  caps(c, [[[13, -12, 30, -18, 33, -34], 12], [[-12, -24, -21, -52], 11.5], [[-4, -26, -7, -60], 11.5], [[5, -26, 7, -59], 11.5], [[-1, -12, 1, -20], 34]], K.skin);
  P(c, 'M-10,-30 L-13,-40 M0,-32 L0,-43', null, 3, K.skinS);
  P(c, 'M-8,-10 C0,-4 10,-8 13,-15', null, 3, K.skinS);
  c.restore();
}

function cay(c: C, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.scale(1.02, 1.02);
  const d = 'M-19,-60 C-18,-44 -10,-38 -10,-29 C-10,-20 -19,-14 -15,-3 L15,-3 C19,-14 10,-20 10,-29 C10,-38 18,-44 19,-60Z';
  const G = new Path2D(d);
  ell(c, 0, 1, 33, 8.5, '#fffaf0', 4.5);
  ell(c, 0, -1, 20, 4, '#e6d9bf');
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fill(G);
  c.save();
  c.clip(G);
  c.fillStyle = K.tea;
  c.fillRect(-30, -48, 60, 60);
  c.fillStyle = K.teaL;
  c.fillRect(-30, -48, 60, 5);
  c.fillStyle = 'rgba(255,255,255,.45)';
  c.fillRect(-13, -46, 5, 14);
  c.fillRect(-12, -16, 4, 9);
  c.restore();
  P(c, d, null, 4.5);
  for (const dx of [-7, 6]) P(c, `M${dx},-72 c-6,-8 6,-13 0,-21 c-5,-7 4,-11 1,-17`, null, 4, 'rgba(255,255,255,.75)');
  c.restore();
}

/** Kol: omuz → dirsek → bilek; gömlek dirseği biraz geçer, kıvrık manşet. */
function kol(c: C, [ox, oy, dx, dy, bx, by]: number[]) {
  const t = 0.34;
  const mx = dx + (bx - dx) * t;
  const my = dy + (by - dy) * t;
  const a = Math.atan2(by - dy, bx - dx);
  caps(c, [[[mx, my, bx, by], 29]], K.skin);
  caps(c, [[[ox, oy, dx, dy], 44], [[dx, dy, mx, my], 42]], K.shirt);
  P(c, `M${dx + (ox - dx) * 0.2},${dy + (oy - dy) * 0.2 + 2} q6,4 12,2`, null, 3, K.shirtS);
  const nx = -Math.sin(a) * 20;
  const ny = Math.cos(a) * 20;
  caps(c, [[[mx - nx, my - ny, mx + nx, my + ny], 17]], K.shirt);
}

const YELEK = 'M-50,-312 C-78,-306 -92,-292 -92,-264 C-90,-240 -108,-212 -110,-182 C-111,-160 -107,-142 -102,-126 L-34,-104 L0,-130 L34,-104 L102,-126 C107,-142 111,-160 110,-182 C108,-212 90,-240 92,-264 C92,-292 78,-306 50,-312Z';

function bacaklar(c: C) {
  const A = 'M12,-34 C40,-42 92,-36 104,-14 C107,-4 104,0 98,0 L16,0 C10,0 9,-20 12,-34Z';
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    P(c, A, K.shoe, 5);
    c.save();
    c.clip(new Path2D(A));
    c.fillStyle = K.shoeS;
    c.fillRect(0, -9, 120, 12);
    c.restore();
    P(c, A, null, 5);
    P(c, 'M42,-31 q8,6 6,14 M56,-31 q8,5 7,12', null, 3.5);
    c.restore();
  }
  const PT = 'M-94,-138 C-94,-90 -92,-60 -88,-30 L-13,-30 L-3,-94 L3,-94 L13,-30 L88,-30 C92,-60 94,-90 94,-138Z';
  P(c, PT, K.trou, 0);
  shade(c, PT, K.trouS, -9, 0);
  P(c, PT, null, 5);
  P(c, 'M-86,-42 L-14,-42 M86,-42 L14,-42', null, 3.5, K.trouS);
  P(c, 'M0,-128 L0,-96', null, 4);
}

function yelek(c: C) {
  P(c, YELEK, K.vest, 0);
  shade(c, YELEK, K.vestS, -10, -8);
  P(c, YELEK, null, 5);
  P(c, 'M-42,-314 L0,-216 L42,-314Z', K.shirt, 5);
  dot(c, 0, -262, 3.5, K.shirtS);
  dot(c, 0, -243, 3.5, K.shirtS);
  P(c, 'M0,-216 L0,-131', null, 4.5);
  P(c, 'M-82,-166 l34,5 M48,-161 l34,-5', null, 5, '#0f4633');
  for (const y of [-198, -174, -150]) dot(c, 9, y, 6, K.gold, 3.5);
  // köstek: halkalar, ucunda oyunun sekiz köşeli yıldızı
  for (let i = 0; i <= 11; i++) {
    const t = i / 11;
    ell(c, 12 + 50 * t, -172 + 9 * t + Math.sin(Math.PI * t) * 24, 3.6, 2.6, K.gold, 2, i % 2 ? 0.9 : -0.3);
  }
  star8(c, 65, -158, 9, K.gold, 3.2);
}

/** Poz: sol kol (omuz, dirsek, bilek), sağ kol; `el`: açık elin açısı; `cay`: sağ elde çay. */
const POZLAR: Record<UstaPoz, { sol: number[]; sag?: number[]; el?: number; cay?: boolean }> = {
  selam: { sol: [-84, -272, -146, -232, -150, -306], el: -8, cay: true },
  sakin: { sol: [-84, -270, -124, -206, -106, -136], cay: true },
  uzgun: { sol: [-84, -270, -122, -206, -104, -140], sag: [84, -270, 122, -206, 104, -140] },
};

/** Ayak ucu 0,0. `dEl`: selam karelerinde elin açısı ve bileğin kayması. */
function usta(c: C, poz: UstaPoz, f: Yuz, dEl?: [number, number]) {
  const p = POZLAR[poz];
  const sol = dEl ? [...p.sol.slice(0, 4), p.sol[4] + dEl[1], p.sol[5]] : p.sol;
  bacaklar(c);
  kol(c, sol);
  if (p.sag) kol(c, p.sag);
  if (p.el !== undefined) acikEl(c, sol[4], sol[5] + 6, dEl ? dEl[0] : p.el);
  else {
    caps(c, [[[-104, -138, -98, -124], 30]], K.skin);
    if (p.sag) caps(c, [[[104, -138, 98, -124], 30]], K.skin);
  }
  yelek(c);
  if (p.cay) {
    kol(c, [90, -266, 146, -196, 122, -232]);
    cay(c, 114, -256);
    caps(c, [[[97, -243, 129, -243], 18]], K.skin);
    P(c, 'M105,-240 l0,6 M116,-240 l0,6', null, 3, K.skinS);
    caps(c, [[[139, -245, 146, -260], 11]], K.skin);
  }
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    P(c, 'M4,-300 L46,-318 L60,-292 L31,-262Z', K.shirt, 5);
    c.restore();
  }
  c.save();
  c.translate(0, -404);
  kafa(c, f);
  c.restore();
}

/** Dokuyu bir kez çizer (aynı anahtar varsa onu kullanır). Ölçüler oyun birimi; doku ekran netliğinde (RENDER_SCALE). */
function doku(s: Phaser.Scene, key: string, w: number, h: number, ciz: (c: C) => void): string {
  if (s.textures.exists(key)) return key;
  const t = s.textures.createCanvas(key, Math.ceil(w * RENDER_SCALE), Math.ceil(h * RENDER_SCALE));
  if (!t) return key;
  const c = t.getContext();
  c.save();
  c.scale(RENDER_SCALE, RENDER_SCALE);
  ciz(c);
  c.restore();
  t.refresh();
  return key;
}

/** Altın halkalı yuvarlak büst (balonların ve öğreticinin yanında). (x, y): daire ortası. */
export function ustaBust(s: Phaser.Scene, x: number, y: number, boy: number, yuz: UstaYuz, o: { u?: number; lw?: number } = {}): Phaser.GameObjects.Image {
  const u = o.u ?? 300;
  const pay = boy * 0.03; // halkanın dış yarısı
  const key = doku(s, `kh-usta-b-${yuz}-${Math.round(boy)}`, boy + pay * 2, boy + pay * 2, (c) => {
    const r = boy / 2;
    const k = boy / u;
    c.translate(pay, pay);
    c.save();
    c.beginPath();
    c.arc(r, r, r, 0, TAU);
    c.clip();
    c.fillStyle = '#2f8f86';
    c.fillRect(0, 0, boy, boy);
    c.translate(r, boy * 0.55 + 400 * k);
    c.scale(k, k);
    LW = o.lw ?? 1;
    usta(c, 'uzgun', YUZLER[yuz]);
    LW = 1;
    c.restore();
    for (const [w, col, rr] of [[0.035, '#06191b', r], [0.022, K.gold, r - boy * 0.02]] as const) {
      c.lineWidth = boy * w;
      c.strokeStyle = col;
      c.beginPath();
      c.arc(r, r, rr, 0, TAU);
      c.stroke();
    }
  });
  return s.add.image(x, y, key).setScale(1 / RENDER_SCALE);
}

/** Yarım boy, elinde çay, zeminsiz (boş posta kutusu). (x, y): üst orta. */
export function ustaYarim(s: Phaser.Scene, x: number, y: number, boy: number): Phaser.GameObjects.Image {
  const key = doku(s, `kh-usta-y-${Math.round(boy)}`, boy, boy, (c) => {
    const k = boy / 360;
    c.translate(boy / 2, boy * 0.5 + 400 * k);
    c.scale(k, k);
    usta(c, 'sakin', YUZLER.sakin);
  });
  return s.add.image(x, y, key).setOrigin(0.5, 0).setScale(1 / RENDER_SCALE);
}

/** Selam kareleri: durur · el sola · el sağa · göz kapalı ([açı, bilek kayması], göz kapalı mı). */
const KARELER: [[number, number], boolean][] = [[[-8, 0], false], [[-22, -8], false], [[10, 10], false], [[-8, 0], true]];
/** Kare sırası ve süreleri (ms): iki el sallayış, bekleme, göz kırpma. */
const AKIS: [number, number][] = [[0, 500], [1, 170], [0, 90], [2, 170], [0, 90], [1, 170], [0, 90], [2, 170], [0, 1500], [3, 130], [0, 1300]];
const EN = 430;
const BOY = 562;
const AYAK = 548;

/**
 * Tam boy Usta; (x, y): ayak ucu, `k`: ölçek (1 = 540 birim boy). `hareketli`: el sallar, göz kırpar ("Animasyon: az"da
 * çağıran false verir, tek kare çizilir). Dokular nesneyle birlikte bırakılır (büyükler, her açılışta yeniden çizilir).
 */
export function ustaTam(s: Phaser.Scene, x: number, y: number, k: number, poz: UstaPoz, yuz: UstaYuz, hareketli = false): Phaser.GameObjects.Image {
  const ad = `kh-usta-t-${poz}-${yuz}-${Math.round(k * 100)}`;
  const kare = (i: number) =>
    doku(s, `${ad}-${i}`, EN * k, BOY * k, (c) => {
      c.scale(k, k);
      c.translate(EN / 2, AYAK);
      c.fillStyle = 'rgba(0,0,0,.25)';
      c.beginPath();
      c.ellipse(0, 1, 118, 12, 0, 0, TAU);
      c.fill();
      if (!hareketli) return usta(c, poz, YUZLER[yuz]);
      // hareketli hâlinde gözler açık, ağız güler: göz kırpması görülsün
      usta(c, poz, { ...YUZLER.sakin, agiz: 'sen', goz: KARELER[i][1] ? 'kapali' : 'acik' }, KARELER[i][0]);
    });
  // ilk kare hemen, ötekiler sırası gelince çizilir (açılışta takılma olmasın)
  const im = s.add.image(x, y, kare(0)).setOrigin(0.5, AYAK / BOY).setScale(1 / RENDER_SCALE);
  if (hareketli) {
    let i = 0;
    let t: Phaser.Time.TimerEvent;
    const sonraki = () => {
      t = s.time.delayedCall(AKIS[i][1], () => {
        i = (i + 1) % AKIS.length;
        im.setTexture(kare(AKIS[i][0]));
        sonraki();
      });
    };
    sonraki();
    im.once('destroy', () => t.remove(false));
  }
  const dokular = s.textures;
  im.once('destroy', () => KARELER.forEach((_, i) => dokular.exists(`${ad}-${i}`) && dokular.remove(`${ad}-${i}`)));
  return im;
}
