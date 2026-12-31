import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { connection } from '../net/connection';
import { Button } from './Button';
import { icon } from './icons';
import { header, panel, popIn, popOut, txt } from './text';

export interface Dugme {
  yazi: string;
  bas: () => void;
}

/** Süren oyunun küçük pencereleri: başlık, büyük yeşil düğme, altında sönük düğme. */
export function oyunPenceresi(scene: Phaser.Scene, depth: number, baslik: string, h: number, ust: Dugme, alt: Dugme) {
  const c = scene.add.container(0, 0).setDepth(depth);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const w = 560;
  const x0 = GAME_W / 2 - w / 2;
  const y0 = GAME_H / 2 - h / 2;
  const g = scene.add.graphics();
  panel(g, x0, y0, w, h, 22, UI.panel, 0.98, UI.gold, 1);
  c.add([g, header(scene, GAME_W / 2, y0, baslik)]);
  c.add(new Button(scene, GAME_W / 2, y0 + h - 132, 320, 68, ust.yazi, ust.bas, UI.green, 26).setIcon(icon('play'), 30));
  c.add(new Button(scene, GAME_W / 2, y0 + h - 54, 320, 52, alt.yazi, alt.bas, UI.slate, 18).setHitSize(320, 72, 8));
  return { c, x0, y0, w };
}

/** Koltuğu başka sekme aldı: bu sekme yeniden bağlanmaz, oyuncu seçer. */
function baskaSekmePenceresi(scene: Phaser.Scene, depth: number, o: { al: () => void; menu: () => void }): Phaser.GameObjects.Container {
  const { c, y0 } = oyunPenceresi(
    scene,
    depth,
    'BAŞKA SEKMEDE AÇILDI',
    320,
    {
      yazi: 'Buraya Al',
      bas: () => {
        popOut(scene, c);
        o.al();
      },
    },
    { yazi: 'Ana Menü', bas: o.menu },
  );
  c.setName('baska-sekme');
  c.add(txt(scene, GAME_W / 2, y0 + 96, 'Oyunun öbür sekmede sürüyor', 26, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 5));
  popIn(scene, c);
  return c;
}

/**
 * Bu ekrandayken koltuk başka sekmeye geçerse pencereyi açar (masa ve oda). "Ana Menü" oyundan çıkmak değildir:
 * oyun öbür sekmede sürer, ceza yazılmaz, odaya "çıktı" denmez.
 */
export function sekmeIzle(scene: Phaser.Scene, depth: number): { acik: () => boolean } {
  let c: Phaser.GameObjects.Container | null = null;
  const menu = () => {
    connection.clearSession();
    connection.close();
    scene.scene.start('menu');
  };
  const ac = () => {
    if (c?.active && !c.getData('closing')) return;
    c = baskaSekmePenceresi(scene, depth, { al: () => void (connection.geriAl() || menu()), menu });
  };
  const off = connection.onTasindi(ac);
  scene.events.once('shutdown', () => {
    off();
    c = null;
  });
  if (connection.tasindi) ac(); // ekran değişirken geçti
  return { acik: () => !!c?.active && !c.getData('closing') };
}
