import type Phaser from 'phaser';
import type { Color, Tile } from '@kut/core';
import { RENDER_SCALE, UI } from '../layout';
import { tileKey } from '../textures';
import { TAS_ARA, elKare, yolNoktalari, type ElPlan, type Kutu, type Nokta } from '../view/ogreticiEl';
import { txt } from './text';
import { motionReduced } from './tokens';

/** Öğreticinin çizimleri: hareketi gösteren el, kesik çizgili hedefler, yol ve anlatım adımlarının küçük taş resimleri. */

const KOYU = 0x10292c;
const KREM = 0xfff4dc;
/** Taş boyu (ıstakadaki taşla aynı) ve hedef yuvanın boyu. */
const TAS = 0.56;
export const YUVA = { w: 58, h: 74 };

const EL = 'og-el';
/** Parmak ucunun dokudaki yeri ve elin boyu. */
const UC = { x: 25, y: 5 };
const EL_W = 62;
const EL_H = 76;
const EL_K = 1.3;

function elDokusu(scene: Phaser.Scene) {
  if (scene.textures.exists(EL)) return;
  const k = EL_K * RENDER_SCALE;
  const tex = scene.textures.createCanvas(EL, Math.ceil(EL_W * k), Math.ceil(EL_H * k));
  if (!tex) return;
  const c = tex.getContext();
  c.scale(k, k);
  c.translate(3, 1);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = '#10292c';
  c.lineWidth = 3.4;
  const yol = (d: string, dolgu: string) => {
    const p = new Path2D(d);
    c.fillStyle = dolgu;
    c.fill(p);
    c.stroke(p);
  };
  yol('M21 61h23q4 0 4 4v3q0 4-4 4H21q-4 0-4-4v-3q0-4 4-4z', '#ffc845');
  yol(
    'M22 4c-4.5 0-7.5 3.2-7.5 7.5V38l-3.5-3.2c-3-2.7-7.2-2.6-9.2.1-1.8 2.4-1.2 5.3.8 7.6L16 58c3 3.6 6.5 6 12 6h10c9 0 15-6.5 15-15V33c0-4-2.8-6.6-6-6.6-2 0-3.6.9-4.6 2.2-.8-2.6-3-4.2-5.6-4.2-2.2 0-3.9 1-5 2.6-.5-1.3-1.3-2.2-2.3-2.7V11.5C29.5 7.2 26.5 4 22 4z',
    '#fffaf0',
  );
  c.lineWidth = 2.6;
  c.stroke(new Path2D('M36.5 31v8M46 33v7'));
  tex.refresh();
}

/** Kesik çizgili hedef yeri. */
function yuvaCiz(g: Phaser.GameObjects.Graphics, q: Kutu) {
  const { x, y, w, h } = q;
  const r = 9;
  g.fillStyle(UI.gold, 0.16).fillRoundedRect(x - w / 2, y - h / 2, w, h, r);
  g.lineStyle(3.5, UI.gold, 1);
  const bosluk = 7;
  const kenar: [number, number, number, number, number][] = [
    [x - w / 2 + r, y - h / 2, w - 2 * r, 1, 0],
    [x + w / 2, y - h / 2 + r, h - 2 * r, 0, 1],
    [x + w / 2 - r, y + h / 2, w - 2 * r, -1, 0],
    [x - w / 2, y + h / 2 - r, h - 2 * r, 0, -1],
  ];
  for (const [a, c, boy, dx, dy] of kenar) {
    const n = Math.max(1, Math.round((boy + bosluk) / 18));
    const adim = (boy + bosluk) / n;
    for (let i = 0; i < n; i++) g.lineBetween(a + dx * i * adim, c + dy * i * adim, a + dx * (i * adim + adim - bosluk), c + dy * (i * adim + adim - bosluk));
  }
  for (const [sx, sy, t] of [[-1, -1, Math.PI], [1, -1, 1.5 * Math.PI], [1, 1, 0], [-1, 1, 0.5 * Math.PI]]) {
    g.beginPath();
    g.arc(x + sx * (w / 2 - r), y + sy * (h / 2 - r), r, t + 0.25, t + 1.32);
    g.strokePath();
  }
}

/** Noktalı yol ve ucundaki ok. */
function yolCiz(g: Phaser.GameObjects.Graphics, a: Nokta, b: Nokta, kavis: number, kaynak: Kutu[], varis: Kutu[]) {
  const y = yolNoktalari(a, b, kavis, kaynak, varis);
  if (!y) return;
  g.fillStyle(KOYU, 0.75);
  for (const p of y.nok) g.fillCircle(p.x, p.y, 6.5);
  g.fillStyle(KREM, 1);
  for (const p of y.nok) g.fillCircle(p.x, p.y, 4.4);
  // ucu hedefin kenarına değer
  const ox = y.uc.x - Math.cos(y.aci) * 13;
  const oy = y.uc.y - Math.sin(y.aci) * 13;
  const uc = (r: number, renk: number) => {
    const n = [0, 2.35, -2.35].flatMap((d) => [ox + Math.cos(y.aci + d) * r, oy + Math.sin(y.aci + d) * r]);
    g.fillStyle(renk, 1).fillTriangle(n[0], n[1], n[2], n[3], n[4], n[5]);
  };
  uc(20, KOYU);
  uc(14, UI.gold);
}

/** Numaralı küçük daire. */
function sayiCiz(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, x: number, y: number, s: string, r = 14) {
  g.fillStyle(KOYU, 1).fillCircle(x, y, r + 3).fillStyle(UI.gold, 1).fillCircle(x, y, r);
  return txt(scene, x, y, s, Math.round(r * 1.4), '#2a1d02', 900).setOrigin(0.5);
}

/** Hareketi gösteren el. Tek nesne kümesi yeniden kullanılır; hedefler ve yol yalnız değişince çizilir. */
export class OgreticiEl {
  private hedefG: Phaser.GameObjects.Graphics;
  private yolG: Phaser.GameObjects.Graphics;
  private halka: Phaser.GameObjects.Graphics;
  private golge: Phaser.GameObjects.Image;
  private el: Phaser.GameObjects.Image;
  private tas: Phaser.GameObjects.Image[] = [];
  private hayalet: Phaser.GameObjects.Image[] = [];
  private sayi: Phaser.GameObjects.Text[] = [];
  private cizili = '';
  private gor = 0;
  private bas = 0;
  private acik = false;

  constructor(private scene: Phaser.Scene) {
    elDokusu(scene);
    this.hedefG = scene.add.graphics();
    this.yolG = scene.add.graphics();
    this.halka = scene.add.graphics();
    const el = () => scene.add.image(0, 0, EL).setOrigin(UC.x / EL_W, UC.y / EL_H).setScale(1 / RENDER_SCALE);
    this.golge = el().setTintFill(0);
    this.el = el();
    this.gizle();
  }

  private gizle() {
    for (const o of [this.yolG, this.halka, this.golge, this.el, ...this.tas]) o.setVisible(false);
  }

  /** Her karede çağrılır. `gorunur`: el ve yolu gösterilsin mi (hedefler her zaman durur). */
  ciz(p: ElPlan | null, gorunur: boolean, now: number) {
    this.sabitler(p);
    const ac = !!p && gorunur;
    if (ac && !this.acik) this.bas = now; // el her çıkışında hareketi baştan gösterir
    this.acik = ac;
    this.gor = ac ? Math.min(1, this.gor + 0.12) : p ? Math.max(0, this.gor - 0.2) : 0;
    if (!p || this.gor <= 0) return this.gizle();
    const k = elKare(p, now - this.bas, motionReduced());
    const a = k.a * this.gor;
    // parmak ucu taşın alt yarısında: sayısı açıkta kalır
    const surukle = p.tur === 'surukle';
    const x = k.x + (surukle ? 10 : 0);
    const y = k.y + (surukle ? 16 : 0) + (k.basik ? 5 : 0);
    // ekranın altına inerken el yana yatar: bileği tuvalin dışında kalmasın
    const yat = x > 1150 ? 0 : -58 * Math.min(1, Math.max(0, (y - 605) / 45));
    this.el.setPosition(x, y).setAngle(yat).setAlpha(a).setVisible(true);
    this.golge.setPosition(x + 3, y + 5).setAngle(yat).setAlpha(a * 0.28).setVisible(true);
    this.halka.clear().setVisible(true);
    if (k.halka) this.halka.lineStyle(4, 0xffffff, 0.95 * a).strokeCircle(k.x, k.y, 20).lineStyle(3, 0xffffff, 0.45 * a).strokeCircle(k.x, k.y, 31);
    this.yolG.setAlpha(this.gor).setVisible(true);
    this.tas.forEach((t, i) => {
      const doner = surukle && !!p.don && i === p.tas.length;
      const q = doner ? k.don : k;
      if (!surukle || !q) return void t.setVisible(false);
      t.setPosition(q.x + (doner ? 0 : i * TAS_ARA), q.y).setAlpha(0.88 * (doner ? q.a! * this.gor : a)).setVisible(true);
    });
  }

  /** Hedefler, numaralar, yol ve taşların dokuları: hareketin yeri değişince yeniden çizilir. */
  private sabitler(p: ElPlan | null) {
    const yuv = (n: number) => Math.round(n / 2);
    const nk = (q: Nokta) => `${yuv(q.x)},${yuv(q.y)}`;
    const key = p
      ? [p.ad, p.kat, p.yuva?.map((q) => `${nk(q)},${yuv(q.w)}`), p.hayalet?.map((q) => q.k + nk(q)), p.no?.map(nk), p.tur === 'surukle' ? [nk(p.den), nk(p.ye), p.tas, p.don && nk(p.don.ye)] : ''].join('|')
      : '';
    if (key === this.cizili) return;
    if (p?.ad !== this.cizili.split('|')[0]) {
      this.gor = 0; // yeni hareket: el eskisinin yerinden kaymaz
      this.acik = false;
    }
    this.cizili = key;
    const kat = p?.kat ?? 1504;
    this.hedefG.clear().setDepth(kat - 1);
    this.yolG.clear().setDepth(kat);
    this.halka.setDepth(kat);
    this.golge.setDepth(kat + 2);
    this.el.setDepth(kat + 2);
    [...this.hayalet, ...this.sayi, ...this.tas].forEach((o) => o.destroy());
    this.hayalet = [];
    this.sayi = [];
    this.tas = [];
    if (!p) return;
    const o = p.olcek ?? 1;
    const resim = (k: string, x: number, y: number, a: number, d: number, s = 1) => this.scene.add.image(x, y, k).setScale(TAS * s).setAlpha(a).setDepth(d);
    p.yuva?.forEach((q) => yuvaCiz(this.hedefG, q));
    this.hayalet = (p.hayalet ?? []).map((q) => resim(q.k, q.x, q.y, 0.32, kat - 1, o));
    this.sayi = (p.no ?? []).map((q) => sayiCiz(this.scene, this.hedefG, q.x, q.y, String(q.n)).setDepth(kat - 1));
    if (p.tur !== 'surukle') return;
    const varis = p.varis ? [p.varis] : p.yuva ?? [];
    yolCiz(this.yolG, p.den, p.ye, p.kavis, (p.kaynak ?? [p.den]).map((q) => ({ x: q.x, y: q.y, w: 74, h: 96 })), varis);
    if (p.don) yolCiz(this.yolG, p.don.den, p.don.ye, p.don.kavis, varis, (p.yuva ?? []).slice(-1));
    this.tas = [...p.tas, ...(p.don ? [p.don.k] : [])].map((k) => resim(k, 0, 0, 0, kat + 1).setVisible(false));
  }

  destroy() {
    for (const o of [this.hedefG, this.yolG, this.halka, this.golge, this.el, ...this.tas, ...this.hayalet, ...this.sayi]) o.destroy();
    this.tas = [];
    this.hayalet = [];
    this.sayi = [];
  }
}

// ------------------------------------------------------------------ anlatım resimleri

/** Anlatım adımının küçük resmi (tutorial.ts adımlarında `resim`). */
export type OgreticiResim = 'okey' | 'degis' | 'per' | 'kural' | 'sira' | 'cevir' | 'cift' | 'ceza' | 'okeyle';

const RENK: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
const doku = (q: string) => tileKey(q === 'J' ? ({ id: -1, joker: true, color: 'red', value: 1 } as Tile) : { id: -1, joker: false, color: RENK[q[0]], value: Number(q.slice(1)) });

/** Resmin ortası, genişliği ve yüksekliği. */
export const RESIM_YERI: Record<OgreticiResim, Kutu> = {
  okey: { x: 640, y: 372, w: 460, h: 116 },
  degis: { x: 600, y: 308, w: 470, h: 92 },
  per: { x: 640, y: 380, w: 660, h: 156 },
  kural: { x: 640, y: 380, w: 300, h: 108 },
  sira: { x: 640, y: 372, w: 650, h: 136 },
  cevir: { x: 640, y: 384, w: 300, h: 112 },
  cift: { x: 640, y: 384, w: 740, h: 108 },
  ceza: { x: 640, y: 384, w: 660, h: 120 },
  okeyle: { x: 640, y: 384, w: 540, h: 120 },
};

/** Anlatım resmini kurar (dokunmayı engellemez; taşlar masadaki taşların aynısıdır). */
export function ogreticiResim(scene: Phaser.Scene, ad: OgreticiResim): Phaser.GameObjects.Container {
  const { x, y, w, h } = RESIM_YERI[ad];
  const c = scene.add.container(x, y).setDepth(1504);
  const g = scene.add.graphics();
  c.add(g);
  g.fillStyle(0x0d2f33, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, 16).lineStyle(2.5, UI.gold, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
  const kare = (a: number, kw: number, kh: number) => g.fillStyle(0x1c5158, 1).fillRoundedRect(a - kw / 2, -kh / 2, kw, kh, 12);
  const tas = (k: string, a: number, b = 0, s = TAS, aci = 0) => c.add(scene.add.image(a, b, k).setScale(s).setAngle(aci));
  const dizi = (l: string[], a: number, s = TAS, ara = 56) => l.forEach((q, i) => tas(doku(q), a + (i - (l.length - 1) / 2) * ara, 0, s));
  const ok = (a: number, b: number, r = 13) => {
    for (const [renk, kal, q] of [[KOYU, 13, r + 5], [UI.gold, 6, r]]) g.lineStyle(kal, renk, 1).lineBetween(a, 0, b - q * 0.7, 0).fillStyle(renk, 1).fillTriangle(b + (q - r), 0, b - q, -q * 0.85, b - q, q * 0.85);
  };
  const yazi = (s: string, a: number, b: number, boy: number, renk: string) => c.add(txt(scene, a, b, s, boy, renk, 900).setOrigin(0.5));
  const no = (a: number, b: number, s: string, r?: number) => c.add(sayiCiz(scene, g, a, b, s, r));
  const tik = (a: number, b: number, r = 15) =>
    g.fillStyle(KOYU, 1).fillCircle(a, b, r + 3).fillStyle(0x3cbf72, 1).fillCircle(a, b, r).lineStyle(4, 0xffffff, 1).lineBetween(a - r * 0.45, b + 1, a - 2, b + r * 0.42).lineBetween(a - 2, b + r * 0.42, a + r * 0.5, b - r * 0.38);

  if (ad === 'okey') {
    yuvaCiz(g, { x: -112, y: 0, ...YUVA });
    dizi(['b5', 'J', 'b7'], -112);
    ok(-14, 34);
    dizi(['b5', 'b6', 'b7'], 128);
  } else if (ad === 'degis') {
    // Bot 1'in 9 kütündeki okey mavi 9'un yerinde
    yuvaCiz(g, { x: -61, y: 0, w: 50, h: 64 });
    dizi(['r9', 'y9', 'k9', 'J'], -133, 0.46, 48);
    ok(-22, 22);
    dizi(['r9', 'y9', 'k9', 'b9'], 133, 0.46, 48);
  } else if (ad === 'per') {
    for (const [a, l, s] of [[-160, ['r8', 'y8', 'b8'], 'KÜT'], [160, ['b5', 'b6', 'b7'], 'SERİ']] as const) {
      kare(a, 300, 132);
      l.forEach((q, i) => tas(doku(q), a + (i - 1) * 56, -14));
      yazi(s, a, 43, 22, UI.goldHex);
    }
  } else if (ad === 'kural') {
    dizi(['r7', 'b7', 'k7'], -34);
    tik(100, 0, 20);
  } else if (ad === 'sira') {
    const kw = 178;
    const kx = [-218, 0, 218];
    kx.forEach((a) => kare(a, kw, 112));
    // 1: desteden ıstakaya
    tas('tile-back', kx[0] - 38, 0, 0.46);
    ok(kx[0] - 8, kx[0] + 14, 11);
    const ix = kx[0] + 52;
    g.fillStyle(0xa8622c, 1).fillRoundedRect(ix - 33, -8, 66, 40, 7).fillStyle(0x5f2f0f, 1).fillRoundedRect(ix - 33, 22, 66, 10, 5);
    ['r9', 'k2'].forEach((q, i) => tas(doku(q), ix - 14 + i * 28, -4, 0.28));
    // 2: per diz
    dizi(['b5', 'b6', 'b7'], kx[1], 0.46, 46);
    // 3: atma yerine
    tas(doku('r13'), kx[2] - 44, 0, 0.46);
    ok(kx[2] - 12, kx[2] + 16, 11);
    yuvaCiz(g, { x: kx[2] + 52, y: 0, w: 50, h: 64 });
    kx.forEach((a, i) => no(a - kw / 2 + 12, -44, String(i + 1), 13));
    ok(kx[0] + kw / 2 + 5, kx[1] - kw / 2 - 5, 11);
    ok(kx[1] + kw / 2 + 5, kx[2] - kw / 2 - 5, 11);
  } else if (ad === 'cevir') {
    tas(doku('r4'), -92);
    ok(-46, 26, 14);
    no(-12, -28, '2×', 15);
    tas(doku('r4'), 88, 0, TAS, 90);
  } else if (ad === 'cift') {
    ['r8', 'b5', 'k12', 'y10', 'b7'].forEach((q, i) => dizi([q, q], (i - 2) * 142, TAS, 54));
  } else {
    const l: [string[], string][] = ad === 'ceza' ? [[['r7'], '7'], [['k13'], '10'], [['J'], '25']] : [[['J'], '×2'], [['J', 'J'], '×4']];
    const kw = ad === 'ceza' ? 196 : 240;
    const ara = kw + 18;
    l.forEach(([q, n], i) => {
      const a = (i - (l.length - 1) / 2) * ara;
      const iki = (q.length - 1) * 24;
      kare(a, kw, 96);
      dizi(q, a - 56, 0.5, 50);
      ok(a - 20 + iki, a + 14 + iki, 11);
      yazi(n, a + 56 + iki * 0.8, 0, 40, ad === 'ceza' ? '#ff9c8f' : UI.goldHex);
    });
  }
  return c;
}
