import Phaser from 'phaser';
import { RENDER_SCALE, UI } from '../layout';
import { TILE_H, TILE_W, backLookTexture, feltLookTexture, rackLookTexture } from '../textures';
import { ThemeKind, themeName } from '../profile';
import { txt } from './text';

/** Bir oyuncunun masadaki görünümü. Bilinmeyen parça boş bırakılır (kartında gelmemişse). */
export interface Gorunum {
  rack?: string;
  tile?: string;
  back?: string;
  felt?: string;
}

const AD: [Exclude<ThemeKind, 'frame'>, string][] = [
  ['rack', 'Istaka'],
  ['tile', 'Taş'],
  ['back', 'Taş arkası'],
  ['felt', 'Masa örtüsü'],
];

/**
 * Oyuncu penceresinin vitrini: oyuncunun masa örtüsünün üstünde büyük ıstakası, ıstakada kendi taşları, yanında kendi
 * taş arkasından bir deste; altında adları. Bilinmeyen parça için ad yazılmaz: taş bilinmiyorsa bakanın kendi taşları
 * çizilir (masada da öyle görür), taş arkası bilinmiyorsa deste, örtü bilinmiyorsa çuha çizilmez.
 */
export function gorunumVitrini(scene: Phaser.Scene, look: Gorunum, x: number, y: number, w: number, h: number): Phaser.GameObjects.GameObject[] {
  const out: Phaser.GameObjects.GameObject[] = [];
  const names = AD.flatMap(([k, ad]) => (look[k] ? [[ad, themeName(k, look[k]!)] as const] : []));
  const satir = names.length > 2 ? 2 : 1;
  const sh = h - 12 - satir * 28; // sahnenin yüksekliği; altı ad satırları
  if (look.felt) out.push(scene.add.image(x, y, feltLookTexture(scene, look.felt, w, sh)).setOrigin(0).setScale(1 / RENDER_SCALE));
  else {
    const g = scene.add.graphics();
    g.fillStyle(0x06191b, 0.7).fillRoundedRect(x, y, w, sh, 16);
    out.push(g);
  }
  const deste = look.back ? 84 : 0;
  const rw = w - 44 - deste;
  const rh = Math.min(sh - 40, Math.round(rw * 0.37));
  const ry = y + (sh - rh) / 2;
  const golge = scene.add.graphics();
  golge.fillStyle(0x000000, 0.3).fillRoundedRect(x + 22, ry + 6, rw, rh, 14);
  out.push(golge, scene.add.image(x + 22, ry, rackLookTexture(scene, look.rack, look.tile, rw, rh)).setOrigin(0).setScale(1 / RENDER_SCALE));
  if (look.back) {
    const key = backLookTexture(scene, look.back, look.tile);
    const bw = 58;
    const bx = x + w - 22 - bw / 2 - 2;
    for (let i = 3; i >= 0; i--) out.push(scene.add.image(bx, y + sh / 2 + i * 5 - 6, key).setScale(bw / TILE_W));
    golge.fillRoundedRect(bx - bw / 2 + 2, y + sh / 2 - 4, bw, (TILE_H * bw) / TILE_W / 2 + 18, 10);
  }
  // adlar: iki sütun; tek parça biliniyorsa ortada
  names.forEach(([ad, isim], i) => {
    const a = txt(scene, 0, 0, ad, 15, UI.muted, 800).setOrigin(0, 0.5);
    const b = txt(scene, 0, 0, isim, 17, UI.cream, 900).setOrigin(0, 0.5);
    const cy = y + sh + 12 + 14 + Math.floor(i / 2) * 28;
    const bas = names.length === 1 ? x + (w - a.width - 10 - b.width) / 2 : x + 6 + (i % 2) * (w / 2 + 8);
    a.setPosition(bas, cy);
    b.setPosition(bas + a.width + 10, cy);
    out.push(a, b);
  });
  return out;
}
