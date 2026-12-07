import Phaser from 'phaser';
import { showNotice } from './notice';
import { txt } from './text';

/**
 * Oyunun yapımcısı işareti (§64): avatarın sol üstünde altın taç mührü; yer olan ekranlarda altın
 * "YAPIMCI" hapı. Başkalarına görünen işaret yalnız sunucunun yazdığı alandan gelir (oda koltuğu,
 * oyuncu, arkadaş listesi); kendi ekranında sunucunun profil yanıtından. Seviye yıldızı sağ altta,
 * takım rozeti sağ altta: mühür çaprazda durur, üst üste binmez.
 */
export const OWNER_LABEL = 'YAPIMCI';
const OWNER_INFO = "Yapımcı: Küt'ün yapımcısı";
const GOLD = 0xffc845;
const DARK = 0x06191b;
const INK = 0x5a3300;

function crown(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number) {
  g.fillStyle(INK, 1);
  g.fillPoints(
    [
      { x: cx - s, y: cy + s * 0.55 },
      { x: cx - s, y: cy - s * 0.45 },
      { x: cx - s * 0.5, y: cy },
      { x: cx, y: cy - s * 0.75 },
      { x: cx + s * 0.5, y: cy },
      { x: cx + s, y: cy - s * 0.45 },
      { x: cx + s, y: cy + s * 0.55 },
    ],
    true,
  );
}

/** Dokununca kısa bilgi (TEST hapındaki gibi). */
export function ownerInfo(scene: Phaser.Scene) {
  showNotice(scene, 'info', OWNER_INFO);
}

/** Mühür: (x, y) merkezli altın daire + taç. `tap`: dokununca bilgi. */
export function ownerSeal(scene: Phaser.Scene, x: number, y: number, r: number, tap = false): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(DARK, 1);
  g.fillCircle(x, y, r + 2);
  g.fillStyle(GOLD, 1);
  g.fillCircle(x, y, r);
  g.fillStyle(0xffffff, 0.3);
  g.fillEllipse(x, y - r * 0.45, r * 1.2, r * 0.5);
  crown(g, x, y + 0.5, r * 0.55);
  if (tap) {
    g.setInteractive(new Phaser.Geom.Circle(x, y, r + 6), Phaser.Geom.Circle.Contains);
    g.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      ownerInfo(scene);
    });
  }
  return g;
}

/** Hapın genişliği (yerleşim hesabı için; çizmeden). */
export function ownerPillWidth(scene: Phaser.Scene, h = 20, fs = 12): number {
  const t = txt(scene, 0, 0, OWNER_LABEL, fs, '#5a3300', 900);
  const w = Math.round(8 + h * 0.84 + 5 + t.width + 9);
  t.destroy();
  return w;
}

/** Hap: sol kenarı x, ortası y. Kapsayıcının `width` verisi genişliktir. `tap`: dokununca bilgi. */
export function ownerPill(scene: Phaser.Scene, x: number, y: number, h = 20, fs = 12, tap = true): Phaser.GameObjects.Container {
  const cw = h * 0.42;
  const t = txt(scene, 0, 0.5, OWNER_LABEL, fs, '#5a3300', 900).setOrigin(0, 0.5);
  const w = Math.round(8 + cw * 2 + 5 + t.width + 9);
  const g = scene.add.graphics();
  g.fillStyle(DARK, 1);
  g.fillRoundedRect(-1, -h / 2 - 1, w + 2, h + 2, (h + 2) / 2);
  g.fillStyle(GOLD, 1);
  g.fillRoundedRect(0, -h / 2, w, h, h / 2);
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(4, -h / 2 + 2, w - 8, h * 0.32, h * 0.16);
  crown(g, 8 + cw, 0.5, cw);
  t.setX(8 + cw * 2 + 5);
  const c = scene.add.container(x, y, [g, t]);
  c.setData('width', w);
  if (tap) {
    const z = scene.add.zone(w / 2, 0, w + 8, h + 8).setInteractive({ useHandCursor: true });
    z.on('pointerdown', () => ownerInfo(scene));
    c.add(z);
  }
  return c;
}
