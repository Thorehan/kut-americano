import type Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { Button } from './Button';
import { type IconName, icon } from './icons';
import { parcaPencere } from './parcaGeri';
import { type Weight, header, panel, popIn, popOut, pressable, txt } from './text';

/** Mesaj formu ile gelen kutusunun ortak pencere ve kutu çizimleri. */

type Kap = Phaser.GameObjects.Container;

/** Yapımcı ekranlarının rengi (test araçlarıyla aynı). */
export const MOR = 0x8a55ec;

export interface Pencere {
  /** İçeriği baştan çizer; pencere verilen boya gelir. (x, y): pencerenin sol üst köşesi. */
  ciz: (w: number, h: number, ad: string, draw: (c: Kap, x: number, y: number) => void) => void;
  close: () => void;
  alive: () => boolean;
}

export function pencere(s: Phaser.Scene, depth: number, renk: number = UI.gold, onClose?: () => void): Pencere {
  const root = s.add.container(0, 0).setDepth(depth);
  root.add(s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const hold = s.add.container(0, 0);
  root.add(hold);
  let body: Kap | null = null;
  const alive = () => root.active && !root.getData('closing');
  const close = () => {
    birak();
    popOut(s, root, onClose);
  };
  const birak = parcaPencere(s, close);
  root.once('destroy', birak);
  return {
    alive,
    close,
    ciz: (w, h, ad, draw) => {
      if (!alive()) return;
      const first = !body;
      body?.destroy();
      body = s.add.container(0, 0);
      const x = (GAME_W - w) / 2;
      const y = Math.round((GAME_H - h) / 2) + 10;
      const g = s.add.graphics();
      panel(g, x, y, w, h, 22, UI.panel, 0.99, renk === UI.gold ? UI.stroke : renk, 1);
      body.add([g, header(s, GAME_W / 2, y, ad, renk).setScale(1.2)]);
      draw(body, x, y);
      body.add(new Button(s, x + w - 10, y + 10, 56, 56, '', close, UI.red).setIcon(icon('close'), 26).setHitSize(88, 88));
      hold.add(body);
      if (first) popIn(s, root);
    },
  };
}

/** Tek satır yazı; (x, y) sol orta (ya da `ox`'e göre). */
export function yaz(s: Phaser.Scene, c: Kap, x: number, y: number, t: string, size: number, color: string = '#ffffff', ox = 0, weight: Weight = 900): Phaser.GameObjects.Text {
  const o = txt(s, x, y, t, size, color, weight).setOrigin(ox, 0.5);
  c.add(o);
  return o;
}

export function dugme(s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, t: string, fn: () => void, color: number, size = 25): Button {
  const b = new Button(s, x, y, w, h, t, fn, color, size).setHitSize(w + 8, Math.max(h, 88));
  c.add(b);
  return b;
}

/** Seçilebilen küçük düğme (konu, süzgeç). */
export function cip(s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, t: string, sec: boolean, fn: () => void, ic?: IconName): Button {
  const b = dugme(s, c, x, y, w, h, t, fn, UI.slate, 23);
  if (ic) b.setIcon(icon(ic), 26);
  b.setSelected(sec, UI.slate);
  return b;
}

export const kutu = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number, r = 18, edge = 0, kw = 3) => {
  g.fillStyle(fill, 1).fillRoundedRect(x, y, w, h, r);
  if (edge) g.lineStyle(kw, edge, 1).strokeRoundedRect(x + kw / 2, y + kw / 2, w - kw, h - kw, r - kw / 2);
};

export interface AlanOpts {
  text: string;
  placeholder?: string;
  sayac?: string;
  /** Yazılabilen alan: çerçeveli. Yoksa salt okunur, çerçevesiz. */
  yaz?: boolean;
  run?: () => void;
}

/** Metin kutusu. Sığmayan metin 24'ten 20'ye küçülür; yine sığmazsa sığan satırlar çizilir. */
export function alan(s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, o: AlanOpts) {
  const g = s.add.graphics();
  kutu(g, x, y, w, h, o.yaz ? 0x06191b : 0x0a2023, 18, o.yaz ? (o.text ? UI.gold : UI.stroke) : 0);
  c.add(g);
  if (o.run) {
    const z = s.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    c.add(z);
    pressable(z, o.run, 18);
  }
  const room = h - 32 - (o.sayac ? 28 : 0);
  const t = txt(s, x + 22, y + 16, o.text || (o.placeholder ?? ''), 24, o.text ? (o.yaz ? '#ffffff' : UI.cream) : '#8fb3ac', 800, { wordWrap: { width: w - 44, useAdvancedWrap: true }, lineSpacing: 4 });
  for (let fs = 23; fs >= 20 && t.height > room; fs--) t.setFontSize(fs);
  c.add(t);
  const tasti = t.height > room;
  if (tasti) {
    // alttaki satır (sayaç, "Tamamı için dokun") metnin altında kalır
    const lines = t.getWrappedText(t.text);
    const n = Math.max(1, Math.floor((h - 60 + 4) / (t.height / lines.length)));
    t.setWordWrapWidth(null).setText(lines.slice(0, n).join('\n'));
  }
  if (o.sayac) c.add(txt(s, x + w - 18, y + h - 27, o.sayac, 22, UI.muted, 800).setOrigin(1, 0.5));
  if (tasti && o.run) c.add(txt(s, x + 22, y + h - 27, 'Tamamı için dokun', 22, UI.goldHex, 800).setOrigin(0, 0.5));
}
