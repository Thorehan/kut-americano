import Phaser from 'phaser';
import { GAME_W, UI } from '../layout';
import { KP } from '../profile';
import { SERIT_ORTA } from '../view/altSerit';
import { DavetSuresi } from '../view/davetSuresi';
import { icon } from './icons';
import { panel, txt } from './text';
import { motionReduced } from './tokens';

export interface DavetBilgi {
  name: string;
  need: number;
  you: number;
  them: number;
}

/**
 * §61 Faz B (n-2): davet bağlantısıyla gelen yeni oyuncuya alt şerit — "X seni davet etti · arkadaş listene
 * eklendi" ve koşul. Alt panelin tam üstünde (586–658). Engellemez: yalnız kendi alanına dokununca kapanır,
 * kendiliğinden ≈10 sn'de söner. Pencere (`pencere`) açıkken çıkmaz ve süresi işlemez; `gorundu`: ilk göründüğü an.
 */
export function showReferralStrip(scene: Phaser.Scene, r: DavetBilgi, pencere: () => boolean, gorundu: () => void) {
  const sure = new DavetSuresi();
  let serit: ReturnType<typeof ciz> | null = null;
  const bak = scene.time.addEvent({
    delay: 100,
    loop: true,
    callback: () => {
      if (serit && !serit.c.active) return bak.remove();
      const hal = sure.adim(100, pencere());
      if (hal === 'gizli') return void serit?.c.setVisible(false);
      if (!serit) {
        serit = ciz(scene, r);
        gorundu();
      }
      serit.c.setVisible(true);
      if (hal === 'bitti') {
        bak.remove();
        serit.close();
      }
    },
  });
}

function ciz(scene: Phaser.Scene, r: DavetBilgi) {
  const W = 808; // ortadaki dört öğeyi tam örter (236–1044): yazıları yarıdan kesmez
  const H = 72;
  const cy = SERIT_ORTA;
  const c = scene.add.container(GAME_W / 2, cy).setDepth(1300);
  const g = scene.add.graphics();
  panel(g, -W / 2, -H / 2, W, H, 18, 0x0c2c21, 0.98, UI.gold, 1);
  c.add(g);
  const who = r.name || 'Bir arkadaşın';
  const ust = txt(scene, 0, -13, `${who} seni davet etti · arkadaş listene eklendi`, 19, '#ffffff', 900).setOrigin(0, 0.5);
  const alt = txt(scene, 0, 15, `${r.need} online oyun bitir: sen +${r.you} ${KP}, ${who} +${r.them} ${KP}`, 16, UI.goldHex, 900).setOrigin(0, 0.5);
  // simge (34) + ara (22) + yazı birlikte ortada
  const sol = -(56 + Math.max(ust.width, alt.width)) / 2;
  c.add([scene.add.image(sol + 17, 0, icon('gift')).setScale(0.34), ust.setX(sol + 56), alt.setX(sol + 56)]);
  const z = scene.add.zone(0, 0, W, H).setInteractive({ useHandCursor: true });
  c.add(z);
  const close = () => {
    if (!c.active) return;
    z.disableInteractive();
    scene.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() });
  };
  z.on('pointerup', close);
  if (!motionReduced()) {
    c.setAlpha(0).setY(cy + 16);
    scene.tweens.add({ targets: c, alpha: 1, y: cy, duration: 260, delay: 300, ease: 'Back.easeOut' });
  }
  return { c, close };
}
