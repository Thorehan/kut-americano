import type Phaser from 'phaser';
import { UI } from '../layout';
import { type IconName, icon } from './icons';
import { onTap, pressable, txt } from './text';

export interface AcKapaSerit {
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
  /** Adın yanında soluk açıklama. */
  note?: string;
  ic: () => IconName;
  on: () => boolean;
  flip: () => void;
  /** Dokunma alanının altta ve üstte uzadığı pay. */
  alt?: number;
  ust?: number;
}

/** Boydan boya aç/kapa şeridi (Ayarlar ve oyun içi menü): açıkken yeşil, kapalıyken koyu; dokununca hemen döner. */
export function acKapaSerit(scene: Phaser.Scene, c: Phaser.GameObjects.Container, o: AcKapaSerit) {
  const { x, y, w, h } = o;
  const my = y + h / 2 - 3; // görünen yüzün ortası (altta koyu dudak var)
  const b = scene.add.graphics();
  const img = scene.add.image(x + 42, my, icon(o.ic())).setDisplaySize(28, 28);
  const ad = txt(scene, x + 80, my, o.name, 25, '#ffffff', 900).setOrigin(0, 0.5);
  const not = o.note ? txt(scene, ad.x + ad.width + 14, my + 1, o.note, 21, UI.muted, 800).setOrigin(0, 0.5) : null;
  const d = txt(scene, x + w - 24, my, '', 23, UI.muted, 900).setOrigin(1, 0.5);
  const z = scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
  c.add([b, img, ad, ...(not ? [not] : []), d, z]);
  const ciz = () => {
    const on = o.on();
    b.clear();
    b.fillStyle(0x06191b, 1).fillRoundedRect(x, y, w, h, 20);
    b.fillStyle(on ? 0x1d7a50 : 0x173034, 1).fillRoundedRect(x + 3, y + 3, w - 6, h - 9, 18);
    b.lineStyle(3, on ? 0x5fe08a : 0x3a5c60, 1).strokeRoundedRect(x + 4.5, y + 4.5, w - 9, h - 12, 16.5);
    b.fillStyle(on ? 0x0f4a30 : 0x0a2023, 1).fillCircle(x + 42, my, 22);
    img.setTexture(icon(o.ic())).setDisplaySize(28, 28).setAlpha(on ? 1 : 0.65);
    not?.setColor(on ? '#d2ffe2' : UI.muted);
    d.setText(on ? 'Açık' : 'Kapalı').setColor(on ? '#d2ffe2' : UI.muted);
  };
  const cevir = () => {
    o.flip();
    ciz();
  };
  pressable(z, cevir, 20);
  for (const [pay, py] of [[o.alt ?? 0, y + h + (o.alt ?? 0) / 2], [o.ust ?? 0, y - (o.ust ?? 0) / 2]]) {
    if (!pay) continue;
    const ek = scene.add.zone(x + w / 2, py, w, pay).setInteractive({ useHandCursor: true });
    c.add(ek);
    onTap(ek, cevir);
  }
  ciz();
}
