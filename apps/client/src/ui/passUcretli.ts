import Phaser from 'phaser';
import { PASS, PASS_PIECE_NAME, emoteText, ucretliOdul, type IlkView, type PassTheme, type PassView } from '@kut/core';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { syncState } from '../account';
import { sonGun } from '../gun';
import { ilkDurum } from '../ilkOdul';
import { passEki } from '../passEk';
import { biletAl, biletKullan, passDaysLeft, refreshPass, ucretliBekleyen, type BiletSonuc } from '../pass';
import { levelOf, profile, THEMES, xpForLevel, type ThemeItem } from '../profile';
import { sfx } from '../sfx';
import { createThemePreviews, rackLookTexture } from '../textures';
import { anaBirlesir, anaBirlesti, anaParcalar, kademeOdulu, type UcretliOdul } from '../ucretliYol';
import { Button } from './Button';
import { groove } from './hud';
import { icon } from './icons';
import { openProtect } from './koru';
import { WINTER_NAME } from './kisCiz';
import { showNotice } from './notice';
import { PARCA_OLCEK, dilimDoku, dilimKayma, esyaBoy, yapbozDoku } from './parcaCiz';
import { birlestirAni } from './parcaKutusu';
import { CELL_ART, drawPiece, drawSet, ekCiz, emotePic, esyaCiz, monthName, sozBalonu } from './passCiz';
import { shownProviders } from './saglayici';
import { fitText, header, onTap, panel, popIn, star8, txt } from './text';
import { faceImage } from './yuzCiz';

/**
 * Küt Pass'in ücretli yolu: kilitli ve açık hâli, ana parçalar, bilet pencereleri. Yalnız sunucu `paid` alanını
 * gönderince çizilir (`ucretliGorunur`); göndermezse pass.ts eski "yakında" hâlini gösterir. Satın alma yoktur.
 */

const YAZI = 'Bu yol şimdilik biletle açılıyor';
/** Kapalı hücre altını · ana parçanın lacivert zemini. */
const ZEMIN = 0x2a2410;
const LACIVERT = 0x14264a;
const GECE = 0x0a1538;
const KOYU = 0x0a2427;

type Kap = Phaser.GameObjects.Container;

/** Ayın ana ürünü ve parçalarının kademeleri; temada yoksa ya da bu sürüm ürünü tanımıyorsa null. */
interface AnaUrun {
  t: ThemeItem;
  tiers: readonly number[];
}
const urun = (theme: PassTheme): AnaUrun | null => {
  const a = theme.paid.ana;
  const t = a && THEMES.find((x) => x.id === a.item);
  return a && t ? { t, tiers: a.tiers } : null;
};

export interface UcretliHucre {
  tier: number;
  x: number;
  y: number;
  w: number;
  h: number;
  v: PassView;
  theme: PassTheme;
  canClaim: boolean;
  onClaim: () => void;
  onInfo: () => void;
  tut: (o: Phaser.GameObjects.GameObject) => void;
}

/** Ücretli yolun ödül hücresi. Kilitli yolda da ödül açıkça görünür, köşesinde kilit durur. */
export function ucretliHucre(scene: Phaser.Scene, c: Kap, o: UcretliHucre) {
  const { tier, x, y, w, h, v, theme } = o;
  const sahip = !!v.paid?.sahip;
  const alindi = !!v.paid?.claimed.includes(tier);
  const r = kademeOdulu(v, theme, tier);
  const al = sahip && !!r && !alindi && tier <= v.tier;
  const ana = r?.tur === 'ana' ? urun(theme) : null;
  const ek = r && passEki(r);
  const cx = x + w / 2;
  const g = scene.add.graphics();
  g.fillStyle(ana ? LACIVERT : ZEMIN, 0.96).fillRoundedRect(x, y, w, h, 14);
  g.lineStyle(al ? 3 : 2, al ? 0x7ee2a0 : UI.gold, al || sahip ? 0.95 : 0.55).strokeRoundedRect(x, y, w, h, 14);
  c.add(g);
  const alan = (dy: number, ah: number, fn: () => void) => {
    const z = scene.add.zone(x, y + dy, w, ah).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(z, fn);
    o.tut(z);
    c.add(z);
  };
  // hazır ödülde alt bölüm ödülü alır, üstü bilgi verir
  const ALT = 88;
  alan(0, al ? h - ALT : h, o.onInfo);
  if (al) alan(h - ALT, ALT, o.onClaim);

  const ay = y + (al ? 37 : 46);
  let ad = '';
  let alt = '';
  if (r && ana) {
    const no = r.no!;
    const k = (al ? 54 : 66) / esyaBoy(ana.t).w * 2;
    const q = dilimKayma(ana.t, no);
    c.add(scene.add.image(cx - q.x * k, ay + 1 - q.y * k, dilimDoku(scene, ana.t, no)).setScale(PARCA_OLCEK * k));
    ad = al ? `Ana parça ${no}/${ana.tiers.length}` : 'Ana parça';
    alt = `${ana.t.name} · ${no}/${ana.tiers.length}`;
  } else if (r?.slot) {
    drawPiece(scene, c, r.slot, cx, ay + 2, CELL_ART[r.slot] * (al ? 0.62 : 0.78), true);
    ad = al ? `${PASS_PIECE_NAME[r.slot]} · ${r.piece}/5` : PASS_PIECE_NAME[r.slot];
    alt = `${theme.paid.name} · ${r.piece}/5`;
  } else if (r?.tur === 'soz' && r.emote) {
    sozBalonu(scene, c, emoteText(r.emote), cx, ay, 13);
    ad = 'Ay sözü';
  } else if (r?.tur === 'ifade' && r.emote) {
    c.add(emotePic(scene, r.emote, cx, ay - 2, al ? 58 : 72));
    const isim = WINTER_NAME[r.emote];
    ad = (al && isim) || 'Ay ifadesi';
    alt = isim ?? '';
  } else if (ek?.tur) {
    esyaCiz(scene, c, ek.item, ek.tur, cx, ay + 2, CELL_ART[ek.tur] * (al ? 0.62 : 0.78));
    ad = al ? ek.ad : PASS_PIECE_NAME[ek.tur];
    alt = ek.ad;
  } else if (ek) {
    // çerçeve yukarı ve aşağı taşar: daire küçük, önizlemenin 4 px'lik kayması geri alınır
    if (ek.yuz) ekCiz(scene, c, ek, cx, ay, al ? 25 : 30);
    else ekCiz(scene, c, ek, cx, ay - 4, al ? 18 : 23);
    ad = al ? ek.ad : ek.yuz ? 'Profil resmi' : 'Çerçeve';
    alt = ek.ad;
  } else {
    c.add(txt(scene, cx, ay, '?', 26, UI.goldHex, 900).setOrigin(0.5).setAlpha(0.7));
    c.add(txt(scene, cx, y + 95, 'İçeriği\nyakında açıklanır', 13, UI.cream, 900).setOrigin(0.5).setAlign('center'));
  }

  if (alindi) {
    const d = scene.add.graphics();
    d.fillStyle(0x06191b, 0.55).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, 12);
    d.fillStyle(0x2e9a5c, 1).fillCircle(x + w - 18, y + 18, 13);
    c.add([d, scene.add.image(x + w - 18, y + 18, icon('check')).setScale(0.16)]);
  } else if (!sahip) {
    const d = scene.add.graphics();
    d.fillStyle(0x3a2e10, 1).fillCircle(x + w - 18, y + 18, 13);
    d.lineStyle(2, UI.gold, 0.9).strokeCircle(x + w - 18, y + 18, 13);
    c.add([d, scene.add.image(x + w - 18, y + 18, icon('lock')).setScale(0.15)]);
  }
  if (al) {
    c.add(fitText(txt(scene, cx, y + 73, '', 14, '#ffffff', 900).setOrigin(0.5), ad, w - 12, 14, 13));
    const b = new Button(scene, cx, y + h - 24, w - 20, 38, 'Al', o.onClaim, o.canClaim ? UI.green : UI.slate, 18);
    b.setName(`pass-uc-al-${tier}`);
    o.tut(b);
    c.add(b);
  } else if (ad) {
    c.add(fitText(txt(scene, cx, y + (alt ? 90 : 100), '', 15, alindi ? UI.muted : '#ffffff', 900).setOrigin(0.5), ad, w - 12, 15, 13));
    if (alt) c.add(fitText(txt(scene, cx, y + 111, '', 14, UI.muted, 800).setOrigin(0.5), alt, w - 12, 14, 13));
  }
}

/** Soldaki yol etiketi: açık ya da kilitli, ana parça sayacı. `y`: etiketin üst kenarı. */
export function ucretliEtiket(scene: Phaser.Scene, c: Kap, y: number, h: number, v: PassView, theme: PassTheme, yenile: () => void) {
  const sahip = !!v.paid?.sahip;
  const a = urun(theme);
  const g = scene.add.graphics();
  g.fillStyle(sahip ? 0x2e9a5c : 0x24484d, 1).fillRoundedRect(112, y + 9, 72, 24, 12);
  c.add([g, txt(scene, 148, y + 21, sahip ? 'açık' : 'kilitli', 14, '#ffffff', 900).setOrigin(0.5)]);
  if (a) {
    const n = anaParcalar(v).length;
    c.add(fitText(txt(scene, 36, y + 50, '', 17, '#ffffff', 900).setOrigin(0, 0.5), a.t.name, 150, 17, 14));
    c.add(txt(scene, 36, y + 72, `Ana parça ${n}/${a.tiers.length}`, 14, UI.cream, 800).setOrigin(0, 0.5));
    for (let i = 0; i < a.tiers.length; i++) {
      g.fillStyle(0x06191b, 1).fillRoundedRect(36 + i * 21, y + 88, 18, 14, 5);
      g.fillStyle(i < n ? UI.gold : 0x4a4020, 1).fillRoundedRect(37 + i * 21, y + 89, 16, 12, 4);
    }
  }
  c.add(txt(scene, 36, y + 115, 'Set: 3 · 9 · 15 · 21 · 30', 13, UI.goldHex, 900).setOrigin(0, 0.5));
  const z = scene.add.zone(18, y, 180, h).setOrigin(0).setInteractive({ useHandCursor: true });
  onTap(z, () => (sahip && a ? anaPencere(scene, v, theme, yenile) : icerikPencere(scene, v, theme)));
  c.add(z);
}

/** Son ödülün (30) ücretli yarısı: setin adı, altında durumu ya da "Al" (düğme gelince ad yukarı çekilir). */
export function ucretliSon(scene: Phaser.Scene, c: Kap, x: number, v: PassView, theme: PassTheme, canClaim: boolean, onClaim: () => void) {
  const son = PASS.tiers;
  const al = !!v.paid?.sahip && !v.paid.claimed.includes(son) && v.tier >= son && !!kademeOdulu(v, theme, son);
  c.add(fitText(txt(scene, x, al ? 514 : 516, '', al ? 14 : 16, UI.goldHex, 900).setOrigin(0.5), `${theme.paid.name} Seti`, 170, al ? 14 : 16, 13));
  if (!v.paid?.sahip) c.add(txt(scene, x, 538, 'Yalnız Pass', 14, '#ffffff', 900).setOrigin(0.5));
  else if (v.paid.claimed.includes(son)) c.add(txt(scene, x, 538, 'Alındı ✓', 14, UI.greenHex, 800).setOrigin(0.5));
  else if (al) {
    const b = new Button(scene, x, 540, 150, 30, 'Al', onClaim, canClaim ? UI.green : UI.slate, 17).setHitSize(172, 86);
    b.setName(`pass-uc-al-${son}`);
    c.add(b);
  } else c.add(txt(scene, x, 538, '5. eşya: çerçeve', 14, UI.cream, 800).setOrigin(0.5));
}

/** Sağ alttaki düğme: yol açıksa ana ürün, değilse biletin durumu ya da "Pass'te ne var?". */
export function ucretliAlt(scene: Phaser.Scene, c: Kap, v: PassView, theme: PassTheme, yenile: () => void, kapat: () => void) {
  const ay = monthName(v.m);
  const ilk = ilkDurum();
  const a = urun(theme);
  let yazi = "Pass'te ne var?";
  let alt = YAZI;
  let renk: number = UI.amber;
  let ac = () => icerikPencere(scene, v, theme);
  if (v.paid?.sahip) {
    alt = `${ay} Pass yolun açık`;
    if (a) {
      const n = anaParcalar(v).length;
      yazi = `${a.t.name} · ${n}/${a.tiers.length}`;
      renk = birlesir(v, a) ? UI.green : UI.slate;
      ac = () => anaPencere(scene, v, theme, yenile);
    }
  } else if (ilk?.durum === 'bilet' && ilk.ay) {
    const hedef = ilk.ay;
    [yazi, alt, renk] = ['Biletini kullan', `${monthName(hedef)} Pass yolunu açar`, UI.green];
    ac = () => kullanPencere(scene, v, hedef, yenile);
  } else if (ilk && ilk.durum !== 'bilet') {
    if (ilk.durum === 'al') [yazi, alt, renk] = ['Biletin hazır', 'Bir aylık Küt Pass bileti', UI.green];
    else [yazi, alt] = ['Bir aylık Pass hediye', ilk.durum === 'kayit' ? `${baglaYazi()}, ${ilk.seviye.need}. seviyeye ulaş` : `${ilk.seviye.need}. seviyeye ulaşınca senin`];
    ac = () => hediyePencere(scene, ilk, yenile, kapat);
  }
  if (syncState() === 'offline') alt = 'Bağlantı yok · ödül almak için bağlan';
  const b = new Button(scene, 1000, 612, 300, 58, yazi, ac, renk, 20);
  b.setName('pass-uc-alt');
  c.add([b, txt(scene, 1000, 664, alt, 15, syncState() === 'offline' ? UI.goldHex : UI.cream, 800).setOrigin(0.5)]);
}

const birlesir = (v: PassView, a: AnaUrun) => anaParcalar(v).length >= a.tiers.length && profile().ownedThemes.includes(a.t.id) && !anaBirlesti(a.t.id);

/** Bu cihazda bağlanabilen sağlayıcının adıyla; birden çoksa ya da yoksa genel. */
const baglaYazi = () => {
  const p = shownProviders();
  return p.length === 1 ? `${p[0] === 'google' ? 'Google' : 'Apple'} ile bağlan` : 'Hesabını bağla';
};

// ------------------------------------------------------------------ pencereler

/** Altın çerçeveli pencere: boşluğa dokununca ve geri tuşuyla kapanır. */
function pencere(scene: Phaser.Scene, ad: string, W: number, H: number) {
  sfx.select();
  const c = scene.add.container(0, 0).setDepth(2700);
  const kapat = () => c.destroy();
  c.setData('passKapat', kapat);
  const x0 = (GAME_W - W) / 2;
  const y0 = (GAME_H - H) / 2 + 8;
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, kapat);
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 26, UI.panel, 0.99, UI.gold, 1);
  c.add([dim, scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive(), g, header(scene, GAME_W / 2, y0, ad)]);
  const yaz = (x: number, y: number, s: string, boy: number, renk = '#ffffff', kalin: 800 | 900 = 900, orta = 0.5) => {
    const t = txt(scene, x, y, s, boy, renk, kalin).setOrigin(orta, 0.5);
    c.add(t);
    return t;
  };
  return { c, g, x0, y0, yaz, kapat };
}

/** Bilet çizimi. (x, y) ortası, k ölçeği. */
function biletCiz(scene: Phaser.Scene, c: Kap, x: number, y: number, k: number) {
  const w = 260 * k;
  const h = 124 * k;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 17 * k);
  g.fillStyle(0xc77f12, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 15 * k);
  g.fillStyle(UI.gold, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h - 6 * k, 15 * k);
  g.lineStyle(2 * k, 0x7a4a08, 0.55).strokeRoundedRect(x - w / 2 + 8 * k, y - h / 2 + 8 * k, w - 16 * k, h - 22 * k, 9 * k);
  // iki yanındaki koparma çentikleri pencerenin rengiyle
  g.fillStyle(UI.panel, 1);
  for (const d of [-1, 1]) g.fillCircle(x + (d * w) / 2, y - 3 * k, 13 * k);
  g.fillStyle(0x7a4a08, 0.55);
  for (let i = 0; i < 7; i++) g.fillRect(x + 48 * k, y - h / 2 + (14 + i * 13.5) * k, 2.5 * k, 7 * k);
  g.fillStyle(0x3a2400, 1);
  star8(g, x + 86 * k, y - 3 * k, 24 * k, 0.6);
  c.add([g, txt(scene, x - 40 * k, y - 17 * k, 'KÜT PASS', 26 * k, '#3a2400', 900).setOrigin(0.5), txt(scene, x - 40 * k, y + 15 * k, '1 AYLIK BİLET', 16 * k, '#6b3f00', 900).setOrigin(0.5)]);
}

/** "Pass'te ne var?": ana ürün, ücretli set ve öbür ödüllerin sayısı. */
function icerikPencere(scene: Phaser.Scene, v: PassView, theme: PassTheme) {
  const W = 940;
  const odul = (v.paid?.tiers ?? []).map((t) => ucretliOdul(theme, t));
  const say = (sec: (r: UcretliOdul) => boolean) => odul.filter((r) => r && sec(r)).length;
  const turler: [number, string][] = [
    [say((r) => r.tur === 'cerceve'), 'çerçeve'],
    [say((r) => r.tur === 'soz'), 'ay sözü'],
    [say((r) => r.tur === 'ifade'), 'ay ifadesi'],
    [say((r) => r.tur === 'arka'), 'taş arkası'],
    [say((r) => r.tur === 'masa'), 'masa'],
    [say((r) => r.tur === 'yuz'), 'profil resmi'],
  ];
  const hap: [string, number][] = [...turler.filter(([n]) => n).map(([n, s]): [string, number] => [`${n} ${s}`, 160]), ['Ücretsiz yolun ödülleri de senin', 340]];
  // sığmayan satır ikiye bölünür, pencere o kadar uzar
  const en = (l: [string, number][]) => l.reduce((n, [, w]) => n + w, 0) + 14 * (l.length - 1);
  const bol = en(hap) > W - 48 ? Math.ceil(hap.length / 2) : 0;
  const EK = bol ? 50 : 0;
  const H = 520 + EK;
  const { c, g, x0, y0, yaz, kapat } = pencere(scene, 'PASS YOLUNDA NE VAR', W, H);
  const a = urun(theme);
  const cx = GAME_W / 2;
  const sol = x0 + 243;
  const sag = a ? x0 + W - 243 : cx;
  for (const x of a ? [sol, sag] : [sag]) {
    g.fillStyle(GECE, 1).fillRoundedRect(x - 215, y0 + 46, 430, 282, 18);
    g.lineStyle(2, UI.gold, 0.8).strokeRoundedRect(x - 215, y0 + 46, 430, 282, 18);
  }
  if (a) {
    c.add(scene.add.image(sol, y0 + 146, rackLookTexture(scene, a.t.id, 'tile-klasik', 340, 170)).setScale(1 / RENDER_SCALE));
    yaz(sol, y0 + 262, `${a.t.name} ıstakası`, 23);
    yaz(sol, y0 + 294, `${a.tiers.length} ana parçayı topla, birleştir`, 16, UI.cream, 800);
  }
  drawSet(scene, c, sag, y0 + 148, 1.35, true);
  yaz(sag, y0 + 262, `${theme.paid.name} Seti`, 23, UI.goldHex);
  yaz(sag, y0 + 294, '5 eşya, birer birer', 16, UI.cream, 800);
  [hap.slice(0, bol), hap.slice(bol)].filter((l) => l.length).forEach((l, i) => {
    const y = y0 + 346 + i * 50;
    let x = cx - en(l) / 2;
    for (const [s, w] of l) {
      groove(g, x, y, w, 40, 20, 0.85);
      yaz(x + w / 2, y + 20, s, 16);
      x += w + 14;
    }
  });
  yaz(cx, y0 + 412 + EK, `${YAZI}. Kazandığın eşya hep sende kalır.`, 17, UI.goldHex);
  c.add(new Button(scene, cx, y0 + H - 46, 240, 58, 'Tamam', kapat, UI.green, 21));
  popIn(scene, c);
}

/** Bilet isteği sürerken düğme kapanır; olmazsa sebebi söylenir. Dönen: oldu mu. */
async function bekle(scene: Phaser.Scene, b: Button, is: () => Promise<BiletSonuc>): Promise<boolean> {
  b.setEnabled(false);
  const r = await is();
  if (r.ok) return true;
  sfx.error();
  showNotice(scene, 'warn', r.message, { depth: 2800 });
  if (b.active) b.setEnabled(true);
  return false;
}

/** Hediye bilet: üç adım (bağlan, seviyeye ulaş, al). `kapat`: pass ekranını kapatır, menüye döner. */
function hediyePencere(scene: Phaser.Scene, ilk: Exclude<IlkView, { durum: 'bilet' }>, yenile: () => void, passKapat: () => void) {
  const W = 760;
  const H = 500;
  const { c, g, x0, y0, yaz, kapat } = pencere(scene, 'BİR AYLIK KÜT PASS HEDİYE', W, H);
  const cx = GAME_W / 2;
  biletCiz(scene, c, cx, y0 + 112, 1);
  const adim = (i: number, ad: string, alt: string, hal: 'bitti' | 'simdi' | 'sonra') => {
    const y = y0 + 218 + i * 68;
    const a = hal === 'sonra' ? 0.55 : 1;
    g.fillStyle(KOYU, 1).fillRoundedRect(x0 + 40, y - 29, W - 80, 58, 16);
    if (hal === 'simdi') g.lineStyle(2, UI.gold, 1).strokeRoundedRect(x0 + 40, y - 29, W - 80, 58, 16);
    g.fillStyle(hal === 'bitti' ? 0x2e9a5c : hal === 'simdi' ? UI.gold : 0x24484d, 1).fillCircle(x0 + 74, y, 18);
    if (hal === 'bitti') c.add(scene.add.image(x0 + 74, y, icon('check')).setScale(0.2));
    else yaz(x0 + 74, y, String(i + 1), 18, hal === 'simdi' ? '#3a2400' : UI.cream);
    yaz(x0 + 106, y, ad, 19, '#ffffff', 900, 0).setAlpha(a);
    if (alt) yaz(x0 + W - 62, y, alt, 16, hal === 'bitti' ? UI.greenHex : UI.cream, 800, 1).setAlpha(a);
    return y;
  };
  const need = ilk.durum === 'al' ? 0 : ilk.seviye.need;
  adim(0, baglaYazi(), ilk.durum === 'kayit' ? `Son gün ${sonGun(ilk.son)}` : 'Tamam', ilk.durum === 'kayit' ? 'simdi' : 'bitti');
  if (ilk.durum === 'al') adim(1, 'Gereken seviyeye ulaş', 'Tamam', 'bitti');
  else if (ilk.durum === 'kayit') adim(1, `${need}. seviyeye ulaş`, `Seviye ${levelOf(profile().xp)}`, 'sonra');
  else {
    const xp = profile().xp;
    const hedef = xpForLevel(need);
    // seviye tamam ama sunucu daha görmedi (yedek yolda ya da hesap çok yeni)
    const y = adim(1, `${need}. seviyeye ulaş`, xp >= hedef ? 'Birazdan hazır' : `${xp} / ${hedef} XP`, 'simdi');
    groove(g, x0 + 330, y - 9, 230, 18, 9, 0.95);
    g.fillStyle(UI.gold, 1).fillRoundedRect(x0 + 333, y - 6, Math.max(12, 224 * Math.min(1, xp / hedef)), 12, 6);
  }
  adim(2, 'Biletini al', ilk.durum === 'al' ? 'Hazır' : '', ilk.durum === 'al' ? 'simdi' : 'sonra');
  if (ilk.durum === 'yol' && ilk.biter !== undefined) yaz(cx, y0 + H - 92, `Son gün ${sonGun(ilk.biter)}`, 15, UI.goldHex);

  const by = y0 + H - 48;
  const [yazi, is]: [string, () => void] =
    ilk.durum === 'kayit'
      ? [baglaYazi(), () => {
          kapat();
          void openProtect().then(refreshPass).then(() => scene.sys.isActive() && yenile());
        }]
      : ilk.durum === 'yol'
        ? ['Oyna', () => {
            kapat();
            passKapat();
          }]
        : ['Biletimi al', () => void bekle(scene, ileri, biletAl).then((oldu) => {
            if (!oldu || !scene.sys.isActive()) return;
            kapat();
            yenile();
            showNotice(scene, 'success', 'Bir aylık Küt Pass biletin senin');
          })];
  const ileri = new Button(scene, cx + 128, by, 220, 58, yazi, is, UI.green, 20);
  ileri.setName('pass-uc-ileri');
  c.add([new Button(scene, cx - 128, by, 220, 58, 'Kapat', kapat, UI.slate, 20), ileri]);
  popIn(scene, c);
}

/** "Biletini kullan": önce sorulur; kaç ödülün hemen alınacağı ve kalan gün yazar. */
function kullanPencere(scene: Phaser.Scene, v: PassView, hedef: string, yenile: () => void) {
  const W = 700;
  const H = 460;
  const { c, g, x0, y0, yaz, kapat } = pencere(scene, `${monthName(hedef).toLocaleUpperCase('tr')} PASS YOLU AÇILSIN MI?`, W, H);
  const cx = GAME_W / 2;
  biletCiz(scene, c, cx, y0 + 116, 1.05);
  g.fillStyle(KOYU, 1).fillRoundedRect(x0 + 40, y0 + 204, W - 80, 96, 16);
  const n = ucretliBekleyen(v, true).length;
  yaz(cx, y0 + 233, n ? `${n} ödül hemen alınır` : 'Ödüller kademe atladıkça gelir', 22, UI.goldHex);
  const gun = passDaysLeft(v);
  yaz(cx, y0 + 270, `${v.tier ? `${v.tier}. kademedesin · ` : ''}${gun === 1 ? 'ayın son günü' : `ayın bitmesine ${gun} gün var`}`, 17, UI.cream, 800);
  yaz(cx, y0 + 332, 'Bilet bir kez kullanılır. İstersen sonraki Pass ayına sakla.', 16, UI.cream, 800);
  const ac = new Button(scene, cx + 128, y0 + H - 54, 220, 60, 'Yolu aç', () => void bekle(scene, ac, () => biletKullan(hedef)).then((oldu) => {
    if (!scene.sys.isActive()) return;
    if (!oldu) return;
    kapat();
    yenile();
    showNotice(scene, 'success', `${monthName(hedef)} Pass yolun açıldı`);
  }), UI.green, 21);
  ac.setName('pass-uc-ileri');
  c.add([new Button(scene, cx - 128, y0 + H - 54, 220, 60, 'Sakla', kapat, UI.slate, 21), ac]);
  popIn(scene, c);
}

/** Ana ürün: eldeki parçalar renkli, eksikler gölge. Yedisi tamamsa "Birleştir" (ürün hesaba çoktan yazılmıştır). */
export function anaPencere(scene: Phaser.Scene, v: PassView, theme: PassTheme, yenile: () => void) {
  const a = urun(theme);
  if (!a) return;
  const nos = anaParcalar(v);
  const tam = nos.length >= a.tiers.length;
  const W = 760;
  const H = 510;
  const { c, g, x0, y0, yaz, kapat } = pencere(scene, `${a.t.name} ıstakası`.toLocaleUpperCase('tr'), W, H);
  const cx = GAME_W / 2;
  g.fillStyle(GECE, 1).fillRoundedRect(x0 + 40, y0 + 44, W - 80, 238, 18);
  createThemePreviews(scene, [a.t.id]);
  c.add(scene.add.image(cx, y0 + 163, yapbozDoku(scene, a.t, nos)).setScale((PARCA_OLCEK * 420) / esyaBoy(a.t).w));
  yaz(cx, y0 + 312, tam ? 'Bütün parçalar tamam' : `${nos.length} / ${a.tiers.length} ana parça`, 22, UI.goldHex);
  a.tiers.forEach((t, i) => {
    const x = cx + (i - (a.tiers.length - 1) / 2) * 92;
    g.fillStyle(nos.includes(i + 1) ? 0x2e9a5c : 0x24484d, 1).fillRoundedRect(x - 40, y0 + 336, 80, 34, 17);
    yaz(x, y0 + 353, `${t}. kademe`, 13);
  });
  yaz(cx, y0 + 396, 'Parçalar yalnız Pass yolunda. KP ile alınamaz.', 16, UI.cream, 800);
  if (birlesir(v, a)) {
    const birles = () => {
      kapat();
      birlestirAni(scene, {
        esya: a.t.id,
        hazir: true,
        bitince: (oldu) => {
          if (oldu) anaBirlesir(a.t.id);
          yenile();
        },
      });
    };
    const b = new Button(scene, cx, y0 + H - 50, 260, 60, 'Birleştir', birles, UI.green, 22);
    b.setName('pass-uc-birlestir');
    c.add(b);
  } else c.add(new Button(scene, cx, y0 + H - 50, 240, 58, 'Tamam', kapat, UI.green, 21));
  popIn(scene, c);
}

/** Ücretli yolda alınan ödülün bildirimi; yedinci ana parçada ana ürünün penceresi açılır. */
export function ucretliAlindi(scene: Phaser.Scene, r: UcretliOdul, v: PassView, theme: PassTheme, yenile: () => void) {
  const a = urun(theme);
  if (r.tur === 'ana' && a) {
    if (birlesir(v, a)) return anaPencere(scene, v, theme, yenile);
    return void showNotice(scene, 'success', `Ana parça senin · ${a.t.name} ${anaParcalar(v).length}/${a.tiers.length}`);
  }
  if (r.tur === 'ifade' && r.emote) {
    const id = r.emote;
    return void showNotice(scene, 'success', `${WINTER_NAME[id] ?? 'Ay ifadesi'} senin · masada ifade tepsinde`, { pic: (q, x, y, h) => emotePic(q, id, x, y, h) });
  }
  if (r.tur === 'soz' && r.emote) return void showNotice(scene, 'success', `"${emoteText(r.emote)}" senin · masada Sözler bölümünde`);
  const yuz = passEki(r)?.yuz;
  if (yuz) return void showNotice(scene, 'success', `${passEki(r)!.ad} senin · Profil > Görünüm'den seç`, { pic: (q, x, y, h) => faceImage(q, x, y, h / 2, yuz)! });
  const t = r.item ? THEMES.find((x) => x.id === r.item) : undefined;
  if (t) showNotice(scene, 'success', `${t.name} senin · Mağaza'dan tak`);
}
