import type Phaser from 'phaser';
import { seriYazi } from '../seri';
import { icon } from './icons';
import { txt } from './text';

/**
 * Galibiyet serisi simgesi: koyu hapın içinde alev ve sayı; hareketsiz. `x` hizaya göre hapın sol ya da sağ kenarı, `r`
 * yarı yüksekliği. Seri eşiğin altındaysa null. Genişliği `w` verisinde.
 */
export function seriIsareti(scene: Phaser.Scene, x: number, y: number, r: number, n: number | null | undefined, yasla: 'sol' | 'sag'): Phaser.GameObjects.Container | null {
  const yazi = seriYazi(n);
  if (!yazi) return null;
  const dar = r < 10;
  const alev = r * (dar ? 1.15 : 1.35);
  const sol = r * (dar ? 0.33 : 0.4);
  const t = txt(scene, sol + alev + r * 0.1, 0, yazi, Math.max(13, Math.round(r * 1.25)), '#ffe2c4', 900).setOrigin(0, 0.5);
  const w = t.x + t.width + r * (dar ? 0.4 : 0.5);
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(-1.5, -r - 1.5, w + 3, r * 2 + 3, r + 1.5);
  g.fillStyle(0x3a1c10, 1).fillRoundedRect(0, -r, w, r * 2, r);
  const ik = scene.add.image(sol + alev / 2, 0, icon('flame')).setDisplaySize(alev, alev).setTint(0xff9440);
  return scene.add.container(yasla === 'sol' ? x : x - w, y, [g, ik, t]).setData('w', w);
}
