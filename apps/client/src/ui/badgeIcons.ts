import Phaser from 'phaser';
import { IconName, icon } from './icons';

/**
 * Rozet ve bot simgeleri (§26 G5): emoji her cihazda farklı çizildiği için hepsi kodla çizilen
 * ikon (ui/icons.ts) ya da oyunun kendi okey taşı. Oyuncu resimleri: ui/yuzler.ts.
 */
export type BadgeIcon = IconName | 'joker' | 'joker2';

/**
 * Rozet simgesi, `size` px kutuya sığar (96'lık ikon ya da okey taşı; 'joker2' iki okey).
 * `tint` yalnız çizim ikonlara uygulanır (okey taşı kendi renginde kalır).
 */
export function badgeIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  ic: BadgeIcon,
  size: number,
  opts: { alpha?: number; tint?: number } = {},
): Phaser.GameObjects.Image | Phaser.GameObjects.Container {
  const alpha = opts.alpha ?? 1;
  if (ic === 'joker' || ic === 'joker2') {
    const tile = (dx: number, angle: number, k: number) => {
      const img = scene.add.image(dx, 0, 'tile-joker').setAngle(angle);
      img.setScale((size * k) / img.height);
      return img;
    };
    if (ic === 'joker') {
      const img = tile(0, 0, 0.98);
      return img.setPosition(x, y).setAlpha(alpha);
    }
    const c = scene.add.container(x, y, [tile(-size * 0.17, -9, 0.82), tile(size * 0.17, 8, 0.82)]);
    return c.setAlpha(alpha);
  }
  const img = scene.add.image(x, y, icon(ic)).setScale(size / 96).setAlpha(alpha);
  if (opts.tint !== undefined) img.setTint(opts.tint);
  return img;
}

/** Bot avatarı olarak gelen emoji → çizim ikon (yerel ve online botlar; eski sunucu değerleri dahil). */
const BOT_FACES: Record<string, IconName> = {
  '🤖': 'botRobot',
  '👾': 'botCyclops',
  '🎲': 'dice',
  '🎮': 'botPad',
  '🤝': 'team',
};

export function botFace(avatar: string | undefined): IconName | null {
  return avatar ? (BOT_FACES[avatar] ?? null) : null;
}
