import type Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { Button } from './Button';
import { DOKUN } from './oyunMenu';
import { fitText, header, panel, txt } from './text';

export interface CikisOnay {
  /** Öğretici bir maç değildir: başlık ve soru ona göre yazılır. */
  ogretici?: boolean;
  /** Çıkınca ne olacağı; satırları elle bölünmüştür (oyunMenuPlan.ts: cikisBilgisi). */
  bilgi: string;
  cik: () => void;
  vazgec: () => void;
}

export const CIKIS_ONAY_W = 640;
const PAD = 24;
const UST = 48;
const BTN_H = 88;
const ARA = 14;
/** Bilgi kutusunun üstündeki ve altındaki aralık. */
const DIKEY = 12;
const IC = 20;

/** "Maçtan çıkmak istediğine emin misin?": oyun içi menüyle ve Ayarlar'la aynı görünüm. `ac` için bkz. oyunMenusu. */
export function cikisOnayi(scene: Phaser.Scene, k: CikisOnay, ac: (h: number, cy: number) => Phaser.GameObjects.Container) {
  const w = CIKIS_ONAY_W - 2 * PAD;
  const x = GAME_W / 2 - CIKIS_ONAY_W / 2;
  const soru = fitText(txt(scene, GAME_W / 2, 0, '', 28, '#ffffff', 900).setOrigin(0.5, 0), `${k.ogretici ? 'Öğreticiden' : 'Maçtan'} çıkmak istediğine emin misin?`, w - 2 * IC, 28, 24, false);
  // maddeli bilgi soldan hizalı durur, blok yine ortada
  const align = k.bilgi.includes('•') ? 'left' : 'center';
  const bilgi = fitText(txt(scene, GAME_W / 2, 0, '', 22, UI.cream, 700, { align, lineSpacing: 6 }).setOrigin(0.5, 0), k.bilgi, w - 2 * IC, 22, 18, false);
  const kutuH = Math.ceil(bilgi.height) + 2 * IC;
  const kutuY = UST + Math.ceil(soru.height) + DIKEY;
  const btnY = kutuY + kutuH + DIKEY;
  const h = btnY + BTN_H + PAD;
  const y = Math.round((GAME_H - h) / 2) + 10;
  soru.setY(y + UST);
  bilgi.setY(y + kutuY + IC);
  const c = ac(h, y + h / 2);
  const g = scene.add.graphics();
  panel(g, x, y, CIKIS_ONAY_W, h, 22, UI.panel, 0.99, UI.stroke, 1);
  g.fillStyle(0x0a2023, 1).fillRoundedRect(x + PAD, y + kutuY, w, kutuH, 18);
  c.add([g, soru, bilgi, header(scene, GAME_W / 2, y, k.ogretici ? 'ÖĞRETİCİDEN ÇIK' : 'MAÇTAN ÇIK').setScale(1.2)]);
  const bw = (w - ARA) / 2;
  const by = y + btnY + BTN_H / 2;
  c.add(new Button(scene, x + PAD + bw / 2, by, bw, BTN_H, 'Evet, Çık', k.cik, UI.red, 26).setHitSize(bw, DOKUN));
  c.add(new Button(scene, x + PAD + w - bw / 2, by, bw, BTN_H, 'Vazgeç', k.vazgec, UI.slate, 26).setHitSize(bw, DOKUN));
}
