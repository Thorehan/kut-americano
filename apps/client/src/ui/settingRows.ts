import type Phaser from 'phaser';
import { UI } from '../layout';
import { Button } from './Button';
import { listHeights } from './settingsPlan';
import { fitText, pressable, txt } from './text';

export interface RowSpec {
  title: string;
  sub?: string;
  danger?: boolean;
  /** Dokunulmayan satırda: soluk ad, sarı neden. */
  titleColor?: string;
  subColor?: string;
  /** status: değer adın hemen yanında yazar · button: satırın sağında. */
  right?: { kind: 'status'; text: string; color: string } | { kind: 'button'; text: string; run: () => void; color?: number };
  /** Satıra dokununca (sağda ok işareti çıkar). */
  run?: () => void;
}

const PAD = 24;
const BTN_H = 62;

/** Tek zeminde çizgilerle ayrılan satırlar (Ayarlar'ın alt sayfaları, Hesabım); dönen değer listenin boyu. `pay`: ilk satırın dokunma alanı yukarı, son satırınki aşağı bu kadar taşar. */
export function settingList(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, rows: RowSpec[], maxH = Infinity, pay = 0): number {
  const g = scene.add.graphics();
  c.add(g);
  const parts = rows.map((r) => {
    const btn = r.right?.kind === 'button' ? r.right : null;
    const bw = btn ? (btn.text.length < 5 ? 132 : 164) : 0;
    const room = w - 2 * PAD - (btn ? bw + 20 : r.run ? 36 : 0);
    const title = txt(scene, x + PAD, 0, r.title, 30, r.titleColor ?? (r.danger ? UI.redHex : '#ffffff'), 900);
    const val = r.right?.kind === 'status' ? fitText(txt(scene, x + PAD + title.width + 18, 0, '', 24, r.right.color, 900).setOrigin(0, 0.5), r.right.text, room - title.width - 18, 24, 14, false) : null;
    const sub = r.sub ? txt(scene, x + PAD, 0, r.sub, 22, r.subColor ?? UI.muted, 700, { wordWrap: { width: room, useAdvancedWrap: true }, lineSpacing: 1 }) : null;
    if (sub) balance(sub, room);
    return { r, btn, bw, title, val, sub, content: title.height + (sub ? sub.height + 1 : 0) };
  });
  const hs = listHeights(parts.map((p) => p.content), maxH);
  const total = hs.reduce((a, b) => a + b, 0);
  g.fillStyle(0x0a2023, 1).fillRoundedRect(x, y, w, total, 18);
  let ry = y;
  parts.forEach(({ r, btn, bw, title, val, sub, content }, i) => {
    const h = hs[i];
    const my = ry + h / 2;
    if (i) g.fillStyle(0x2a6a70, 0.7).fillRect(x + PAD, ry - 1, w - 2 * PAD, 2);
    if (r.run) {
      const ust = i ? 0 : pay;
      const alt = i === parts.length - 1 ? pay : 0;
      const z = scene.add.zone(x + w / 2, my, w, h).setInteractive({ useHandCursor: true });
      // yalnız dokunma alanı büyür: basınca koyulaşan yer satırın kendisi kalır
      (z.input!.hitArea as Phaser.Geom.Rectangle).setTo(0, -ust, w, h + ust + alt);
      c.add(z);
      pressable(z, r.run, 18);
      const ax = x + w - PAD;
      g.lineStyle(5, 0xa9d2cb, 1).beginPath().moveTo(ax - 12, my - 12).lineTo(ax, my).lineTo(ax - 12, my + 12).strokePath();
    }
    title.setY(my - content / 2);
    val?.setY(title.y + title.height / 2 + 1);
    sub?.setY(title.y + title.height + 1);
    c.add([title, ...(val ? [val] : []), ...(sub ? [sub] : [])]);
    if (btn) c.add(new Button(scene, x + w - PAD - bw / 2, my, bw, BTN_H, btn.text, btn.run, btn.color ?? UI.slate, 24).setHitSize(bw + 16, Math.min(h, 100)));
    ry += h;
  });
  return total;
}

/** Çok satırlı açıklamada satırlar dengelenir: son satırda tek sözcük kalmaz. */
function balance(t: Phaser.GameObjects.Text, room: number) {
  const n = t.getWrappedText().length;
  // boşluksuz uzun yazı (e-posta) harften bölünür: satırlar dolu kalsın
  if (n < 2 || t.text.split(/\s/).some((s) => s.length > 34)) return;
  let w = room;
  while (w > room / 2 && t.setWordWrapWidth(w - 8, true).getWrappedText().length === n) w -= 8;
  t.setWordWrapWidth(w, true);
}
