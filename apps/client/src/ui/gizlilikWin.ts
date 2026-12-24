import type Phaser from 'phaser';
import { GIZLILIK_URL, type GizlilikHal, type GizlilikSatir, KISA, SORUMLU_AD, degisenler, gizlilikGoruldu, gorulenSurum } from '../gizlilik';
import { GAME_H, GAME_W, UI } from '../layout';
import { Button } from './Button';
import { icon } from './icons';
import { netYok } from './internetsiz';
import { fitText, header, onTap, panel, popIn, popOut, txt } from './text';

const DERINLIK = 9000;
const SATIR = 88;

const BASLIK: Record<GizlilikHal, [string, string]> = {
  ilk: ['BAŞLAMADAN ÖNCE', 'Oyunun çalışması için şu bilgiler tutulur:'],
  eski: ['GİZLİLİK', 'Oyununda bir şey değişmiyor. Neleri tuttuğumuzu kısaca yazdık:'],
  yeni: ['GİZLİLİK METNİ YENİLENDİ', 'Değişen:'],
};

/** Metnin tamamı, tarayıcıda. */
export function gizlilikMetni(s: Phaser.Scene) {
  if (!netYok(s, DERINLIK + 100)) window.open(GIZLILIK_URL, '_blank', 'noopener');
}

/** Gizlilik bilgilendirmesi: tek düğmeyle kapanır (dışına dokunmak kapatmaz), `bitti` ondan sonra çağrılır. */
export function gizlilikPenceresi(s: Phaser.Scene, hal: GizlilikHal, bitti: () => void) {
  const yeni = hal === 'yeni';
  const satirlar = yeni ? degisenler(gorulenSurum()) : KISA;
  const W = yeni ? 760 : 860;
  const H = 234 + satirlar.length * SATIR;
  const x = GAME_W / 2 - W / 2;
  const y = GAME_H / 2 - H / 2 + 12;
  const c = s.add.container(0, 0).setDepth(DERINLIK);
  c.add(s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const g = s.add.graphics();
  panel(g, x, y, W, H, 24, UI.panel, 0.99, UI.gold, 1);
  c.add([g, header(s, GAME_W / 2, y, BASLIK[hal][0])]);
  const yaz = (tx: number, ty: number, yazi: string, boy: number, renk: string, genis: number, ox: number) => {
    const t = fitText(txt(s, tx, ty, '', boy, renk, 900).setOrigin(ox, 0.5), yazi, genis, boy, 13, false);
    c.add(t);
    return t;
  };
  yaz(GAME_W / 2, y + 56, BASLIK[hal][1], 22, '#ffffff', W - 56, 0.5);
  satirlar.forEach((r, i) => satirCiz(r, y + 84 + i * SATIR));
  function satirCiz(r: GizlilikSatir, sy: number) {
    g.fillStyle(0x06191b, 0.7).fillRoundedRect(x + 28, sy, W - 56, 78, 16);
    g.fillStyle(r.renk, 1).fillCircle(x + 74, sy + 39, 25);
    c.add(s.add.image(x + 74, sy + 39, icon(r.ic)).setDisplaySize(30, 30));
    yaz(x + 116, sy + 26, r.ad, 22, '#ffffff', W - 164, 0);
    yaz(x + 116, sy + 54, r.alt, 18, UI.cream, W - 164, 0);
  }

  const ly = y + H - 130;
  if (!yeni) yaz(x + 32, ly, `Veri sorumlusu: ${SORUMLU_AD}`, 18, UI.muted, 420, 0);
  const l = yeni ? yaz(GAME_W / 2, ly, 'Gizlilik metninin tamamı ›', 20, '#8fd3ff', 380, 0.5) : yaz(x + W - 32, ly, 'Gizlilik metninin tamamı ›', 20, '#8fd3ff', 380, 1);
  const lx = l.x + l.width * (0.5 - l.originX);
  g.fillStyle(0x8fd3ff, 0.55).fillRect(lx - l.width / 2, ly + 13, l.width, 1.5);
  const z = s.add.zone(lx, ly, l.width + 40, 56).setInteractive({ useHandCursor: true });
  onTap(z, () => gizlilikMetni(s));
  c.add(z);

  c.add(
    new Button(s, GAME_W / 2, y + H - 58, yeni ? 300 : 340, 68, yeni ? 'Okudum' : 'Okudum, devam', () => {
      if (c.getData('closing')) return;
      gizlilikGoruldu();
      popOut(s, c, bitti);
    }, UI.green, 24),
  );
  popIn(s, c);
}
