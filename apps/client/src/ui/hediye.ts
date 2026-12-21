import Phaser from 'phaser';
import { GIFTS, GiftDef, dative, giftById } from '@kut/core';
import { GAME_W, UI } from '../layout';
import { profile } from '../profile';
import { sfx } from '../sfx';
import { Button } from './Button';
import { hediyeCiz } from './hediyeCiz';
import { icon } from './icons';
import { fitName, fitText, onTap, txt } from './text';
import { dur } from './tokens';
import { fmt } from './rewards';

/** Seçim penceresinin boyu (altı sütun, iki satır: hepsi bir arada, kaydırma yok). */
export const HEDIYE_PENCERE = { w: 1100, h: 536 };
const KART = { w: 162, h: 168, gap: 12 };

/** Çerçeve rengi fiyata göre: 150, 600 ve 2.500 KP'de değişir. */
function renk(kp: number): number {
  return kp >= 2500 ? 0xffc845 : kp >= 600 ? 0xb06cff : kp >= 150 ? 0x4aa3ff : 0x8fc7b4;
}

/**
 * "Kime hediye seç" penceresinin içeriği (`c`: openOverlay kabı, ortası cy). `onSend` gönderir; dönen `bekle`
 * yanıt gelene kadar düğmeyi kilitler.
 */
export function hediyeSecimi(
  scene: Phaser.Scene,
  c: Phaser.GameObjects.Container,
  cy: number,
  ad: string,
  o: { onSend: (g: GiftDef) => void; onBack: () => void },
): { bekle: (v: boolean) => void } {
  const { w: W, h: H } = HEDIYE_PENCERE;
  const x0 = GAME_W / 2 - W / 2;
  const top = cy - H / 2;
  const kp = profile().kp;
  let sec: GiftDef | null = null;
  let bekliyor = false;
  const t = `${dative(ad)} hediye seç`;
  c.add(fitText(txt(scene, x0 + 34, top + 40, t, 25, UI.goldHex, 900).setOrigin(0, 0.5), t, W - 320, 25, 16, false));
  const kpT = txt(scene, x0 + W - 34, top + 40, `${fmt(kp)} KP`, 21, UI.goldHex, 900).setOrigin(1, 0.5);
  c.add([kpT, scene.add.image(kpT.x - kpT.width - 18, top + 40, 'coin').setDisplaySize(26, 26)]);
  const isaret = scene.add.graphics();
  const cols = 6;
  const gx = GAME_W / 2 - (cols * KART.w + (cols - 1) * KART.gap) / 2;
  GIFTS.forEach((h, i) => {
    const x = gx + (i % cols) * (KART.w + KART.gap);
    const y = top + 76 + Math.floor(i / cols) * (KART.h + KART.gap);
    const yeter = h.kp <= kp;
    const k = scene.add.container(0, 0).setAlpha(yeter ? 1 : 0.42);
    const g = scene.add.graphics();
    g.fillStyle(0x06191b, 0.9).fillRoundedRect(x, y, KART.w, KART.h, 16);
    if (h.kp >= 600) g.fillStyle(renk(h.kp), 0.16).fillCircle(x + KART.w / 2, y + 62, 56);
    g.lineStyle(3, renk(h.kp), 1).strokeRoundedRect(x, y, KART.w, KART.h, 16);
    const cx = x + KART.w / 2;
    k.add([
      g,
      hediyeCiz(scene, h.id, cx, y + 62, 42),
      fitText(txt(scene, cx, y + KART.h - 44, h.name, 17, UI.cream, 900).setOrigin(0.5), h.name, KART.w - 20, 17, 13, false),
      txt(scene, cx, y + KART.h - 20, `${fmt(h.kp)} KP`, 16, UI.goldHex, 900).setOrigin(0.5),
    ]);
    const z = scene.add.zone(cx, y + KART.h / 2, KART.w, KART.h).setInteractive({ useHandCursor: yeter });
    onTap(z, () => {
      if (bekliyor) return;
      if (!yeter) return sfx.error();
      sfx.select();
      sec = h;
      isaret.clear().lineStyle(5, 0xffffff, 1).strokeRoundedRect(x - 3, y - 3, KART.w + 6, KART.h + 6, 18);
      boya();
    });
    c.add([k, z]);
  });
  c.add(isaret);
  const by = top + H - 52;
  c.add(new Button(scene, GAME_W / 2 - 210, by, 180, 58, 'Geri', o.onBack, UI.slate, 19));
  const gonder = new Button(scene, GAME_W / 2 + 100, by, 400, 58, '', () => {
    if (sec && !bekliyor) o.onSend(sec);
  }, UI.green, 20);
  const boya = () => {
    gonder.setLabel(bekliyor ? 'Gönderiliyor…' : sec ? `${sec.name} gönder · ${fmt(sec.kp)} KP` : 'Bir hediye seç').setEnabled(!!sec && !bekliyor);
  };
  gonder.setIcon(icon('gift'), 24);
  boya();
  c.add(gonder);
  return {
    bekle: (v) => {
      bekliyor = v;
      if (gonder.active) boya();
    },
  };
}

/** Varan hediye: simge ve altında "Ali → Banu" / hediyenin adı. (0, 0) simgenin ortası. */
export function hediyeEtiketi(scene: Phaser.Scene, id: string, from: string, to: string): Phaser.GameObjects.Container {
  // uzun adlar ayrı ayrı sığar; ok her zaman görünür
  const a = fitName(txt(scene, 0, 0, '', 14, UI.cream, 900).setOrigin(0, 0.5), from, 104, 14);
  const ok = txt(scene, 0, 0, '→', 14, UI.goldHex, 900).setOrigin(0, 0.5);
  const b = fitName(txt(scene, 0, 0, '', 14, UI.cream, 900).setOrigin(0, 0.5), to, 104, 14);
  const W = Math.max(176, Math.ceil(a.width + ok.width + b.width) + 40); // ada göre genişler (en çok ~265)
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 0.62).fillCircle(0, 0, 46); // yeşil saplar yeşil örtüde kaybolmasın
  g.fillStyle(0x06191b, 0.92).fillRoundedRect(-W / 2, 40, W, 48, 14);
  g.lineStyle(2, renk(giftById(id)?.kp ?? 0), 1).strokeRoundedRect(-W / 2, 40, W, 48, 14);
  a.setPosition(-(a.width + ok.width + b.width + 12) / 2, 54);
  ok.setPosition(a.x + a.width + 6, 54);
  b.setPosition(ok.x + ok.width + 6, 54);
  const c = scene.add.container(0, 0, [g, hediyeCiz(scene, id, 0, 0, 38), a, ok, b, txt(scene, 0, 74, giftById(id)?.name ?? 'Hediye', 15, UI.goldHex, 900).setOrigin(0.5)]);
  return c.setData('w', W);
}

/** Hediye gönderenin koltuğundan alıcının yanına kavisle uçar; varınca `done`. Animasyonlar azaltılmışsa uçuş yok. */
export function hediyeUcur(scene: Phaser.Scene, id: string, a: { x: number; y: number }, b: { x: number; y: number }, done: () => void) {
  const ms = dur(620);
  if (!ms) return done();
  const g = hediyeCiz(scene, id, 0, 0, 30).setPosition(a.x, a.y).setDepth(3001);
  const f = { t: 0 };
  scene.tweens.add({
    targets: f,
    t: 1,
    duration: ms,
    ease: 'Sine.easeInOut',
    onUpdate: () => g.setPosition(a.x + (b.x - a.x) * f.t, a.y + (b.y - a.y) * f.t - Math.sin(Math.PI * f.t) * 110),
    onComplete: () => {
      g.destroy();
      done();
    },
  });
}
