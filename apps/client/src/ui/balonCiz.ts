import Phaser from 'phaser';
import type { Balon } from '../balon';
import { CILA, cilaVar } from './cila';
import { txt } from './text';

/**
 * "Yeni" balonu (N8): SAYI = alınacak ya da yanıt bekleyen, nokta = yalnız yeni. 0 ise hiçbir şey çizmez.
 * (x, y) düğmenin sağ üst köşesidir. Ana menüdeki Görevler sayısıyla aynı ölçü ve renk.
 */
export function balonCiz(s: Phaser.Scene, x: number, y: number, n: Balon): Phaser.GameObjects.Container | null {
  if (!n) return null;
  const r = n === 'nokta' ? CILA.nokta.r : CILA.nokta.sayi;
  const w = n !== 'nokta' && n > 99 ? 36 : 2 * r; // "99+" yuvarlağa sığmaz: yanlara uzayan hap
  const g = s.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(-w / 2, -r, w, 2 * r, r);
  g.fillStyle(CILA.nokta.renk, 1).fillRoundedRect(-w / 2 + 2, 2 - r, w - 4, 2 * r - 4, r - 2);
  // cila: üstte küçük ışık (nokta "boncuk" gibi durur); boy aynı
  if (cilaVar(s)) g.fillStyle(0xffffff, 0.22).fillRoundedRect(-w / 2 + 4, 3.5 - r, w - 8, r * 0.62, r * 0.31);
  const c = s.add.container(x, y, [g]).setDepth(6);
  if (n !== 'nokta') c.add(txt(s, 0, 0.5, n > 99 ? '99+' : String(n), 13, '#fff', 900).setOrigin(0.5));
  return c;
}

/** Posta zarfı (ikon setinde yok): w genişlik, (x, y) orta nokta. */
export function zarfCiz(s: Phaser.Scene, x: number, y: number, w: number): Phaser.GameObjects.Graphics {
  const h = w * 0.7;
  const l = -w / 2;
  const t = -h / 2;
  const g = s.add.graphics({ x, y });
  g.fillStyle(0x06191b, 0.35).fillRoundedRect(l, t + 2.5, w, h, w * 0.13);
  g.fillStyle(0xffffff, 1).fillRoundedRect(l, t, w, h, w * 0.13);
  g.lineStyle(Math.max(2, w * 0.085), 0x256a70, 1);
  g.beginPath();
  g.moveTo(l + w * 0.1, t + h * 0.17);
  g.lineTo(0, t + h * 0.62);
  g.lineTo(-l - w * 0.1, t + h * 0.17);
  g.strokePath();
  return g;
}
