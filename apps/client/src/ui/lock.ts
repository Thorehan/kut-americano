import Phaser from 'phaser';

/** Küçük kilit simgesi (kanca + gövde); `s` gövde genişliği. §73 "İSTEK YOK" hapında. */
export function drawLock(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, color = 0xffffff, alpha = 1) {
  const bh = s * 0.78;
  const by = y - bh * 0.12;
  g.lineStyle(Math.max(1.6, s * 0.2), color, alpha);
  g.beginPath();
  g.arc(x, by, s * 0.3, Math.PI, 0, false);
  g.strokePath();
  g.lineBetween(x - s * 0.3, by, x - s * 0.3, by + 1);
  g.lineBetween(x + s * 0.3, by, x + s * 0.3, by + 1);
  g.fillStyle(color, alpha);
  g.fillRoundedRect(x - s / 2, by, s, bh, Math.max(1.5, s * 0.16));
}
