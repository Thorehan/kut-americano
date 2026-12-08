import Phaser from 'phaser';
import { GAME_W, UI } from '../layout';
import { KP } from '../profile';
import { icon } from './icons';
import { panel, txt } from './text';
import { motionReduced } from './tokens';

/**
 * §61 Faz B (n-2): davet bağlantısıyla gelen yeni oyuncuya alt şerit — "X seni davet etti · arkadaş listene
 * eklendi" ve koşul. HOŞ GELDİN penceresinin altında (pencere 125–595), alt kenardan 40 yukarıda; karartmanın
 * üstünde okunur. Engellemez: yalnız kendi alanına dokununca kapanır, kendiliğinden ≈10 sn'de söner.
 */
export function showReferralStrip(scene: Phaser.Scene, r: { name: string; need: number; you: number; them: number }): Phaser.GameObjects.Container {
  const W = 660;
  const H = 72;
  const cy = 645;
  const c = scene.add.container(GAME_W / 2, cy).setDepth(1300);
  const g = scene.add.graphics();
  panel(g, -W / 2, -H / 2, W, H, 18, 0x0c2c21, 0.98, UI.gold, 1);
  c.add(g);
  c.add(scene.add.image(-W / 2 + 40, 0, icon('gift')).setScale(0.34));
  const who = r.name || 'Bir arkadaşın';
  c.add(txt(scene, -W / 2 + 80, -13, `${who} seni davet etti · arkadaş listene eklendi`, 19, '#ffffff', 900).setOrigin(0, 0.5));
  c.add(txt(scene, -W / 2 + 80, 15, `${r.need} online oyun bitir: sen +${r.you} ${KP}, ${who} +${r.them} ${KP}`, 16, UI.goldHex, 900).setOrigin(0, 0.5));
  const z = scene.add.zone(0, 0, W, H).setInteractive({ useHandCursor: true });
  c.add(z);
  const close = () => {
    if (!c.active) return;
    z.disableInteractive();
    scene.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() });
  };
  z.on('pointerup', close);
  scene.time.delayedCall(10_000, close);
  if (!motionReduced()) {
    c.setAlpha(0).setY(cy + 16);
    scene.tweens.add({ targets: c, alpha: 1, y: cy, duration: 260, delay: 300, ease: 'Back.easeOut' });
  }
  return c;
}
