import Phaser from 'phaser';
import { UI } from '../layout';
import { SERIT } from './masaBildirim';
import { txt } from './text';

/**
 * "Görev tamamlandı" kartının yeri: sonuç penceresinin solundaki boş sütunda, kural kartının altında. Pencere en geniş
 * hâlinde 190'da başlar. Ekranın altı iPhone'un kaydırma çubuğuna komşu olduğu için orası kullanılmaz.
 */
export const GOREV_KARTI = { x: 8, y: 64, w: 176 };

const PAD = 12;
/** Tür simgesi kartın üst kenarının ortasında durur. */
const SIMGE_R = 13;

/** Kartı çizer; dokunuş almaz, yalnız belirir ve söner. */
export function gorevKarti(scene: Phaser.Scene, gorev: string): Phaser.GameObjects.Container {
  const { x, y, w } = GOREV_KARTI;
  const cx = x + w / 2;
  const enCok = w - PAD * 2;
  const g = scene.add.graphics();
  const ic = txt(scene, cx, y - 1, '✓', 14, '#ffffff', 900).setOrigin(0.5);
  const baslik = txt(scene, cx, y + 25, 'Görev tamamlandı', 16, '#ffffff', 900).setOrigin(0.5);
  const ad = txt(scene, cx, y + 39, gorev, 17, UI.goldHex, 900, { wordWrap: { width: enCok, useAdvancedWrap: true } })
    .setOrigin(0.5, 0)
    .setAlign('center');
  // uzun ad önce küçülür; yine sığmazsa iki satıra bölünür
  const tekSatir = baslik.height * 1.5;
  for (let f = 16; f >= 14 && ad.height > tekSatir; f--) ad.setFontSize(f);
  const odul = txt(scene, cx, ad.y + ad.height + 1, "Ödülünü\nGörevler'den al", 14, UI.muted, 800).setOrigin(0.5, 0).setAlign('center');
  zeminCiz(g, odul.y + odul.height + PAD - 2 - y, SERIT.renk.success);
  return belir(scene, [g, ic, baslik, ad, odul]);
}

/** Aynı yerde tek bir bilgi metni (günlük sınır: sinirNotu.ts). */
export function bilgiKarti(scene: Phaser.Scene, metin: string): Phaser.GameObjects.Container {
  const { x, y, w } = GOREV_KARTI;
  const cx = x + w / 2;
  const g = scene.add.graphics();
  const ic = txt(scene, cx, y - 1, 'i', 16, '#ffffff', 900).setOrigin(0.5);
  const t = txt(scene, cx, y + 17, metin, 15, '#ffffff', 800, { wordWrap: { width: w - 16, useAdvancedWrap: true } })
    .setOrigin(0.5, 0)
    .setAlign('center');
  zeminCiz(g, t.y + t.height + PAD - 2 - y, SERIT.renk.info);
  return belir(scene, [g, ic, t]);
}

function zeminCiz(g: Phaser.GameObjects.Graphics, h: number, renk: number) {
  const { x, y, w } = GOREV_KARTI;
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y + 3, w, h, 16);
  g.fillStyle(SERIT.zemin, 0.97).fillRoundedRect(x, y, w, h, 16);
  g.lineStyle(SERIT.cerceveKalin, SERIT.cerceve, 1).strokeRoundedRect(x, y, w, h, 16);
  g.fillStyle(renk, 1).fillCircle(x + w / 2, y, SIMGE_R);
}

function belir(scene: Phaser.Scene, parcalar: Phaser.GameObjects.GameObject[]): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0, parcalar).setDepth(4100).setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 150 });
  return c;
}

export function gorevKartiSondur(scene: Phaser.Scene, c: Phaser.GameObjects.Container) {
  scene.tweens.killTweensOf(c);
  scene.tweens.add({ targets: c, alpha: 0, duration: 180, onComplete: () => c.destroy() });
}
