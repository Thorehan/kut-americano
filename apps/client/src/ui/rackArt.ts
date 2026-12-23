import Phaser from 'phaser';
import type { Color } from '@kut/core';
import { RENDER_SCALE } from '../layout';
import { TILE_W, rackTexture, tileKey } from '../textures';
import { rackIsik } from './rackIsik';

/** Istaka tahtası görüntüsü (sol üst köşeden; dünya biriminde w×h). K11. */
export function rackImage(scene: Phaser.Scene, id: string | undefined, x: number, y: number, w: number, h: number, shelves: number[] = [], r = 14): Phaser.GameObjects.Image {
  return scene.add.image(x, y, rackTexture(scene, id, w, h, shelves, r)).setOrigin(0).setScale(1 / RENDER_SCALE);
}

/** Mağaza önizlemesi: iki raflı küçük ıstaka üstünde 8 taş (merkez cx, cy; genişlik w). */
export function rackPreview(scene: Phaser.Scene, id: string, cx: number, cy: number, w: number): Phaser.GameObjects.GameObject[] {
  const h = Math.round(w * 0.5);
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const rowH = h / 2;
  const shelves = [rowH - h * 0.06, h - h * 0.08];
  const out: Phaser.GameObjects.GameObject[] = [rackImage(scene, id, x0, y0, w, h, shelves, Math.max(6, w * 0.05))];
  const isik = rackIsik(scene, id, x0, y0, w, h);
  if (isik) out.push(isik);
  const tw = w / 6.3;
  const k = tw / TILE_W;
  const top: [Color, number][] = [
    ['red', 3],
    ['blue', 4],
    ['black', 5],
    ['yellow', 6],
    ['red', 7],
  ];
  const bottom: [Color, number][] = [
    ['red', 9],
    ['red', 10],
    ['red', 11],
  ];
  const row = (tiles: [Color, number][], baseY: number) =>
    tiles.forEach(([color, value], i) => {
      const x = cx + (i - (tiles.length - 1) / 2) * tw * 1.06;
      out.push(scene.add.image(x, baseY, tileKey({ id: -1, color, value, joker: false })).setOrigin(0.5, 1).setScale(k));
    });
  row(top, y0 + shelves[0] + 1);
  row(bottom, y0 + shelves[1] + 1);
  return out;
}
