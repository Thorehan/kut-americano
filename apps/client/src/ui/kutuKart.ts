import type Phaser from 'phaser';
import { kartHal, kaynaklar } from '../kutuHal';
import { UI } from '../layout';
import { balonCiz } from './balonCiz';
import { cilaIcGolge, cilaTel, cilaVar } from './cila';
import { icon } from './icons';
import { kapaliKutu } from './parcaCiz';
import { fitText, pressable, txt } from './text';

const W = 192;
const H = 140;

/** Ana menüdeki parça kutusu kartı (Küt Pass kartının karşısı); (x, y) orta nokta. Mekanik kapalıysa null. */
export function kutuKarti(s: Phaser.Scene, x: number, y: number, ac: () => void): Phaser.GameObjects.Container | null {
  const hal = kartHal();
  if (!hal) return null;
  const c = s.add.container(x, y);
  const l = -W / 2;
  const t = -H / 2;
  const g = s.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(l - 3, t - 1, W + 6, H + 8, 21);
  g.fillStyle(0x5b3516, 1).fillRoundedRect(l, t + 4, W, H, 18);
  g.fillStyle(0x2a1a0d, 1).fillRoundedRect(l, t, W, H, 18);
  g.lineStyle(3, hal.vurgu ? UI.gold : 0xa9743d, 1).strokeRoundedRect(l + 1.5, t + 1.5, W - 3, H - 3, 17);
  if (cilaVar(s)) {
    cilaIcGolge(g, l + 3, t + 3, W - 6, H - 6, 15);
    cilaTel(g, l - 3, t - 1, W + 6, H + 8, 21);
  }
  if (hal.vurgu) g.fillStyle(UI.gold, 1).fillRoundedRect(l + 14, t + H - 32, W - 28, 24, 12);
  const yaz = (dy: number, yazi: string, boy: number, renk: string) => fitText(txt(s, 0, t + dy, '', boy, renk, 900).setOrigin(0.5), yazi, W - 36, boy, 13, false);
  c.add([g, yaz(21, 'PARÇA KUTUSU', 17, UI.goldHex), kapaliKutu(s, 0, t + 71, 126), yaz(H - 20, hal.yazi, 15, hal.vurgu ? '#3a2200' : UI.cream)]);
  const z = s.add.zone(0, 0, W, H).setInteractive({ useHandCursor: true });
  c.add(z);
  pressable(z, ac, 18);
  const rozet = balonCiz(s, W / 2 - 4, t + 4, hal.rozet);
  if (rozet) c.add(rozet);
  return c;
}

/** Kutu penceresinin altındaki sıra: kutunun geldiği yerler ve bugünkü durumları. */
export function kaynakSirasi(s: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number) {
  const ara = 12;
  const l = kaynaklar();
  const kw = (w - ara * (l.length - 1)) / l.length;
  const g = s.add.graphics();
  c.add(g);
  l.forEach((k, i) => {
    const kx = x + i * (kw + ara);
    const cy = y + h / 2;
    g.fillStyle(0x06191b, 0.7).fillRoundedRect(kx, y, kw, h, 16);
    c.add(k.ic === 'coin' ? s.add.image(kx + 36, cy, 'coin').setDisplaySize(40, 40) : s.add.image(kx + 36, cy, icon(k.ic)).setDisplaySize(34, 34).setTint(0x8fd3ff));
    c.add(fitText(txt(s, kx + 66, cy - 14, '', 18, '#ffffff', 900).setOrigin(0, 0.5), k.ad, kw - 78, 18, 13, false));
    c.add(fitText(txt(s, kx + 66, cy + 14, '', 16, k.tamam ? UI.greenHex : UI.goldHex, 900).setOrigin(0, 0.5), k.durum, kw - 78, 16, 13, false));
  });
}
