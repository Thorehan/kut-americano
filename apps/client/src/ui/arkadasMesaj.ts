import type Phaser from 'phaser';
import { HAZIR, HAZIR_MESAJLAR, hazirMesajText } from '@kut/core';
import type { PublicCard } from '@kut/core';
import { GAME_H, GAME_W, UI } from '../layout';
import { yeniAnahtar } from '../net/destek';
import type { FriendRow } from '../net/friends';
import { hazirGonder, hazirMesajlar, hazirOkundu, hazirYeni } from '../net/hazirmesaj';
import { kaydirma } from '../view/kurallar';
import { BALON_H, acilisKisi, hizliMesajlar, ikiSatir, konusmaDiz, konusmaOf, sonMesaj } from './arkadasMesajPlan';
import { Button } from './Button';
import { anahtarci } from './destekPlan';
import { icon } from './icons';
import { sayiBalonu } from './mesajDugme';
import { ownerPill } from './ownerMark';
import { parcaPencere } from './parcaGeri';
import { fitName, fitText, panel, popIn, popOut, txt } from './text';

/** Arkadaşlar penceresinin mesajlı hâli: solda arkadaşlar, sağda konuşma. Kurallar: arkadasMesajPlan.ts. */

type Kap = Phaser.GameObjects.Container;
type Yuz = (x: number, y: number, r: number, card: PublicCard | null, i: number, owner?: boolean) => void;

const TURKUAZ = 0x1f8a8a;
const SOL_X = 94;
const SOL_W = 400;
const X = 506;
const W = 680;
const UST = 162;
const RH = 84;
const SAYFADA = 4;
/** Konuşmanın göründüğü alan. */
const ALAN = { y: 246, h: 304 };
/** Üç mesaj değişince ya da mesaj gidince kısa süre dokunuş sayılmaz: ikinci dokunuş başka mesajı göndermesin. */
const KILIT_MS = 500;

export const MESAJ_NOT = `Önce çevrimiçi olanlar · en çok 100 arkadaş · mesajlar ${HAZIR.keepMs / 86_400_000} gün durur`;

const yaz = (s: Phaser.Scene, c: Kap, x: number, y: number, t: string, boy: number, renk: string, genis: number, ox = 0) => {
  const o = fitText(txt(s, x, y, '', boy, renk, 900).setOrigin(ox, 0.5), t, genis, boy, 13, false);
  c.add(o);
  return o;
};

/** Boş alan ya da satır: parmak burada basıp burada kalkarsa. */
const dokun = (z: Phaser.GameObjects.Zone, fn: () => void) => {
  let basili = false;
  return z
    .setOrigin(0)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', () => (basili = true))
    .on('pointerout', () => (basili = false))
    .on('pointerup', () => {
      if (!basili) return;
      basili = false;
      fn();
    });
};

export interface MesajKap {
  /** Pencerenin her çizimde boşaltılan gövdesi. */
  govde: Kap;
  yuz: Yuz;
  durum: (f: FriendRow) => { yazi: string; renk: string; nokta: number };
  uyar: (mesaj: string) => void;
  /** Kişi penceresini aç (ad ya da üç nokta). */
  kisi: (f: FriendRow, i: number) => void;
  /** Pencereyi baştan çiz. */
  ciz: () => void;
  canli: () => boolean;
}

export function mesajEkrani(s: Phaser.Scene, o: MesajKap): { ciz: (rows: FriendRow[]) => void; geri: () => boolean } {
  const c = o.govde;
  let sec = '';
  let sayfa = 0;
  let tumu = false;
  let giden: { ref: string; m: string } | null = null;
  let anahtar = anahtarci(yeniAnahtar);
  let kilit = 0;
  let sonUc = '';
  /** Konuşma sondan ne kadar yukarı kaydırılmış. */
  let yukari = 0;

  const kisiSec = (ref: string) => {
    if (sec === ref && !tumu) return;
    sec = ref;
    tumu = false;
    yukari = 0;
    sonUc = '';
    o.ciz();
  };

  const gonder = async (m: string) => {
    if (giden || Date.now() < kilit) return;
    const ref = sec;
    giden = { ref, m };
    tumu = false;
    yukari = 0;
    o.ciz();
    const r = await hazirGonder(ref, m, anahtar(`${ref}:${m}`)).catch(() => ({ ok: false as const, message: 'Gönderilemedi, yeniden dene.' }));
    giden = null;
    // gitmediyse aynı mesaj aynı anahtarla yeniden gider: yanıtı kaybolan gönderim iki kez düşmez
    if (r.ok) anahtar = anahtarci(yeniAnahtar);
    kilit = Date.now() + KILIT_MS;
    if (!o.canli()) return;
    if (!r.ok) o.uyar(r.message);
    o.ciz();
  };

  const mesajDugmesi = (x: number, y: number, w: number, h: number, m: string) => {
    const b = new Button(s, x, y, w, h, '', () => void gonder(m), TURKUAZ, 20).setHitSize(w + 8, h + 14);
    const metin = hazirMesajText(m);
    const t = txt(s, 0, -2, metin, 20, '#ffffff', 900, { align: 'center', lineSpacing: -2 }).setOrigin(0.5);
    if (t.width > w - 28) t.setText(ikiSatir(metin));
    b.add(t);
    if (giden) b.setEnabled(false);
    c.add(b);
  };

  const durumNoktasi = (x: number, y: number, renk: number) => c.add(s.add.graphics().fillStyle(0x06191b, 1).fillCircle(x, y, 9).fillStyle(renk, 1).fillCircle(x, y, 7));

  const solSatir = (f: FriendRow, i: number) => {
    const y = UST + (i % SAYFADA) * (RH + 8);
    const secili = f.ref === sec;
    const g = s.add.graphics();
    g.fillStyle(secili ? 0x1d5a5f : i % 2 ? 0x0c2c21 : 0x0a2427, 1).fillRoundedRect(SOL_X, y, SOL_W, RH, 14);
    if (secili) g.lineStyle(3, UI.gold, 1).strokeRoundedRect(SOL_X + 1.5, y + 1.5, SOL_W - 3, RH - 3, 13);
    c.add(g);
    o.yuz(SOL_X + 48, y + RH / 2, 28, f.card, i, !!f.owner);
    const d = o.durum(f);
    durumNoktasi(SOL_X + 70, y + RH / 2 + 22, d.nokta);
    const yeni = hazirYeni(f.ref);
    c.add(fitName(txt(s, SOL_X + 92, y + 28, '', 22, '#ffffff', 900).setOrigin(0, 0.5), f.card?.name ?? 'Oyuncu', yeni ? 246 : 290, 22));
    const son = sonMesaj(konusmaOf(hazirMesajlar()!, f.ref));
    yaz(s, c, SOL_X + 92, y + 57, son ?? d.yazi, 17, yeni ? '#ffffff' : son ? UI.muted : d.renk, 290);
    if (yeni) c.add(sayiBalonu(s, SOL_X + SOL_W - 28, y + 28, yeni));
    c.add(dokun(s.add.zone(SOL_X, y - 1, SOL_W, RH + 2), () => kisiSec(f.ref)));
  };

  const sayfaDugmeleri = (n: number) => {
    const son = Math.max(0, Math.ceil(n / SAYFADA) - 1);
    sayfa = Math.min(sayfa, son);
    if (!son) return;
    const dugme = (x: number, ic: 'back' | 'play', yon: number, acik: boolean) => {
      const b = new Button(s, x, 584, 64, 48, '', () => {
        sayfa += yon;
        o.ciz();
      }, UI.slate).setIcon(icon(ic), 22).setHitSize(110, 86);
      c.add(b.setEnabled(acik));
    };
    dugme(184, 'back', -1, sayfa > 0);
    dugme(404, 'play', 1, sayfa < son);
    yaz(s, c, 294, 584, `${sayfa + 1} / ${son + 1}`, 18, UI.cream, 90, 0.5);
  };

  const baslik = (f: FriendRow, i: number) => {
    c.add(s.add.graphics().fillStyle(0x0a2427, 1).fillRoundedRect(X, UST, W, 76, 14));
    o.yuz(X + 46, UST + 38, 28, f.card, i, !!f.owner);
    const d = o.durum(f);
    durumNoktasi(X + 68, UST + 60, d.nokta);
    const n = fitName(txt(s, X + 90, UST + 24, '', 24, '#ffffff', 900).setOrigin(0, 0.5), f.card?.name ?? 'Oyuncu', f.owner ? 230 : 330, 24);
    c.add(n);
    let lx = n.x + n.width + 12;
    if (f.owner) {
      const p = ownerPill(s, lx, UST + 25, 20, 11);
      c.add(p);
      lx += (p.getData('width') as number) + 10;
    }
    if (f.card) yaz(s, c, lx, UST + 26, `Seviye ${f.card.level}`, 16, UI.goldHex, 120);
    if (tumu) {
      yaz(s, c, X + 90, UST + 53, 'Dokunduğun mesaj hemen gider', 17, UI.cream, 440);
      c.add(new Button(s, X + W - 80, UST + 38, 132, 60, 'Geri', () => {
        tumu = false;
        o.ciz();
      }, UI.slate, 19).setIcon(icon('back'), 24).setHitSize(140, 86));
      return;
    }
    const a = yaz(s, c, X + 90, UST + 53, d.yazi, 17, d.renk, 300);
    if (f.prev) c.add(fitName(txt(s, a.x + a.width + 8, UST + 53, '', 15, UI.muted, 800).setOrigin(0, 0.5), `· eski adı: ${f.prev}`, X + W - 90 - (a.x + a.width + 8), 15));
    c.add(dokun(s.add.zone(X, UST, W - 88, 80), () => o.kisi(f, i)));
    c.add(new Button(s, X + W - 44, UST + 38, 60, 60, '⋯', () => o.kisi(f, i), UI.slate, 26).setHitSize(86, 86));
  };

  /** Konuşma: sığmazsa parmakla ya da tekerlekle kayar; en yeni mesaj altta görünür açılır. */
  const konusma = (f: FriendRow) => {
    c.add(s.add.graphics().fillStyle(0x06191b, 0.75).fillRoundedRect(X, ALAN.y, W, ALAN.h, 16));
    const l = konusmaOf(hazirMesajlar()!, f.ref);
    const bekleyen = giden?.ref === f.ref ? giden : null;
    if (!l.length && !bekleyen) {
      yaz(s, c, X + W / 2, 384, 'Henüz mesaj yok', 24, '#ffffff', 500, 0.5);
      yaz(s, c, X + W / 2, 416, 'Bir selam ver, oyuna girince görür.', 18, UI.muted, 560, 0.5);
      return;
    }
    const { satirlar, boy } = konusmaDiz(bekleyen ? [...l, { ref: f.ref, m: bekleyen.m, at: Date.now(), ben: true }] : l);
    const liste = s.add.container(0, 0).setName('konusma');
    satirlar.forEach((q, k) => {
      const y = ALAN.y + q.y;
      if ('gun' in q) return void yaz(s, liste, X + W / 2, y, q.gun, 16, UI.muted, 200, 0.5);
      const ben = !!q.x.ben;
      const gidiyor = !!bekleyen && k === satirlar.length - 1;
      const t = txt(s, 0, y + BALON_H / 2, hazirMesajText(q.x.m), 21, ben ? '#ffffff' : '#123c41', 800).setOrigin(0, 0.5);
      const w = t.width + 36;
      const x = ben ? X + W - 18 - w : X + 18;
      const g = s.add.graphics();
      g.fillStyle(ben ? 0x1f7a52 : 0xfff8ea, gidiyor ? 0.55 : 1).fillRoundedRect(x, y, w, BALON_H, { tl: 18, tr: 18, bl: ben ? 18 : 5, br: ben ? 5 : 18 });
      t.setX(x + 18);
      liste.add([g, t]);
      yaz(s, liste, ben ? x - 12 : x + w + 12, y + 24, gidiyor ? 'Gidiyor' : q.saat, 16, UI.muted, 90, ben ? 1 : 0);
    });
    c.add(liste);
    kaydir(liste, boy);
  };

  const kaydir = (liste: Kap, boy: number) => {
    const enCok = kaydirma(ALAN.h, boy, 0).enCok;
    if (!enCok) return;
    const mg = s.make.graphics({}, false);
    mg.fillStyle(0xffffff, 1).fillRect(X, ALAN.y + 4, W, ALAN.h - 8);
    liste.setMask(mg.createGeometryMask());
    const cubuk = s.add.graphics();
    const git = (v: number) => {
      const k = kaydirma(ALAN.h - 24, boy - 24, v);
      yukari = k.enCok - k.konum;
      liste.y = -k.konum;
      cubuk.clear();
      cubuk.fillStyle(0xffffff, 0.14).fillRoundedRect(X + W - 12, ALAN.y + 12, 7, ALAN.h - 24, 3.5);
      cubuk.fillStyle(UI.gold, 0.9).fillRoundedRect(X + W - 12, ALAN.y + 12 + k.cubukY, 7, k.cubuk, 3.5);
    };
    let tut: { y: number; konum: number } | null = null;
    const alan = s.add.zone(X, ALAN.y, W, ALAN.h).setOrigin(0).setInteractive();
    alan.on('pointerdown', (p: Phaser.Input.Pointer) => (tut = { y: p.worldY, konum: enCok - yukari }));
    alan.on('wheel', (_p: Phaser.Input.Pointer, _dx: number, dy: number) => git(enCok - yukari + dy * 0.6));
    const oynat = (p: Phaser.Input.Pointer) => tut && p.isDown && git(tut.konum - (p.worldY - tut.y));
    const birak = () => (tut = null);
    s.input.on('pointermove', oynat);
    s.input.on('pointerup', birak);
    s.input.on('pointerupoutside', birak);
    liste.once('destroy', () => {
      mg.destroy();
      s.input.off('pointermove', oynat);
      s.input.off('pointerup', birak);
      s.input.off('pointerupoutside', birak);
    });
    c.add([cubuk, alan]);
    git(enCok - yukari);
  };

  /** Üç mesaj yazılarının enine göre, yanında "Tümü". */
  const hizli = (f: FriendRow) => {
    const uc = hizliMesajlar(konusmaOf(hazirMesajlar()!, f.ref));
    const simdi = f.ref + uc.join();
    if (sonUc && sonUc !== simdi) kilit = Math.max(kilit, Date.now() + KILIT_MS);
    sonUc = simdi;
    const en = uc.map((m) => {
      const t = txt(s, 0, 0, ikiSatir(hazirMesajText(m)), 20, '#ffffff', 900);
      const w = t.width + 36;
      t.destroy();
      return w;
    });
    const pay = (532 - en.reduce((a, b) => a + b, 0)) / 3;
    let x = X;
    uc.forEach((m, i) => {
      const w = en[i] + pay;
      mesajDugmesi(x + w / 2, 594, w, 68, m);
      x += w + 8;
    });
    const b = new Button(s, X + W - 62, 594, 124, 68, 'Tümü', () => {
      tumu = true;
      o.ciz();
    }, UI.slate, 20).setHitSize(132, 82);
    if (giden) b.setEnabled(false);
    c.add(b);
  };

  return {
    /** Geri tuşu: "Tümü" açıksa konuşmaya döner. */
    geri() {
      if (!tumu) return false;
      tumu = false;
      o.ciz();
      return true;
    },
    ciz(rows) {
      const v = hazirMesajlar();
      if (!v) return;
      const refs = rows.map((f) => f.ref);
      if (!refs.includes(sec)) {
        sec = acilisKisi(v, refs);
        sayfa = Math.floor(refs.indexOf(sec) / SAYFADA);
        tumu = false;
        yukari = 0;
      }
      if (!tumu) void hazirOkundu(sec); // konuşma ekranda: gelenler okundu
      sayfaDugmeleri(rows.length);
      rows.forEach((f, i) => Math.floor(i / SAYFADA) === sayfa && solSatir(f, i));
      const i = refs.indexOf(sec);
      baslik(rows[i], i);
      if (tumu) HAZIR_MESAJLAR.forEach((m, k) => mesajDugmesi(X + 110 + (k % 3) * 230, 290 + Math.floor(k / 3) * 96, 220, 80, m.id));
      else {
        konusma(rows[i]);
        hizli(rows[i]);
      }
    },
  };
}

export interface KisiKap {
  depth: number;
  f: FriendRow;
  i: number;
  /** Yüzü verilen kaba çizer. */
  yuz: (kap: Kap, x: number, y: number, r: number) => void;
  durum: { yazi: string; renk: string; nokta: number };
  /** Şikâyet kapalıysa yok: düğmesi çizilmez. */
  sikayet?: () => void;
  engelle: () => void;
  cikar: () => void;
}

/** Arkadaşın küçük penceresi: sayıları ve şikâyet et, engelle, arkadaşlıktan çıkar. */
export function kisiPenceresi(s: Phaser.Scene, o: KisiKap): void {
  const c = s.add.container(0, 0).setDepth(o.depth);
  const kapat = (sonra?: () => void) => {
    birak();
    popOut(s, c, sonra);
  };
  const birak = parcaPencere(s, () => kapat());
  c.once('destroy', birak);
  c.add(s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.5).setOrigin(0).setInteractive());
  const w = 600;
  const h = o.sikayet ? 442 : 362;
  const x = GAME_W / 2 - w / 2;
  const y = GAME_H / 2 - h / 2;
  const g = s.add.graphics();
  panel(g, x, y, w, h, 22, UI.panel, 1, UI.gold, 1);
  c.add([g, new Button(s, x + w - 10, y + 10, 46, 46, '', () => kapat(), UI.red).setIcon(icon('close'), 22).setHitSize(86, 86)]);
  o.yuz(c, x + 80, y + 82, 44);
  c.add(s.add.graphics().fillStyle(0x06191b, 1).fillCircle(x + 114, y + 116, 9).fillStyle(o.durum.nokta, 1).fillCircle(x + 114, y + 116, 7));
  const k = o.f.card;
  c.add(fitName(txt(s, x + 144, y + 66, '', 30, '#ffffff', 900).setOrigin(0, 0.5), k?.name ?? 'Oyuncu', 380, 30));
  yaz(s, c, x + 144, y + 102, `${k ? `Seviye ${k.level} · ` : ''}${o.durum.yazi.split(' · ')[0]}`, 19, o.durum.renk, 400);
  const sayilar: [string, number | undefined][] = [['Oyun', k?.games], ['Galibiyet', k?.wins], ['Rozet', k?.badges]];
  sayilar.forEach(([ad, n], i) => {
    const bx = x + 28 + i * 184;
    c.add(s.add.graphics().fillStyle(0x06191b, 0.75).fillRoundedRect(bx, y + 148, 176, 84, 14));
    yaz(s, c, bx + 88, y + 172, ad, 16, UI.muted, 150, 0.5);
    yaz(s, c, bx + 88, y + 204, n === undefined ? '-' : n.toLocaleString('tr-TR'), 28, UI.goldHex, 150, 0.5);
  });
  const dugme = (dx: number, dy: number, dw: number, t: string, renk: number, fn: () => void) => {
    const b = new Button(s, dx, dy, dw, 68, t, () => kapat(fn), renk, 21).setHitSize(dw + 8, 78);
    c.add(b);
    return b;
  };
  const sol = x + 28 + 133;
  const sag = x + w - 28 - 133;
  dugme(sag, y + 290, 266, 'Engelle', UI.red, o.engelle).setIcon(icon('lock'), 24);
  if (o.sikayet) {
    dugme(sol, y + 290, 266, 'Şikâyet et', UI.slate, o.sikayet).setIcon(icon('shield'), 24);
    dugme(GAME_W / 2, y + 370, 544, 'Arkadaşlıktan çıkar', UI.slate, o.cikar);
  } else dugme(sol, y + 290, 266, 'Arkadaşlıktan çıkar', UI.slate, o.cikar);
  popIn(s, c);
}
