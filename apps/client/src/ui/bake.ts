import Phaser from 'phaser';
import { RENDER_SCALE, UI } from '../layout';
import { cilaEk } from './cila';
import { panel } from './text';

/**
 * K27: durağan Graphics çizimleri her karede yeniden üçgenlenmesin diye bir kez tuval dokusuna pişirilir.
 * Çizim Phaser'ın kendi Graphics komutlarıyla yapılır ve Phaser'ın tuval çizicisiyle RENDER_SCALE keskinliğinde
 * dokuya geçer; görüntü 1 / RENDER_SCALE ölçekle aynı yere konur (görünüm aynı). Tuval dokusu WebGL bağlamı
 * yenilenince kendi tuvalinden geri yüklenir. Aynı anahtar bir kez çizilir.
 *
 * Piksel ızgarası: dokunun pikselleri oyun tuvalinin pikselleriyle çakışmazsa (ör. dünya y 409,5 → tuval
 * 614,25) görüntü kesirli konumdan örneklenip bulanıklaşır. Bu yüzden dokunun sol üstü tuval pikseline
 * oturtulur ve çizim, kalan kesir kadar doku içinde kaydırılır: çizgiler eski Graphics'le aynı yerde kalır.
 * `at`: görüntünün bağlı olduğu kabın dünya konumu (kap yoksa 0, 0).
 *
 * `box`: çizimin kapladığı alan (yerel koordinat; gölge ve çizgi taşmaları dahil).
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Baked {
  key: string;
  /** Görüntünün yerel sol üstü (origin 0, ölçek 1 / RENDER_SCALE). */
  x: number;
  y: number;
}

export interface At {
  x: number;
  y: number;
}

const ORIGIN: At = { x: 0, y: 0 };

/** Yerel bir noktanın tuval pikseline göre kesri (0 ≤ f < 1, tuval pikseli). */
export function gridFrac(local: number, at: number): number {
  const d = (at + local) * RENDER_SCALE;
  const f = d - Math.floor(d + 1e-6);
  return f < 1e-6 ? 0 : Math.round(f * 100) / 100;
}

export function bakeTexture(scene: Phaser.Scene, key: string, box: Box, draw: (g: Phaser.GameObjects.Graphics) => void, at: At = ORIGIN): Baked {
  const R = RENDER_SCALE;
  const fx = gridFrac(box.x, at.x);
  const fy = gridFrac(box.y, at.y);
  const k = `${key}@${fx},${fy}`;
  if (!scene.textures.exists(k)) {
    const g = scene.make.graphics({}, false);
    draw(g);
    // kamera kayması uygulanmasın (scrollFactor 0); alanın sol üstü dokunun (fx, fy) noktasına, RENDER_SCALE büyük
    g.setScrollFactor(0).setPosition(-box.x * R + fx, -box.y * R + fy).setScale(R);
    g.generateTexture(k, Math.ceil(box.w * R + fx), Math.ceil(box.h * R + fy));
    g.destroy();
  }
  return { key: k, x: box.x - fx / R, y: box.y - fy / R };
}

export function bakedImage(scene: Phaser.Scene, key: string, box: Box, draw: (g: Phaser.GameObjects.Graphics) => void, at: At = ORIGIN): Phaser.GameObjects.Image {
  const b = bakeTexture(scene, key, box, draw, at);
  return scene.add.image(b.x, b.y, b.key).setOrigin(0).setScale(1 / RENDER_SCALE);
}

export interface PanelLook {
  r?: number;
  fill?: number;
  alpha?: number;
  stroke?: number;
  strokeAlpha?: number;
}

/**
 * `panel()` ile aynı görünüm, tek görüntü olarak (yerel x, y: panelin sol üstü). `at`: bağlı olduğu kabın
 * dünya konumu. Rengi sonradan `repaintPanel` ile değişir (ör. takım kenarı); doku anahtarla önbellekli.
 */
export function panelImage(scene: Phaser.Scene, x: number, y: number, w: number, h: number, look: PanelLook = {}, at: At = ORIGIN): Phaser.GameObjects.Image {
  const img = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setScale(1 / RENDER_SCALE);
  return repaintPanel(img, x, y, w, h, look, at);
}

export function repaintPanel(img: Phaser.GameObjects.Image, x: number, y: number, w: number, h: number, look: PanelLook = {}, at: At = ORIGIN): Phaser.GameObjects.Image {
  const { r = 14, fill = UI.panel, alpha = 0.92, stroke = UI.stroke, strokeAlpha = 0.9 } = look;
  // taşmalar: dış çizgi 3 px, gölge alta 5 px
  const box = { x: x - 3, y: y - 3, w: w + 6, h: h + 11 };
  const key = `panel-${w}x${h}-r${r}-${fill.toString(16)}-${alpha}-${stroke.toString(16)}-${strokeAlpha}${cilaEk(img.scene)}`;
  const b = bakeTexture(img.scene, key, box, (g) => panel(g, x, y, w, h, r, fill, alpha, stroke, strokeAlpha), at);
  return img.setTexture(b.key).setPosition(b.x, b.y);
}
