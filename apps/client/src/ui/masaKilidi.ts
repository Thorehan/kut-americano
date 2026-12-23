import Phaser from 'phaser';
import { TABLES, type LockState, type TableId } from '@kut/core';
import { accountId, onlineProgress, tableLockOf } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { KP } from '../profile';
import { MASA_SEVIYE, kosullar, masaAcilis, masaDurum, type Kosul, type MasaKayit } from '../view/masaKilit';
import { Button } from './Button';
import { icon } from './icons';
import { fmt } from './rewards';
import { header, onTap, panel, popIn, popOut, star8, txt } from './text';

// Online masa kilidi: masa kartı, kilit açıklaması ve "yeni masa" penceresi. Hesap view/masaKilit.ts'te.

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
export function yeniMasa(goster = false): TableId | null {
  const id = accountId();
  if (!id || !onlineProgress()) return null;
  const { kayit, kutla } = masaAcilis(oku(), id, (t) => tableLockOf(t).open);
  if (!kutla || goster) yaz(kayit);
  return kutla;
}

const yeniMi = (t: TableId): boolean => {
  const k = oku();
  return !!k && k.id === accountId() && k.yeni.includes(t);
};
/** Masa seçildi: YENİ etiketi kalkar. */
export function masaGoruldu(t: TableId) {
  const k = oku();
  if (k?.yeni.includes(t)) yaz({ ...k, yeni: k.yeni.filter((x) => x !== t) });
}

const masaAdi = (t: TableId): string => TABLES.find((x) => x.id === t)!.name;

/** Koşul satırı: ad, var/gerek ve altında ilerleme çizgisi; dolan koşul yeşil. */
function kosulSatiri(s: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, ad: string, k: Kosul, px: number, h: number) {
  const tamam = k.var >= k.gerek;
  c.add(txt(s, x, y, ad, px, tamam ? '#9fe8bd' : UI.cream, 900).setOrigin(0, 0.5));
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

/** Kartların yüksekliği: kilitli masa varsa koşullar, yoksa KP'si yetmeyen varsa eksik yazısı sığacak kadar. */
export function masaKartH(kp: number): number {
  const d = TABLES.map((t) => masaDurum(t.fee, kp, tableLockOf(t.id)));
  return d.includes('kilitli') ? 108 : d.includes('kpaz') ? 84 : 64;
}

/** Masa kartı (168 geniş). Kilitliyse iki koşul, KP yetmiyorsa kırmızı ücret + eksik; ikisi de kilit simgesiyle karışmaz. */
export function masaKarti(s: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, H: number, t: (typeof TABLES)[number], kp: number, tap: () => void): Button {
  const lock = tableLockOf(t.id);
  const d = masaDurum(t.fee, kp, lock);
  const b = new Button(s, x, y, 168, H, '', tap, UI.slate, 16);
  c.add(b);
  const ucret = `${fmt(t.fee)} ${KP}`;
  if (d === 'kilitli') {
    b.setAlpha(0.5);
    const n = txt(s, x + 11, y - 37, t.name, 18, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4).setAlpha(0.75);
    c.add(n);
    c.add(s.add.image(x + 11 - n.width / 2 - 13, y - 37, icon('lock')).setDisplaySize(20, 20).setAlpha(0.9));
    c.add(txt(s, x, y - 17, ucret, 13, UI.goldHex, 900).setOrigin(0.5).setAlpha(0.65));
    kosullar(lock).forEach((k, i) => kosulSatiri(s, c, x - 74, y + 3 + i * 26, 148, k.kisa, k, 13, 5));
    return b;
  }
  const az = d === 'kpaz';
  const dy = az ? -10 : 0;
  c.add(txt(s, x, y - 11 + dy, t.name, 18, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4).setAlpha(az ? 0.6 : 1));
  c.add(txt(s, x, y + 13 + dy, ucret, 14, az ? UI.redHex : UI.goldHex, 900).setOrigin(0.5).setStroke('#06191b', 3));
  if (az) c.add(txt(s, x, y + 25, `${fmt(t.fee - kp)} ${KP} eksik`, 13, UI.cream, 800).setOrigin(0.5));
  if (yeniMi(t.id)) {
    const g = s.add.graphics();
    const ty = y - H / 2 + 1;
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(x + 26, ty - 12, 58, 24, 12);
    g.fillStyle(0x21a957, 1);
    g.fillRoundedRect(x + 28, ty - 10, 54, 20, 10);
    const y0 = txt(s, x + 55, ty, 'YENİ', 13, '#ffffff', 900).setOrigin(0.5);
    c.add([g, y0]);
  }
  return b;
}

/** MASA başlığının sağındaki "Masa seviyesi 3" (sağa yaslı). Sunucu saymıyorsa yok. */
export function masaSeviyesi(s: Phaser.Scene, c: Phaser.GameObjects.Container, right: number, y: number) {
  const v = onlineProgress();
  if (!v) return;
  const t = txt(s, right, y, `${MASA_SEVIYE} ${v.level}`, 14, UI.goldHex, 900).setOrigin(1, 0.5);
  c.add(t);
  c.add(s.add.image(right - t.width - 12, y, icon('globe')).setDisplaySize(16, 16).setTint(UI.gold));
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
export function kilitPenceresi(s: Phaser.Scene, table: TableId, lock: LockState, depth: number, onClose: () => void): MasaPenceresi {
  const H = 330;
  const { c, close, x0, y0 } = pencere(s, H, `${masaAdi(table).toLocaleUpperCase('tr')} MASASI`, depth, onClose);
  c.add(txt(s, GAME_W / 2, y0 + 58, 'Bu masa ikisi de dolunca açılır', 19, '#ffffff', 900).setOrigin(0.5));
  kosullar(lock).forEach((k, i) => kosulSatiri(s, c, x0 + 60, y0 + 104 + i * 52, 440, k.uzun, k, 18, 8));
  c.add(txt(s, GAME_W / 2, y0 + 212, 'Yalnız online oyunlar sayılır, botlarla oynanan oyunlar sayılmaz.', 15, UI.muted, 800).setOrigin(0.5));
  c.add(new Button(s, GAME_W / 2, y0 + H - 56, 220, 60, 'Tamam', close, UI.green, 22));
  popIn(s, c);
  return { c, close };
}

/** Masa açıldı: kısa kutlama; hareket yalnız pencerenin açılışında ("Animasyon: az"da da aynı görünür). */
export function yeniMasaPenceresi(s: Phaser.Scene, table: TableId, depth: number, onClose: () => void, git: () => void): MasaPenceresi {
  const H = 340;
  const t = TABLES.find((x) => x.id === table)!;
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
