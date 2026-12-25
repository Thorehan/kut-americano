import type Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { sfx } from '../sfx';
import { acKapaSerit } from './acKapa';
import { Button } from './Button';
import { icon } from './icons';
import { type OyunMenuSatirlari, oyunMenuRows } from './oyunMenuPlan';
import { settingList } from './settingRows';
import { header, panel } from './text';

export interface OyunMenu extends OyunMenuSatirlari {
  ses: () => void;
  kapat: () => void;
}

export const OYUN_MENU_W = 640;
const PAD = 24;
const UST = 52;
const SERIT_H = 88;
const DON_H = 88;
const ARA = 12;
/** Dokunma alanı: 360 px yüksek ekranda 48 px. Aralıklara taşar, görünüşü değiştirmez. */
export const DOKUN = 96;

/**
 * Oyun içi MENÜ: Ayarlar penceresiyle aynı görünüm (ui/settings.ts): ses şeridi, "Oyuna Dön", altında satırlar.
 * Karartmayı ve kapanmayı çağıran yönetir: `ac` pencerenin boyuyla ve dikey ortasıyla bir kez çağrılır, dönen kaba çizilir.
 */
export function oyunMenusu(scene: Phaser.Scene, k: OyunMenu, ac: (h: number, cy: number) => Phaser.GameObjects.Container) {
  const w = OYUN_MENU_W - 2 * PAD;
  const x = GAME_W / 2 - OYUN_MENU_W / 2;
  const icerik = scene.add.container(x + PAD, 0);
  acKapaSerit(scene, icerik, { x: 0, y: 0, w, h: SERIT_H, name: 'Ses', ic: () => (sfx.muted ? 'mute' : 'sound'), on: () => !sfx.muted, flip: k.ses, ust: (DOKUN - SERIT_H) / 2, alt: (DOKUN - SERIT_H) / 2 });
  const dy = SERIT_H + ARA;
  icerik.add(new Button(scene, w / 2, dy + DON_H / 2, w, DON_H, 'Oyuna Dön', k.kapat, UI.green, 28).setIcon(icon('play'), 30).setHitSize(w, DOKUN));
  const ly = dy + DON_H + ARA;
  const h = UST + ly + settingList(scene, icerik, 0, ly, w, oyunMenuRows(k), Infinity, DOKUN - SERIT_H) + PAD;
  const y = Math.round((GAME_H - h) / 2) + 10;
  icerik.setY(y + UST);
  const c = ac(h, y + h / 2);
  const g = scene.add.graphics();
  panel(g, x, y, OYUN_MENU_W, h, 22, UI.panel, 0.99, UI.stroke, 1);
  c.add([g, icerik, header(scene, GAME_W / 2, y, 'MENÜ').setScale(1.2)]);
  c.add(new Button(scene, x + OYUN_MENU_W - 10, y + 10, 56, 56, '', k.kapat, UI.red).setIcon(icon('close'), 26).setHitSize(DOKUN, DOKUN, -10)); // altındaki Ses şeridine binmesin diye yukarıda
}
