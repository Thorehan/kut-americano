import Phaser from 'phaser';
import { RENDER_SCALE, UI } from '../layout';
import { type Derece, PARCA_GEREK } from '../parca';
import { type Nokta, dilimOrta, dilimler } from '../parcaPlan';
import { type ThemeItem, profile } from '../profile';
import { feltLookTexture, rackLookTexture, roundRect, tekTasTexture } from '../textures';
import { capCenterY, star8, txt } from './text';

/**
 * K15 çizimleri: eşyanın yedi dilime bölünmüş resmi, kapalı kutu, nadirlik etiketi, yapboz simgesi. Dilimler
 * eşyanın kendi resminden kesilir; eksik dilim koyu gölge olarak durur.
 */

const yatayMi = (t: ThemeItem) => t.kind === 'rack' || t.kind === 'felt';

/** Eşyanın parça resminin boyu (dünya birimi). */
export function esyaBoy(t: ThemeItem): { w: number; h: number } {
  return t.kind === 'rack' ? { w: 392, h: 196 } : t.kind === 'felt' ? { w: 340, h: 204 } : { w: 148, h: 205 };
}

/** Eşyanın bütün resmi (doku anahtarı). */
export function esyaDoku(scene: Phaser.Scene, t: ThemeItem): string {
  const { w, h } = esyaBoy(t);
  if (t.kind === 'rack') return rackLookTexture(scene, t.id, profile().tileTheme, w, h);
  if (t.kind === 'felt') return feltLookTexture(scene, t.id, w, h);
  return tekTasTexture(scene, t.id);
}

function doku(scene: Phaser.Scene, key: string, w: number, h: number, ciz: (ctx: CanvasRenderingContext2D) => void): string {
  if (scene.textures.exists(key)) return key;
  const tx = scene.textures.createCanvas(key, Math.ceil(w * RENDER_SCALE), Math.ceil(h * RENDER_SCALE))!;
  const ctx = tx.getContext();
  ctx.save();
  ctx.scale(RENDER_SCALE, RENDER_SCALE);
  ciz(ctx);
  ctx.restore();
  tx.refresh();
  return key;
}

const yol = (ctx: CanvasRenderingContext2D, ns: readonly Nokta[]) => {
  ctx.beginPath();
  ns.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

const resmiCiz = (scene: Phaser.Scene, ctx: CanvasRenderingContext2D, t: ThemeItem, w: number, h: number) =>
  ctx.drawImage(scene.textures.get(esyaDoku(scene, t)).getSourceImage() as HTMLCanvasElement, 0, 0, w, h);

/** Istaka resminde oyuncunun kendi taşları da var: taşı değişince resim de yenilenir. */
const ek = (t: ThemeItem) => (t.kind === 'rack' ? `${t.id}-${profile().tileTheme}` : t.id);

/** Yedi dilimli resim: eldekiler renkli, eksikler koyu gölge. */
export function yapbozDoku(scene: Phaser.Scene, t: ThemeItem, nos: readonly number[]): string {
  const { w, h } = esyaBoy(t);
  const kod = nos.reduce((a, n) => a | (1 << (n - 1)), 0);
  return doku(scene, `yapboz-${ek(t)}-${kod}`, w, h, (ctx) => {
    resmiCiz(scene, ctx, t, w, h);
    ctx.globalCompositeOperation = 'source-atop'; // yalnız resmin üstüne
    const ds = dilimler(yatayMi(t), w, h);
    ds.forEach((ns, i) => {
      if (nos.includes(i + 1)) return;
      yol(ctx, ns);
      ctx.fillStyle = 'rgba(7,27,30,0.9)';
      ctx.fill();
    });
    ctx.lineJoin = 'round';
    for (const [renk, kalin] of [['rgba(6,25,27,0.95)', 4], ['rgba(169,210,203,0.6)', 1.5]] as const) {
      ctx.strokeStyle = renk;
      ctx.lineWidth = kalin;
      for (const ns of ds) {
        yol(ctx, ns);
        ctx.stroke();
      }
    }
  });
}

const dilimKey = (t: ThemeItem, no: number) => `dilim-${ek(t)}-${no}`;

/** Tek dilim, eşyanın tam boyundaki saydam resimde kendi yerinde. */
export function dilimDoku(scene: Phaser.Scene, t: ThemeItem, no: number): string {
  const { w, h } = esyaBoy(t);
  return doku(scene, dilimKey(t, no), w, h, (ctx) => {
    const ns = dilimler(yatayMi(t), w, h)[no - 1];
    yol(ctx, ns);
    ctx.save();
    ctx.clip();
    resmiCiz(scene, ctx, t, w, h);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,244,220,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
  });
}

/** Animasyon bitince büyük dilim dokuları bellekte kalmaz. */
export function dilimSil(scene: Phaser.Scene, t: ThemeItem) {
  for (let no = 1; no <= PARCA_GEREK; no++) if (scene.textures.exists(dilimKey(t, no))) scene.textures.remove(dilimKey(t, no));
}

/** Dilimin ortasının, resmin ortasına göre yeri. */
export function dilimKayma(t: ThemeItem, no: number): { x: number; y: number } {
  const { w, h } = esyaBoy(t);
  const [x, y] = dilimOrta(yatayMi(t), w, h, no);
  return { x: x - w / 2, y: y - h / 2 };
}

/** Doku dünyaya bu ölçekle konur (tek taş dokusu iki kat, ötekiler RENDER_SCALE kat çizilir). */
export const PARCA_OLCEK = 1 / RENDER_SCALE;

// ------------------------------------------------------------------ kutu

export const KUTU = { w: 380, h: 210, icW: 344, icH: 174, kuyuW: 38, kuyuH: 122, kuyuAra: 7 } as const;

/** Yuvanın kutu ortasına göre x'i. */
export const kuyuX = (no: number) => (no - 4) * (KUTU.kuyuW + KUTU.kuyuAra);

function ahsap(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, ust: string, alt: string) {
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, ust);
  g.addColorStop(1, alt);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // damarlar: boydan boya hafif dalgalı çizgiler
  for (let i = 0; i < h / 7; i++) {
    const yy = y + 4 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    for (let k = 1; k <= 8; k++) ctx.lineTo(x + (w * k) / 8, yy + Math.sin(k * 1.3 + i * 1.9) * 2.2);
    ctx.strokeStyle = i % 3 ? 'rgba(48,24,6,0.16)' : 'rgba(255,226,170,0.13)';
    ctx.lineWidth = i % 3 ? 1.2 : 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function yildiz(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, ic = 0.66) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const m = i % 2 ? r * ic : r;
    ctx.lineTo(cx + Math.cos(a) * m, cy + Math.sin(a) * m);
  }
  ctx.closePath();
}

function govdeCiz(ctx: CanvasRenderingContext2D) {
  const { w, h, icW, icH, kuyuW, kuyuH } = KUTU;
  roundRect(ctx, 0, 0, w, h, 20);
  ctx.fillStyle = '#06191b';
  ctx.fill();
  ahsap(ctx, 3, 3, w - 6, h - 6, 17, '#9a6531', '#5c3416');
  const ix = (w - icW) / 2;
  const iy = (h - icH) / 2;
  roundRect(ctx, ix - 2, iy - 2, icW + 4, icH + 4, 12);
  ctx.fillStyle = '#2d1606';
  ctx.fill();
  roundRect(ctx, ix, iy, icW, icH, 10);
  const g = ctx.createLinearGradient(0, iy, 0, iy + icH);
  g.addColorStop(0, '#7a1c2b');
  g.addColorStop(1, '#98293a');
  ctx.fillStyle = g;
  ctx.fill();
  for (let no = 1; no <= PARCA_GEREK; no++) {
    const x = w / 2 + kuyuX(no) - kuyuW / 2;
    const y = h / 2 - kuyuH / 2;
    roundRect(ctx, x, y, kuyuW, kuyuH, 8);
    ctx.fillStyle = '#4a0d18';
    ctx.fill();
    roundRect(ctx, x + 1, y + 1, kuyuW - 2, 12, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,190,0.18)';
    ctx.fillRect(x + 7, y + kuyuH - 2, kuyuW - 14, 1.5);
  }
}

function kapakCiz(ctx: CanvasRenderingContext2D) {
  const { icW: w, icH: h } = KUTU;
  roundRect(ctx, 0, 0, w, h, 10);
  ctx.fillStyle = '#2d1606';
  ctx.fill();
  ahsap(ctx, 2, 2, w - 4, h - 4, 9, '#c58a48', '#94602c');
  roundRect(ctx, 10, 10, w - 20, h - 20, 6);
  ctx.strokeStyle = 'rgba(60,30,8,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // ortada bizim çini yıldızı (kakma)
  yildiz(ctx, w / 2, h / 2 + 1.5, 47);
  ctx.fillStyle = 'rgba(45,22,6,0.8)';
  ctx.fill();
  yildiz(ctx, w / 2, h / 2, 44);
  ctx.fillStyle = '#ffc845';
  ctx.fill();
  yildiz(ctx, w / 2, h / 2, 31);
  ctx.fillStyle = '#17777c';
  ctx.fill();
  yildiz(ctx, w / 2, h / 2, 14);
  ctx.fillStyle = '#fff4dc';
  ctx.fill();
  // parmak yeri: kapağın itildiği yön
  roundRect(ctx, w - 50, h / 2 - 30, 20, 60, 10);
  ctx.fillStyle = 'rgba(45,22,6,0.55)';
  ctx.fill();
  roundRect(ctx, w - 48, h / 2 - 27, 16, 14, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();
}

/** Açılabilen kutu: gövde + kapak (kapak ayrı kayar). Kabın (0, 0)'ı kutunun ortasıdır. */
export function kutuCiz(scene: Phaser.Scene): { c: Phaser.GameObjects.Container; kapak: Phaser.GameObjects.Image } {
  const govde = scene.add.image(0, 0, doku(scene, 'parca-govde', KUTU.w, KUTU.h, govdeCiz)).setScale(PARCA_OLCEK);
  const kapak = scene.add.image(0, 0, doku(scene, 'parca-kapak', KUTU.icW, KUTU.icH, kapakCiz)).setScale(PARCA_OLCEK);
  return { c: scene.add.container(0, 0, [govde, kapak]), kapak };
}

/** Kapalı kutunun dokusu (düğme simgesi de olur). */
export function kapaliDoku(scene: Phaser.Scene): string {
  return doku(scene, 'parca-kapali', KUTU.w, KUTU.h, (ctx) => {
    govdeCiz(ctx);
    ctx.translate((KUTU.w - KUTU.icW) / 2, (KUTU.h - KUTU.icH) / 2);
    kapakCiz(ctx);
  });
}

/** Kapalı kutunun tek resmi, w genişlikte. */
export function kapaliKutu(scene: Phaser.Scene, x: number, y: number, w: number): Phaser.GameObjects.Image {
  return scene.add.image(x, y, kapaliDoku(scene)).setDisplaySize(w, (w * KUTU.h) / KUTU.w);
}

// ------------------------------------------------------------------ etiketler

export const DERECE: Record<Derece, { ad: string; yildiz: number; renk: number; yazi: string }> = {
  siradan: { ad: 'Sıradan', yildiz: 1, renk: 0xc99a63, yazi: '#e0b884' },
  seyrek: { ad: 'Seyrek', yildiz: 2, renk: 0x3fd0c0, yazi: '#6fe3d6' },
  nadir: { ad: 'Nadir', yildiz: 3, renk: 0x6f9bff, yazi: '#9dbbff' },
  efsane: { ad: 'Efsane', yildiz: 4, renk: 0xff6f61, yazi: '#ff9c8f' },
};

/** "Nadir ★★★": yazı + çizim yıldızlar. (x, y) sol orta; `orta` ise yatayda da orta. Genişliği `width`'te. */
export function dereceEtiketi(scene: Phaser.Scene, x: number, y: number, d: Derece, boy = 14, orta = false): Phaser.GameObjects.Container {
  const { ad, yildiz: n, renk, yazi } = DERECE[d];
  const t = capCenterY(txt(scene, 0, 0, ad, boy, yazi, 900).setOrigin(0, 0.5), 0);
  const r = boy * 0.42;
  const adim = r * 2 + 3;
  const w = t.width + 7 + n * adim - 3;
  const g = scene.add.graphics();
  g.fillStyle(renk, 1);
  for (let i = 0; i < n; i++) star8(g, t.width + 7 + r + i * adim, 0, r);
  const c = scene.add.container(orta ? x - w / 2 : x, y, [t, g]);
  c.setSize(w, boy + 4);
  return c;
}

/** Yapboz parçası simgesi (ikon setinde yok): s kenar uzunluğu, (x, y) orta. */
export function yapbozSimge(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, renk = UI.gold) {
  const k = s * 0.74;
  const sol = x - s / 2;
  const alt = y + s / 2;
  g.fillStyle(renk, 1);
  g.fillRoundedRect(sol, alt - k, k, k, s * 0.12);
  g.fillCircle(sol + k / 2, alt - k - s * 0.08, s * 0.17);
  g.fillCircle(sol + k + s * 0.08, alt - k / 2, s * 0.17);
}
