import Phaser from 'phaser';
import { RENDER_SCALE } from '../layout';
import { paintRows, pathTexture } from './yolCiz';
import { FACE_ROWS, faceIndex } from './yuzler';

/**
 * K13: profil resmi dokusu, dairenin yarıçapına göre tam boyda. Tanınmayan değerde (harf, bot) null.
 * Görüntü 1 / RENDER_SCALE ölçekle konur.
 */
export function faceTexture(scene: Phaser.Scene, look: string | undefined, r: number): string | null {
  const i = faceIndex(look);
  if (i === null) return null;
  const size = Math.max(1, Math.round(2 * r * RENDER_SCALE));
  return pathTexture(scene, `yuz-${i}-${size}`, size, size, (c) => {
    c.scale(size / 100, size / 100);
    c.beginPath();
    c.arc(50, 50, 49, 0, Math.PI * 2);
    c.clip();
    // baş ve omuz dairenin içinde: biraz küçük, biraz aşağıda
    c.translate(50, 54);
    c.scale(0.9, 0.9);
    c.translate(-50, -50);
    paintRows(c, FACE_ROWS[i]);
  });
}

/** Dairenin (yarıçap r) içine profil resmi; karakter değilse null. */
export function faceImage(scene: Phaser.Scene, x: number, y: number, r: number, look: string | undefined): Phaser.GameObjects.Image | null {
  const key = faceTexture(scene, look, r);
  return key ? scene.add.image(x, y, key).setScale(1 / RENDER_SCALE) : null;
}
