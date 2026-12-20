import Phaser from 'phaser';
import type { OkeyCard } from '../profile';
import { KP } from '../profile';
import { ciftOkeySeal } from './ciftOkeyRozet';
import { header, star8, txt } from './text';
import { UI } from '../layout';

/**
 * Oyun sonu okey ödül kartı (yalnız ödülü kazanana, Sonuçlar'dan önce): tek okeyde tek krem taş (KP | XP), çift okeyde üç
 * taş (KP | büyük altın rozet taşı | XP) ve arkada dönen ışın. Tutarlar adetle katlanmış toplamdır; rozet hep 1 adet.
 * Bu dosya yalnız çizer; pencereyi ve kapanışı TableScene yönetir.
 */
const DARK = 0x06191b;
const fmt = (n: number) => n.toLocaleString('tr-TR');

export const CARD_W = 760;

/** Pencerenin yüksekliği (genişlik CARD_W). */
export const okeyCardHeight = (c: OkeyCard) => (c.rozet ? 500 : 420);

/** Krem (ya da altın) ödül taşı: oyunun taşları gibi, alt dudaklı. */
function stone(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, gold = false) {
  g.fillStyle(0x000000, 0.35);
  g.fillRoundedRect(x - w / 2 - 2, y - h / 2 + 5, w + 4, h + 6, 18);
  g.fillStyle(DARK, 1);
  g.fillRoundedRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 12, 20);
  g.fillStyle(gold ? 0xb36a08 : 0xc9b48a, 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h + 5, 17);
  g.fillStyle(gold ? 0xffcf57 : 0xfff6e4, 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 17);
  g.fillStyle(0xffffff, gold ? 0.35 : 0.7);
  g.fillRoundedRect(x - w / 2 + 8, y - h / 2 + 5, w - 16, 8, 4);
}

/** Mavi XP yıldızı. */
function xpStar(scene: Phaser.Scene, x: number, y: number, r: number): Phaser.GameObjects.GameObject[] {
  const g = scene.add.graphics();
  g.fillStyle(DARK, 1);
  star8(g, x, y, r + 4, 0.78);
  g.fillStyle(0x2f9be0, 1);
  star8(g, x, y, r, 0.78);
  return [g, txt(scene, x, y + 1, 'XP', Math.round(r * 0.64), '#ffffff', 900).setOrigin(0.5)];
}

const coin = (scene: Phaser.Scene, x: number, y: number, size: number) => {
  const img = scene.add.image(x, y, 'coin');
  return img.setScale(size / img.height);
};

/** Kartın içeriği `c`'ye eklenir (pencere merkezi cx, üst kenarı top). Dönen ışın ve parıltı tween'leri döner. */
export function drawOkeyCard(scene: Phaser.Scene, c: Phaser.GameObjects.Container, card: OkeyCard, cx: number, top: number): Phaser.Tweens.Tween[] {
  const H = okeyCardHeight(card);
  const tweens: Phaser.Tweens.Tween[] = [];
  const grand = card.cift > 0;
  const rowY = top + (card.rozet ? 250 : 214);

  // arkada ışık: çift okeyde dönen altın ışın, tek okeyde yumuşak hale
  const glow = scene.add.graphics({ x: cx, y: rowY });
  if (grand) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      glow.fillStyle(UI.gold, i % 2 ? 0.16 : 0.08);
      glow.slice(0, 0, 330, a - 0.11, a + 0.11, false);
      glow.fillPath();
    }
    tweens.push(scene.tweens.add({ targets: glow, angle: 360, duration: 26000, repeat: -1 }));
  }
  // ışık pencerenin içinde kalır (masaya taşmaz)
  const m = scene.make.graphics({}, false);
  m.fillStyle(0xffffff, 1).fillRoundedRect(cx - CARD_W / 2 + 3, top + 3, CARD_W - 6, H - 6, 20);
  glow.setMask(m.createGeometryMask());
  glow.once('destroy', () => m.destroy());
  for (let k = 7; k > 0; k--) {
    glow.fillStyle(0xffe28a, 0.045);
    glow.fillCircle(0, 0, ((grand ? 230 : 190) * k) / 7);
  }
  c.add(glow);

  c.add(header(scene, cx, top, grand ? 'ÇİFT OKEY ÖDÜLÜ' : 'OKEYLE BİTİŞ ÖDÜLÜ', UI.gold));
  const counts = [card.tek ? `Okeyle bitiş ×${card.tek}` : '', card.cift ? `Çift okey ×${card.cift}` : ''].filter(Boolean).join(' · ');
  c.add(txt(scene, cx, top + 62, counts, 24, '#fff1c2', 900).setOrigin(0.5).setStroke('#06191b', 5));

  const g = scene.add.graphics();
  c.add(g);
  if (card.rozet) {
    // üç ödül taşı: KP | altın rozet taşı (1 adet) | XP
    stone(g, cx - 238, rowY + 8, 210, 124);
    c.add(coin(scene, cx - 238, rowY - 18, 46));
    c.add(txt(scene, cx - 238, rowY + 36, `+${fmt(card.kp)} ${KP}`, 32, '#5a3300', 900).setOrigin(0.5));
    stone(g, cx + 238, rowY + 8, 210, 124);
    c.add(xpStar(scene, cx + 238, rowY - 18, 22));
    c.add(txt(scene, cx + 238, rowY + 36, `+${fmt(card.xp)} XP`, 32, '#0f4f7a', 900).setOrigin(0.5));
    stone(g, cx, rowY, 228, 156, true);
    c.add(ciftOkeySeal(scene, cx, rowY - 34, 30));
    c.add(txt(scene, cx, rowY + 30, 'ÇİFT OKEY ROZETİ', 19, '#5a2b00', 900).setOrigin(0.5));
    c.add(txt(scene, cx, rowY + 54, '1 hafta profilinde', 16, '#5a2b00', 800).setOrigin(0.5));
  } else {
    // tek ödül taşı: KP | XP yan yana
    // her yarıda simge + 10 px + tutar, yarının ortasına; çizgi ortada (tutar uzadıkça taş genişler)
    const kpT = txt(scene, 0, rowY + 1, `+${fmt(card.kp)} ${KP}`, 38, '#5a3300', 900).setOrigin(0, 0.5);
    const xpT = txt(scene, 0, rowY + 1, `+${fmt(card.xp)} XP`, 38, '#0f4f7a', 900).setOrigin(0, 0.5);
    const half = Math.max(250, 50 + 10 + Math.max(kpT.width, xpT.width) + 56);
    stone(g, cx, rowY, half * 2, 104);
    const kw = 50 + 10 + kpT.width;
    const xw = 50 + 10 + xpT.width;
    c.add(coin(scene, cx - half / 2 - kw / 2 + 25, rowY, 50));
    c.add(kpT.setX(cx - half / 2 - kw / 2 + 60));
    g.fillStyle(0xc9b48a, 1);
    g.fillRect(cx - 1.5, rowY - 28, 3, 56);
    c.add(xpStar(scene, cx + half / 2 - xw / 2 + 25, rowY, 23));
    c.add(xpT.setX(cx + half / 2 - xw / 2 + 60));
  }
  const note = card.posta ? `${KP} posta kutunda, oradan al · XP hesabına eklendi` : `${KP} ve XP hesabına eklendi`;
  c.add(txt(scene, cx, top + H - 118, note, 18, '#cfe9e4', 800).setOrigin(0.5));
  return tweens;
}
