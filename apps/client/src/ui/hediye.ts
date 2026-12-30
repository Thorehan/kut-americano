import Phaser from 'phaser';
import { GIFTS, GiftDef, dative, giftById } from '@kut/core';
import { GAME_W, TABLE, UI } from '../layout';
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

/** Hediye etiketinin yeri: `x` hizaya göre orta ya da sağ kenar; `maxW` en çok genişlik. */
export interface HediyeYeri {
  x: number;
  y: number;
  maxW: number;
  sag?: boolean;
  /** Yalnız simge ve ×N (yer dar: pano altında "bağlantı koptu" gibi bir yazı var). */
  dar?: boolean;
  /** `dar` etiket oyuncu kartının içinde: ×N simgenin yanında. */
  kartta?: boolean;
  /** Bana gelen: üstte "Sana hediye", altında gönderen (yanındaki oyuncunun hediyesi sanılmasın). */
  sana?: boolean;
}

/**
 * Alıcının koltuğunun dış kenarında tek satırlık küçük etiket: simge, gönderenin adı, üst üste gelirse ×N.
 * Masanın oyun alanına konmaz ve dokunuş almaz (altındaki her şey tıklanır).
 */
export function hediyeEtiketi(scene: Phaser.Scene, id: string, ad: string, n: number, yer: HediyeYeri): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const adet = n > 1 ? `×${n > 99 ? '99+' : n}` : '';
  if (yer.kartta) {
    // oyuncu kartının içi: sayı simgenin altında değil yanında (altta puan şeridi var)
    const c = scene.add.container(yer.x, yer.y, [g, hediyeCiz(scene, id, 0, 0, 11)]);
    const say = txt(scene, 14, 0, adet, 13, UI.goldHex, 900).setOrigin(0, 0.5);
    return c.add(say).setData('kutu', { x: yer.x - 12, y: yer.y - 12, w: adet ? 26 + say.width : 24, h: 24 });
  }
  if (yer.dar) {
    const c = scene.add.container(yer.x, yer.y, [g, hediyeCiz(scene, id, 0, 0, 14)]);
    if (adet) c.add(txt(scene, 0, 20, adet, 13, UI.goldHex, 900).setOrigin(0.5));
    return c.setData('kutu', { x: yer.x - 17, y: yer.y - 16, w: 34, h: adet ? 44 : 32 });
  }
  if (yer.sana) {
    const w = yer.maxW;
    const u = txt(scene, -w / 2 + 40, -10, `Sana hediye${adet ? ` ${adet}` : ''}`, 14, UI.goldHex, 900).setOrigin(0, 0.5);
    if (u.width > w - 50) u.setText(`Sana ${adet}`);
    const a = fitName(txt(scene, -w / 2 + 40, 9, '', 14, UI.cream, 900).setOrigin(0, 0.5), ad, w - 50, 14);
    g.fillStyle(0x06191b, 0.94).fillRoundedRect(-w / 2, -22, w, 44, 14);
    g.lineStyle(2, renk(giftById(id)?.kp ?? 0), 1).strokeRoundedRect(-w / 2 + 1, -21, w - 2, 42, 13);
    return scene.add.container(yer.x, yer.y, [g, hediyeCiz(scene, id, -w / 2 + 21, 0, 14), u, a]).setData('kutu', { x: yer.x - w / 2, y: yer.y - 22, w, h: 44 });
  }
  const H = 28;
  const cnt = txt(scene, 0, 0, adet, 14, UI.goldHex, 900).setOrigin(1, 0.5);
  const cntW = adet ? cnt.width + 6 : 0;
  const nameT = fitName(txt(scene, 0, 0, '', 14, UI.cream, 900).setOrigin(0, 0.5), ad, yer.maxW - 44 - cntW, 14);
  const W = Math.min(yer.maxW, Math.ceil(44 + nameT.width + cntW));
  const x0 = yer.sag ? -W : -W / 2;
  g.fillStyle(0x06191b, 0.94).fillRoundedRect(x0, -H / 2, W, H, 14);
  g.lineStyle(2, renk(giftById(id)?.kp ?? 0), 1).strokeRoundedRect(x0 + 1, -H / 2 + 1, W - 2, H - 2, 13);
  nameT.setPosition(x0 + 33, 0);
  cnt.setPosition(x0 + W - 11, 0);
  return scene.add.container(yer.x, yer.y, [g, hediyeCiz(scene, id, x0 + 18, 0, 11), nameT, cnt]).setData('kutu', { x: yer.x + x0, y: yer.y - H / 2, w: W, h: H });
}

/** Uçuşun toplam süresi (ms). */
const UCUS_MS = 480;

/**
 * Küçük simge gönderenden alıcıya masanın dış kenarından dolaşarak gider (taşların üstünden geçmez): önce kendi
 * yanındaki kenardan yukarı, üst kenar boyunca, sonra alıcının yanından aşağı. Animasyonlar azaltılmışsa uçuş yok.
 */
export function hediyeUcur(scene: Phaser.Scene, id: string, a: { x: number; y: number }, b: { x: number; y: number }, done: () => void): Phaser.GameObjects.GameObject | null {
  const ms = dur(UCUS_MS);
  if (!ms) {
    done();
    return null;
  }
  const kenar = (p: { x: number; y: number }) => (p.x < TABLE.x ? TABLE.x - 12 : p.x > TABLE.x + TABLE.w ? TABLE.x + TABLE.w + 12 : p.x);
  const ust = TABLE.y - 14;
  const yol = [a, { x: kenar(a), y: a.y }, { x: kenar(a), y: ust }, { x: kenar(b), y: ust }, { x: kenar(b), y: b.y }, b];
  const boy = yol.slice(1).map((p, i) => Phaser.Math.Distance.BetweenPoints(yol[i], p));
  const top = boy.reduce((x, y) => x + y, 0);
  const g = hediyeCiz(scene, id, 0, 0, 13).setPosition(a.x, a.y).setDepth(56);
  const f = { t: 0 };
  scene.tweens.add({
    targets: f,
    t: 1,
    duration: ms,
    ease: 'Sine.easeInOut',
    onUpdate: () => {
      if (!g.active) return;
      let d = f.t * top;
      let i = 0;
      while (i < boy.length - 1 && d > boy[i]) d -= boy[i++];
      const k = boy[i] ? Math.min(1, d / boy[i]) : 1;
      g.setPosition(yol[i].x + (yol[i + 1].x - yol[i].x) * k, yol[i].y + (yol[i + 1].y - yol[i].y) * k);
    },
    onComplete: () => {
      g.destroy();
      done();
    },
  });
  return g;
}
