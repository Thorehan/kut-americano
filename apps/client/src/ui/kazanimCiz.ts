import type Phaser from 'phaser';
import type { Sayac } from '../kazanim';
import { UI } from '../layout';
import { fitText, txt } from './text';
import { DUR, EASE } from './tokens';

/** Sayaçların ölçüsü; adımlar arası süre ve çubuğun dolma süresi (ms). */
export const KAZANIM = { w: 276, h: 36, ara: 10, adim: 250, dolum: 400 } as const;

/**
 * Oyun sonunda ödül kutusunun üstündeki ince sayaçlar, ortalı tek sıra. `bekle` null: hepsi hemen görünür; değilse o
 * kadar ms sonra sırayla belirir ve çubukları dolar. `isler`: pencere kapanınca durdurulacak hareketler. Dönen:
 * sayımı bitirir (dokununca).
 */
export function kazanimCiz(s: Phaser.Scene, c: Phaser.GameObjects.Container, l: readonly Sayac[], cx: number, y: number, bekle: number | null, isler: Phaser.Tweens.Tween[]): () => void {
  const { w: W, h: H, ara, adim, dolum } = KAZANIM;
  const x0 = cx - (l.length * W + (l.length - 1) * ara) / 2;
  const bitir = l.map((k, i) => {
    const x = x0 + i * (W + ara);
    const bw = W - 28;
    const by = y + 24;
    const yesil = k.tur === 'gorev';
    const kap = s.add.container(0, 0);
    c.add(kap);
    const g = s.add.graphics();
    g.fillStyle(0x06191b, 0.85).fillRoundedRect(x, y, W, H, 14);
    g.fillStyle(0x24484d, 1).fillRoundedRect(x + 14, by, bw, 6, 3);
    const cubuk = s.add.graphics();
    const ciz = (v: number) => {
      cubuk.clear();
      if (v > 0) cubuk.fillStyle(yesil ? 0x7ee2a0 : UI.gold, 1).fillRoundedRect(x + 14, by, Math.max(6, bw * v), 6, 3);
      // oyundan önceki bölüm koyu: bu oyunda kazanılan parlak kalır
      if (k.once > 0 && k.once < k.sonra) cubuk.fillStyle(0x06191b, 0.35).fillRoundedRect(x + 14, by, Math.max(6, bw * k.once), 6, 3);
    };
    const sag = txt(s, x + W - 14, y + 12, k.sag, 15, yesil ? UI.greenHex : UI.goldHex, 900).setOrigin(1, 0.5);
    kap.add([g, cubuk, fitText(txt(s, x + 14, y + 12, '', 15, '#ffffff', 900).setOrigin(0, 0.5), k.sol, W - 40 - sag.width, 15, 13), sag]);
    if (bekle === null) {
      ciz(k.sonra);
      return () => {};
    }
    ciz(k.once);
    kap.setAlpha(0);
    const delay = bekle + i * adim;
    const tw = [
      s.tweens.add({ targets: kap, alpha: 1, delay, duration: DUR.base, ease: EASE.out }),
      s.tweens.addCounter({ from: k.once, to: k.sonra, delay: delay + DUR.fast, duration: dolum, ease: EASE.out, onUpdate: (t) => cubuk.active && ciz(t.getValue() ?? k.sonra), onComplete: () => cubuk.active && ciz(k.sonra) }),
    ];
    isler.push(...tw);
    return () => {
      tw.forEach((t) => t.remove());
      if (!cubuk.active) return;
      kap.setAlpha(1);
      ciz(k.sonra);
    };
  });
  return () => bitir.forEach((f) => f());
}
