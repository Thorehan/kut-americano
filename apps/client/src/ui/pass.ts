import Phaser from 'phaser';
import { EMOTES, FREE_SET_TIERS, PAID_SET_TIERS, PAID_SOON, PASS, freeReward, PASS_PIECE_NAME, PASS_THEMES, paidReward, passMonthKey, passThemeOf, type PassPiece, type PassReward, type PassTheme, type PassView } from '@kut/core';
import { GAME_H, GAME_W, UI } from '../layout';
import { accountId, syncState } from '../account';
import { equipTheme, profile, SETS, THEMES, wearSet, type ThemeItem } from '../profile';
import { createThemePreviews } from '../textures';
import { sarayIsik } from '../kisSarayi';
import { themeThumb } from './usta';
import { claimPassTier, passCardKind, passClaimable, passDaysLeft, passGor, passGorulen, passKutulu, passRewardOf, passSirada, passSonGun, passState, passTeaser, passTheme, passUyari, refreshPass, YOL_GORUNEN, YOL_SON, yolAcilis, yolDisinda, yolKonum } from '../pass';
import { passEki, passIcerik, type PassEki } from '../passEk';
import { ikiSatir, passSozSayisi, passSozu } from '../passSoz';
import { sfx } from '../sfx';
import { Button } from './Button';
import { ustaIpucu } from './anlatici';
import { EMOTE_BUBBLE } from './emotes';
import { avatar, groove } from './hud';
import { icon } from './icons';
import { WINTER_NAME, winterImage } from './kisCiz';
import { showNotice } from './notice';
import { balon, sawBalon } from '../balon';
import { balonCiz } from './balonCiz';
import { parcaView } from '../parca';
import { kapaliKutu } from './parcaCiz';
import { parcaPencereAcik } from './parcaGeri';
import { kutuAc } from './parcaKutusu';
import { oranPenceresi } from './parcaWin';
import { fmt, showGain } from './rewards';
import { fitText, header, onTap, panel, popIn, star8, txt } from './text';
import { decorative } from './tokens';
import { faceImage } from './yuzCiz';

/** Yılın bulunma eki, son rakama göre: 2026'da, 2027'de, 2033'te. */
const YIL_EKI = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'];

/**
 * §72 B Küt Pass ekranı (ücretsiz yol; pass yolu "yakında"). İlerleme sunucuda (`pass.ts`): ekran
 * önbellekteki görünümle hemen açılır, açılınca sunucudan tazelenir. Parçalar oyundaki gerçek dokularla
 * gösterilir (mağaza önizlemesi gibi); pass yolunun kendi seti (`theme.paid`) ayrı dokularla.
 */

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const monthName = (m: string) => MONTHS[Number(m.split('-')[1]) - 1] ?? '';
/** "Ocak'ta", "Nisan'da", "Eylül'de" (bulunma eki). */
const MONTHS_AT = ["Ocak'ta", "Şubat'ta", "Mart'ta", "Nisan'da", "Mayıs'ta", "Haziran'da", "Temmuz'da", "Ağustos'ta", "Eylül'de", "Ekim'de", "Kasım'da", "Aralık'ta"];
const monthAt = (m: string) => MONTHS_AT[Number(m.split('-')[1]) - 1] ?? '';

// Kış Masalı renkleri
const ICE = 0xcfe9ff;
const SNOW = 0xffffff;
/** Ödül hücresinde parça önizlemesinin genişliği (px). */
const CELL_ART: Record<PassPiece, number> = { tile: 88, back: 88, felt: 100, rack: 100, frame: 62 };

/**
 * Parça önizlemesi: oyundaki gerçek doku (mağazadaki önizlemeyle aynı). `ucretli`: pass yolunun seti
 * (`theme.paid`; satılmaz, şimdilik yalnız gösterim). `size`: önizlemenin genişliği (px).
 */
function drawPiece(scene: Phaser.Scene, c: Phaser.GameObjects.Container, kind: PassPiece, x: number, y: number, size: number, ucretli = false) {
  const theme = passTheme() ?? passTeaser()?.theme ?? PASS_THEMES.kis;
  const id = (ucretli ? theme.paid.set : theme.set)[kind];
  createThemePreviews(scene, [id]);
  // themeThumb ölçüleri (k = 1): taş/arka üçlüsü ~150, masa ~190, ıstaka 196, çerçeve ~120 px genişlik
  const k = size / (kind === 'tile' || kind === 'back' ? 150 : kind === 'frame' ? 120 : 196);
  themeThumb(scene, c, { id, kind } as ThemeItem, x, y, k);
}

/** Pass setinin arkasındaki durağan kuzey ışığı (w×h). */
function kuzeyIsigi(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const key = 'pass-kuzey-isigi';
  if (!scene.textures.exists(key)) {
    const tx = scene.textures.createCanvas(key, 480, 300)!;
    sarayIsik(tx.getContext(), 480, 300);
    tx.refresh();
  }
  return scene.add.image(x, y, key).setDisplaySize(w, h);
}

/** Beş parçalı set kolajı: masa arkada, ıstaka önde, taş ve arka üst köşelerde, çerçeve ortada. */
function drawSet(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, s: number, ucretli = false) {
  if (ucretli) c.add(kuzeyIsigi(scene, x, y - 4 * s, 214 * s, 124 * s));
  drawPiece(scene, c, 'felt', x, y - 6 * s, 128 * s, ucretli);
  drawPiece(scene, c, 'tile', x - 46 * s, y - 42 * s, 60 * s, ucretli);
  drawPiece(scene, c, 'back', x + 46 * s, y - 42 * s, 60 * s, ucretli);
  drawPiece(scene, c, 'rack', x, y + 36 * s, 100 * s, ucretli);
  drawPiece(scene, c, 'frame', x, y - 13 * s, 46 * s, ucretli);
  if (ucretli) {
    const g = scene.add.graphics();
    g.fillStyle(SNOW, 0.95);
    for (const [dx, dy, r] of [[-62, -4, 5], [62, -2, 5], [-56, 44, 4], [58, 46, 5]]) star8(g, x + dx * s, y + dy * s, r * s, 0.3);
    c.add(g);
  }
}

/** Ay tepkisi: çizimi (K13); henüz çizimi olmayan tepki emojisiyle. h: yükseklik. */
function emotePic(scene: Phaser.Scene, id: string, x: number, y: number, h: number): Phaser.GameObjects.Image | Phaser.GameObjects.Text {
  return winterImage(scene, id, x, y, h) ?? txt(scene, x, y, EMOTES.find((e) => e.id === id)?.text ?? '', Math.round(h * 0.6), '#ffffff', 900).setOrigin(0.5);
}

/** Ay sözü: masadaki krem konuşma balonunda, tırnaksız. (x, y) balonun ortası; `boy`: yazı boyu. */
function sozBalonu(scene: Phaser.Scene, c: Phaser.GameObjects.Container, s: string, x: number, y: number, boy: number, tekSatir = false) {
  const t = txt(scene, x, y, tekSatir ? s : ikiSatir(s), boy, '#3a2400', 900).setOrigin(0.5).setAlign('center');
  const w = Math.ceil(t.width) + boy * 1.5;
  const h = Math.ceil(t.height) + boy * 0.7;
  const r = Math.min(h / 2, boy);
  const g = scene.add.graphics();
  const ciz = (renk: number, k: number) => {
    g.fillStyle(renk, 1).fillRoundedRect(x - w / 2 - k, y - h / 2 - k, w + 2 * k, h + 2 * k, r + k);
    g.fillTriangle(x - boy * 0.5 - k, y + h / 2 - 1, x + boy * 0.5 + k, y + h / 2 - 1, x - boy * 0.35, y + h / 2 + boy * 0.65 + k);
  };
  ciz(0x06191b, 2);
  ciz(EMOTE_BUBBLE, 0);
  c.add([g, t]);
}

/** Ek eşya: profil resmi oyuncunun kendi renginde (r: dairenin yarıçapı); çerçeve mağazadaki önizlemesiyle. */
function ekCiz(scene: Phaser.Scene, c: Phaser.GameObjects.Container, ek: PassEki, x: number, y: number, r: number) {
  if (!ek.yuz) return themeThumb(scene, c, THEMES.find((t) => t.id === ek.item)!, x, y, r / 46);
  const g = scene.add.graphics();
  c.add([g, avatar(scene, g, x, y, r, profile().color, ek.yuz)]);
}

type CellState = 'claimed' | 'claim' | 'reached' | 'future';

/** Hücrenin ölçüleri: ücretsiz sıra 180, pass sırası 128 yüksek. `art`, `ad`, `alt`: hücrenin üstünden. */
interface Hucre {
  y: number;
  h: number;
  art: number;
  ad: number;
  alt: number;
  olcek: number;
}
const UST: Hucre = { y: 120, h: 180, art: 62, ad: 122, alt: 148, olcek: 1 };
const PASS_SIRA: Hucre = { y: 420, h: 128, art: 44, ad: 90, alt: 111, olcek: 0.78 };
/** Hazır ödülde hücrenin altındaki bu kadarı "Al" (640 genişlikte 44 px); üstü bilgi kartı. */
const AL_H = 88;

/** Ödül hücresi. `paid`: pass yolu (kilitli, "yakında"). `kutu`: KP'nin yanında parça kutusu var. `dokun`: kaydırma değilse çalıştırır. */
function cell(
  scene: Phaser.Scene,
  c: Phaser.GameObjects.Container,
  r: PassReward,
  tier: number,
  x: number,
  w: number,
  st: CellState,
  o: { paid: boolean; kutu?: boolean; sirada: boolean; canClaim: boolean; onClaim: () => void; onInfo: () => void; tut: (obj: Phaser.GameObjects.GameObject) => void },
) {
  const { paid } = o;
  const { y, h, art: artY, ad, alt, olcek } = paid ? PASS_SIRA : UST;
  const g = scene.add.graphics();
  if (o.sirada) {
    // "SIRADAKİ" sekmesi hücrenin üst kenarına bitişik
    g.fillStyle(SNOW, 1).fillRoundedRect(x + 12, 94, w - 24, 40, 10);
  }
  g.fillStyle(paid ? 0x2a2410 : o.sirada ? 0x17474d : 0x0d2c30, o.sirada ? 1 : 0.95).fillRoundedRect(x, y, w, h, 14);
  if (o.sirada) g.lineStyle(4, SNOW, 1).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, 13);
  else g.lineStyle(st === 'claim' ? 3 : 2, st === 'claim' ? 0x7ee2a0 : paid ? UI.gold : UI.stroke, st === 'future' ? 0.45 : 0.9).strokeRoundedRect(x, y, w, h, 14);
  c.add(g);
  const cx = x + w / 2;
  if (o.sirada) c.add(txt(scene, cx, 107, 'SIRADAKİ', 15, '#0d2c30', 900).setOrigin(0.5));
  // K8 N1: hücreye dokunmak bilgi kartını açar; hazır ödülde alt yarı ödülü alır
  const al = st === 'claim' && !paid;
  const alan = (ay: number, ah: number, fn: () => void) => {
    const hit = scene.add.zone(x, ay, w, ah).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(hit, fn);
    o.tut(hit);
    c.add(hit);
  };
  alan(y, al ? h - AL_H : h, o.onInfo);
  if (al) alan(y + h - AL_H, AL_H, o.onClaim);
  const ay = y + artY;
  let title = '';
  let sub = '';
  const soz = paid ? null : passSozu(r);
  const ek = paid ? null : passEki(r);
  if (r.kind === 'kp' && soz) {
    sozBalonu(scene, c, soz.text, cx, ay + 2, 15);
    title = al ? `Söz + ${fmt(r.kp)} KP` : 'Ay sözü';
    sub = `+${fmt(r.kp)} KP`;
  } else if (r.kind === 'kp' && ek) {
    ekCiz(scene, c, ek, cx, ay, 30);
    title = al ? `${ek.yuz ? 'Resim' : 'Çerçeve'} + ${fmt(r.kp)} KP` : ek.yuz ? 'Profil resmi' : 'Çerçeve';
    sub = `+${fmt(r.kp)} KP`;
  } else if (r.kind === 'kp' && o.kutu) {
    c.add(kapaliKutu(scene, cx, ay + 4, 96));
    title = al ? `Kutu + ${fmt(r.kp)} KP` : 'Parça kutusu';
    sub = `+${fmt(r.kp)} KP`;
  } else if (r.kind === 'kp') {
    c.add(scene.add.image(cx, ay, 'coin').setScale(0.62));
    title = `${fmt(r.kp)} KP`;
  } else if (r.kind === 'emote') {
    c.add(emotePic(scene, r.emote, cx, ay - 2, 78));
    title = WINTER_NAME[r.emote] ?? 'Ay ifadesi';
    sub = 'Ay ifadesi';
  } else if (r.kind === 'item') {
    drawPiece(scene, c, r.slot, cx, ay, CELL_ART[r.slot] * olcek);
    title = PASS_PIECE_NAME[r.slot];
    sub = `Set · ${r.piece}/5`;
  } else {
    // pass yolu (gösterim)
    if (r.slot) {
      drawPiece(scene, c, r.slot, cx, ay + 6, CELL_ART[r.slot] * olcek, true); // köşedeki kilide ve (i)ye değmesin
    } else {
      const art = scene.add.graphics();
      art.fillStyle(0x06191b, 1).fillRoundedRect(cx - 42, ay - 17, 84, 34, 15);
      art.fillStyle(UI.gold, 0.85).fillRoundedRect(cx - 40, ay - 15, 80, 30, 13);
      c.add([art, txt(scene, cx, ay, '?', 20, '#3a2400', 900).setOrigin(0.5)]);
    }
    title = r.slot ? PASS_PIECE_NAME[r.slot] : r.label;
    if (r.slot) sub = `${r.set ?? 'Set'} · ${r.piece}/5`;
  }
  if (st === 'claimed') {
    const dim = scene.add.graphics();
    dim.fillStyle(0x06191b, 0.55).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, 12);
    dim.fillStyle(0x2e9a5c, 1).fillCircle(x + w - 18, y + 18, 13);
    c.add([dim, scene.add.image(x + w - 18, y + 18, icon('check')).setScale(0.16)]);
  }
  if (paid) {
    const sh = scene.add.graphics();
    // set parçası karartılmaz: oyuncu ne alacağını açık görür, kilit köşede kalır
    if (r.kind === 'paid' && !r.slot) sh.fillStyle(0x06191b, 0.45).fillRoundedRect(x + 2, y + 2, w - 4, ad - 14, 12);
    sh.fillStyle(0x3a2e10, 1).fillCircle(x + w - 18, y + 18, 13);
    sh.lineStyle(2, UI.gold, 0.9).strokeCircle(x + w - 18, y + 18, 13);
    c.add([sh, scene.add.image(x + w - 18, y + 18, icon('lock')).setScale(0.15)]);
  }
  // K8 N1: sol üstte (i) (sağ üst tik/kilit için dolu)
  const ib = scene.add.graphics();
  ib.fillStyle(0x06191b, 0.55).fillCircle(x + 18, y + 20, 12);
  ib.fillStyle(0x0c2c21, 1).fillCircle(x + 18, y + 18, 12);
  ib.lineStyle(2, UI.gold, 1).strokeCircle(x + 18, y + 18, 12);
  c.add([ib, scene.add.text(x + 18, y + 19, 'i', { fontFamily: 'Georgia, serif', fontSize: '16px', fontStyle: 'bold', color: '#ffe9a8' }).setOrigin(0.5)]);
  if (al) {
    c.add(fitText(txt(scene, cx, y + 114, '', 15, '#ffffff', 900).setOrigin(0.5), r.kind === 'item' ? `${title} · ${r.piece}/5` : title, w - 12, 15, 13));
    const b = new Button(scene, cx, y + h - 32, w - 20, 46, 'Al', o.onClaim, o.canClaim ? UI.green : UI.slate, 19);
    b.setName(`pass-al-${tier}`);
    o.tut(b);
    c.add(b);
  } else if (r.kind === 'paid' && r.label === PAID_SOON) {
    // dar hücrede tek satıra sığmaz: "İçeriği" / "yakında açıklanır"
    c.add(fitText(txt(scene, cx, y + (ad + alt) / 2, '', 14, '#ffffff', 900).setOrigin(0.5).setAlign('center').setLineSpacing(2), PAID_SOON.replace(' ', '\n'), w - 12, 14, 13, false));
  } else {
    c.add(fitText(txt(scene, cx, y + ad, '', 15, st === 'claimed' ? UI.muted : '#ffffff', 900).setOrigin(0.5), title, w - 12, 15, 13));
    if (sub) c.add(fitText(txt(scene, cx, y + alt, '', 14, UI.muted, 800).setOrigin(0.5), sub, w - 12, 14, 13));
  }
}

/** Ücretli set eşyasının bilgi kartında ve yan yana bakışta. */
const YALNIZ_PASS = 'KP ile alınamaz · yalnız Pass';

const SLOT_KIND: Record<PassPiece, string> = { tile: 'Taş görünümü', back: 'Taş arkası', rack: 'Istaka', felt: 'Masa', frame: 'Çerçeve' };
const SLOT_USE: Record<PassPiece, string> = {
  tile: 'Istakandaki ve yerdeki bütün taşların yüzü bu görünümle çizilir.',
  back: 'Destedeki ve kapalı taşların sırtı bu görünümle çizilir.',
  rack: 'Istakan bu görünümle çizilir; rakiplerin de böyle görür.',
  felt: 'Masanın çuhası bu görünümle çizilir.',
  frame: 'Oyuncu kartında profil resminin çevresinde görünür; herkes görür.',
};
/** Pass yolundaki adı konmuş ödüllerin türü (içerikleri henüz tanımlı değil; tanımlanınca kart onu gösterir). */
const PAID_USE: [RegExp, string][] = [
  [/^unvan/i, 'Unvan: profilinde adının altında görünen yazı.'],
  [/söz/i, 'Ay sözü: masada gönderebileceğin bu aya özel kısa söz.'],
  [/avatar|profil resmi/i, 'Profil resmi: profilinde ve masada görünür.'],
  [/tepki|ifade/i, 'Ay ifadesi: masada gönderebileceğin bu aya özel ifade.'],
];

/**
 * K8 N1: ödül bilgi kartı — büyük çizim, ad, tür ve set parçası, ne işe yaradığı, kademe ve yol;
 * görünümlerde "Masada Önizle" (mağazadaki §70 önizlemesi; kapanınca pass ekranına dönülür).
 */
function rewardInfo(scene: Phaser.Scene, r: PassReward, tier: number, paid: boolean, claimed: boolean, closePass: () => void, kutu = false) {
  sfx.select();
  const theme = passTheme() ?? passTeaser()?.theme ?? PASS_THEMES.kis;
  const c = scene.add.container(0, 0).setDepth(2700);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
  c.add(dim);
  const W = 640;
  const H = 432;
  const X0 = GAME_W / 2 - W / 2;
  const Y0 = 144;
  c.add(scene.add.zone(GAME_W / 2, Y0 + H / 2, W, H).setInteractive()); // pencereye dokunuş kapatmaz
  const g = scene.add.graphics();
  panel(g, X0, Y0, W, H, 24, UI.panel, 0.99, UI.stroke, 1);
  g.fillStyle(0x0a2427, 1).fillRoundedRect(X0 + 24, Y0 + 44, W - 48, 170, 16);
  c.add(g);
  const cx = GAME_W / 2;
  const ay = Y0 + 129;
  let name = '';
  let kind = '';
  let use = '';
  let previewId: string | null = null;
  let slot: PassPiece | null = null;
  const soz = paid ? null : passSozu(r);
  const ek = paid ? null : passEki(r);
  const kutulu = r.kind === 'kp' && kutu && !soz && !ek;
  if (r.kind === 'kp' && soz) {
    sozBalonu(scene, c, soz.text, cx, ay - 6, 32, true);
    name = `Kademe ${tier}`;
    kind = `Ay sözü + ${fmt(r.kp)} KP`;
    use = 'Masada, ifade tepsisinin Sözler bölümünden gönderirsin.';
  } else if (r.kind === 'kp' && ek) {
    ekCiz(scene, c, ek, cx, ay, 62);
    name = ek.ad;
    kind = `${ek.yuz ? 'Profil resmi' : 'Çerçeve'} + ${fmt(r.kp)} KP`;
    use = ek.yuz ? "Profilinde ve masada görünür; Profil > Görünüm'den seçersin." : SLOT_USE.frame;
    if (!ek.yuz) {
      previewId = ek.item;
      slot = 'frame';
    }
  } else if (kutulu) {
    c.add(kapaliKutu(scene, cx, ay, 240));
    name = `Kademe ${tier}`;
    kind = `Parça kutusu + ${fmt(r.kp)} KP`;
  } else if (r.kind === 'kp') {
    c.add(scene.add.image(cx, ay, 'coin').setScale(1.2));
    name = `${fmt(r.kp)} KP`;
    kind = 'Oyun parası';
    use = 'KP: mağazada görünüm almak için kullanılan oyun parası.';
  } else if (r.kind === 'emote') {
    c.add(emotePic(scene, r.emote, cx, ay, 150));
    name = WINTER_NAME[r.emote] ?? 'Ay ifadesi';
    kind = 'Ay ifadesi';
    use = 'Masada ifade olarak gönderebilirsin.';
  } else if (r.kind === 'item') {
    drawPiece(scene, c, r.slot, cx, ay, r.slot === 'frame' ? 120 : 220);
    const id = theme.set[r.slot];
    name = THEMES.find((t) => t.id === id)?.name ?? PASS_PIECE_NAME[r.slot];
    kind = `${SLOT_KIND[r.slot]} · ${theme.name} seti ${r.piece}/5`;
    use = SLOT_USE[r.slot];
    if (THEMES.some((t) => t.id === id)) {
      previewId = id;
      slot = r.slot;
    }
  } else {
    if (r.slot) {
      drawPiece(scene, c, r.slot, cx, ay, r.slot === 'frame' ? 120 : 220, true);
      kind = `${SLOT_KIND[r.slot]} · ${theme.paid.name} seti ${r.piece}/5`;
      use = YALNIZ_PASS;
    } else {
      c.add(txt(scene, cx, ay, '?', 64, UI.goldHex, 900).setOrigin(0.5));
      kind = 'Pass yolu ödülü';
      use = PAID_USE.find(([re]) => re.test(r.label))?.[1] ?? '';
    }
    name = r.label;
    // içeriği belli olmayan kademe: başlık kademenin adı, açıklama tek satır (aynı söz iki kez yazılmaz)
    if (r.label === PAID_SOON) {
      name = `Kademe ${tier}`;
      kind = `${PAID_SOON}.`;
    }
  }
  c.add(header(scene, cx, Y0, name.toLocaleUpperCase('tr')));
  // açıklaması olmayan kartta tek satır, iki satırlık yerin ortasında durur; parça kutusunun açıklaması iki satır
  c.add(fitText(txt(scene, cx, Y0 + (kutulu ? 236 : use ? 240 : 257), '', 24, '#ffffff', 900).setOrigin(0.5), kind, W - 48, 24, 16));
  if (use) c.add(fitText(txt(scene, cx, Y0 + 276, '', use === YALNIZ_PASS ? 18 : 16, use === YALNIZ_PASS ? UI.goldHex : UI.cream, use === YALNIZ_PASS ? 900 : 800).setOrigin(0.5), use, W - 48, use === YALNIZ_PASS ? 18 : 16, 13));
  if (kutulu)
    ['İçinden ıstaka, taş, taş arkası ya da masa parçası çıkar.', '7 ayrı parçayı topla, eşyayı birleştir.'].forEach((s, i) =>
      c.add(fitText(txt(scene, cx, Y0 + 264 + i * 21, '', 16, UI.cream, 800).setOrigin(0.5), s, W - 48, 16, 13, false)),
    );
  const line = paid ? `Kademe ${tier} · Pass yolu · yakında` : `Kademe ${tier} · Ücretsiz yol · ${claimed ? 'alındı, senin' : 'kalıcı olarak senin'}`;
  const lg = scene.add.graphics();
  groove(lg, cx - 210, Y0 + 300, 420, 34, 17, 0.9);
  c.add([lg, fitText(txt(scene, cx, Y0 + 317, '', 16, UI.goldHex, 900).setOrigin(0.5), line, 400, 16, 12)]);
  let done = false;
  const close = () => {
    if (done) return;
    done = true;
    c.destroy();
  };
  c.setData('passKapat', close);
  onTap(dim, close);
  const by = Y0 + H - 50;
  if (previewId && slot) {
    const id = previewId;
    const sk = slot;
    c.add(
      new Button(scene, cx - 120, by, 210, 56, 'Masada Önizle', () => {
        close();
        closePass();
        // PROFILE_TAB.magaza = 3 (ProfileScene'i buraya almamak için sayı; döngüsel içe aktarma olmasın)
        scene.scene.start('profile', { tab: 3, shopKind: sk, preview: id, back: 'pass' });
      }, UI.slate, 19),
    );
    c.add(new Button(scene, cx + 120, by, 210, 56, 'Tamam', close, UI.green, 21));
  } else if (kutulu && parcaView()?.oran) {
    c.add(new Button(scene, cx - 120, by, 210, 56, 'İçinden ne çıkar?', () => void oranPenceresi(scene, 2800), UI.slate, 19));
    c.add(new Button(scene, cx + 120, by, 210, 56, 'Tamam', close, UI.green, 21));
  } else c.add(new Button(scene, cx, by, 240, 56, 'Tamam', close, UI.green, 21));
  popIn(scene, c);
}

/** Ekranın yeniden çizimden etkilenmeyen hâli. */
interface Yol {
  /** Soldaki ilk görünen kademenin sırası (0'dan); null: henüz ilerleme yok. */
  konum: number | null;
  /** Oyuncu yolu kendi kaydırdı: sunucudan tazelenince yeri değişmez. */
  elle: boolean;
  /** Çizgide görünen puan (açılışta son görülenden bugünküne dolar). */
  puan: number;
  /** Kademeyle gelip açılma sırasını bekleyen parça kutuları (ilki açılmak üzere ya da açık). */
  kutular: string[];
}

/**
 * Kademeyle gelen parça kutusu: önce KP jetonları iner, sonra kutu ortaya gelir. Arka arkaya alınan kademelerin
 * kutuları sırayla açılır. "Sonra" denirse sıra durur, kutular bekleyenlerde kalır. `kok`: pass ekranı; kapandıysa açılmaz.
 */
function kutuSirala(scene: Phaser.Scene, kok: Phaser.GameObjects.Container, yol: Yol, id: string) {
  if (yol.kutular.includes(id)) return;
  yol.kutular.push(id);
  if (yol.kutular.length > 1) return;
  const ac = (): void => {
    const ilk = yol.kutular[0];
    if (!ilk) return;
    if (!kok.active) return;
    // olasılıklar penceresi açıksa kapanması beklenir
    if (parcaPencereAcik(scene)) return void scene.time.delayedCall(500, ac);
    kutuAc(scene, { id: ilk, bitince: (s) => {
      yol.kutular.shift();
      if (s) return ac();
      const kalan = yol.kutular.length + (parcaView()?.kutular.some((k) => k.id === ilk) ? 1 : 0);
      yol.kutular = [];
      if (kalan) showNotice(scene, 'info', `${kalan === 1 ? 'Kutun' : `${kalan} kutun`} ana menüdeki Parça kutusu'nda bekliyor`);
    } });
  };
  scene.time.delayedCall(1100, ac);
}

/** Android geri: Pass'in en üstteki penceresini (yoksa ekranın kendisini) kapatır. Dönen: bir şey kapandı mı. */
export function passGeri(scene: Phaser.Scene): boolean {
  let ust: Phaser.GameObjects.Container | null = null;
  for (const o of scene.children.list as Phaser.GameObjects.Container[]) if (o.active && o.getData('passKapat') && (!ust || o.depth >= ust.depth)) ust = o;
  if (!ust) return false;
  (ust.getData('passKapat') as () => void)();
  return true;
}

/** Pass ekranı (tam ekran katman). `onClose`: menü kartı tazelensin. */
export function showPass(scene: Phaser.Scene, onClose?: () => void): Phaser.GameObjects.Container {
  sawBalon('pass');
  const root = scene.add.container(0, 0).setDepth(2500);
  // ilk çocuk tam ekran dokunmatik dikdörtgen: menünün açılış pencereleri (günlük ödül…) bunu açık pencere sayar, üstüne açılmaz
  root.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x061a2e, 1).setOrigin(0).setInteractive());
  root.add(scene.add.image(0, 0, 'menu-bg').setOrigin(0).setDisplaySize(GAME_W, GAME_H));
  root.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x061a2e, 0.45).setOrigin(0));
  let body: Phaser.GameObjects.Container | null = null;
  const yol: Yol = { konum: null, elle: false, puan: 0, kutular: [] };
  const close = () => {
    off();
    root.destroy();
    onClose?.();
  };
  root.setData('passKapat', close);
  const render = () => {
    body?.destroy();
    body = scene.add.container(0, 0);
    root.add(body);
    const v = passState();
    if (v?.active) {
      if (yol.konum === null) yol.puan = passGorulen(v);
      if (!yol.elle) yol.konum = yolAcilis(v.tier);
    }
    build(scene, body, v, yol, close, render);
  };
  // sunucudan tazelenince yeniden çiz (açılışta önbellek; bağlantı yoksa önbellek kalır)
  let alive = true;
  const off = () => {
    alive = false;
  };
  void refreshPass().then(() => alive && root.active && render());
  render();
  ustaIpucu(scene, 'pass', { kap: root });
  return root;
}

/**
 * Pass ekranının kapalı hâli (§72 B tanıtım kartı kararı): sıradaki ayın seti, ücretsiz yoldaki beş parça
 * ve kademeleri, puanın nereden geldiği. `noAcc`: hesap henüz yok; puanların hesapta tutulduğu söylenir.
 */
function closedTeaser(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: { month: string; theme: PassTheme; days: number }, noAcc: boolean, close: () => void) {
  const { theme } = t;
  c.add(txt(scene, 102, 66, `${monthName(t.month).toLocaleUpperCase('tr')} · ${theme.name.toLocaleUpperCase('tr')}`, 16, UI.goldHex, 900).setOrigin(0, 0.5));
  const tg = scene.add.graphics();
  groove(tg, 420, 24, 236, 44, 20, 0.9);
  c.add(tg);
  c.add(scene.add.image(450, 46, icon('calendar')).setScale(0.26));
  c.add(fitText(txt(scene, 472, 46, '', 17, UI.cream, 900).setOrigin(0, 0.5), `${t.days} gün sonra başlıyor`, 174, 17, 13));

  // sol: set kolajı ve ay tepkileri
  const g = scene.add.graphics();
  panel(g, 40, 104, 520, 512, 26, 0x10305a, 0.96, UI.gold, 0.9);
  panel(g, 590, 104, 650, 512, 26, UI.panel, 0.96, UI.stroke, 1);
  g.fillStyle(SNOW, 0.45);
  for (const [x, y, r] of [[78, 140, 5], [520, 150, 4], [86, 470, 4], [524, 456, 5], [150, 210, 3], [470, 220, 3]]) star8(g, x, y, r, 0.35);
  c.add(g);
  c.add(header(scene, 300, 104, `${theme.name.toLocaleUpperCase('tr')} SETİ`));
  drawSet(scene, c, 300, 316, 1.75);
  const icerik = passIcerik(theme, passSozSayisi(theme));
  icerik.forEach((yazi, i) => c.add(txt(scene, 300, icerik.length > 1 ? 459 + i * 25 : 472, yazi, 19, '#ffffff', 900).setOrigin(0.5)));
  c.add(fitText(txt(scene, 300, icerik.length > 1 ? 510 : 504, '', 15, UI.cream, 800).setOrigin(0.5), `${monthName(t.month)} boyunca puan topla, kademe atla, ödülleri al.`, 470, 15, 12));
  const emoteTiers = Array.from({ length: PASS.tiers }, (_, i) => i + 1).filter((k) => freeReward(theme, k).kind === 'emote');
  theme.emotes.slice(0, 2).forEach((id, i) => {
    const x = 300 + (i ? 88 : -88);
    const eg = scene.add.graphics();
    groove(eg, x - 80, 534, 160, 44, 22, 0.85);
    c.add(eg);
    c.add(emotePic(scene, id, x - 52, 555, 40));
    c.add(fitText(txt(scene, x - 30, 556, '', 15, UI.goldHex, 900).setOrigin(0, 0.5), `Kademe ${emoteTiers[i] ?? ''}`, 100, 15, 12));
  });

  // sağ: ücretsiz yoldaki parçalar, sonra nasıl puan toplanır
  c.add(header(scene, 915, 104, 'ÜCRETSİZ YOL'));
  const ART: Record<PassPiece, number> = { tile: 66, back: 66, felt: 70, rack: 74, frame: 40 };
  const rows = Object.entries(FREE_SET_TIERS)
    .map(([k, kind]) => [Number(k), kind] as const)
    .sort((a, b) => a[0] - b[0]);
  rows.forEach(([tier, kind], i) => {
    const y = 162 + i * 62;
    const rg = scene.add.graphics();
    rg.fillStyle(0x000000, 0.18).fillRoundedRect(614, y - 27, 602, 54, 14);
    c.add(rg);
    drawPiece(scene, c, kind, 668, y - (kind === 'frame' ? 4 : 0), ART[kind]);
    const name = THEMES.find((x) => x.id === theme.set[kind])?.name ?? PASS_PIECE_NAME[kind];
    c.add(fitText(txt(scene, 724, y - 10, '', 19, '#ffffff', 900).setOrigin(0, 0.5), name, 340, 19, 14));
    c.add(txt(scene, 724, y + 13, PASS_PIECE_NAME[kind], 14, UI.muted, 800).setOrigin(0, 0.5));
    const kg = scene.add.graphics();
    kg.fillStyle(0x06191b, 0.9).fillRoundedRect(1086, y - 16, 116, 32, 16);
    kg.lineStyle(2, UI.gold, 0.8).strokeRoundedRect(1086, y - 16, 116, 32, 16);
    c.add(kg);
    c.add(txt(scene, 1144, y, `Kademe ${tier}`, 15, UI.goldHex, 900).setOrigin(0.5));
  });
  c.add(fitText(txt(scene, 915, 476, '', 15, UI.cream, 800).setOrigin(0.5), `Aradaki kademelerde KP ödülleri · toplam ${PASS.tiers} kademe`, 600, 15, 12));
  c.add(txt(scene, 915, 516, 'PUAN NASIL TOPLANIR', 15, UI.goldHex, 900).setOrigin(0.5));
  const chips: [string, number][] = [['Botlarla oyun', 170], ['Günlük/haftalık görev', 230], ['Online oyun', 170]];
  let x = 915 - (chips.reduce((a, [, w]) => a + w, 0) + 2 * 12) / 2;
  for (const [label, w] of chips) {
    const hg = scene.add.graphics();
    groove(hg, x, 538, w, 40, 20, 0.85);
    c.add(hg);
    c.add(fitText(txt(scene, x + w / 2, 558, '', 15, '#ffffff', 900).setOrigin(0.5), label, w - 20, 15, 12));
    x += w + 12;
  }
  if (noAcc) c.add(fitText(txt(scene, 915, 598, '', 14, UI.muted, 800).setOrigin(0.5), 'Puanlar hesabında tutulur, internete bağlanınca açılır.', 600, 14, 12));
  c.add(new Button(scene, GAME_W / 2, 664, 260, 56, 'Tamam', close, UI.green, 20));
}

function build(
  scene: Phaser.Scene,
  c: Phaser.GameObjects.Container,
  v: PassView | null,
  yol: Yol,
  close: () => void,
  rerender: () => void,
) {
  const theme = passTheme(v);
  c.add(new Button(scene, 50, 46, 60, 56, '', close, UI.slate).setIcon(icon('back'), 28));
  c.add(txt(scene, 100, 30, 'KÜT PASS', 32, '#ffffff', 900).setOrigin(0, 0.5));
  // kapalı ay, sıradaki pass gelecek ay: tanıtım (set, parçalar, nasıl puan toplanır)
  const tease = !v?.active ? passTeaser() : null;
  if (tease) {
    closedTeaser(scene, c, tease, !accountId() || !v, close);
    return;
  }
  // hesap yok (ilk açılış çevrimdışı): pass sunucuda tutulduğu için önce hesap
  if (!accountId() || !v || !theme || !v.active) {
    const msg = !accountId() || !v ? 'Pass ilerlemen hesabında tutulur.' : 'Bu ay pass yok.';
    const sub = !accountId() || !v ? 'İnternete bağlanınca hesabın açılır; sonra puan toplamaya başlarsın.' : v.next ? `Sıradaki pass: ${monthName(v.next)}.` : '';
    const g = scene.add.graphics();
    panel(g, GAME_W / 2 - 360, 220, 720, 280, 26, UI.panel, 0.98, UI.stroke, 1);
    c.add(g);
    c.add(header(scene, GAME_W / 2, 220, !accountId() || !v ? 'HESABINI BAĞLA' : 'KÜT PASS'));
    c.add(txt(scene, GAME_W / 2, 300, msg, 24, '#ffffff', 900).setOrigin(0.5));
    if (sub) c.add(fitText(txt(scene, GAME_W / 2, 346, '', 17, UI.cream, 800).setOrigin(0.5), sub, 660, 17, 13));
    if (!accountId() || !v) {
      const b = new Button(scene, GAME_W / 2, 430, 300, 60, 'Bağlan', () => {
        sfx.select();
        void refreshPass().then(() => (passState() ? rerender() : showNotice(scene, 'warn', 'Bağlantı kurulamadı · biraz sonra yeniden dene')));
      }, UI.green, 20);
      c.add(b);
    }
    return;
  }
  acikYol(scene, c, v, theme, yol, rerender, close);
}

// Yolun ölçüleri: sekme 94–120 · ücretsiz hücre 120–300 · daire 324–380 · işaret 388–412 · pass hücresi 420–548
const VX = 220;
const PITCH = 142;
const CW = 128;
/** Kayan alanın sol ve sağ kenarı; bunun dışı görünmez. */
const SOL = 214;
const SAG = 1066;
const NY = 352;
const NR = 28;
const SON_X = 1170;
/** Kademenin dairesi, kayan yolun içinde. */
const orta = (tier: number) => (tier - 1) * PITCH + CW / 2;
/** Yol kaydırılmışken ekrandaki yeri. */
const ekranX = (x: number, konum: number) => VX - konum * PITCH + x;
/** Çizginin ucu, kayan yolun içinde. Son aralık (29 → 30) sabit duran son daireye uzanır. */
function ucX(puan: number): number {
  const t = Math.min(PASS.tiers, Math.floor(puan / PASS.step));
  const f = (puan - t * PASS.step) / PASS.step;
  const son = SON_X - ekranX(0, YOL_SON);
  if (t >= PASS.tiers) return son;
  if (t === 0) return SOL - VX + f * (orta(1) - (SOL - VX));
  return orta(t) + f * ((t === PASS.tiers - 1 ? son : orta(t + 1)) - orta(t));
}

/** Kademe dairesi: ulaşılan altın, gidilecek koyu. */
function daire(scene: Phaser.Scene, c: Phaser.GameObjects.Container, tier: number, x: number) {
  const g = scene.add.graphics();
  const t = txt(scene, x, NY, String(tier), 21, UI.muted, 900).setOrigin(0.5);
  c.add([g, t]);
  let simdi: boolean | null = null;
  return (dolu: boolean) => {
    if (dolu === simdi) return;
    simdi = dolu;
    g.clear().fillStyle(0x06191b, 1).fillCircle(x, NY, NR);
    g.fillStyle(dolu ? UI.gold : 0x24484d, 1).fillCircle(x, NY, NR - 4);
    if (!dolu) g.lineStyle(2, UI.stroke, 0.5).strokeCircle(x, NY, NR - 4);
    t.setColor(dolu ? '#3a2400' : UI.cream);
  };
}

/** Dairenin altındaki işaret: "BURADASIN" (altın) ya da sıradaki kademeye kalan puan (beyaz). */
function isaret(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, yazi: string, altin: boolean) {
  const t = txt(scene, x, 400, yazi, 15, altin ? '#3a2400' : '#0d2c30', 900).setOrigin(0.5);
  const w = Math.ceil(t.width) + 22;
  c.add([scene.add.graphics().fillStyle(altin ? UI.gold : SNOW, 1).fillRoundedRect(x - w / 2, 388, w, 24, 12), t]);
}

/** Açık ayın ekranı: üstte ilerleme, ortada kayan kademe yolu, altta ayın tamamı. */
function acikYol(scene: Phaser.Scene, c: Phaser.GameObjects.Container, v: PassView, theme: PassTheme, yol: Yol, rerender: () => void, close: () => void) {
  const tier = v.tier;
  const bitti = tier >= PASS.tiers;
  const pts = bitti ? PASS.step : v.pts - tier * PASS.step;
  const sirada = passSirada(v);
  const days = passDaysLeft(v);
  const offline = syncState() === 'offline';
  c.add(txt(scene, 102, 66, `${monthName(v.m).toLocaleUpperCase('tr')} · ${theme.name.toLocaleUpperCase('tr')}`, 16, UI.goldHex, 900).setOrigin(0, 0.5));
  const tg = scene.add.graphics();
  groove(tg, 420, 18, 186, 56, 20, 0.9);
  c.add(tg);
  c.add(scene.add.image(450, 46, icon('calendar')).setScale(0.26));
  c.add(txt(scene, 472, 35, `${days} gün kaldı`, 17, UI.cream, 900).setOrigin(0, 0.5));
  c.add(fitText(txt(scene, 472, 57, '', 14, UI.muted, 800).setOrigin(0, 0.5), `Son gün ${passSonGun(v)} ${monthName(v.m)}`, 124, 14, 13));
  const mg = scene.add.graphics();
  mg.fillStyle(0xbd6d06, 1);
  star8(mg, 668, 48, 34, 0.72);
  mg.fillStyle(UI.gold, 1);
  star8(mg, 668, 46, 34, 0.72);
  c.add(mg);
  c.add(txt(scene, 668, 46, String(tier), 24, '#3a2400', 900).setOrigin(0.5));
  c.add(txt(scene, 716, 22, `Kademe ${tier} / ${PASS.tiers}`, 18, '#ffffff', 900).setOrigin(0, 0.5));
  if (!bitti) c.add(txt(scene, 1040, 22, `${pts} / ${PASS.step} puan`, 15, UI.cream, 900).setOrigin(1, 0.5));
  const bg = scene.add.graphics();
  groove(bg, 716, 36, 324, 22, 11, 0.95);
  if (pts > 0) bg.fillStyle(UI.gold, 1).fillRoundedRect(719, 39, Math.max(16, 318 * (pts / PASS.step)), 16, 8);
  c.add(bg);
  c.add(txt(scene, 716, 73, sirada ? `Sıradaki ödüle ${sirada.kalan} puan` : 'Bütün kademeler tamam', 16, UI.goldHex, 900).setOrigin(0, 0.5));
  c.add(new Button(scene, 1160, 46, 176, 54, 'Puanlar', () => showPassPoints(scene, v), UI.slate, 18).setIcon(icon('list'), 22));

  const claim = async (t: number) => {
    if (offline) {
      sfx.error();
      showNotice(scene, 'warn', 'Bağlantı gerekli · internete bağlanınca al');
      return;
    }
    const kok = c.parentContainer; // yeniden çizimde `c` gider, pass ekranı kalır
    const r = await claimPassTier(t);
    if (!c.active) return;
    if (!r.ok) {
      sfx.error();
      showNotice(scene, 'warn', r.message);
      rerender();
      return;
    }
    sfx.select();
    rerender();
    celebrate(scene, r.reward, t, v);
    if (r.gain) showGain(scene, r.gain, GAME_W / 2, 300);
    if (r.kutu) kutuSirala(scene, kok, yol, r.kutu);
    // söz, KP jetonları indikten sonra söylenir (kutudaki sıra)
    const soz = r.already ? null : passSozu(r.reward);
    if (soz) scene.time.delayedCall(1100, () => kok.active && showNotice(scene, 'success', `"${soz.text}" senin · masada Sözler bölümünde`));
    const ek = r.already ? null : passEki(r.reward);
    if (ek) scene.time.delayedCall(1100, () => kok.active && showNotice(scene, 'success', `${ek.ad} senin · ${ek.yuz ? "Profil > Görünüm'den seç" : "Mağaza'dan tak"}`, ek.yuz ? { pic: (q, x, y, h) => faceImage(q, x, y, h / 2, ek.yuz)! } : {}));
  };

  // son ödülün zemini yolun altında: çizgi üstünden son daireye uzanır
  const fg = scene.add.graphics();
  panel(fg, 1074, 94, 192, 472, 22, 0x10305a, 0.98, ICE, 1);
  fg.lineStyle(2, UI.gold, 0.8).strokeRoundedRect(1080, 100, 180, 460, 18);
  groove(fg, SOL, NY - 13, SON_X - SOL, 26, 13, 0.95);
  c.add(fg);

  // kayan yol
  const kay = kaydirma(scene, c, yol, (k) => goster(k));
  const ic = scene.add.container(0, 0).setName('pass-yol');
  const mask = scene.make.graphics({}, false).fillStyle(0xffffff, 1).fillRect(SOL, 90, SAG - SOL, 466);
  ic.setMask(mask.createGeometryMask());
  c.once('destroy', () => mask.destroy());
  const cizgi = scene.add.graphics();
  ic.add(cizgi);
  c.add([kay.alan, ic]);
  const uc = scene.add.graphics(); // çizginin son ödül panelinin üstünde kalan parçası
  c.add(uc);
  const daireler = new Map<number, (dolu: boolean) => void>();
  const sutunlar = new Map<number, Phaser.GameObjects.Container>();
  const bas = (fn: () => void) => () => {
    if (!kay.kaydi()) fn(); // parmak yolu kaydırdıysa dokunma sayılmaz
  };
  const sutun = (n: number) => {
    const k = scene.add.container(0, 0);
    const x = (n - 1) * PITCH;
    const reached = n <= tier;
    const fst: CellState = v.claimed.includes(n) ? 'claimed' : reached ? 'claim' : 'future';
    const fr = passRewardOf(n, v)!;
    const pr = paidReward(n, theme);
    const kutu = passKutulu(n, v);
    const ortak = { canClaim: !offline, onClaim: bas(() => void claim(n)), tut: kay.tut };
    cell(scene, k, fr, n, x, CW, fst, { ...ortak, paid: false, kutu, sirada: n === sirada?.tier, onInfo: bas(() => rewardInfo(scene, fr, n, false, fst === 'claimed', close, kutu)) });
    cell(scene, k, pr, n, x, CW, reached ? 'reached' : 'future', { ...ortak, paid: true, sirada: false, onInfo: bas(() => rewardInfo(scene, pr, n, true, false, close)) });
    const yak = daire(scene, k, n, orta(n));
    yak(yol.puan >= n * PASS.step);
    daireler.set(n, yak);
    if (n === tier) isaret(scene, k, orta(n), 'BURADASIN', true);
    if (n === sirada?.tier) isaret(scene, k, orta(n), `${sirada.kalan} puan`, false);
    ic.add(k);
    return k;
  };

  // yol etiketleri
  yolEtiketleri(scene, c, v, theme);
  const yakSon = sonOdul(scene, c, v, theme, offline, claim);

  // altta ayın tamamı ve oklar (eski sayfa düğmeleri: 6 kademe)
  const git = (k: number) => {
    yol.elle = true;
    kay.git(k);
  };
  const prev = new Button(scene, 270, 622, 60, 50, '', () => git(Math.round(yol.konum ?? 0) - YOL_GORUNEN), UI.slate).setIcon(icon('back'), 24);
  const next = new Button(scene, 660, 622, 60, 50, '', () => git(Math.round(yol.konum ?? 0) + YOL_GORUNEN), UI.slate).setIcon(icon('play'), 24);
  c.add([prev, next]);
  const seritGoster = ayinSeridi(scene, c, v, git);

  // geride (ya da ileride) görünmeyen hazır ödül: tek dokunuşla oraya
  const bekleyen = passClaimable(v);
  let hedef = 0;
  const hazir = new Button(scene, 108, 612, 180, 56, '', () => git(hedef - 2), UI.green, 18);
  hazir.setName('pass-hazir');
  c.add(hazir);
  if (passUyari(v)) c.add(txt(scene, 108, 668, 'Hazır ödüllerini\nay bitmeden al', 15, UI.goldHex, 900).setOrigin(0.5).setAlign('center').setLineSpacing(2));

  const goster = (k: number) => {
    ic.x = ekranX(0, k);
    for (let n = 1; n < PASS.tiers; n++) {
      const x = ekranX((n - 1) * PITCH, k);
      // görünmeyen sütun dokunma da almaz; ilk göründüğünde çizilir
      const gor = x + CW > SOL + 1 && x < SAG - 1;
      if (gor && !sutunlar.has(n)) sutunlar.set(n, sutun(n));
      sutunlar.get(n)?.setVisible(gor);
    }
    const durak = yolKonum(Math.round(k));
    prev.setEnabled(durak > 0);
    next.setEnabled(durak < YOL_SON);
    const disinda = yolDisinda(bekleyen, durak);
    hazir.setVisible(disinda.length > 0);
    if (disinda.length && (hedef !== disinda[0] || hazir.getData('n') !== disinda.length)) {
      hedef = disinda[0];
      hazir.setData('n', disinda.length).setLabel(`${disinda.length} ödül hazır`);
    }
    seritGoster(yolKonum(k));
    ucCiz();
  };
  const ucCiz = () => {
    uc.clear();
    const x = Math.min(SON_X, ekranX(ucX(yol.puan), yol.konum ?? 0));
    if (yol.puan >= PASS.tiers * PASS.step) uc.fillStyle(UI.gold, 1).fillRect(SAG, NY - 9, SON_X - SAG, 18);
    else if (yol.puan > (PASS.tiers - 1) * PASS.step && x > SAG) uc.fillStyle(UI.gold, 1).fillRect(SAG, NY - 9, x - SAG, 18);
  };
  const ciz = (puan: number) => {
    yol.puan = puan;
    const x = ucX(puan);
    cizgi.clear();
    if (puan > 0) {
      const x0 = SOL - VX + 4;
      cizgi.fillStyle(UI.gold, 1).fillRoundedRect(x0, NY - 9, Math.max(18, x - x0), 18, 9);
      cizgi.fillStyle(SNOW, 0.35).fillRoundedRect(x0 + 6, NY - 6, Math.max(6, x - x0 - 12), 4, 2);
      // ucunda parlak baş (dairenin altına girince görünmez)
      if (puan < PASS.tiers * PASS.step) cizgi.fillStyle(0x06191b, 1).fillCircle(x, NY, 15).fillStyle(SNOW, 1).fillCircle(x, NY, 12).fillStyle(UI.gold, 1).fillCircle(x, NY, 7);
    }
    daireler.forEach((yak, n) => yak(puan >= n * PASS.step));
    yakSon(puan >= PASS.tiers * PASS.step);
    ucCiz();
  };
  const toplam = Math.min(v.pts, PASS.tiers * PASS.step);
  passGor(v);
  goster(yol.konum ?? 0);
  if (yol.puan >= toplam || !decorative()) ciz(toplam);
  else {
    ciz(yol.puan);
    const say = scene.tweens.addCounter({ from: yol.puan, to: toplam, delay: 200, duration: 600, ease: 'Sine.easeInOut', onUpdate: (tw) => c.active && ciz(tw.getValue() ?? toplam), onComplete: () => c.active && ciz(toplam) });
    c.once('destroy', () => say.remove());
  }

  c.add(new Button(scene, 1000, 612, 300, 58, 'Pass · yakında', () => showPassSoon(scene), UI.amber, 20));
  c.add(txt(scene, 1000, 664, offline ? 'Bağlantı yok · ödül almak için bağlan' : 'Mobil uygulamayla gelecek', 14, offline ? UI.goldHex : UI.muted, 800).setOrigin(0.5));
}

/** Solda iki yolun adı. */
function yolEtiketleri(scene: Phaser.Scene, c: Phaser.GameObjects.Container, v: PassView, theme: PassTheme) {
  const lg = scene.add.graphics();
  panel(lg, 18, UST.y, 180, UST.h, 18, UI.panel, 0.95, UI.stroke, 1);
  panel(lg, 18, PASS_SIRA.y, 180, PASS_SIRA.h, 18, 0x2a2410, 0.97, UI.gold, 1);
  c.add(lg);
  c.add(txt(scene, 36, 146, 'ÜCRETSİZ', 20, '#ffffff', 900).setOrigin(0, 0.5));
  c.add(txt(scene, 36, 172, 'Herkese açık', 14, UI.muted, 800).setOrigin(0, 0.5));
  c.add(fitText(txt(scene, 36, 202, '', 16, UI.goldHex, 900).setOrigin(0, 0.5), `${theme.name} Seti`, 150, 16, 13));
  c.add(txt(scene, 36, 226, 'birer birer:', 14, UI.cream, 800).setOrigin(0, 0.5));
  c.add(txt(scene, 36, 248, '6 · 12 · 18 · 24 · 30', 14, '#ffffff', 900).setOrigin(0, 0.5));
  const got = Object.keys(FREE_SET_TIERS).filter((t) => v.claimed.includes(Number(t))).length;
  const pg = scene.add.graphics();
  for (let i = 0; i < 5; i++) {
    pg.fillStyle(0x06191b, 1).fillRoundedRect(36 + i * 30, 268, 24, 14, 5);
    pg.fillStyle(i < got ? UI.gold : 0x24484d, 1).fillRoundedRect(37 + i * 30, 269, 22, 12, 4);
  }
  c.add(pg);
  c.add(txt(scene, 36, 441, 'PASS', 22, UI.goldHex, 900).setOrigin(0, 0.5));
  const chip = scene.add.graphics();
  chip.fillStyle(0xc0453a, 1).fillRoundedRect(104, 429, 80, 24, 12);
  c.add([chip, txt(scene, 144, 441, 'yakında', 14, '#ffffff', 900).setOrigin(0.5)]);
  c.add(txt(scene, 36, 467, 'Her kademede', 14, UI.cream, 800).setOrigin(0, 0.5));
  c.add(txt(scene, 36, 486, 'özel ödül', 14, UI.cream, 800).setOrigin(0, 0.5));
  c.add(txt(scene, 36, 509, `${theme.paid.name}:`, 14, UI.cream, 800).setOrigin(0, 0.5));
  c.add(txt(scene, 36, 529, '3 · 9 · 15 · 21 · 30', 14, UI.goldHex, 900).setOrigin(0, 0.5));
  const passTap = scene.add.zone(18, PASS_SIRA.y, 180, PASS_SIRA.h).setOrigin(0).setInteractive({ useHandCursor: true });
  onTap(passTap, () => showPassSoon(scene));
  c.add(passTap);
}

/** Sağda sabit duran son ödül (30): ücretsiz set (alınabilir) + ücretli set (yakında); dokununca ikisi yan yana. Dönen: dairesini yakar. */
function sonOdul(scene: Phaser.Scene, c: Phaser.GameObjects.Container, v: PassView, theme: PassTheme, offline: boolean, claim: (t: number) => void) {
  const X = SON_X;
  const alindi = v.claimed.includes(PASS.tiers);
  const sirada = passSirada(v);
  c.add(txt(scene, X, 118, `${PASS.tiers} · SON ÖDÜL`, 16, UI.goldHex, 900).setOrigin(0.5));
  drawSet(scene, c, X, 182, 0.66, false);
  const pg = scene.add.graphics();
  pg.fillStyle(0x0a1538, 0.9).fillRoundedRect(X - 82, 416, 164, 88, 12);
  pg.lineStyle(2, UI.gold, 0.95).strokeRoundedRect(X - 82, 416, 164, 88, 12);
  c.add(pg);
  drawSet(scene, c, X, 458, 0.66, true);
  // sütuna dokunmak iki seti yan yana açar ("Al" düğmesinin alanı üstte kalır)
  for (const [y, h] of [[100, 220], [414, 146]]) {
    const bak = scene.add.zone(1080, y, 180, h).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(bak, () => showIkiSet(scene, theme));
    c.add(bak);
  }
  c.add(fitText(txt(scene, X, 238, '', 16, '#ffffff', 900).setOrigin(0.5), `${theme.name} Seti`, 170, 16, 13));
  if (v.tier >= PASS.tiers && !alindi) {
    const hit = scene.add.zone(1084, 300 - AL_H, 172, AL_H).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(hit, () => claim(PASS.tiers));
    const b = new Button(scene, X, 276, 150, 46, 'Al', () => claim(PASS.tiers), offline ? UI.slate : UI.green, 19);
    b.setName(`pass-al-${PASS.tiers}`);
    c.add([hit, b]);
  } else c.add(txt(scene, X, 268, alindi ? 'Alındı ✓' : '5. eşya: çerçeve', 14, alindi ? UI.greenHex : UI.muted, 800).setOrigin(0.5));
  const yak = daire(scene, c, PASS.tiers, X);
  if (!sirada) isaret(scene, c, X, 'BURADASIN', true);
  else if (sirada.tier === PASS.tiers) isaret(scene, c, X, `${sirada.kalan} puan`, false);
  c.add(fitText(txt(scene, X, 516, '', 16, UI.goldHex, 900).setOrigin(0.5), `${theme.paid.name} Seti`, 170, 16, 13));
  c.add(txt(scene, X, 533, 'Yalnız Pass', 14, '#ffffff', 900).setOrigin(0.5));
  c.add(txt(scene, X, 549, '+ ay ışıltısı · unvan', 13, UI.cream, 800).setOrigin(0.5));
  return yak;
}

/** Ayın iki seti yan yana (solda ücretsiz, sağda ücretli); alttaki düğmeler beş eşya arasında geçer. */
function showIkiSet(scene: Phaser.Scene, theme: PassTheme) {
  sfx.select();
  const c = scene.add.container(0, 0).setDepth(2700).setName('pass-iki-set');
  c.setData('passKapat', () => c.destroy());
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, () => c.destroy());
  c.add(dim);
  const W = 920;
  const H = 560;
  const X0 = (GAME_W - W) / 2;
  const Y0 = 84;
  c.add(scene.add.zone(GAME_W / 2, Y0 + H / 2, W, H).setInteractive()); // pencereye dokunuş kapatmaz
  const g = scene.add.graphics();
  panel(g, X0, Y0, W, H, 24, UI.panel, 0.99, UI.stroke, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, Y0, 'AYIN İKİ SETİ'));
  const PW = 420;
  const PH = 330;
  const PY = Y0 + 48;
  const sol = X0 + 28 + PW / 2;
  const sag = X0 + W - 28 - PW / 2;
  const pg = scene.add.graphics();
  pg.fillStyle(0x0a2427, 1).fillRoundedRect(sol - PW / 2, PY, PW, PH, 18);
  pg.lineStyle(2, UI.stroke, 0.9).strokeRoundedRect(sol - PW / 2, PY, PW, PH, 18);
  pg.fillStyle(0x0a1538, 1).fillRoundedRect(sag - PW / 2, PY, PW, PH, 18);
  pg.lineStyle(3, UI.gold, 1).strokeRoundedRect(sag - PW / 2, PY, PW, PH, 18);
  c.add([pg, kuzeyIsigi(scene, sag, PY + 120, PW - 16, 214)]);
  const yaz = (x: number, dy: number, s: string, boy: number, renk: string) => c.add(fitText(txt(scene, x, PY + dy, '', boy, renk, 900).setOrigin(0.5), s, PW - 40, boy, 13));
  yaz(sol, 250, theme.name, 24, '#ffffff');
  yaz(sag, 250, theme.paid.name, 24, UI.goldHex);
  yaz(sag, 280, YALNIZ_PASS, 16, '#ffffff');
  yaz(sol, 280, 'Ücretsiz yol · herkese açık', 16, UI.cream);
  const kademe = (m: Record<number, PassPiece>, k: PassPiece) => Object.keys(m).find((t) => m[Number(t)] === k) ?? '';
  const cizim = scene.add.container(0, 0);
  c.add(cizim);
  const parcalar: PassPiece[] = ['tile', 'back', 'rack', 'felt', 'frame'];
  const dugmeler = parcalar.map((k, i) => new Button(scene, X0 + 28 + 80 + i * 176, Y0 + 431, 160, 52, PASS_PIECE_NAME[k], () => sec(k), UI.slate, 18));
  c.add(dugmeler);
  const sec = (k: PassPiece) => {
    cizim.removeAll(true);
    for (const [x, ucretli] of [[sol, false], [sag, true]] as const) {
      drawPiece(scene, cizim, k, x, PY + (k === 'frame' ? 122 : 116), k === 'frame' ? 170 : k === 'tile' || k === 'back' ? 300 : 340, ucretli);
      cizim.add(txt(scene, x, PY + 306, ucretli ? `Kademe ${kademe(PAID_SET_TIERS, k)} · yakında` : `Kademe ${kademe(FREE_SET_TIERS, k)}`, 15, UI.muted, 800).setOrigin(0.5));
    }
    dugmeler.forEach((b, i) => b.setSelected(parcalar[i] === k, UI.slate));
  };
  sec('tile');
  c.add(new Button(scene, GAME_W / 2, Y0 + H - 48, 240, 56, 'Tamam', () => c.destroy(), UI.green, 21));
  popIn(scene, c);
}

/** Şeritte kutulu kademelerin işareti: kullanıcı iki hâlini görüp seçene kadar kapalı. */
const SERIT_KUTU: boolean = false;

/**
 * Ayın tamamı tek şeritte: 30 kademe, beş set parçası yerinde, hazır ödüller yeşil, ekranda görünen bölüm
 * çerçeveli. Dokununca yol oraya kayar. Dönen: çerçeveyi ve "Kademe 7–12" yazısını konuma göre çizer.
 */
function ayinSeridi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, v: PassView, git: (k: number) => void) {
  const X = 312;
  const Y = 632;
  const D = 10;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 0.95).fillRoundedRect(X - 3, Y - 8, PASS.tiers * D + 6, 16, 8);
  const dolu = (Math.min(v.pts, PASS.tiers * PASS.step) / PASS.step) * D;
  if (dolu > 0) g.fillStyle(UI.gold, 1).fillRoundedRect(X, Y - 5, Math.max(10, dolu), 10, 5);
  for (const t of passClaimable(v)) g.fillStyle(0x06191b, 1).fillCircle(X + (t - 0.5) * D, Y, 5).fillStyle(0x7ee2a0, 1).fillCircle(X + (t - 0.5) * D, Y, 4);
  c.add(g);
  for (const [t, kind] of Object.entries(FREE_SET_TIERS)) drawPiece(scene, c, kind, X + (Number(t) - 0.5) * D, 603 - (kind === 'frame' ? 8 : 0), kind === 'frame' ? 30 : 34);
  if (SERIT_KUTU) for (const t of v.kutu ?? []) c.add(kapaliKutu(scene, X + (t - 0.5) * D, 606, 18));
  const cerceve = scene.add.graphics();
  const yazi = txt(scene, X + (PASS.tiers * D) / 2, 662, '', 17, '#ffffff', 900).setOrigin(0.5);
  const alan = scene.add.zone(304, 586, 322, 90).setOrigin(0).setInteractive({ useHandCursor: true });
  alan.on('pointerdown', () => sfx.select());
  let px = 0;
  alan.on('pointerdown', (p: Phaser.Input.Pointer) => (px = p.worldX));
  onTap(alan, () => git(Math.floor((px - X) / D) - 2));
  c.add([cerceve, yazi, alan]);
  return (k: number) => {
    cerceve.clear().lineStyle(3, SNOW, 1).strokeRoundedRect(X + k * D - 1, Y - 11, YOL_GORUNEN * D + 2, 22, 8);
    const ilk = Math.round(k) + 1;
    const s = `Kademe ${ilk}–${ilk + YOL_GORUNEN - 1}`;
    if (yazi.text !== s) yazi.setText(s);
  };
}

/**
 * Yolun parmakla kaydırılması: parmağı birebir izler, uçlarda ağırlaşır, bırakınca parmağın hızına göre en yakın
 * kademeye oturur; otururken yeniden tutulabilir. `tut`: yolun üstündeki dokunulur parçalar kaydırmayı da başlatır.
 */
function kaydirma(scene: Phaser.Scene, c: Phaser.GameObjects.Container, yol: Yol, goster: (k: number) => void) {
  let el: { x: number; konum: number; iz: { x: number; t: number }[] } | null = null;
  let kaydi = false;
  let tw: Phaser.Tweens.Tween | null = null;
  const koy = (k: number) => {
    yol.konum = k;
    goster(k);
  };
  const git = (k: number) => {
    tw?.remove();
    tw = null;
    const son = yolKonum(Math.round(k));
    const ilk = yol.konum ?? 0;
    if (!decorative() || Math.abs(son - ilk) < 0.01) return koy(son);
    tw = scene.tweens.addCounter({ from: ilk, to: son, duration: 300, ease: 'Cubic.easeOut', onUpdate: (t) => c.active && koy(t.getValue() ?? son), onComplete: () => {
      tw = null;
      if (c.active) koy(son);
    } });
  };
  const basla = (p: Phaser.Input.Pointer) => {
    tw?.remove();
    tw = null;
    kaydi = false;
    el = { x: p.worldX, konum: yol.konum ?? 0, iz: [{ x: p.worldX, t: performance.now() }] };
  };
  const tekerlek = (_p: Phaser.Input.Pointer, dx: number, dy: number) => {
    const y = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (!y || tw || el) return;
    yol.elle = true;
    git(Math.round(yol.konum ?? 0) + Math.sign(y));
  };
  const tut = (obj: Phaser.GameObjects.GameObject) => {
    obj.on('pointerdown', basla);
    obj.on('wheel', tekerlek);
  };
  const alan = scene.add.zone(SOL, 94, SAG - SOL, 462).setOrigin(0).setInteractive();
  tut(alan);
  const move = (p: Phaser.Input.Pointer) => {
    if (!el || !p.isDown) return;
    const d = p.worldX - el.x;
    if (!kaydi) {
      if (Math.abs(d) < 12) return;
      kaydi = true;
      yol.elle = true;
      el.x = p.worldX; // eşik kadar sıçramasın
      return;
    }
    el.iz.push({ x: p.worldX, t: performance.now() });
    if (el.iz.length > 5) el.iz.shift();
    const k = el.konum - d / PITCH;
    const sinir = yolKonum(k);
    koy(sinir + (k - sinir) * 0.3);
  };
  const birak = (p: Phaser.Input.Pointer) => {
    const e = el;
    el = null;
    if (!e) return;
    if (!kaydi) {
      if (!Number.isInteger(yol.konum)) git(yol.konum ?? 0); // otururken tutulup bırakıldı
      return;
    }
    const a = e.iz[0];
    const dt = performance.now() - a.t;
    const hiz = dt > 0 && dt < 200 ? (p.worldX - a.x) / dt : 0;
    git((yol.konum ?? 0) - (hiz * 160) / PITCH);
  };
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', birak);
  scene.input.on('pointerupoutside', birak);
  c.once('destroy', () => {
    tw?.remove();
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', birak);
    scene.input.off('pointerupoutside', birak);
  });
  return { alan, tut, git, kaydi: () => kaydi };
}

/** Alınan ödülün kutlaması: parça (5 kutu), set (30), tepki ya da KP. */
function celebrate(scene: Phaser.Scene, r: PassReward, tier: number, v: PassView) {
  if (r.kind === 'item' && tier === PASS.tiers) showPassSetWon(scene, v);
  else if (r.kind === 'item') showPassPieceWon(scene, tier, v);
  else if (r.kind === 'emote') showNotice(scene, 'success', `${WINTER_NAME[r.emote] ?? 'Ay ifadesi'} senin · masada ifade tepsinde`, { pic: (s, x, y, h) => emotePic(s, r.emote, x, y, h) });
}

/** Pass puanı kaynakları. */
export const PASS_SOURCES: [string, string, string][] = [
  ['Biten her el', `+${PASS.hand}`, 'kısa oyun 5 el, tam oyun 15 el'],
  ['Oyunu bitir', `+${PASS.game}`, 'kısa ya da tam'],
  ['Birinci ol', `+${PASS.first}`, 'oyun başına ek'],
  ['Okeyle bitir', `+${PASS.okey}`, 'el başına ek'],
  ['Günlük görev', `+${PASS.daily}`, `günde ${PASS.dailyMax} görev`],
  ['Haftalık görev', `+${PASS.weekly}`, `haftada ${PASS.weeklyMax} görev`],
];

/** "Puanlar" penceresi. */
export function showPassPoints(scene: Phaser.Scene, v: PassView | null = passState()) {
  const c = scene.add.container(0, 0).setDepth(2600);
  c.setData('passKapat', () => c.destroy());
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, () => c.destroy());
  c.add(dim);
  const W = 760;
  const H = 540;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = 110;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
  c.add(g);
  c.add(scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
  c.add(header(scene, GAME_W / 2, y0, 'PASS PUANI'));
  c.add(new Button(scene, x0 + W - 10, y0 + 10, 46, 46, '', () => c.destroy(), UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  c.add(txt(scene, x0 + 36, y0 + 56, `Her ${PASS.step} puan bir kademe · ${PASS.tiers} kademe · ay sonunda sıfırlanır`, 16, UI.cream, 800).setOrigin(0, 0.5));
  PASS_SOURCES.forEach(([a, b, n], i) => {
    const ry = y0 + 86 + i * 54;
    const rg = scene.add.graphics();
    rg.fillStyle(0x0d2c30, 0.95).fillRoundedRect(x0 + 28, ry, W - 56, 46, 12);
    c.add(rg);
    c.add(txt(scene, x0 + 46, ry + 23, a, 18, '#ffffff', 900).setOrigin(0, 0.5));
    c.add(txt(scene, x0 + 420, ry + 23, b, 22, UI.goldHex, 900).setOrigin(1, 0.5));
    c.add(txt(scene, x0 + 446, ry + 23, n, 14, UI.muted, 800).setOrigin(0, 0.5));
  });
  const bot = v?.bot ?? 0;
  c.add(txt(scene, x0 + 36, y0 + H - 104, 'Günde 2 kısa oyun + günlük görevler → ay ≈24 günde biter.', 16, UI.greenHex, 900).setOrigin(0, 0.5));
  c.add(txt(scene, x0 + 36, y0 + H - 76, `Botlarla oyundan günde en çok ${PASS.botDayCap} puan (bugün ${bot} / ${PASS.botDayCap}); online oyunda sınır yok.`, 14, UI.cream, 800).setOrigin(0, 0.5));
  c.add(txt(scene, x0 + 36, y0 + H - 50, 'KP ile puan alınmaz; puan yalnız oynayarak gelir. Puanlar sunucuda sayılır.', 14, UI.muted, 800).setOrigin(0, 0.5));
  popIn(scene, c);
  return c;
}

/** Pass (ücretli yol) "yakında" penceresi. */
export function showPassSoon(scene: Phaser.Scene) {
  const theme = passTheme() ?? passTeaser()?.theme ?? PASS_THEMES.kis;
  const c = scene.add.container(0, 0).setDepth(2600);
  c.setData('passKapat', () => c.destroy());
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  onTap(dim, () => c.destroy());
  c.add(dim);
  const W = 760;
  const H = 500;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = 128;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 26, 0x2a2410, 0.99, UI.gold, 1);
  c.add(g);
  c.add(scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
  c.add(header(scene, GAME_W / 2, y0, 'PASS · YAKINDA'));
  drawSet(scene, c, x0 + 170, y0 + 190, 1.25, true);
  const rx = x0 + 330;
  c.add(txt(scene, rx, y0 + 64, 'Pass alanlara', 24, '#ffffff', 900).setOrigin(0, 0.5));
  const items = ['Her kademede özel ödül', 'Ay ifadeleri, profil resmi, unvanlar', `${theme.paid.name} seti birer birer (3 · 9 · 15 · 21 · 30)`, '30: çerçeve, ay ışıltısı, unvan', 'Ücretsiz yolun ödülleri de yine senin'];
  items.forEach((s, i) => {
    const iy = y0 + 112 + i * 40;
    const dg = scene.add.graphics();
    dg.fillStyle(UI.gold, 1);
    star8(dg, rx + 8, iy, 8, 0.5);
    c.add(dg);
    c.add(fitText(txt(scene, rx + 26, iy, '', 17, UI.cream, 800).setOrigin(0, 0.5), s, W - (rx - x0) - 50, 17, 13));
  });
  c.add(txt(scene, GAME_W / 2, y0 + H - 132, 'Web sürümünde satın alma yok; pass mobil uygulamayla gelecek.', 16, UI.muted, 800).setOrigin(0.5));
  c.add(txt(scene, GAME_W / 2, y0 + H - 106, 'Ücretsiz yol ve ayın seti şimdiden herkese açık.', 16, UI.greenHex, 900).setOrigin(0.5));
  c.add(new Button(scene, GAME_W / 2, y0 + H - 53, 240, 58, 'Tamam', () => c.destroy(), UI.slate, 20));
  popIn(scene, c);
  return c;
}

/** Ayın seti tamamlandı (30. kademe, ücretsiz yol): "Seti tak" beşini birden takar. */
export function showPassSetWon(scene: Phaser.Scene, v: PassView) {
  const theme = passTheme(v)!;
  const c = scene.add.container(0, 0).setDepth(2600);
  c.setData('passKapat', () => c.destroy());
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.7).setOrigin(0).setInteractive());
  const W = 760;
  const H = 520;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 12;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 28, 0x10305a, 0.99, ICE, 1);
  g.lineStyle(2, UI.gold, 0.9).strokeRoundedRect(x0 + 6, y0 + 6, W - 12, H - 12, 22);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'AYIN SETİ KAZANILDI'));
  const rays = scene.add.graphics();
  rays.fillStyle(ICE, 0.1);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    rays.fillTriangle(GAME_W / 2, y0 + 190, GAME_W / 2 + Math.cos(a - 0.12) * 190, y0 + 190 + Math.sin(a - 0.12) * 150, GAME_W / 2 + Math.cos(a + 0.12) * 190, y0 + 190 + Math.sin(a + 0.12) * 150);
  }
  c.add(rays);
  drawSet(scene, c, GAME_W / 2, y0 + 190, 1.45, false);
  const year = Number(v.m.split('-')[0]) + 1;
  c.add(txt(scene, GAME_W / 2, y0 + 330, `${theme.name} Seti`, 30, '#ffffff', 900).setOrigin(0.5));
  const kinds: PassPiece[] = ['tile', 'felt', 'back', 'frame', 'rack'];
  c.add(txt(scene, GAME_W / 2, y0 + 366, kinds.map((k) => PASS_PIECE_NAME[k]).join(' · '), 16, UI.goldHex, 900).setOrigin(0.5));
  c.add(txt(scene, GAME_W / 2, y0 + 394, `5 / 5 eşya · satılmaz · ${monthName(v.m)} ${year}'${YIL_EKI[year % 10]} yeniden kazanılabilir`, 14, UI.muted, 800).setOrigin(0.5));
  const set = SETS.find((s) => s.type === 'pass' && s.items.includes(theme.set.frame));
  c.add(
    new Button(scene, GAME_W / 2 - 120, y0 + H - 56, 210, 58, 'Seti tak', () => {
      if (set) wearSet(set.id);
      sfx.select();
      showNotice(scene, 'success', `${theme.name} Seti takıldı`);
      c.destroy();
    }, UI.green, 20).setIcon(icon('check'), 22),
  );
  c.add(new Button(scene, GAME_W / 2 + 120, y0 + H - 56, 210, 58, 'Sonra', () => c.destroy(), UI.slate, 20));
  popIn(scene, c);
  return c;
}

/** Set parçası kazanıldı (6 · 12 · 18 · 24): parça, set ilerlemesi beş kutuda, "Tak". */
export function showPassPieceWon(scene: Phaser.Scene, tier: number, v: PassView) {
  const theme = passTheme(v)!;
  const map = FREE_SET_TIERS;
  const kind = map[tier];
  const tiers = Object.keys(map).map(Number).sort((a, b) => a - b);
  const have = new Set(tiers.filter((t) => v.claimed.includes(t) || t === tier));
  const n = have.size;
  const c = scene.add.container(0, 0).setDepth(2600);
  c.setData('passKapat', () => c.destroy());
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65).setOrigin(0).setInteractive());
  const W = 700;
  const H = 470;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 12;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 26, 0x10305a, 0.99, ICE, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'SET PARÇASI'));
  const art = scene.add.graphics();
  art.fillStyle(ICE, 0.12).fillCircle(GAME_W / 2, y0 + 128, 74);
  c.add(art);
  drawPiece(scene, c, kind, GAME_W / 2, y0 + 128, kind === 'frame' ? 110 : kind === 'tile' || kind === 'back' ? 150 : 160);
  c.add(txt(scene, GAME_W / 2, y0 + 228, `${theme.name} ${PASS_PIECE_NAME[kind].toLocaleLowerCase('tr')}`, 26, '#ffffff', 900).setOrigin(0.5));
  c.add(txt(scene, GAME_W / 2, y0 + 260, `${theme.name} Seti · ${n} / 5 eşya`, 16, UI.goldHex, 900).setOrigin(0.5));
  const BW = 92;
  const bx0 = GAME_W / 2 - (5 * BW + 4 * 12) / 2;
  const bg = scene.add.graphics();
  c.add(bg);
  tiers.forEach((t, i) => {
    const bx = bx0 + i * (BW + 12);
    const by = y0 + 284;
    const has = have.has(t);
    bg.fillStyle(0x06191b, 1).fillRoundedRect(bx - 2, by - 2, BW + 4, 78, 14);
    bg.fillStyle(has ? 0x1d3f7a : 0x0d2c30, 1).fillRoundedRect(bx, by, BW, 74, 12);
    if (t === tier) bg.lineStyle(3, UI.gold, 1).strokeRoundedRect(bx, by, BW, 74, 12);
    const k = map[t];
    drawPiece(scene, c, k, bx + BW / 2, by + 30, k === 'frame' ? 38 : 62);
    // henüz alınmamış parça: önizlemenin üstünde karartma
    if (!has) c.add(scene.add.graphics().fillStyle(0x06191b, 0.62).fillRoundedRect(bx, by, BW, 74, 12));
    c.add(txt(scene, bx + BW / 2, by + 62, has ? PASS_PIECE_NAME[k] : `${t}. kademe`, 12, has ? UI.cream : UI.muted, 900).setOrigin(0.5));
  });
  c.add(
    new Button(scene, GAME_W / 2 - 115, y0 + H - 51, 200, 54, 'Tak', () => {
      equipTheme(theme.set[kind]);
      sfx.select();
      showNotice(scene, 'success', `${theme.name} ${PASS_PIECE_NAME[kind].toLocaleLowerCase('tr')} takıldı`);
      c.destroy();
    }, UI.green, 20).setIcon(icon('check'), 22),
  );
  c.add(new Button(scene, GAME_W / 2 + 115, y0 + H - 51, 200, 54, 'Sonra', () => c.destroy(), UI.slate, 20));
  popIn(scene, c);
  return c;
}

/**
 * Menü girişi (M1): sağ üstteki boşlukta pass kartı. Bu ay pass yoksa ve sıradaki pass gelecek aysa aynı yerde
 * tanıtım kartı (`passTeaser`); daha uzaksa çizilmez. Hesap ya da sunucu
 * görünümü henüz yoksa (çevrimdışı ilk açılış) ay takviminden bakılır ve kart "Hesabını bağla" der.
 */
let staleTried = '';
export function passMenuCard(scene: Phaser.Scene, x: number, y: number, open: () => void): Phaser.GameObjects.Container | null {
  const v = passState();
  const now = Date.now();
  const kind = passCardKind(v, !!accountId(), now);
  // önceki ayın önbelleği (ör. 1 Ocak'ta Aralık görünümü): bir kez tazelenir, gelince kart yeniden çizilir
  if (v && !v.active && v.m !== passMonthKey(now) && staleTried !== v.m) {
    staleTried = v.m;
    void refreshPass();
  }
  if (!kind) return null;
  const noAcc = kind === 'connect' || !v;
  const tease = kind === 'teaser' ? passTeaser(now) : null;
  const theme = tease ? tease.theme : kind === 'connect' ? passThemeOf(passMonthKey(now)) : passTheme(v);
  if (!theme) return null;
  const claim = noAcc || tease ? 0 : passClaimable(v).length;
  const w = 196;
  const h = 148;
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 2, -h / 2 + 8, w, h, 22);
  g.fillStyle(0x06191b, 1).fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 24);
  g.fillStyle(0x10305a, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
  g.lineStyle(2, UI.gold, 0.9).strokeRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 18);
  g.fillStyle(SNOW, 0.5);
  // alttaki iki kar noktası ilerleme kartında yok: "Kademe 8 · 40 puan kaldı" satırının uçlarına biner
  const ilerleme = !tease && !noAcc && !!v;
  for (const [dx, dy, r] of [[-84, -62, 3], [84, -60, 3], ...(ilerleme ? [] : [[-80, 44, 4], [80, 40, 4]])]) star8(g, dx, dy, r, 0.35);
  g.fillStyle(UI.gold, 1);
  star8(g, -66, -44, 8, 0.5);
  star8(g, 66, -44, 8, 0.5);
  c.add(g);
  c.add(txt(scene, 0, -44, 'KÜT PASS', 19, UI.goldHex, 900).setOrigin(0.5));
  if (tease) {
    // kapalı ay: tanıtım (taş + arka üçlüsü, "Ocak'ta başlıyor")
    c.add(fitText(txt(scene, 0, -22, '', 14, '#ffffff', 900).setOrigin(0.5), theme.name, w - 24, 14, 11));
    drawPiece(scene, c, 'tile', -40, 13, 74);
    drawPiece(scene, c, 'back', 40, 13, 74);
    const pw = 150;
    const py = 52; // hap 40…64; iç altın çizgi 69'da: arada 5 px
    const pg = scene.add.graphics();
    pg.fillStyle(0x06191b, 1).fillRoundedRect(-pw / 2 - 2, py - 12, pw + 4, 24, 12);
    pg.fillStyle(UI.gold, 1).fillRoundedRect(-pw / 2, py - 10, pw, 20, 10);
    c.add(pg);
    c.add(fitText(txt(scene, 0, py, '', 13, '#3a2600', 900).setOrigin(0.5), `${monthAt(tease.month)} başlıyor`, pw - 16, 13, 11));
  } else if (noAcc) {
    c.add(fitText(txt(scene, 0, -18, '', 14, '#ffffff', 900).setOrigin(0.5), theme.name, w - 24, 14, 11));
    c.add(txt(scene, 0, 22, 'Hesabını bağla', 16, UI.goldHex, 900).setOrigin(0.5));
    c.add(txt(scene, 0, 46, 'puanlar hesapta tutulur', 12, UI.muted, 800).setOrigin(0.5));
  } else if (v) {
    c.add(fitText(txt(scene, 0, -18, '', 14, '#ffffff', 900).setOrigin(0.5), `${theme.name} · ${passDaysLeft(v)} gün`, w - 24, 14, 11));
    const bar = scene.add.graphics();
    groove(bar, -w / 2 + 18, 4, w - 36, 16, 8, 0.95);
    if (v.tier > 0) bar.fillStyle(UI.gold, 1).fillRoundedRect(-w / 2 + 20, 6, Math.max(12, (w - 40) * (v.tier / PASS.tiers)), 12, 6);
    c.add(bar);
    const sirada = passSirada(v);
    const uyari = passUyari(v, now);
    c.add(fitText(txt(scene, 0, uyari ? 34 : 42, '', 15, UI.cream, 900).setOrigin(0.5), sirada ? `Kademe ${v.tier} · ${sirada.kalan} puan kaldı` : `Kademe ${v.tier} / ${PASS.tiers}`, w - 24, 15, 13));
    if (uyari) c.add(fitText(txt(scene, 0, 55, '', 14, UI.goldHex, 900).setOrigin(0.5), 'Ödülünü ay bitmeden al', w - 24, 14, 13));
  }
  if (claim > 0) {
    const d = scene.add.graphics();
    d.fillStyle(0x06191b, 1).fillCircle(w / 2 - 6, -h / 2 + 6, 14);
    d.fillStyle(0xe8483c, 1).fillCircle(w / 2 - 6, -h / 2 + 6, 12);
    c.add([d, txt(scene, w / 2 - 6, -h / 2 + 6, String(claim), 14, '#fff', 900).setOrigin(0.5)]);
  } else {
    // yeni ay başladı, ekran henüz açılmadı (N8)
    const dot = balonCiz(scene, w / 2 - 6, -h / 2 + 6, balon('pass'));
    if (dot) c.add(dot);
  }
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  onTap(c, open);
  c.setName('pass-card');
  return c;
}

