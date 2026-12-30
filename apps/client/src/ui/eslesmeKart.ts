import type Phaser from 'phaser';
import type { EslesmeKisi } from '../eslesme';
import { GAME_H, GAME_W, UI } from '../layout';
import { ciftOkeySeal } from './ciftOkeyRozet';
import { avatar } from './hud';
import { seriIsareti } from './seriIsareti';
import { fitName, header, panel, popIn, txt } from './text';

const W = 960;
const ARA = 230;
const R = 48;

/** Maç Ara oyununun başındaki kart: dört oyuncu tek sırada. Boş ya da dolu her yere dokunuş `kapat`ı çağırır. */
export function eslesmeKart(s: Phaser.Scene, kisiler: readonly EslesmeKisi[], kapat: () => void): Phaser.GameObjects.Container {
  const c = s.add.container(0, 0).setDepth(5200);
  const dim = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  dim.on('pointerdown', kapat);
  c.add(dim);
  const seviyeli = kisiler.every((k) => k.seviye !== null);
  const H = seviyeli ? 290 : 264;
  const cx = GAME_W / 2;
  const top = GAME_H / 2 - H / 2;
  const g = s.add.graphics();
  panel(g, cx - W / 2, top, W, H, 24, UI.panel, 0.99, UI.gold, 1);
  c.add([g, header(s, cx, top, 'EŞLEŞME')]);
  const y = top + 128;
  kisiler.forEach((k, i) => {
    const x = cx + (i - (kisiler.length - 1) / 2) * ARA;
    const ag = s.add.graphics();
    c.add(ag);
    c.add(avatar(s, ag, x, y, R, k.renk, k.resim, k.cerceve));
    if (k.cift) c.add(ciftOkeySeal(s, x - R * 0.78, y + R * 0.78, 14, undefined, k.ciftMor));
    const seri = seriIsareti(s, x + R * 0.74 - 14, y - R * 0.74, 14, k.seri, 'sol'); // galibiyet serisi, resmin sağ üstü
    if (seri) c.add(seri);
    c.add(fitName(txt(s, x, y + R + 34, '', 21, k.ben ? UI.goldHex : '#ffffff', 900).setOrigin(0.5), k.ad, 200, 21));
    if (k.seviye !== null) c.add(txt(s, x, y + R + 61, `Seviye ${k.seviye}`, 16, UI.muted, 800).setOrigin(0.5));
  });
  popIn(s, c);
  return c;
}
