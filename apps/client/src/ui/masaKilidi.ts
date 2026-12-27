import Phaser from 'phaser';
import { TUM_MASALAR, type LockState, type MasaId } from '@kut/core';
import { accountId, onlineProgress } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { masaKilidi, masalar } from '../masalar';
import { KP } from '../profile';
import { kosullar, masaAcilis, type Kosul, type MasaKayit } from '../view/masaKilit';
import { Button } from './Button';
import { fmt } from './rewards';
import { header, onTap, panel, popIn, popOut, star8, txt } from './text';

// Online masa kilidi: koşul satırı, kilit açıklaması ve "yeni masa" penceresi. Hesap view/masaKilit.ts'te, masa kartları ui/onlineMac.ts'te.

const KEY = 'kut-masa-acik';

function oku(): MasaKayit | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as MasaKayit | null;
    return k && Array.isArray(k.acik) && Array.isArray(k.yeni) ? k : null;
  } catch {
    return null;
  }
}

function yaz(k: MasaKayit) {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch {
    /* depolama kapalı: kutlama olmaz */
  }
}

/** Yeni açılan masa; yoksa null. Kutlama kayda ancak gösterilirken geçer (`goster`): menüden erken çıkılırsa kaybolmaz. */
export function yeniMasa(goster = false): MasaId | null {
  const id = accountId();
  if (!id || !onlineProgress()) return null;
  const { kayit, kutla } = masaAcilis(oku(), id, (t) => masalar().some((m) => m.id === t) && masaKilidi(t).open);
  if (!kutla || goster) yaz(kayit);
  return kutla;
}

export const yeniMi = (t: MasaId): boolean => {
  const k = oku();
  return !!k && k.id === accountId() && k.yeni.includes(t);
};
/** Masa seçildi: YENİ etiketi kalkar. */
export function masaGoruldu(t: MasaId) {
  const k = oku();
  if (k?.yeni.includes(t)) yaz({ ...k, yeni: k.yeni.filter((x) => x !== t) });
}

const masaAdi = (t: MasaId): string => TUM_MASALAR.find((x) => x.id === t)!.name;

/** Koşul satırı: ad, var/gerek ve altında ilerleme çizgisi; dolan koşul yeşil. */
export function kosulSatiri(s: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, ad: string, k: Kosul, px: number, h: number) {
  const tamam = k.var >= k.gerek;
  // iki satırlı adın son satırı değerle ve çizgiyle aynı hizada kalır
  const a = txt(s, x, y, ad, px, tamam ? '#9fe8bd' : UI.cream, 900);
  c.add(a.setOrigin(0, 1 - 0.5 / ad.split('\n').length));
  c.add(txt(s, x + w, y, `${k.var}/${k.gerek}`, px, tamam ? '#9fe8bd' : UI.goldHex, 900).setOrigin(1, 0.5));
  const g = s.add.graphics();
  const ly = y + px * 0.72;
  g.fillStyle(0x06191b, 0.9);
  g.fillRoundedRect(x, ly, w, h, h / 2);
  if (k.var > 0) {
    g.fillStyle(tamam ? 0x35c46f : UI.gold, 1);
    g.fillRoundedRect(x, ly, Math.max(h, (w * k.var) / k.gerek), h, h / 2);
  }
  c.add(g);
}

export interface MasaPenceresi {
  c: Phaser.GameObjects.Container;
  close: () => void;
}

function pencere(s: Phaser.Scene, H: number, baslik: string, depth: number, onClose: () => void) {
  const W = 560;
  const c = s.add.container(0, 0).setDepth(depth);
  const close = () => {
    if (c.getData('closing')) return;
    popOut(s, c);
    onClose();
  };
  const dim = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, close);
  c.add(dim);
  const y0 = GAME_H / 2 - H / 2;
  c.add(s.add.zone(GAME_W / 2, GAME_H / 2, W, H).setInteractive());
  const g = s.add.graphics();
  panel(g, GAME_W / 2 - W / 2, y0, W, H, 26, UI.panel, 1, UI.gold, 1);
  c.add(g);
  c.add(header(s, GAME_W / 2, y0, baslik));
  return { c, close, x0: GAME_W / 2 - W / 2, y0 };
}

/** Kilitli masaya dokununca: iki koşul ve neyin sayıldığı. */
export function kilitPenceresi(s: Phaser.Scene, table: MasaId, lock: LockState, depth: number, onClose: () => void): MasaPenceresi {
  const H = 330;
  const { c, close, x0, y0 } = pencere(s, H, `${masaAdi(table).toLocaleUpperCase('tr')} MASASI`, depth, onClose);
  c.add(txt(s, GAME_W / 2, y0 + 58, 'Bu masa ikisi de dolunca açılır', 19, '#ffffff', 900).setOrigin(0.5));
  kosullar(table, lock, masalar()).forEach((k, i) => kosulSatiri(s, c, x0 + 60, y0 + 104 + i * 52, 440, k.uzun, k, 18, 8));
  c.add(txt(s, GAME_W / 2, y0 + 212, 'Yalnız online oyunlar sayılır, botlarla oynanan oyunlar sayılmaz.', 15, UI.muted, 800).setOrigin(0.5));
  c.add(new Button(s, GAME_W / 2, y0 + H - 56, 220, 60, 'Tamam', close, UI.green, 22));
  popIn(s, c);
  return { c, close };
}

/** Masa açıldı: kısa kutlama; hareket yalnız pencerenin açılışında ("Animasyon: az"da da aynı görünür). */
export function yeniMasaPenceresi(s: Phaser.Scene, table: MasaId, depth: number, onClose: () => void, git: () => void): MasaPenceresi {
  const H = 340;
  const t = TUM_MASALAR.find((x) => x.id === table)!;
  const { c, close, y0 } = pencere(s, H, 'YENİ MASA', depth, onClose);
  const cx = GAME_W / 2;
  const cy = y0 + 108;
  const g = s.add.graphics();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r = 1 + 0.16 * (i % 3);
    g.fillStyle([UI.gold, 0xffe7a0, 0x35c46f][i % 3], 0.95);
    star8(g, cx + Math.cos(a) * 170 * r, cy + Math.sin(a) * 46 * r, 6 + (i % 3) * 2);
  }
  g.fillStyle(0x06191b, 1);
  g.fillRoundedRect(cx - 112, cy - 41, 224, 82, 22);
  g.fillStyle(UI.gold, 1);
  g.fillRoundedRect(cx - 108, cy - 37, 216, 74, 19);
  c.add(g);
  c.add(txt(s, cx, cy, t.name, 34, '#5a3300', 900).setOrigin(0.5));
  c.add(txt(s, cx, y0 + 188, `${t.name} masası açıldı!`, 24, '#ffffff', 900).setOrigin(0.5));
  c.add(txt(s, cx, y0 + 220, `Giriş ${fmt(t.fee)} ${KP} · kazanan potu alır`, 16, UI.cream, 800).setOrigin(0.5));
  c.add(new Button(s, cx - 125, y0 + H - 56, 220, 60, 'Sonra', close, UI.slate, 21));
  c.add(
    new Button(s, cx + 125, y0 + H - 56, 220, 60, 'Masaya Git', () => {
      close();
      git();
    }, UI.green, 21),
  );
  popIn(s, c);
  return { c, close };
}
