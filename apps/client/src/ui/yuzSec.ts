import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { profile, saveProfile } from '../profile';
import { sfx } from '../sfx';
import { Button } from './Button';
import { avatar } from './hud';
import { icon } from './icons';
import { header, panel, popIn, popOut, txt } from './text';
import { FACES, isOldFace, newFace } from './yuzler';

const ASKED = 'kut-yeni-resim';

/**
 * Pencere gerekli mi: yalnız eski resmi olana, bu cihazda bir kez. Daha önce sorulduysa (ör. hesaptan eski değer
 * geri geldiyse) yeniden sorulmaz, resim sessizce karşılığına geçer.
 */
export function needsFacePick(): boolean {
  const p = profile();
  if (!isOldFace(p.avatar)) return false;
  try {
    if (localStorage.getItem(ASKED) !== '1') return true;
  } catch {
    /* depolama yok: sormadan geçir */
  }
  p.avatar = newFace(p.avatar);
  saveProfile();
  return false;
}

/**
 * K13 YENİ PROFİL RESMİN: 8 karakter, eskisinin karşılığı seçili gelir. Tamam ya da ✕ ile kapanır; seçmeden
 * kapatana seçili olan kalır.
 */
export function showFacePick(scene: Phaser.Scene, onDone?: () => void): Phaser.GameObjects.Container {
  const p = profile();
  let sel = newFace(p.avatar);
  const W = 720;
  const H = 490;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 8;
  const c = scene.add.container(0, 0).setDepth(1300);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'YENİ PROFİL RESMİN'));
  c.add(txt(scene, GAME_W / 2, y0 + 44, 'Profil resimleri yenilendi. Birini seç;', 19, UI.cream, 800).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 70, "istediğin zaman Profil'den değiştirirsin.", 19, UI.cream, 800).setOrigin(0.5, 0));
  // seçim: altın halka resmin altında, onay işareti üstünde
  const marks = scene.add.graphics();
  const badge = scene.add.graphics();
  c.add(marks);
  const tick = scene.add.image(0, 0, icon('check')).setScale(0.3);
  const R = 52;
  const at = (i: number) => ({ x: GAME_W / 2 + ((i % 4) - 1.5) * 156, y: y0 + 168 + Math.floor(i / 4) * 138 });
  let last = { x: 0, y: 0 };
  const paint = () => {
    const { x, y } = at(FACES.indexOf(sel as (typeof FACES)[number]));
    marks.clear();
    marks.fillStyle(UI.gold, 1).fillCircle(x, y, R + 13);
    badge.clear();
    badge.fillStyle(0x06191b, 1).fillCircle(x + 42, y + 42, 18);
    badge.fillStyle(0x21a957, 1).fillCircle(x + 42, y + 42, 15);
    // popIn çocukları kaydırır: işaret mutlak konuma değil, seçimler arası fark kadar taşınır
    tick.x += x + 42 - last.x;
    tick.y += y + 42 - last.y;
    last = { x: x + 42, y: y + 42 };
  };
  const faces = scene.add.graphics();
  c.add(faces);
  FACES.forEach((f, i) => {
    const { x, y } = at(i);
    c.add(avatar(scene, faces, x, y, R, p.color, f));
    const z = scene.add.zone(x, y, 150, 134).setInteractive({ useHandCursor: true });
    z.on('pointerdown', () => {
      if (sel === f) return;
      sel = f;
      sfx.select();
      paint();
    });
    c.add(z);
  });
  c.add([badge, tick]);
  paint();
  let done = false;
  const close = () => {
    if (done) return;
    done = true;
    p.avatar = sel;
    saveProfile();
    try {
      localStorage.setItem(ASKED, '1');
    } catch {
      /* depolama yok */
    }
    popOut(scene, c);
    onDone?.();
  };
  c.add(new Button(scene, GAME_W / 2, y0 + H - 24 - 29, 240, 58, 'Tamam', close, UI.green, 20));
  c.add(new Button(scene, x0 + W - 10, y0 + 10, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  popIn(scene, c);
  return c;
}
