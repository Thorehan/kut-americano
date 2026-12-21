import Phaser from 'phaser';
import { RENDER_SCALE, UI } from '../layout';
import { TILE_H, TILE_W, backLookTexture, feltLookTexture, rackLookTexture } from '../textures';
import { ThemeKind, themeName } from '../profile';
import { txt } from './text';

/** Bir oyuncunun masadaki görünümü (tema kimlikleri). */
export interface Gorunum {
  rack: string;
  tile: string;
  back: string;
  felt: string;
}

const AD: [Exclude<ThemeKind, 'frame'>, string][] = [
  ['rack', 'Istaka'],
  ['tile', 'Taş'],
  ['back', 'Taş arkası'],
  ['felt', 'Masa örtüsü'],
];

/**
 * Oyuncu penceresinin vitrini: oyuncunun masa örtüsünün üstünde büyük ıstakası, ıstakada kendi taşları, yanında kendi
 * taş arkasından bir deste; altında adları.
 */
export function gorunumVitrini(scene: Phaser.Scene, look: Gorunum, x: number, y: number, w: number, h: number): Phaser.GameObjects.GameObject[] {
  const sh = h - 68; // sahnenin yüksekliği; altı iki ad satırı
  const out: Phaser.GameObjects.GameObject[] = [scene.add.image(x, y, feltLookTexture(scene, look.felt, w, sh)).setOrigin(0).setScale(1 / RENDER_SCALE)];
  const rw = w - 128; // sağda taş arkası destesine yer
  const rh = Math.min(sh - 40, Math.round(rw * 0.37));
  const ry = y + (sh - rh) / 2;
  const golge = scene.add.graphics();
  golge.fillStyle(0x000000, 0.3).fillRoundedRect(x + 22, ry + 6, rw, rh, 14);
  out.push(golge, scene.add.image(x + 22, ry, rackLookTexture(scene, look.rack, look.tile, rw, rh)).setOrigin(0).setScale(1 / RENDER_SCALE));
  const key = backLookTexture(scene, look.back, look.tile);
  const bw = 58;
  const bx = x + w - 24 - bw / 2;
  golge.fillRoundedRect(bx - bw / 2 + 2, y + sh / 2 - 4, bw, (TILE_H * bw) / TILE_W / 2 + 18, 10);
  for (let i = 3; i >= 0; i--) out.push(scene.add.image(bx, y + sh / 2 + i * 5 - 6, key).setScale(bw / TILE_W));
  AD.forEach(([k, ad], i) => {
    const cy = y + sh + 26 + Math.floor(i / 2) * 28;
    const a = txt(scene, x + 6 + (i % 2) * (w / 2 + 8), cy, ad, 15, UI.muted, 800).setOrigin(0, 0.5);
    out.push(a, txt(scene, a.x + a.width + 10, cy, themeName(k, look[k]), 17, UI.cream, 900).setOrigin(0, 0.5));
  });
  return out;
}
