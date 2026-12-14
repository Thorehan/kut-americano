import Phaser from 'phaser';
import { UI } from '../layout';
import { capCenterY, txt } from './text';

/**
 * Takım kimliği (İstişare §26 E2): her takımın sabit rengi ve harf rozeti. Masadaki oyuncu kartı,
 * oyuncu penceresi, el sonu, puan tablosu ve oyun sonu aynı tanımı kullanır.
 */
export const TEAMS = [
  { name: 'Takım A', letter: 'A', color: UI.teamA, hex: '#7fb8ff' },
  { name: 'Takım B', letter: 'B', color: UI.teamB, hex: '#ffb184' },
] as const;

/**
 * Takım rozeti: koyu kenarlı renkli yuvarlak + harf. (x, y) merkez. K26: harfin büyük harf bandı yuvarlağın
 * ortasında; küçük rozette (koltuk kartı, r 9) harf `size` ile büyütülüp kontur inceltilir (A seçeneği).
 */
export function teamBadge(scene: Phaser.Scene, x: number, y: number, team: number, r = 12, size = Math.round(r * 1.15), stroke = 3): Phaser.GameObjects.Container {
  const t = TEAMS[team];
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1);
  g.fillCircle(0, 0, r + 2);
  g.fillStyle(t.color, 1);
  g.fillCircle(0, 0, r);
  g.fillStyle(0xffffff, 0.22);
  g.fillCircle(0, -r * 0.3, r * 0.6);
  const letter = capCenterY(txt(scene, 0, 0, t.letter, size, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', stroke), 0);
  return scene.add.container(x, y, [g, letter]);
}
