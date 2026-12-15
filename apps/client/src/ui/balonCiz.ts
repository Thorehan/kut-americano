import Phaser from 'phaser';
import type { Balon } from '../balon';
import { txt } from './text';

/**
 * "Yeni" balonu (N8): SAYI = alınacak ya da yanıt bekleyen, nokta = yalnız yeni. 0 ise hiçbir şey çizmez.
 * (x, y) düğmenin sağ üst köşesidir. Ana menüdeki Görevler sayısıyla aynı ölçü ve renk.
 */
export function balonCiz(s: Phaser.Scene, x: number, y: number, n: Balon): Phaser.GameObjects.Container | null {
  if (!n) return null;
  const r = n === 'nokta' ? 8 : 13;
  const g = s.add.graphics();
  g.fillStyle(0x06191b, 1).fillCircle(0, 0, r);
  g.fillStyle(0xe8483c, 1).fillCircle(0, 0, r - 2);
  const c = s.add.container(x, y, [g]).setDepth(6);
  if (n !== 'nokta') c.add(txt(s, 0, 0.5, n > 99 ? '99+' : String(n), n > 99 ? 9 : 12, '#fff', 900).setOrigin(0.5));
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
