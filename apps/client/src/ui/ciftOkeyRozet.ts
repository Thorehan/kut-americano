import Phaser from 'phaser';
import { ciftOkeyOn } from '@kut/core';
import { showNotice } from './notice';
import { txt } from './text';

/**
 * Haftalık çift okey rozeti (seçenek B, "altın çift taş"): avatarın sol altında iki eğik altın taş, yer olan ekranlarda
 * altın süre hapı. Kalıcı "Çifte Kavrulmuş" rozeti beyaz iki okey taşıdır; bu rozet altın renk ve süre hapıyla ayrışır.
 * Yapımcı mührü sol üstte, seviye yıldızı ve takım rozeti sağ altta: rozet onlara binmez. Değeri sunucu yazar (bitiş anı).
 */
const DARK = 0x06191b;
const GOLD = 0xffc845;
const INK = '#5a2b00';
const DAY = 86_400_000;

/** Rozetin kalan günü (yukarı yuvarlanır; son gün 1). Rozet yoksa 0. */
export function ciftOkeyDays(until: unknown, now = Date.now()): number {
  const on = ciftOkeyOn(until, now);
  return on ? Math.max(1, Math.ceil((on - now) / DAY)) : 0;
}

/** Hapın yazısı: uzun ("5 gün kaldı") profilde, kısa ("5 gün") dar yerlerde. */
export function ciftOkeyLabel(until: unknown, short = false, now = Date.now()): string {
  const d = ciftOkeyDays(until, now);
  return d ? `ÇİFT OKEY · ${d} gün${short ? '' : ' kaldı'}` : '';
}

export function ciftOkeyInfo(scene: Phaser.Scene, until: unknown) {
  const d = ciftOkeyDays(until);
  if (d) showNotice(scene, 'info', `Çift okey rozeti: çift okeyle bitirince 1 hafta · ${d} gün kaldı`);
}

/** Yuvarlatılmış, eğik taş (merkez x,y; genişlik w, yükseklik h; a radyan). */
function tile(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, a: number, k: number) {
  const box = (e: number) => {
    const W = w / 2 + e;
    const H = h / 2 + e;
    const c = Math.min(W, H) * 0.35;
    const p: Phaser.Types.Math.Vector2Like[] = [];
    for (const [sx, sy, b] of [[1, -1, -Math.PI / 2], [1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]] as const)
      for (let i = 0; i <= 5; i++) {
        const t = b + (i / 5) * (Math.PI / 2);
        const px = sx * (W - c) + Math.cos(t) * c;
        const py = sy * (H - c) + Math.sin(t) * c;
        p.push({ x: x + px * Math.cos(a) - py * Math.sin(a), y: y + px * Math.sin(a) + py * Math.cos(a) });
      }
    return p;
  };
  g.fillStyle(DARK, 1);
  g.fillPoints(box(k), true);
  g.fillStyle(0xbd6d06, 1);
  g.fillPoints(box(0), true);
  g.fillStyle(0xffd766, 1);
  g.fillPoints(box(-Math.max(0.6, w * 0.07)), true);
  // taşın ortasında yeşil yıldız
  const r = w * 0.36;
  const p: Phaser.Types.Math.Vector2Like[] = [];
  for (let i = 0; i < 16; i++) {
    const t = (i * Math.PI) / 8 - Math.PI / 2;
    const q = i % 2 ? r * 0.62 : r;
    p.push({ x: x + Math.cos(t) * q, y: y - h * 0.04 + Math.sin(t) * q });
  }
  g.fillStyle(0x0d6b38, 1);
  g.fillPoints(p, true);
}

/**
 * Rozet: (x, y) merkezli, r yarıçaplı kutuya sığar. `until` verilirse dokununca kısa bilgi.
 * `mor`: Çift Eli'nde kazanılan rozet; taşların arkasında mor çerçeve (koyu kenar + mor halka).
 */
export function ciftOkeySeal(scene: Phaser.Scene, x: number, y: number, r: number, until?: number, mor = false): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const k = Math.max(1.6, r * 0.14);
  if (mor) {
    g.fillStyle(DARK, 1).fillCircle(x, y, r * 1.18 + k);
    g.fillStyle(0x8e4fe0, 1).fillCircle(x, y, r * 1.18);
    g.fillStyle(0xc58cff, 0.55).fillCircle(x, y - r * 0.12, r * 0.98);
  }
  const w = r * 1.12;
  const h = r * 1.62;
  tile(g, x - r * 0.42, y + r * 0.04, w, h, -0.24, k);
  tile(g, x + r * 0.44, y, w, h, 0.2, k);
  if (until !== undefined) {
    g.setInteractive(new Phaser.Geom.Circle(x, y, r + 6), Phaser.Geom.Circle.Contains);
    g.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      ciftOkeyInfo(scene, until);
    });
  }
  return g;
}

/** Altın süre hapı: sol kenarı x (orta=true ise ortası), ortası y. Kapsayıcının `width` verisi genişliktir. */
export function ciftOkeyPill(scene: Phaser.Scene, x: number, y: number, label: string, until: number, h = 24, fs = 13, orta = false): Phaser.GameObjects.Container {
  const t = txt(scene, 0, 0.5, label, fs, INK, 900).setOrigin(0, 0.5);
  const sw = h * 0.55;
  const w = Math.round(8 + sw * 2 + 6 + t.width + 11);
  const g = scene.add.graphics();
  g.fillStyle(DARK, 1);
  g.fillRoundedRect(-1.5, -h / 2 - 1.5, w + 3, h + 3, (h + 3) / 2);
  g.fillStyle(GOLD, 1);
  g.fillRoundedRect(0, -h / 2, w, h, h / 2);
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(5, -h / 2 + 2, w - 10, h * 0.32, h * 0.16);
  const seal = ciftOkeySeal(scene, 8 + sw, 0, h * 0.34);
  t.setX(8 + sw * 2 + 6);
  const c = scene.add.container(orta ? x - w / 2 : x, y, [g, seal, t]);
  c.setData('width', w);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e?.stopPropagation?.();
    ciftOkeyInfo(scene, until);
  });
  return c;
}

/** Hapın genişliği (çizmeden). */
export function ciftOkeyPillWidth(scene: Phaser.Scene, label: string, h = 24, fs = 13): number {
  const t = txt(scene, 0, 0, label, fs, INK, 900);
  const w = Math.round(8 + h * 0.55 * 2 + 6 + t.width + 11);
  t.destroy();
  return w;
}
