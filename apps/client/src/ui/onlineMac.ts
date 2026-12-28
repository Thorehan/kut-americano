import Phaser from 'phaser';
import { tableFee, type MasaId, type MasaTanimi, type MatchPref } from '@kut/core';
import { onlineProgress } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { masaKilidi } from '../masalar';
import { KP } from '../profile';
import { haptic, sfx } from '../sfx';
import { tileKey } from '../textures';
import { kaydirma } from '../view/kurallar';
import { KAYMA_ESIK, siraGoster, siraKarti, siraKonum, siraOlcu, siraSavrul, turElleri, turKarti, type Sira } from '../view/macAra';
import { MASA_SEVIYE, kosullar, masaDurum, potEnCok } from '../view/masaKilit';
import { Button } from './Button';
import { infoBadge } from './handsInfo';
import { howToExample } from './howToExamples';
import { type IconName, icon } from './icons';
import { kosulSatiri, masaGoruldu, yeniMi } from './masaKilidi';
import { fmt } from './rewards';
import { header, onTap, panel, pressable, txt } from './text';
import { DUR, EASE, HAPTIC, decorative, dur } from './tokens';

// Online Maç penceresi, iki adım: önce tür (dört geniş kart, eller taşlarla), sonra masa (yana kayan kartlar) ve Maç Ara.
// Yalnız çizim ve seçim; arama, kilit açıklaması ve kayıt MenuScene'de, hesap view/macAra.ts'te.

type Kap = Phaser.GameObjects.Container;

export interface Tur {
  id: MatchPref;
  name: string;
  /** Tahmini süre ("~15 dk"). */
  time: string;
  ic: IconName;
}

export type Adim = 'tur' | 'masa';

export interface Secim {
  pref: MatchPref;
  table: MasaId;
  adim: Adim;
  /** Masa sırasının kaydırması; yoksa seçili masa görünür açılır. */
  kay?: number;
  /** Oyuncu bir türü daha önce seçti mi ("Son seçtiğin" etiketi). */
  secti: boolean;
}

export interface OnlineMac extends Secim {
  turler: Tur[];
  /** Gösterilen masalar, ücret sırasıyla. */
  masalar: readonly MasaTanimi[];
  kp: number;
  close: () => void;
  bilgi: (p: MatchPref) => void;
  kilitli: (t: MasaId) => void;
  /** `yer`: uyarının masa adımındaki yeri (adım değişince onunla gider). */
  kpAz: (eksik: number, yer: { kap: Kap; y: number }) => void;
  ara: (p: MatchPref, t: MasaId) => void;
}

const [X, Y, W, H] = [30, 42, 1220, 660];
/** Türün rengi: başlıktaki simgenin yuvarlağı. Tür kartının başlığı ile masa adımındaki tür başlığı aynı. Beyaz simge üstünde seçilsin (en az 3:1). */
export const TUR_RENK: Record<MatchPref, number> = { short: 0x278250, full: 0x2d68b8, elden: 0xc76a12, cift: 0x8a55ec };
/** Tür başlığı ana menü kartları gibi: krem taş, altında taşın kalınlığı (`dudak`), koyu yazı. */
const BASLIK = { zemin: 0xfff8ea, dudak: 0xcdb98e, yazi: '#123c41', alt: '#4d6b68' };
const [KART_W, KART_H, KART_Y] = [258, 356, Y + 126];
/** Kart sırasının altındaki konum çizgisi ve Maç Ara düğmesi. */
const [CIZGI_Y, CIZGI_H, ARA_Y, ARA_H] = [KART_Y + KART_H + 18, 6, Y + 588, 84];
/** "… KP daha gerekli" uyarısının yeri: konum çizgisi ile Maç Ara düğmesi arasındaki boş bant. */
export const MAC_UYARI_BANDI = { ust: CIZGI_Y + CIZGI_H, alt: ARA_Y - ARA_H / 2 };
export const MAC_UYARI_Y = (MAC_UYARI_BANDI.ust + MAC_UYARI_BANDI.alt) / 2;
/** Adım değişince yeni adım bu kadar süre dokunuş almaz: çift dokunuş alttaki masayı ya da Maç Ara'yı tetiklemesin. */
const GECIS_KORUMA = 300;

/** `tel`: kenarın ortasındaki ince çizgi; `tas`: kenardaki sekiz süsün rengi; `desen`: çuhadaki küçük silik baklavaların rengi. */
const MASA: Record<MasaId, { cuha: number; koyu: number; kenar: number; ic: IconName; tel?: number; tas?: number; desen?: number }> = {
  caylak: { cuha: 0x23935a, koyu: 0x176b41, kenar: 0x8a4f26, ic: 'dice' },
  esnaf: { cuha: 0x2384b8, koyu: 0x175f88, kenar: 0x8a4f26, ic: 'tea' },
  usta: { cuha: 0x7a4fd0, koyu: 0x563499, kenar: 0x5b3a22, ic: 'stars' },
  ustabasi: { cuha: 0xc0741f, koyu: 0x8a4f12, kenar: 0x5b3a22, ic: 'tokmak', tel: 0xd3dbe6, desen: 0xffe2a8 },
  aga: { cuha: 0xb02a45, koyu: 0x7c1b30, kenar: 0xd9a944, ic: 'crown' },
  pasa: { cuha: 0x24408f, koyu: 0x162a63, kenar: 0xf0bd48, ic: 'sorguc', tel: 0x1d357c, tas: 0xfff3c4, desen: 0xffe2a8 },
};

/** Üstten görünen küçük masa: ahşap kenar, çuha, dört yanda taşlar, ortada masanın simgesi (kilitliyse karartılmış, kilitli). */
function masaResmi(s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, id: MasaId, kilit: boolean) {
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
  if (r.tel !== undefined) g.lineStyle(3, r.tel, 1).strokeRoundedRect(x0 + 5, y0 + 5, w - 10, h - 10, R - 4);
  if (r.tas !== undefined) {
    const k = (R - 5) * Math.SQRT1_2;
    const yer = [-1, 1].flatMap((i) => [[i * (w / 2 - 5), 0], [0, i * (h / 2 - 5)], ...[-1, 1].map((j) => [i * (w / 2 - R + k), j * (h / 2 - R + k)])]);
    for (const [dx, dy] of yer) {
      g.fillStyle(r.koyu, 1).fillCircle(x + dx, y + dy, 5);
      g.fillStyle(r.tas, 1).fillCircle(x + dx, y + dy, 3.4);
    }
  }
  kutu(r.koyu, 1, 10, 10, w - 20, h - 20, R - 8);
  kutu(r.cuha, 1, 16, 15, w - 32, h - 32, R - 13);
  if (r.desen !== undefined) {
    // taşların içinde kalan alan: köşelere taşmaz
    g.fillStyle(r.desen, 0.16);
    for (let j = -1; j <= 1; j++)
      for (let i = -4; i <= 4; i++) {
        const [px, py] = [x + i * 15 + (j ? 7.5 : 0), y + j * 13];
        if (Math.abs(px - x) <= 60) g.fillPoints([[px, py - 5], [px + 4, py], [px, py + 5], [px - 4, py]].map(([a, b]) => new Phaser.Math.Vector2(a, b)), true);
      }
  }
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

type Kutu = (renk: number, x: number, y: number, w: number, h: number, r: number, a?: number) => void;
const kutucu = (g: Phaser.GameObjects.Graphics): Kutu => (renk, x, y, w, h, r, a = 1) => void g.fillStyle(renk, a).fillRoundedRect(x, y, w, h, r);

/** Tür simgesi, kendi renginde yuvarlakta. */
function turSimgesi(s: Phaser.Scene, g: Phaser.GameObjects.Graphics, t: Tur, x: number, y: number) {
  g.fillStyle(TUR_RENK[t.id], 1).fillCircle(x, y, 20);
  return s.add.image(x, y, icon(t.ic)).setDisplaySize(26, 26);
}

const elYazisi = (t: Tur) => `${turElleri(t.id).length} el · ${t.time}`;

/** Elin örnek taşları yan yana; kendi kutucuğunda. Dönen: kutunun genişliği. */
function elTaslari(s: Phaser.Scene, c: Kap, g: Phaser.GameObjects.Graphics, ad: string, x: number, y: number, k: number): number {
  const [tw, th] = [104 * k, 144 * k];
  const perler = howToExample(ad).slice(0, ad === 'Çift Eli' ? 3 : undefined); // beş çift bu kutuya sığmaz; tamamı "i"de
  const en = perler.reduce((n, p) => n + p.length * (tw + 2) + 8, 12);
  kutucu(g)(0x0c2f34, x, y, en, th + 18, 12);
  let px = x + 10;
  for (const p of perler) {
    p.forEach((t, j) => c.add(s.add.image(px + tw / 2 + j * (tw + 2), y + 9 + th / 2, tileKey(t)).setScale(k)));
    px += p.length * (tw + 2) + 8;
  }
  return en;
}

/** Bütün elleri aynı olan türün (Elden Bitme, Çift Eli) büyük örneği, ortalanmış. */
function tekEl(s: Phaser.Scene, c: Kap, ad: string, cx: number, cy: number) {
  const k = 0.43;
  const [tw, th] = [104 * k, 144 * k];
  const perler = howToExample(ad);
  const sutun = ad === 'Çift Eli' ? perler.length : 2;
  const ara = sutun > 2 ? 14 : 28;
  const satir = Math.ceil(perler.length / sutun);
  for (let r = 0; r < satir; r++) {
    const sira = perler.slice(r * sutun, (r + 1) * sutun);
    const en = sira.reduce((n, p) => n + p.length * (tw + 2) - 2 + ara, -ara);
    const py = cy + (r - (satir - 1) / 2) * (th + 8);
    let px = cx - en / 2;
    for (const p of sira) {
      p.forEach((t, j) => c.add(s.add.image(px + tw / 2 + j * (tw + 2), py, tileKey(t)).setScale(k)));
      px += p.length * (tw + 2) - 2 + ara;
    }
  }
}

/** 1. adım: dört tür, ikişer ikişer. Karta dokunmak türü seçer ve masalara geçer. */
function turAdimi(s: Phaser.Scene, c: Kap, o: OnlineMac, son: MatchPref | null, sec: (p: MatchPref) => void) {
  c.add(txt(s, GAME_W / 2, Y + 50, 'Ne oynamak istiyorsun?', 24, UI.cream, 900).setOrigin(0.5));
  const [w, h, bas] = [576, 268, 62];
  o.turler.forEach((t, i) => {
    const [x, y] = [X + 26 + (i % 2) * 592, Y + 82 + Math.floor(i / 2) * (h + 18)];
    const g = s.add.graphics();
    const kutu = kutucu(g);
    kutu(0x06191b, x, y + 5, w, h, 22, 0.55);
    kutu(0x17474e, x, y, w, h, 22);
    g.fillStyle(BASLIK.dudak, 1).fillRect(x, y + bas / 2, w, bas / 2 + 4);
    g.fillStyle(BASLIK.zemin, 1).fillRoundedRect(x, y, w, bas, { tl: 22, tr: 22, bl: 0, br: 0 });
    c.add([g, turSimgesi(s, g, t, x + 35, y + bas / 2)]);
    c.add(txt(s, x + 66, y + bas / 2, t.name, 26, BASLIK.yazi, 900).setOrigin(0, 0.5));
    c.add(txt(s, x + w - 72, y + bas / 2, elYazisi(t), 21, BASLIK.alt, 800).setOrigin(1, 0.5));
    const { tek, satirlar, kalan, son: sonEl } = turKarti(t.id);
    if (tek) {
      tekEl(s, c, tek, x + w / 2, y + bas + 82);
      c.add(txt(s, x + 24, y + h - 27, `${turElleri(t.id).length} elin hepsi ${tek}${t.id === 'cift' ? ' · puanlar ×2' : ''}`, 20, UI.muted, 800).setOrigin(0, 0.5));
    }
    satirlar.forEach((eller, r) => {
      const y0 = y + bas + 16 + r * 75;
      let px = x + 16;
      for (const ad of eller) px += elTaslari(s, c, g, ad, px, y0, 0.31) + 8;
      if (kalan && r) c.add(txt(s, px + 8, y0 + 31, `ve ${kalan} el daha,\nsonu ${sonEl}`, 20, UI.cream, 800, { lineSpacing: 4 }).setOrigin(0, 0.5));
    });
    if (t.id === son) hap(s, c, x + w - 90, y + h - 27, 'Son seçtiğin', 18, UI.gold, '#3a2400', 3);
    const z = s.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    pressable(z, () => sec(t.id), 22);
    c.add([z, ...infoBadge(s, x + w - 34, y + bas / 2, 20, () => o.bilgi(t.id))]);
  });
}

/** Masa kartı; dokunuşu sıra yönetir. Dönen işlev kartı seçili / seçili değil boyar. */
function masaKarti(s: Phaser.Scene, k: Kap, t: MasaTanimi, o: OnlineMac): (secili: boolean) => void {
  const lock = masaKilidi(t.id);
  const d = masaDurum(t.fee, o.kp, lock);
  const kilit = d === 'kilitli';
  const g = s.add.graphics();
  const alt = s.add.container(0, 0); // seçime göre değişen kısım
  k.add(g);
  const cx = KART_W / 2;
  masaResmi(s, k, cx, 76, KART_W - 52, 104, t.id, kilit);
  k.add(txt(s, cx, 160, t.name, 31, kilit ? '#cfe0dc' : '#ffffff', 900).setOrigin(0.5));
  kpSatiri(s, k, cx, 200, 'Giriş', t.fee, 22, d === 'kpaz' ? UI.redHex : '#ffffff');
  if (kilit) {
    let y = 248 - 52;
    for (const q of kosullar(t.id, lock, o.masalar)) kosulSatiri(s, k, 20, (y += q.kisa.includes('\n') ? 76 : 52), KART_W - 40, q.kisa, q, 20, 8);
  } else kpSatiri(s, k, cx, 238, 'Pot en çok', potEnCok(t.fee), 22, UI.goldHex);
  k.add(alt);
  return (secili) => {
    g.clear();
    const kutu = kutucu(g);
    const cerceve = (renk: number, p: number, r: number, a = 1) => kutu(renk, -p, -p, KART_W + p * 2, KART_H + p * 2, r, a);
    if (secili) cerceve(UI.gold, 7, 27, 0.22);
    cerceve(secili ? UI.gold : 0x06191b, secili ? 4 : 3, 24);
    cerceve(secili ? 0x1f6168 : kilit ? 0x0d2f34 : 0x17474e, 0, 21);
    kutu(0xffffff, 4, 4, KART_W - 8, KART_H * 0.3, 18, kilit ? 0.02 : 0.05);
    alt.removeAll(true);
    if (d === 'kpaz') hap(s, alt, cx, 302, `${fmt(t.fee - o.kp)} ${KP} eksik`, 21, 0x5a1f1c, '#ffb3a8');
    else if (secili) hap(s, alt, cx, 302, 'Seçildi', 21, UI.gold, '#3a2400');
    else if (!kilit) alt.add(txt(s, cx, 302, 'Seçmek için dokun', 19, UI.muted, 800).setOrigin(0.5));
    if (!kilit && yeniMi(t.id)) hap(s, alt, KART_W - 42, 2, 'YENİ', 18, 0x21a957, '#ffffff', 3);
  };
}

/**
 * Masa kartları tek sırada; sığmazsa parmakla, tekerlekle kayar. Dokunuş sıranın tek alanından gelir: parmak
 * KAYMA_ESIK'ten çok oynadıysa kaydırmadır, masa seçilmez; süzülen sırayı durduran dokunuş da seçmez.
 */
function masaSirasi(s: Phaser.Scene, c: Kap, o: OnlineMac, table: MasaId, kay: number | undefined, dokun: (t: MasaTanimi) => void) {
  const sira: Sira = { x: X + 12, gor: W - 24, n: o.masalar.length, w: KART_W, ara: 20, pay: 28 };
  const { ilk, icerik, enCok } = siraOlcu(sira);
  const adimW = sira.w + sira.ara;
  const list = s.add.container(0, 0).setName('masa-sirasi');
  c.add(list);
  const kaplar = o.masalar.map((_, i) => s.add.container(ilk + i * adimW, KART_Y));
  list.add(kaplar);
  const kartlar = o.masalar.map((t, i) => masaKarti(s, kaplar[i], t, o));
  const ok = s.add.graphics().fillStyle(UI.gold, 1);
  for (let i = 1; i < o.masalar.length; i++) {
    const x = ilk + i * adimW - sira.ara;
    ok.fillTriangle(x + 5, KART_Y + 62, x + 5, KART_Y + 90, x + 16, KART_Y + 76);
  }
  list.add(ok);

  const st = { v: enCok ? siraGoster(sira, siraKonum(sira, kay ?? 0), Math.max(0, o.masalar.findIndex((t) => t.id === table))) : 0 };
  if (enCok && kay !== undefined) st.v = siraKonum(sira, kay); // yerinde yenileme: oyuncunun bıraktığı yer
  const ust = s.add.graphics();
  c.add(ust);
  const ciz = () => {
    list.x = -st.v;
    list.setData('kaydir', { konum: st.v, enCok });
    ust.clear();
    if (!enCok) return;
    // kenarda devam eden kart pencere zeminine karışır; altta ince konum çizgisi
    const [y, h, w] = [KART_Y - 20, KART_H + 34, 5];
    for (let j = 0; j < 9; j++) {
      ust.fillStyle(UI.panel, 0.11 * (j + 1));
      if (st.v < enCok - 1) ust.fillRect(sira.x + sira.gor - 45 + j * w, y, w, h);
      if (st.v > 1) ust.fillRect(sira.x + 40 - j * w, y, w, h);
    }
    const yol = 240;
    const k = kaydirma(yol, (yol * icerik) / sira.gor, (st.v * yol) / sira.gor);
    const kutu = kutucu(ust);
    kutu(0x000000, GAME_W / 2 - yol / 2, CIZGI_Y, yol, CIZGI_H, 3, 0.25);
    kutu(UI.stroke, GAME_W / 2 - yol / 2 + k.cubukY, CIZGI_Y, k.cubuk, CIZGI_H, 3);
  };
  if (enCok) {
    const m = s.make.graphics({}, false);
    m.fillStyle(0xffffff, 1).fillRect(sira.x, KART_Y - 20, sira.gor, KART_H + 34);
    list.setMask(m.createGeometryMask());
    list.once('destroy', () => m.destroy());
  }
  ciz();

  const alan = s.add.zone(sira.x, KART_Y - 8, sira.gor, KART_H + 16).setOrigin(0).setInteractive({ useHandCursor: true });
  c.add(alan);
  let tut: { id: number; x: number; konum: number; kart: number; kaydi: boolean; iz: { t: number; x: number }[] } | null = null;
  let golge: Phaser.GameObjects.Graphics | null = null;
  const golgeSil = () => {
    golge?.destroy();
    golge = null;
  };
  const his = () => {
    sfx.select();
    haptic(HAPTIC.light);
  };
  alan.on('pointerdown', (p: Phaser.Input.Pointer) => {
    if (tut && p.id !== tut.id && s.input.manager.pointers[tut.id]?.isDown) return; // ikinci parmak
    golgeSil();
    const suzuluyor = s.tweens.isTweening(st);
    s.tweens.killTweensOf(st);
    const kart = suzuluyor ? -1 : siraKarti(sira, st.v, p.worldX);
    tut = { id: p.id, x: p.worldX, konum: st.v, kart, kaydi: false, iz: [{ t: performance.now(), x: p.worldX }] };
    if (kart < 0) return;
    golge = s.add.graphics().fillStyle(0x000000, 0.16).fillRoundedRect(0, 0, KART_W, KART_H, 21);
    kaplar[kart].add(golge);
    if (!enCok) his();
  });
  const oynat = (p: Phaser.Input.Pointer) => {
    if (!tut || p.id !== tut.id) return;
    const dx = p.worldX - tut.x;
    if (!tut.kaydi && Math.abs(dx) > KAYMA_ESIK) {
      tut.kaydi = true;
      golgeSil();
      tut.x += Math.sign(dx) * KAYMA_ESIK; // eşik kadar kaymış sıçramasın
    }
    if (!tut.kaydi || !enCok) return;
    st.v = siraKonum(sira, tut.konum - (p.worldX - tut.x));
    tut.iz.push({ t: performance.now(), x: p.worldX });
    if (tut.iz.length > 5) tut.iz.shift();
    ciz();
  };
  const birak = (p: Phaser.Input.Pointer) => {
    if (!tut || p.id !== tut.id) return;
    const { kart, kaydi, iz } = tut;
    tut = null;
    golgeSil();
    if (!kaydi) {
      const uzerinde = p.worldY >= alan.y && p.worldY <= alan.y + alan.height;
      if (kart < 0 || !uzerinde || siraKarti(sira, st.v, p.worldX) !== kart) return;
      if (enCok) his();
      return dokun(o.masalar[kart]);
    }
    const simdi = performance.now();
    const ms = simdi - iz[0].t;
    if (!enCok || ms <= 0 || simdi - iz[iz.length - 1].t > 80) return; // parmak durup kalktı: süzülme yok
    const v = siraSavrul(sira, st.v, (iz[0].x - p.worldX) / ms);
    if (Math.abs(v - st.v) < 2) return;
    if (!decorative()) return;
    s.tweens.add({ targets: st, v, duration: 420, ease: 'Cubic.easeOut', onUpdate: ciz });
  };
  if (enCok)
    alan.on('wheel', (_p: Phaser.Input.Pointer, dx: number, dy: number) => {
      s.tweens.killTweensOf(st);
      st.v = siraKonum(sira, st.v + (dy || dx) * 0.6);
      ciz();
    });
  s.input.on('pointermove', oynat);
  s.input.on('pointerup', birak);
  s.input.on('pointerupoutside', birak);
  alan.once('destroy', () => {
    s.tweens.killTweensOf(st);
    s.input.off('pointermove', oynat);
    s.input.off('pointerup', birak);
    s.input.off('pointerupoutside', birak);
  });
  return { boya: (t: MasaId) => o.masalar.forEach((m, i) => kartlar[i](m.id === t)), konum: () => st.v };
}

/** Pencerenin çağırana açtığı kısım: o anki seçim (yerinde yenileme için) ve Android geri tuşu. */
export interface OnlineMacPenceresi {
  secim: () => Secim;
  /** Masa adımındaysa tür adımına döner (true); tür adımında false. */
  geri: () => boolean;
}

/** Pencereyi `c`ye çizer. */
export function onlineMacCiz(s: Phaser.Scene, c: Kap, o: OnlineMac): OnlineMacPenceresi {
  let { pref, table, adim, kay, secti } = o;
  const dim = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, o.close);
  const g = s.add.graphics();
  panel(g, X, Y, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
  const govde = s.add.container(0, 0); // adımın içeriği
  c.add([dim, s.add.zone(X + W / 2, Y + H / 2, W, H).setInteractive(), g, govde]);
  c.add(header(s, GAME_W / 2, Y, 'ONLINE MAÇ').setScale(1.15));
  c.add(new Button(s, X + W - 12, Y + 12, 56, 56, '', o.close, UI.red).setIcon(icon('close'), 26).setHitSize(88, 88));

  let konum: (() => number) | null = null;

  const masaAdimi = (ic: Kap) => {
    const t = o.turler.find((x) => x.id === pref)!;
    const [bx, by, bh] = [X + 110, Y + 38, 64];
    const my = by + bh / 2;
    ic.add(new Button(s, X + 62, my, 64, 60, '', () => gec('tur'), UI.slate).setIcon(icon('back'), 28).setHitSize(88, 88));
    const ad = txt(s, bx + 62, my, t.name, 26, BASLIK.yazi, 900).setOrigin(0, 0.5);
    const alt = txt(s, bx + 62 + ad.width + 18, my, elYazisi(t), 21, BASLIK.alt, 800).setOrigin(0, 0.5);
    const bw = 62 + ad.width + 18 + alt.width + 76;
    const zemin = s.add.graphics();
    const kutu = kutucu(zemin);
    kutu(BASLIK.dudak, bx, by + 4, bw, bh, 18);
    kutu(BASLIK.zemin, bx, by, bw, bh, 18);
    ic.add([zemin, ad, alt, turSimgesi(s, zemin, t, bx + 33, my), ...infoBadge(s, bx + bw - 36, my, 20, () => o.bilgi(pref))]);
    ic.add(txt(s, X + W - 74, my - 15, 'Masanı seç', 22, UI.cream, 900).setOrigin(1, 0.5));
    ic.add(txt(s, X + W - 74, my + 15, 'Aynı türü seçenlerle eşleşirsin.', 19, UI.muted, 800).setOrigin(1, 0.5));

    const sira = masaSirasi(s, ic, o, table, kay, (m) => {
      if (!masaKilidi(m.id).open) return o.kilitli(m.id);
      masaGoruldu(m.id);
      if (m.fee > o.kp) {
        boya();
        return o.kpAz(m.fee - o.kp, { kap: ic, y: MAC_UYARI_Y });
      }
      table = m.id;
      boya();
    });
    konum = sira.konum;

    // alt şerit: solda masa seviyesi (sunucu sayıyorsa), ortada Maç Ara, sağda seçimin özeti
    const v = onlineProgress();
    if (v) {
      ic.add(s.add.image(X + 44, Y + 566, icon('globe')).setDisplaySize(24, 24).setTint(UI.gold));
      ic.add(txt(s, X + 64, Y + 566, `${MASA_SEVIYE} ${v.level}`, 22, UI.goldHex, 900).setOrigin(0, 0.5));
    }
    ic.add(txt(s, X + 32, Y + (v ? 602 : 585), 'Potu maçı kazanan alır', 19, UI.muted, 800).setOrigin(0, 0.5));
    ic.add(new Button(s, GAME_W / 2, ARA_Y, 380, ARA_H, 'Maç Ara', () => o.ara(pref, table), UI.green, 30).setIcon(icon('globe'), 34));
    const ozet = txt(s, X + W - 32, Y + 566, '', 22, '#ffffff', 900).setOrigin(1, 0.5);
    const giris = txt(s, X + W - 32, Y + 602, '', 19, UI.muted, 800).setOrigin(1, 0.5);
    ic.add([ozet, giris]);
    const boya = () => {
      sira.boya(table);
      ozet.setText(`${t.name} · ${o.masalar.find((m) => m.id === table)!.name}`);
      giris.setText(`Giriş ${fmt(tableFee(table))} ${KP}`);
    };
    boya();
  };

  const ciz = (yon: number) => {
    konum = null;
    govde.removeAll(true);
    const ic = s.add.container(0, 0);
    govde.add(ic);
    if (adim === 'masa') masaAdimi(ic);
    else
      turAdimi(s, ic, o, secti ? pref : null, (p) => {
        pref = p;
        secti = true;
        gec('masa');
      });
    if (!yon) return;
    ic.setAlpha(0);
    s.tweens.add({ targets: ic, alpha: 1, duration: dur(DUR.base), ease: EASE.out });
    if (decorative()) s.tweens.add({ targets: ic.setX(28 * yon), x: 0, duration: DUR.slow, ease: EASE.out });
    const perde = s.add.zone(X + W / 2, Y + H / 2, W, H).setInteractive();
    govde.add(perde);
    // gerçek saatle: ilk açılışta kare takılırsa oyun saati geride kalır, koruma uzayıp Maç Ara'ya dokunuşu yutar
    setTimeout(() => perde.destroy(), GECIS_KORUMA);
  };
  const gec = (a: Adim) => {
    kay = konum?.() ?? kay;
    adim = a;
    ciz(a === 'masa' ? 1 : -1);
  };
  ciz(0);
  return {
    secim: () => ({ pref, table, adim, kay: konum?.() ?? kay, secti }),
    geri: () => {
      if (adim === 'tur') return false;
      gec('tur');
      return true;
    },
  };
}
