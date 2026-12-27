import type Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { titresimVar } from '../sfx';
import { ANIMASYON, HEDIYELER, IFADELER, SES, TITRESIM, type Secenek } from './ayarSecenek';
import { Button } from './Button';
import { cilaIcGolge, cilaVar, cilaYuva } from './cila';
import { icon } from './icons';
import { type OyunMenuSatirlari, oyunMenuRows } from './oyunMenuPlan';
import { settingList } from './settingRows';
import { header, panel, pressable, txt } from './text';

export interface OyunMenu extends OyunMenuSatirlari {
  /** Bir ayar çevrildi: masa hemen uyar. */
  degisti: () => void;
  kapat: () => void;
}

export const OYUN_MENU_W = 640;
const PAD = 24;
const UST = 52;
const KUTU_H = 84;
const ARA = 12;
/** "Maçtan Çık" öbür satırlardan bu kadar ayrı durur: yanlışlıkla basılmasın. */
const AYRIK = 24;
/** Dokunma alanı: 360 px yüksek ekranda 48 px. Aralıklara taşar, görünüşü değiştirmez. */
export const DOKUN = 96;
const PAY = (DOKUN - KUTU_H) / 2;

/**
 * Oyun içi MENÜ: Ayarlar'daki kutulardan masada işe yarayan dördü, altlarında (cihaz titreşebiliyorsa) boydan boya Titreşim, altında satırlar, en altta "Maçtan Çık".
 * Karartmayı ve kapanmayı çağıran yönetir: `ac` pencerenin boyuyla ve dikey ortasıyla bir kez çağrılır, dönen kaba çizilir.
 */
export function oyunMenusu(scene: Phaser.Scene, k: OyunMenu, ac: (h: number, cy: number) => Phaser.GameObjects.Container) {
  const w = OYUN_MENU_W - 2 * PAD;
  const x = GAME_W / 2 - OYUN_MENU_W / 2;
  const icerik = scene.add.container(x + PAD, 0);
  const kw = (w - ARA) / 2;
  [SES, IFADELER, HEDIYELER, ANIMASYON].forEach((t, i) => kutu(scene, icerik, (i % 2) * (kw + ARA), Math.floor(i / 2) * (KUTU_H + ARA), kw, t, k.degisti));
  let alt = 2 * KUTU_H + ARA;
  if (titresimVar()) {
    kutu(scene, icerik, 0, alt + ARA, w, TITRESIM, k.degisti);
    alt += ARA + KUTU_H;
  }
  const satirlar = oyunMenuRows(k);
  const cik = satirlar.pop()!;
  if (satirlar.length) alt += ARA + settingList(scene, icerik, 0, alt + ARA, w, satirlar, Infinity, PAY);
  alt += AYRIK + settingList(scene, icerik, 0, alt + AYRIK, w, [cik], Infinity, PAY);
  const h = UST + alt + PAD;
  const y = Math.round((GAME_H - h) / 2) + 10;
  icerik.setY(y + UST);
  const c = ac(h, y + h / 2);
  const g = scene.add.graphics();
  panel(g, x, y, OYUN_MENU_W, h, 22, UI.panel, 0.99, UI.stroke, 1);
  c.add([g, icerik, header(scene, GAME_W / 2, y, 'MENÜ').setScale(1.2)]);
  c.add(new Button(scene, x + OYUN_MENU_W - 10, y + 10, 56, 56, '', k.kapat, UI.red).setIcon(icon('close'), 26).setHitSize(DOKUN, DOKUN, -10)); // altındaki kutuya binmesin diye yukarıda
}

/** Ayarlar'daki kutu: simge, ad ve altında durumu; açıkken yeşil, dokununca hemen döner. */
function kutu(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, t: Secenek, degisti: () => void) {
  const my = y + KUTU_H / 2 - 3; // görünen yüzün ortası (altta koyu dudak var)
  const b = scene.add.graphics();
  const img = scene.add.image(x + 42, my, icon(t.ic()));
  const ad = txt(scene, x + 80, 0, t.name, 25, '#ffffff', 900);
  const d = txt(scene, x + 80, 0, 'Açık', 21, UI.muted, 900);
  ad.setY(my - (ad.height + d.height - 4) / 2);
  d.setY(ad.y + ad.height - 4);
  const z = scene.add.zone(x + w / 2, y + KUTU_H / 2, w, KUTU_H).setInteractive({ useHandCursor: true });
  // yalnız dokunma alanı büyür: basınca koyulaşan yer kutunun kendisi kalır
  (z.input!.hitArea as Phaser.Geom.Rectangle).setTo(0, -PAY, w, DOKUN);
  c.add([b, img, ad, d, z]);
  const ciz = () => {
    const on = t.on();
    b.clear();
    b.fillStyle(0x06191b, 1).fillRoundedRect(x, y, w, KUTU_H, 20);
    b.fillStyle(on ? 0x1d7a50 : 0x173034, 1).fillRoundedRect(x + 3, y + 3, w - 6, KUTU_H - 9, 18);
    b.lineStyle(3, on ? 0x5fe08a : 0x3a5c60, 1).strokeRoundedRect(x + 4.5, y + 4.5, w - 9, KUTU_H - 12, 16.5);
    if (cilaVar(scene)) cilaIcGolge(b, x + 6, y + 6, w - 12, KUTU_H - 15, 15, 0.14);
    b.fillStyle(on ? 0x0f4a30 : 0x0a2023, 1).fillCircle(x + 42, my, 26);
    if (cilaVar(scene)) cilaYuva(b, x + 42, my, 26);
    img.setTexture(icon(t.ic())).setDisplaySize(30, 30).setAlpha(on ? 1 : 0.65);
    d.setText((t.labels ?? ['Açık', 'Kapalı'])[on ? 0 : 1]).setColor(on ? '#d2ffe2' : UI.muted);
  };
  pressable(
    z,
    () => {
      t.flip(scene);
      ciz();
      degisti();
    },
    20,
  );
  ciz();
}
