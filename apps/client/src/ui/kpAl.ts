import type Phaser from 'phaser';
import { GAME_W, UI } from '../layout';
import {
  GORUNUM_PAKETLERI,
  ILK_ALIM,
  KP_PAKETLERI,
  fazlaYuzde,
  kpBirTl,
  paketTemasi,
  sendeOlan,
  tekTekToplam,
  tlYaz,
  type GorunumPaketi,
  type KpPaketi,
  type Kurus,
} from '../paketler';
import { ownsTheme } from '../profile';
import { Button } from './Button';
import { showNotice } from './notice';
import { fmt } from './rewards';
import { panel, txt } from './text';
import { themeThumb } from './usta';

/** Mağaza "KP Al" sekmesinin içi (y 274–704). Satın alma kapalı: fiyat düğmeleri gri, dokununca "Yakında". */
export type KpAlSayfa = 'kp' | 'gorunum';

type C = Phaser.GameObjects.Container;
const KOYU = 0x06191b;
/** Kapalı satın alma düğmesi (Button.ts'teki gri malzeme). */
const GRI = 0x5f6c6d;
const KART_W = 390;
const kartX = (i: number) => 40 + i * 405;

export function kpAlCiz(s: Phaser.Scene, c: C, sayfa: KpAlSayfa, sec: (s: KpAlSayfa) => void): void {
  if (sayfa === 'kp') {
    ilkAlim(s, c);
    KP_PAKETLERI.forEach((p, i) => kpKarti(s, c, p, i));
  } else {
    c.add(txt(s, GAME_W / 2, 286, 'Bir parça sende varsa yerine KP karşılığı gelir.', 17, UI.cream, 800).setOrigin(0.5));
    GORUNUM_PAKETLERI.forEach((p, i) => gorunumKarti(s, c, p, i));
  }
  const sayfalar: [KpAlSayfa, string][] = [
    ['kp', 'KP paketleri'],
    ['gorunum', 'Görünümlü paketler'],
  ];
  sayfalar.forEach(([k, ad], i) => {
    const b = new Button(s, GAME_W / 2 + (i - (sayfalar.length - 1) / 2) * 222, 682, 212, 44, ad, () => k !== sayfa && sec(k), UI.slate, 17);
    b.setSelected(k === sayfa, UI.slate);
    c.add(b);
  });
}

/** Fiyat düğmesi: gri; dokununca yalnız kısa bildirim (onay penceresi, ödeme, KP verme yok). */
function fiyat(s: Phaser.Scene, c: C, x: number, y: number, w: number, k: Kurus) {
  c.add(new Button(s, x, y, w, 50, tlYaz(k), () => showNotice(s, 'info', 'Yakında'), GRI, 21));
}

function kart(s: Phaser.Scene, c: C, x: number, y: number, h: number, kenar: number, resimH: number) {
  const g = s.add.graphics();
  panel(g, x, y, KART_W, h, 18, UI.panel, 0.96, kenar, 1);
  g.fillStyle(0x0a2023, 1).fillRoundedRect(x + 12, y + 12, KART_W - 24, resimH, 12);
  c.add(g);
}

function etiket(s: Phaser.Scene, c: C, x: number, y: number, yazi: string, zemin: number, renk: string) {
  const t = txt(s, x, y, yazi, 15, renk, 900).setOrigin(0.5);
  const w = t.width + 26;
  const g = s.add.graphics();
  g.fillStyle(KOYU, 1).fillRoundedRect(x - w / 2 - 2, y - 16, w + 4, 32, 16);
  g.fillStyle(zemin, 1).fillRoundedRect(x - w / 2, y - 14, w, 28, 14);
  c.add([g, t]);
}

function ilkAlim(s: Phaser.Scene, c: C) {
  const tema = paketTemasi(ILK_ALIM.tema);
  const g = s.add.graphics();
  panel(g, 40, 274, 1200, 70, 18, 0x3a2e10, 0.97, UI.gold, 1);
  c.add(g);
  themeThumb(s, c, tema, 90, 306, 0.46);
  c.add(txt(s, 140, 296, 'İLK ALIMA ÖZEL', 18, UI.goldHex, 900).setOrigin(0, 0.5));
  c.add(txt(s, 140, 322, `İlk aldığın KP paketinin yanında ${fmt(ILK_ALIM.kp)} KP ve ${tema.name} çerçevesi de gelir.`, 17, UI.cream, 800).setOrigin(0, 0.5));
  c.add(txt(s, 1206, 309, 'Bir kez geçerli, süresi yok', 15, UI.muted, 800).setOrigin(1, 0.5));
}

/** Para kuleleri [x, adet]: paket büyüdükçe kule artar. */
const KULELER: [number, number][][] = [
  [[0, 1]],
  [[-42, 4], [0, 7], [42, 5]],
  [[-72, 4], [-36, 6], [0, 8], [36, 6], [72, 4]],
];

function paraYigini(s: Phaser.Scene, c: C, x: number, y: number, boy: number) {
  const g = s.add.graphics();
  for (const [dx, n] of KULELER[boy]) {
    for (let i = 0; i < n; i++) {
      const cy = y + 26 - i * 8;
      g.fillStyle(0x5a3300, 1).fillEllipse(x + dx, cy + 5, 38, 15);
      g.fillStyle(0xd48a14, 1).fillEllipse(x + dx, cy + 2.5, 36, 13.5);
      g.fillStyle(0xffd257, 1).fillEllipse(x + dx, cy, 36, 13);
      g.lineStyle(1.5, 0xfff0b0, 0.9).strokeEllipse(x + dx, cy, 27, 8.5);
    }
  }
  c.add(g);
  if (boy === 0) c.add(s.add.image(x, y - 14, 'coin').setDisplaySize(58, 58));
}

function kpKarti(s: Phaser.Scene, c: C, p: KpPaketi, i: number) {
  const x = kartX(i);
  const y = 356;
  const cx = x + KART_W / 2;
  const son = i === KP_PAKETLERI.length - 1;
  kart(s, c, x, y, 294, son ? UI.gold : UI.stroke, 118);
  paraYigini(s, c, cx - (son ? 62 : 0), y + 84, i);
  if (son) etiket(s, c, x + KART_W - 88, y + 71, 'EN AVANTAJLI', UI.gold, '#5a3300');
  c.add(txt(s, cx, y + 151, `${fmt(p.kp)} KP`, 30, '#ffffff', 900).setOrigin(0.5));
  if (i) etiket(s, c, cx, y + 187, `+%${fazlaYuzde(p)} fazla`, 0x1f7d49, '#ffffff');
  else c.add(txt(s, cx, y + 187, 'Küçük paket', 15, UI.muted, 800).setOrigin(0.5));
  c.add(txt(s, cx, y + 215, `1 TL = ${kpBirTl(p)} KP`, 14, UI.muted, 800).setOrigin(0.5));
  fiyat(s, c, cx, y + 257, KART_W - 28, p.kurus);
}

/** Paketteki görünümler: masa arkada, ıstaka önde, taş ve arka üst köşelerde, çerçeve ortada [dx, dy, boy]. */
const KOLAJ = {
  felt: [0, 0, 0.92],
  tile: [-98, -30, 0.62],
  back: [98, -30, 0.62],
  rack: [0, 30, 0.78],
  frame: [0, -36, 0.5],
} as const;

function gorunumKarti(s: Phaser.Scene, c: C, p: GorunumPaketi, i: number) {
  const x = kartX(i);
  const y = 308;
  const cx = x + KART_W / 2;
  kart(s, c, x, y, 342, [UI.stroke, 0xb06cff, UI.gold][i], 138);
  const temalar = p.temalar.map(paketTemasi);
  for (const [tur, [dx, dy, k]] of Object.entries(KOLAJ)) {
    const t = temalar.find((q) => q.kind === tur);
    if (t) themeThumb(s, c, t, cx + dx * 0.92, y + 82 + dy * 0.92, k * 0.92);
  }
  c.add(txt(s, x + 20, y + 174, p.ad, 23, '#ffffff', 900).setOrigin(0, 0.5));
  const kp = txt(s, x + KART_W - 20, y + 174, `${fmt(p.kp)} KP`, 21, UI.goldHex, 900).setOrigin(1, 0.5);
  c.add([kp, s.add.image(kp.x - kp.width - 17, y + 174, 'coin').setDisplaySize(24, 24)]);
  c.add(txt(s, x + 20, y + 217, p.icerik, 16, UI.cream, 800, { lineSpacing: 4 }).setOrigin(0, 0.5));
  // sende parça varsa bu satır, yerine gelecek KP'yi söyler
  const sende = sendeOlan(p, (id) => ownsTheme(id));
  const not = sende.adet ? `Sende ${sende.adet} parça var: yerine +${fmt(sende.kp)} KP` : `Tek tek toplamı: ${fmt(tekTekToplam(p))} KP`;
  c.add(txt(s, x + 20, y + 260, not, 15, sende.adet ? UI.goldHex : UI.greenHex, 800).setOrigin(0, 0.5));
  fiyat(s, c, cx, y + 305, KART_W - 40, p.kurus);
}
