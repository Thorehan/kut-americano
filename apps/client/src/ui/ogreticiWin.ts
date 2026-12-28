import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { BOLUMLER, EK_KONULAR, bitenler, siradaki, type OgreticiParca } from '../ogretici';
import { KP, profile, type Badge } from '../profile';
import { sfx } from '../sfx';
import { GOREV_SAYISI, type OgreticiCikis } from '../tutorial';
import { Button } from './Button';
import { icon, type IconName } from './icons';
import { fmt } from './rewards';
import { header, panel, popIn, popOut, txt } from './text';
import { ustaBust } from './ustaCiz';

type Kap = Phaser.GameObjects.Container;
type Hal = 'ok' | 'sira' | 'bos';

const yazi = (sc: Phaser.Scene, c: Kap, x: number, y: number, m: string, boy: number, renk = '#ffffff', ox = 0) => {
  const t = txt(sc, x, y, m, boy, renk, 900, { align: ox === 0.5 ? 'center' : 'left' }).setOrigin(ox, 0.5);
  c.add(t);
  return t;
};

const dugme = (sc: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, ad: string, fn: () => void, renk: number, boy: number, ic?: IconName) => {
  const b = new Button(sc, x, y, w, h, ad, fn, renk, boy);
  if (ic) b.setIcon(icon(ic), Math.round(boy * 1.25));
  c.add(b);
  return b;
};

/** Bölüm numarası: biten yeşil işaretli, sıradaki altın, ötekiler sönük. */
function numara(sc: Phaser.Scene, c: Kap, x: number, y: number, r: number, n: number, hal: Hal) {
  const g = sc.add.graphics();
  g.fillStyle(0x06191b, 1).fillCircle(x, y, r + 2);
  g.fillStyle(hal === 'ok' ? 0x2e9a5c : hal === 'sira' ? UI.gold : 0x2a5a60, 1).fillCircle(x, y, r);
  c.add(g);
  if (hal === 'ok') c.add(sc.add.image(x, y, icon('check')).setDisplaySize(r * 1.2, r * 1.2));
  else yazi(sc, c, x, y, String(n), Math.round(r * 1.1), hal === 'sira' ? '#5a3300' : '#ffffff', 0.5);
}

/** Açık pencereler (en üstteki sonda). */
let acik: { sc: Phaser.Scene; c: Kap; kapat: () => void }[] = [];

/** Android geri tuşu: en üstteki öğretici penceresi X'ine basılmış gibi kapanır. Pencere yoksa false. */
export function ogreticiGeri(sc: Phaser.Scene): boolean {
  acik = acik.filter((w) => w.c.active && !w.c.getData('closing'));
  const w = acik.filter((x) => x.sc === sc).pop();
  w?.kapat();
  return !!w;
}

/** Tam ekran karartma, panel, başlık ve kapatma düğmesi. */
function pencere(sc: Phaser.Scene, w: number, h: number, ad: string, derinlik: number, kapat: () => void) {
  const c = sc.add.container(0, 0).setDepth(derinlik);
  c.add(sc.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.68).setOrigin(0).setInteractive());
  const x = (GAME_W - w) / 2;
  const y = Math.round((GAME_H - h) / 2) + 8;
  const g = sc.add.graphics();
  panel(g, x, y, w, h, 22, UI.panel, 0.99, UI.stroke, 1);
  c.add(g);
  c.add(header(sc, GAME_W / 2, y, ad).setScale(1.2));
  c.add(new Button(sc, x + w - 10, y + 10, 56, 56, '', kapat, UI.red).setIcon(icon('close'), 26).setHitSize(88, 88, -8)); // beşinci bölüm kartına binmesin diye yukarıda
  acik.push({ sc, c, kapat });
  return { c, x, y };
}

const halOf = (i: number, biten: Set<OgreticiParca>, sira: number | null): Hal => (biten.has(BOLUMLER[i].id) ? 'ok' : i === sira ? 'sira' : 'bos');

/**
 * Öğretici penceresi: beş bölümün yolu, ek konular ve kısa öğretici. Her bölüme dokunulabilir (kilit yok).
 * Menüden ve öğretici bitince masadan açılır.
 */
export function ogreticiHarita(sc: Phaser.Scene, o: { derinlik: number; cik: (c: OgreticiCikis) => void; kapandi?: () => void }): Kap {
  const W = 1090;
  const H = 620;
  const p = profile();
  const biten = bitenler(p);
  const sira = siradaki(p);
  const { c, x: x0, y: y0 } = pencere(sc, W, H, 'ÖĞRETİCİ', o.derinlik, () => {
    popOut(sc, c);
    o.kapandi?.();
  });
  const bolumAc = (i: number) => o.cik({ git: 'ogretici', tur: 'long', bolum: i });
  const w = 194;
  const h = 256;
  const step = w + 16;
  const yol = sc.add.graphics();
  c.add(yol);
  BOLUMLER.forEach((b, i) => {
    const x = x0 + 28 + i * step;
    const y = y0 + 48;
    const hal = halOf(i, biten, sira);
    if (i) yol.fillStyle(biten.has(BOLUMLER[i - 1].id) ? 0x3cbf72 : 0x2a5a60, 1).fillRect(x - 16, y + 58, 16, 8);
    const g = sc.add.graphics();
    g.fillStyle(0x06191b, 1).fillRoundedRect(x, y, w, h, 24);
    g.fillStyle(hal === 'sira' ? 0x2a6a70 : hal === 'ok' ? 0x17493a : 0x173f45, 1).fillRoundedRect(x + 3, y + 3, w - 6, h - 10, 22);
    if (hal === 'sira') g.lineStyle(4, UI.gold, 1).strokeRoundedRect(x + 5, y + 5, w - 10, h - 14, 20);
    c.add(g);
    numara(sc, c, x + 34, y + 36, 19, i + 1, hal);
    c.add(sc.add.image(x + w / 2 + 8, y + 70, icon(b.ic)).setDisplaySize(62, 62).setAlpha(hal === 'bos' ? 0.6 : 1));
    yazi(sc, c, x + w / 2, y + 152, b.kart, 27, '#ffffff', 0.5);
    yazi(sc, c, x + w / 2, y + 214, hal === 'ok' ? 'Tamam' : `${GOREV_SAYISI[i]} görev`, 22, hal === 'ok' ? UI.greenHex : hal === 'sira' ? UI.goldHex : UI.muted, 0.5);
    const z = sc.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    z.on('pointerup', (q: Phaser.Input.Pointer) => {
      if (q.getDistance() > 20 || c.getData('closing')) return;
      sfx.select();
      bolumAc(i);
    });
    c.add(z);
  });
  const orta = GAME_W / 2;
  const ana = sira === null ? 'Baştan oyna' : `${biten.has('b1') || sira > 0 ? 'Devam' : 'Başla'}: ${BOLUMLER[sira].ad}`;
  dugme(sc, c, orta, y0 + 356, 500, 80, ana, () => bolumAc(sira ?? 0), UI.green, 28, 'play');
  yazi(sc, c, x0 + 30, y0 + 426, 'Ek konular', 24, UI.goldHex);
  (['ozel', 'okey', 'puan', 'esli'] as OgreticiParca[]).forEach((id, i) => {
    const k = EK_KONULAR.findIndex((e) => e.id === id);
    const x = x0 + 28 + 125 + i * 261;
    dugme(sc, c, x, y0 + 482, 250, 68, EK_KONULAR[k].ad, () => o.cik(id === 'okey' ? { git: 'ogretici', tur: 'okey' } : { git: 'ogretici', tur: 'ek', bolum: k }), UI.slate, 23);
    if (biten.has(id)) numara(sc, c, x + 107, y0 + 457, 13, 0, 'ok');
  });
  const exp = p.experience;
  dugme(sc, c, orta, y0 + 564, 700, 66, `Okey biliyorum: kısa öğretici${exp === 'okey' || exp === 'kut' ? ' · sana önerilen' : ''}`, () => o.cik({ git: 'ogretici', tur: 'basic' }), UI.blue, 23, 'bolt');
  popIn(sc, c);
  return c;
}

export interface BitisBilgi {
  id: OgreticiParca;
  /** Beş bölümden biriyse sırası. */
  bolum: number | null;
  /** Beşinci bölüm de şimdi tamamlandı. */
  hepsi: boolean;
  /** El okeyle bitti. */
  okeyle: boolean;
  /** Bu bitişle ilk kez kazanılan rozet. */
  rozet: Badge | null;
  cik: (c: OgreticiCikis) => void;
}

/** Bitiş penceresi: bölüm, ek konu, kısa öğretici ve okeyle bitiş aynı düzeni kullanır. */
export function ogreticiBitis(sc: Phaser.Scene, o: BitisBilgi): Kap {
  const p = profile();
  const biten = bitenler(p);
  const sira = siradaki(p, o.bolum ?? -1);
  const menu = () => o.cik({ git: 'menu' });
  const harita = () => void ogreticiHarita(sc, { derinlik: 4200, cik: o.cik });
  type D = [string, () => void];
  const kisaOyun: D = ['Kısa oyun oyna · 5 el', () => o.cik({ git: 'oyun', el: 'short' })];
  const tamOyun: D = ['Tam oyun · 15 el', () => o.cik({ git: 'oyun', el: 'full' })];
  const anaMenu: D = ['Ana Menü', menu];
  const bolumler: D = ['Bölümler', harita];
  const okeyEli = () => o.cik({ git: 'ogretici', tur: 'okey' });

  let bas = 'ÖĞRETİCİ BİTTİ';
  let baslik = 'Hazırsın!';
  let govde = 'Beş bölümün hepsi tamam.\nÖzel eller ve Eşli oyun ek konularda.';
  let ana = kisaOyun;
  let yan = [tamOyun, anaMenu];
  if (o.id === 'kisa') {
    baslik = 'Tebrikler, eli bitirdin!';
    govde =
      'Yan çevirdin, kuralı açtın, istedin, per dizdin, işledin, okeyi aldın ve son taşla bittin.\nGerçek oyunda ipucu yok: işlenebilir taşlar parlamaz, işlek taşı atarsan +50 ceza yersin.';
    yan = [tamOyun, ['Okeyle bitiş', okeyEli], anaMenu];
  } else if (o.id === 'okey') {
    bas = 'OKEYLE BİTİŞ';
    baslik = o.okeyle ? 'Okeyle bittin! ×2' : 'Normal bittin!';
    govde =
      (o.okeyle
        ? 'Okeyi sakladın ve son taş olarak ortaya vurdun: bu eldeki bütün puanlar ×2.'
        : 'Bu da olur. Okeyi saklayıp son taş olarak vursaydın puanlar ×2 olurdu.') +
      '\nİki okeyle birden bitersen ÇİFT OKEY: ×4!';
    yan = [tamOyun, ['Yeniden dene', okeyEli], anaMenu];
  } else if (o.bolum === null) {
    bas = 'EK KONU TAMAM';
    baslik = EK_KONULAR.find((e) => e.id === o.id)!.ad;
    govde = 'Bu konu tamam.\nÖbür konular öğretici penceresinde.';
    ana = bolumler;
    yan = [['Kısa oyun · 5 el', kisaOyun[1]], anaMenu];
  } else if (!o.hepsi) {
    bas = `BÖLÜM ${o.bolum + 1} TAMAM`;
    baslik = BOLUMLER[o.bolum].ad;
    if (sira === null) {
      govde = 'Beş bölümün hepsi tamam.';
      yan = [bolumler, anaMenu];
    } else {
      govde = `Bu bölüm tamam.\nSıradaki: ${BOLUMLER[sira].ad}`;
      ana = ['Sonraki bölüm', () => o.cik({ git: 'ogretici', tur: 'long', bolum: sira })];
      yan = [bolumler, anaMenu];
    }
  }

  // yerleşim: Usta solda; sağında başlık, yazı ve rozet ya da bölüm yolu; altta düğmeler. Boy yazıya göre.
  const W = 860;
  const govdeW = 556;
  const govdeT = txt(sc, 0, 0, govde, 23, UI.cream, 800, { wordWrap: { width: govdeW }, lineSpacing: 5 });
  const ortaH = o.rozet ? 92 : o.bolum !== null && !o.hepsi ? 48 : 0;
  const ortaY = 114 + govdeT.height + 22;
  const anaY = Math.max(ortaY + (ortaH ? ortaH + 24 : 0), 290) + 42;
  const yanY = anaY + 42 + 20 + 35;
  const H = yanY + 35 + 28;
  const { c, x, y } = pencere(sc, W, H, bas, 4000, menu);
  c.add(ustaBust(sc, x + 132, y + 176, 200, 'anlatan'));
  const sol = x + 268;
  const t = yazi(sc, c, sol, y + 78, baslik, 38, UI.goldHex);
  if (t.width > govdeW - 50) t.setFontSize(Math.floor((38 * (govdeW - 50)) / t.width));
  c.add(sc.add.image(sol + t.width + 28, y + 78, icon('sparkle')).setScale(30 / 96).setTint(UI.gold));
  c.add(govdeT.setPosition(sol, y + 114));
  if (o.rozet) {
    const ry = y + ortaY;
    const g = sc.add.graphics();
    g.fillStyle(0x0a2023, 1).fillRoundedRect(sol, ry, govdeW, 92, 18);
    g.lineStyle(3, UI.gold, 1).strokeRoundedRect(sol + 1.5, ry + 1.5, govdeW - 3, 89, 16.5);
    c.add(g);
    c.add(sc.add.image(sol + 48, ry + 46, icon(o.rozet.icon as IconName)).setDisplaySize(52, 52).setTint(UI.gold));
    yazi(sc, c, sol + 94, ry + 30, `${o.rozet.name} rozeti`, 25);
    yazi(sc, c, sol + 94, ry + 62, "Ödülünü Rozetler'den al", 20, UI.muted);
    yazi(sc, c, sol + govdeW - 22, ry + 46, `+${fmt(o.rozet.reward)} ${KP}`, 27, UI.goldHex, 1);
  } else if (ortaH) {
    const ry = y + ortaY + 24;
    const ara = 74;
    const g = sc.add.graphics();
    c.add(g);
    BOLUMLER.forEach((b, i) => {
      const nx = sol + 22 + i * ara;
      if (i) g.fillStyle(biten.has(BOLUMLER[i - 1].id) ? 0x3cbf72 : 0x2a5a60, 1).fillRect(nx - ara, ry - 3, ara, 6);
      numara(sc, c, nx, ry, 20, i + 1, halOf(i, biten, sira));
    });
  }
  dugme(sc, c, GAME_W / 2, y + anaY, 560, 84, ana[0], ana[1], UI.green, 28, ana === bolumler ? 'cap' : 'play');
  const bw = yan.length > 2 ? 256 : 284;
  yan.forEach(([ad, fn], i) => dugme(sc, c, GAME_W / 2 + (i - (yan.length - 1) / 2) * (bw + 16), y + yanY, bw, 70, ad, fn, UI.slate, 23));
  popIn(sc, c);
  return c;
}
