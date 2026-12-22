import type Phaser from 'phaser';
import { isOffline, onOfflineChange } from '../net/online';
import { haptic, sfx } from '../sfx';
import type { Button } from './Button';
import { showNotice } from './notice';
import { HAPTIC } from './tokens';

/**
 * İnternetsiz görünüm (K36): internet isteyen düğmeler yerinde kalır, gri ve soluk olur; dokununca nedenini söyler,
 * bağlantı gelince kendiliğinden eski hâline döner. Durumun kaynağı net/online.ts.
 */
export const NET_GRI = 0x7d8b8b;
export const NET_SOLUK = 0.6;
export const NET_NEDEN = 'Bunun için internet gerekli. Bağlantı gelince kendiliğinden açılır.';

/** Bağlantı yoksa nedenini söyler ve true döner (çağıran işini yapmaz). `depth`: açık pencerenin üstünde okunsun diye. */
export function netYok(scene: Phaser.Scene, depth?: number): boolean {
  if (!isOffline()) return false;
  sfx.error();
  haptic(HAPTIC.error);
  showNotice(scene, 'info', NET_NEDEN, depth === undefined ? {} : { depth });
  return true;
}

/** İnternet isteyen düğme: bağlantı yokken gri ve soluk, süssüz; varken `normal` bugünkü görünümü kurar. */
export function netButton(b: Button, normal: () => void): Button {
  const paint = (off: boolean) => {
    if (off) b.setShine(null).setColor(NET_GRI).setAlpha(NET_SOLUK);
    else {
      b.setAlpha(1);
      normal();
    }
  };
  paint(isOffline());
  b.once('destroy', onOfflineChange(paint));
  return b;
}

/** Üstü çizili kablosuz işareti (merkezi x, y; k: 1 iken ≈38 birim geniş). */
export function wifiYok(scene: Phaser.Scene, x: number, y: number, k: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.lineStyle(3.4 * k, 0xffffff, 1);
  for (const r of [7, 13, 19]) {
    g.beginPath();
    g.arc(0, 8 * k, r * k, -Math.PI * 0.76, -Math.PI * 0.24);
    g.strokePath();
  }
  g.fillStyle(0xffffff, 1).fillCircle(0, 8 * k, 3 * k);
  // çizginin koyu kenarı yaylardan ayırır
  g.lineStyle(7 * k, 0x06191b, 1).lineBetween(-13 * k, -12 * k, 13 * k, 13 * k);
  g.lineStyle(3.4 * k, 0xff9c8f, 1).lineBetween(-13 * k, -12 * k, 13 * k, 13 * k);
  return g;
}
