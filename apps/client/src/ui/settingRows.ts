import type Phaser from 'phaser';
import { UI } from '../layout';
import { Button } from './Button';
import { IconName, icon } from './icons';
import { fitText, pressable, txt } from './text';

/** Ayarlar satırının sağı. Aç/kapa ve "git" satırlarında satırın tamamı dokunma alanıdır. */
export type RowRight =
  | { kind: 'toggle'; on: () => boolean; flip: () => void }
  | { kind: 'choice'; labels: [string, string]; index: () => number; pick: (i: number) => void }
  | { kind: 'status'; text: string; color: string }
  | { kind: 'button'; text: string; run: () => void; color?: number; icon?: IconName };

export interface RowSpec {
  title: string;
  sub: string;
  danger?: boolean;
  /** Başlığın yanında küçük sarı etiket ("DENEME"). */
  tag?: string;
  right?: RowRight;
  /** Satıra dokununca (sağda ok işareti çıkar). */
  run?: () => void;
  /** Sağdaki parçanın solunda ek düğme. */
  extra?: { text: string; run: () => void };
}

const BTN_H = 58;

/** Bir ayar satırı çizer; dönen işlev aç/kapa ve seçim durumunu yeniden çizer. */
export function settingRow(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r: RowSpec): () => void {
  const my = y + h / 2;
  const bg = scene.add.graphics();
  bg.fillStyle(0x0a2023, 1).fillRoundedRect(x, y, w, h, 16);
  c.add(bg);
  let repaint = () => {};
  const flip = r.right?.kind === 'toggle' ? r.right : null;
  const tap = r.run ?? (flip ? () => (flip.flip(), repaint()) : null);
  // dokunma alanı düğmelerin altında kalır (satırdaki ek düğme kendi işini görür)
  if (tap) {
    const z = scene.add.zone(x + w / 2, my, w, h).setInteractive({ useHandCursor: true });
    c.add(z);
    pressable(z, tap, 16);
  }

  let right = x + w - 22;
  if (r.run) {
    const a = scene.add.graphics();
    a.lineStyle(5, 0xa9d2cb, 1).beginPath().moveTo(right - 14, my - 12).lineTo(right - 2, my).lineTo(right - 14, my + 12).strokePath();
    c.add(a);
    right -= 34;
  }
  const v = r.right;
  if (v?.kind === 'toggle') {
    const kw = 92;
    const kh = 48;
    const kx = right - kw;
    const g = scene.add.graphics();
    const t = txt(scene, kx - 16, my, '', 22, UI.muted, 900).setOrigin(1, 0.5);
    c.add([g, t]);
    repaint = () => {
      const on = v.on();
      g.clear();
      g.fillStyle(0x06191b, 1).fillRoundedRect(kx - 3, my - kh / 2 - 3, kw + 6, kh + 6, 27);
      g.fillStyle(on ? 0x3cbf72 : 0x4a6a6c, 1).fillRoundedRect(kx, my - kh / 2, kw, kh, 24);
      g.fillStyle(0xfff4dc, 1).fillCircle(on ? kx + kw - 24 : kx + 24, my, 19);
      t.setText(on ? 'Açık' : 'Kapalı').setColor(on ? UI.greenHex : UI.muted);
    };
    repaint();
    right = kx - 16 - 84;
  } else if (v?.kind === 'choice') {
    const bw = 114;
    const btns = v.labels.map((t, i) => new Button(scene, right - bw / 2 - (1 - i) * (bw + 8), my, bw, BTN_H, t, () => (v.pick(i), repaint()), UI.slate, 22).setHitSize(bw + 6, h));
    c.add(btns);
    repaint = () => btns.forEach((b, i) => b.setSelected(i === v.index(), UI.slate));
    repaint();
    right -= 2 * bw + 8;
  } else if (v?.kind === 'status') {
    const t = fitText(txt(scene, right, my, '', 23, v.color, 900).setOrigin(1, 0.5), v.text, 460, 23, 15, false);
    c.add(t);
    right -= t.width;
  } else if (v?.kind === 'button') {
    const bw = v.icon ? 214 : 170;
    const b = new Button(scene, right - bw / 2, my, bw, BTN_H, v.text, v.run, v.color ?? UI.slate, 21).setHitSize(bw + 10, h);
    if (v.icon) b.setIcon(icon(v.icon), 24);
    c.add(b);
    right -= bw;
  }
  if (r.extra) {
    const bw = 190;
    c.add(new Button(scene, right - 20 - bw / 2, my, bw, BTN_H, r.extra.text, r.extra.run, UI.slate, 20).setHitSize(bw + 10, h));
    right -= bw + 20;
  }

  const room = right - 24 - (x + 26);
  const title = txt(scene, x + 26, my - 17, r.title, 26, r.danger ? UI.redHex : '#ffffff', 900).setOrigin(0, 0.5);
  const sub = fitText(txt(scene, x + 26, my + 18, '', 20, UI.muted, 700).setOrigin(0, 0.5), r.sub, room, 20, 15, false);
  if (sub.width > room) sub.setWordWrapWidth(room, true); // çok uzun e-posta: kısaltılmaz, alt satıra iner
  c.add([title, sub]);
  if (r.tag) {
    const t = txt(scene, x + 26 + title.width + 24, my - 16, r.tag, 15, '#2b2118', 900).setOrigin(0, 0.5);
    const b = scene.add.graphics();
    b.fillStyle(UI.gold, 1).fillRoundedRect(t.x - 10, my - 29, t.width + 20, 26, 13);
    c.add([b, t]);
  }
  return repaint;
}
