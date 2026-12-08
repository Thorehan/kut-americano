import Phaser from 'phaser';
import { TILE_H, TILE_W } from '../textures';

/**
 * §63 D1: taş parıltısı GPU efekti (preFX.addGlow) yerine tuvalde bir kez çizilen dokudur ve taşın arkasında
 * ayrı bir görüntü olarak durur. preFX bazı Android GPU'larında nesneyi düz siyah dikdörtgene çeviriyordu;
 * üstelik Phaser'da `preFX.clear()` taşı FX boru hattından çıkarmaz (pipeline FxPipeline'da kalır), yani bir kez
 * parlayan taş pere inse bile her karede çerçeve tamponu + kopya yolundan çizilir. Bu dosyadaki parıltılar
 * olağan çizim yolunu kullanır; oyunun hiçbir yerinde preFX/postFX yoktur.
 */

/** Taş dokusundaki gövde (textures.ts: roundRect 4, 3, w − 8, h − 14 ve alt gölge; köşe 14). */
const BODY = { x: 4, y: 3, w: TILE_W - 8, h: TILE_H - 5, r: 14 };

const rgba = (color: number, a: number) => `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${a})`;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Taş biçiminde dış parıltı dokusu (taş dokusu birimlerinde; görüntü taşla aynı ölçekle çizilir).
 * `dist`: ekranda parıltının yayıldığı piksel, `scale`: taşın ekran ölçeği (yayılma ölçekten bağımsız kalsın),
 * `strength`: kaç kat üst üste (parlaklık). İçi oyuk: yarı saydam taşın altında renkli dolgu görünmez.
 */
export function tileGlowKey(scene: Phaser.Scene, color: number, dist: number, scale: number, strength: number): string {
  const s = Math.round(scale * 100) / 100;
  const key = `tglow-${color.toString(16)}-${dist}-${s}-${strength}`;
  if (scene.textures.exists(key)) return key;
  const d = dist / s; // doku birimlerinde yayılma
  const pad = Math.ceil(d * 1.5) + 2;
  const tex = scene.textures.createCanvas(key, TILE_W + pad * 2, TILE_H + pad * 2)!;
  const ctx = tex.getContext();
  const bx = pad + BODY.x;
  const by = pad + BODY.y;
  ctx.save();
  ctx.fillStyle = rgba(color, 1);
  ctx.shadowColor = rgba(color, 1);
  ctx.shadowBlur = d;
  for (let i = 0; i < strength; i++) {
    roundRect(ctx, bx, by, BODY.w, BODY.h, BODY.r);
    ctx.fill();
  }
  ctx.restore();
  // iç kenara yakın ince parlak hat (preFX parıltısının taşa değen kısmı gibi)
  ctx.lineWidth = Math.max(2, 2.5 / s);
  ctx.strokeStyle = rgba(color, 0.95);
  roundRect(ctx, bx - 1, by - 1, BODY.w + 2, BODY.h + 2, BODY.r + 1);
  ctx.stroke();
  // gövdeyi oy: taş yarı saydamken (soluk/odak dışı) altında renk görünmesin
  ctx.globalCompositeOperation = 'destination-out';
  roundRect(ctx, bx + 1, by + 1, BODY.w - 2, BODY.h - 2, BODY.r - 1);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  tex.refresh();
  return key;
}

/**
 * Bir taş görüntüsünün arkasına parıltı koyar; taşın konumunu, ölçeğini, açısını, saydamlığını ve derinliğini
 * her karede izler (uçuş, sürükleme, seçimle kalkma). Taş yok olunca parıltı da gider.
 */
export function attachTileGlow(scene: Phaser.Scene, img: Phaser.GameObjects.Image, key: string) {
  const glow = scene.add.image(img.x, img.y, key);
  // kutlamadaki okey gibi bir kabın içindeki taş: parıltı aynı kapta, taşın hemen altında (yerel koordinat)
  const parent = img.parentContainer;
  if (parent) parent.addAt(glow, parent.getIndex(img));
  const follow = () => {
    if (!img.active || !glow.active) return;
    glow
      .setPosition(img.x, img.y)
      .setScale(img.scaleX, img.scaleY)
      .setAngle(img.angle)
      .setAlpha(img.alpha)
      .setVisible(img.visible)
      .setDepth(img.depth - 0.5);
  };
  follow();
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
  const off = () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
    glow.destroy();
  };
  img.once(Phaser.GameObjects.Events.DESTROY, off);
  return { glow, off: () => { img.off(Phaser.GameObjects.Events.DESTROY, off); off(); } };
}
