import Phaser from 'phaser';
import { TABLES, tableFee, type MatchPref, type TableId } from '@kut/core';
import { onlineProgress, tableLockOf } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { KP } from '../profile';
import { MASA_SEVIYE, kosullar, masaDurum, potEnCok } from '../view/masaKilit';
import { Button } from './Button';
import { infoBadge } from './handsInfo';
import { type IconName, icon } from './icons';
import { kosulSatiri, masaGoruldu, yeniMi } from './masaKilidi';
import { fmt } from './rewards';
import { fitText, header, onTap, panel, pressable, txt } from './text';

// Online Maç penceresi ("masa vitrini"): üstte tür sekmeleri, ortada dört masa kartı, altta Maç Ara.
// Yalnız çizim ve seçim; arama, kilit açıklaması ve kayıt MenuScene'de.

type Kap = Phaser.GameObjects.Container;

export interface Tur {
  id: MatchPref;
  name: string;
  desc: string;
  ic: IconName;
}

export interface OnlineMac {
  turler: Tur[];
  pref: MatchPref;
  table: TableId;
  kp: number;
  close: () => void;
  bilgi: (p: MatchPref) => void;
  kilitli: (t: TableId) => void;
  kpAz: (eksik: number) => void;
  ara: (p: MatchPref, t: TableId) => void;
}

const [X, Y, W, H] = [30, 42, 1220, 660];
/** Sekme genişlikleri adlarına göre (en uzun ad da küçülmeden sığar); araları 12. */
const SEKME_W: Record<MatchPref, number> = { short: 262, full: 258, elden: 326, cift: 290 };
const SEKME_H = 78;
const [KART_W, KART_H] = [280, 346];

const MASA: Record<TableId, { cuha: number; koyu: number; kenar: number; ic: IconName }> = {
  caylak: { cuha: 0x23935a, koyu: 0x176b41, kenar: 0x8a4f26, ic: 'dice' },
  esnaf: { cuha: 0x2384b8, koyu: 0x175f88, kenar: 0x8a4f26, ic: 'tea' },
  usta: { cuha: 0x7a4fd0, koyu: 0x563499, kenar: 0x5b3a22, ic: 'stars' },
  aga: { cuha: 0xb02a45, koyu: 0x7c1b30, kenar: 0xd9a944, ic: 'crown' },
};

/** Üstten görünen küçük masa: ahşap kenar, çuha, dört yanda taşlar, ortada masanın simgesi (kilitliyse karartılmış, kilitli). */
function masaResmi(s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, id: TableId, kilit: boolean) {
  const r = MASA[id];
  const R = h * 0.36;
  const [x0, y0] = [x - w / 2, y - h / 2];
  const g = s.add.graphics();
  const kutu = (renk: number, a: number, dx: number, dy: number, bw: number, bh: number, rr: number) => {
    g.fillStyle(renk, a);
    g.fillRoundedRect(x0 + dx, y0 + dy, bw, bh, rr);
  };
  kutu(0x000000, 0.3, 3, 8, w, h, R);
  kutu(r.kenar, 1, 0, 0, w, h, R);
  kutu(0xffffff, 0.2, R * 0.8, 3, w - R * 1.6, 4, 2);
  kutu(r.koyu, 1, 10, 10, w - 20, h - 20, R - 8);
  kutu(r.cuha, 1, 16, 15, w - 32, h - 32, R - 13);
  const taslar = (tx: number, ty: number, tw: number, th: number, n: number, dik: boolean) => {
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * ((dik ? th : tw) + 2);
      const [px, py] = [tx + (dik ? 0 : a) - tw / 2, ty + (dik ? a : 0) - th / 2];
      g.fillStyle(0xb99f6d, 1);
      g.fillRoundedRect(px, py + 2, tw, th, 2);
      g.fillStyle(0xfff6e2, 1);
      g.fillRoundedRect(px, py, tw, th, 2);
    }
  };
  taslar(x, y0 + 25, 11, 14, 5, false);
  taslar(x, y0 + h - 26, 11, 14, 5, false);
  taslar(x0 + 28, y, 14, 11, 3, true);
  taslar(x0 + w - 28, y, 14, 11, 3, true);
  if (kilit) kutu(0x06191b, 0.62, 0, 0, w, h + 6, R);
  const boy = h * (kilit ? 0.42 : 0.36);
  c.add([g, s.add.image(x, y, icon(kilit ? 'lock' : r.ic)).setDisplaySize(boy, boy)]);
}

/** "Giriş (para) 500": ortalı satır. */
function kpSatiri(s: Phaser.Scene, c: Kap, x: number, y: number, ad: string, n: number, px: number, renk: string) {
  const a = txt(s, 0, y, ad, px, UI.cream, 800).setOrigin(0, 0.5);
  const b = txt(s, 0, y, fmt(n), px, renk, 900).setOrigin(0, 0.5);
  const p = px * 1.15;
  const x0 = x - (a.width + 14 + p + b.width) / 2;
  c.add([a.setX(x0), s.add.image(x0 + a.width + 8 + p / 2, y, 'coin').setDisplaySize(p, p), b.setX(x0 + a.width + 14 + p)]);
}

function hap(s: Phaser.Scene, c: Kap, x: number, y: number, yazi: string, px: number, zemin: number, renk: string, kenar = 0) {
  const t = txt(s, x, y, yazi, px, renk, 900).setOrigin(0.5);
  const [w, h] = [t.width + 32 - kenar * 2, px + 18 - kenar * 2];
  const g = s.add.graphics();
  if (kenar) {
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(x - w / 2 - kenar, y - h / 2 - kenar, w + kenar * 2, h + kenar * 2, h / 2 + kenar);
  }
  g.fillStyle(zemin, 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, h / 2);
  c.add([g, t]);
}

/** Masa kartı. Dönen işlev kartı seçili / seçili değil boyar. */
function masaKarti(s: Phaser.Scene, c: Kap, x: number, y: number, t: (typeof TABLES)[number], kp: number, tap: () => void): (secili: boolean) => void {
  const lock = tableLockOf(t.id);
  const d = masaDurum(t.fee, kp, lock);
  const kilit = d === 'kilitli';
  const k = s.add.container(x, y);
  c.add(k);
  const g = s.add.graphics();
  const z = s.add.zone(KART_W / 2, KART_H / 2, KART_W, KART_H).setInteractive({ useHandCursor: true });
  const alt = s.add.container(0, 0); // seçime göre değişen kısım
  k.add(g);
  const cx = KART_W / 2;
  masaResmi(s, k, cx, 76, KART_W - 56, 108, t.id, kilit);
  k.add(txt(s, cx, 160, t.name, 32, kilit ? '#cfe0dc' : '#ffffff', 900).setOrigin(0.5));
  kpSatiri(s, k, cx, 200, 'Giriş', t.fee, 22, d === 'kpaz' ? UI.redHex : '#ffffff');
  if (kilit) kosullar(lock).forEach((o, i) => kosulSatiri(s, k, 22, 246 + i * 52, KART_W - 44, o.kisa, o, 20, 8));
  else kpSatiri(s, k, cx, 236, 'Pot en çok', potEnCok(t.fee), 23, UI.goldHex);
  k.add([alt, z]);
  pressable(z, tap, 21);
  return (secili) => {
    g.clear();
    const kutu = (renk: number, a: number, p: number, r: number) => {
      g.fillStyle(renk, a);
      g.fillRoundedRect(-p, -p, KART_W + p * 2, KART_H + p * 2, r);
    };
    if (secili) kutu(UI.gold, 0.22, 7, 27);
    kutu(secili ? UI.gold : 0x06191b, 1, secili ? 4 : 3, 24);
    kutu(secili ? 0x1f6168 : kilit ? 0x0d2f34 : 0x17474e, 1, 0, 21);
    g.fillStyle(0xffffff, kilit ? 0.02 : 0.05);
    g.fillRoundedRect(4, 4, KART_W - 8, KART_H * 0.3, 18);
    alt.removeAll(true);
    if (d === 'kpaz') hap(s, alt, cx, 296, `${fmt(t.fee - kp)} ${KP} eksik`, 21, 0x5a1f1c, '#ffb3a8');
    else if (secili) hap(s, alt, cx, 296, 'Seçildi', 21, UI.gold, '#3a2400');
    else if (!kilit) alt.add(txt(s, cx, 296, 'Seçmek için dokun', 19, UI.muted, 800).setOrigin(0.5));
    if (!kilit && yeniMi(t.id)) hap(s, alt, KART_W - 46, 2, 'YENİ', 18, 0x21a957, '#ffffff', 3);
  };
}

/** Pencereyi `c`ye çizer; dönen işlev o anki seçimi verir (yerinde yenileme için). */
export function onlineMacCiz(s: Phaser.Scene, c: Kap, o: OnlineMac): () => { pref: MatchPref; table: TableId } {
  let { pref, table } = o;
  const dim = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, o.close);
  const g = s.add.graphics();
  panel(g, X, Y, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
  c.add([dim, s.add.zone(X + W / 2, Y + H / 2, W, H).setInteractive(), g]);
  c.add(header(s, GAME_W / 2, Y, 'ONLINE MAÇ').setScale(1.15));
  c.add(new Button(s, X + W - 12, Y + 12, 56, 56, '', o.close, UI.red).setIcon(icon('close'), 26));
  c.add(txt(s, GAME_W / 2, Y + 50, 'Ne oynamak istiyorsun? Aynı türü seçenlerle eşleşirsin.', 19, UI.cream, 800).setOrigin(0.5));

  // tür sekmeleri: "i" sekmenin içinde, kendi dokunma alanı üstte (türü seçmez)
  const sekmeler: Button[] = [];
  let sx = X + 24;
  for (const t of o.turler) {
    const w = SEKME_W[t.id];
    const [x0, my] = [sx, Y + 74 + SEKME_H / 2];
    const b = new Button(s, x0 + w / 2, my, w, SEKME_H, '', () => {
      pref = t.id;
      boya();
    }, UI.slate, 18);
    sekmeler.push(b);
    c.add([b, s.add.image(x0 + 32, my - 3, icon(t.ic)).setDisplaySize(30, 30)]);
    c.add(fitText(txt(s, x0 + 56, my - 15, '', 21, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 4), t.name, w - 114, 21, 17, false));
    c.add(txt(s, x0 + 56, my + 13, t.desc, 17, UI.cream, 800).setOrigin(0, 0.5).setStroke('#06191b', 3));
    c.add(infoBadge(s, x0 + w - 32, my - 3, 20, () => o.bilgi(t.id)));
    sx += w + 12;
  }

  const kartlar = TABLES.map((t, i) =>
    masaKarti(s, c, X + 26 + i * 296, Y + 178, t, o.kp, () => {
      if (!tableLockOf(t.id).open) return o.kilitli(t.id);
      masaGoruldu(t.id);
      if (t.fee > o.kp) {
        boya();
        return o.kpAz(t.fee - o.kp);
      }
      table = t.id;
      boya();
    }),
  );
  const ok = s.add.graphics();
  ok.fillStyle(UI.gold, 1);
  for (let i = 1; i < TABLES.length; i++) ok.fillTriangle(X + 11 + i * 296, Y + 240, X + 11 + i * 296, Y + 270, X + 25 + i * 296, Y + 255);
  c.add(ok);

  // alt şerit: solda masa seviyesi (sunucu sayıyorsa), ortada Maç Ara, sağda seçimin özeti
  const v = onlineProgress();
  if (v) {
    c.add(s.add.image(X + 44, Y + 574, icon('globe')).setDisplaySize(24, 24).setTint(UI.gold));
    c.add(txt(s, X + 64, Y + 574, `${MASA_SEVIYE} ${v.level}`, 22, UI.goldHex, 900).setOrigin(0, 0.5));
  }
  c.add(txt(s, X + 32, Y + (v ? 608 : 591), 'Potu maçı kazanan alır', 19, UI.muted, 800).setOrigin(0, 0.5));
  c.add(new Button(s, GAME_W / 2, Y + 592, 380, 84, 'Maç Ara', () => o.ara(pref, table), UI.green, 30).setIcon(icon('globe'), 34));
  const ozet = txt(s, X + W - 32, Y + 574, '', 22, '#ffffff', 900).setOrigin(1, 0.5);
  const giris = txt(s, X + W - 32, Y + 608, '', 19, UI.muted, 800).setOrigin(1, 0.5);
  c.add([ozet, giris]);

  const boya = () => {
    o.turler.forEach((t, i) => sekmeler[i].setSelected(t.id === pref, UI.slate));
    TABLES.forEach((t, i) => kartlar[i](t.id === table));
    ozet.setText(`${o.turler.find((t) => t.id === pref)!.name} · ${TABLES.find((t) => t.id === table)!.name}`);
    giris.setText(`Giriş ${fmt(tableFee(table))} ${KP}`);
  };
  boya();
  return () => ({ pref, table });
}
