import Phaser from 'phaser';
import { UI } from '../layout';
import { type KuralSayisi, kaydirma } from '../view/kurallar';
import { fitText, txt } from './text';

/** Profil > Kurallar: iki sütun kural kartı; sığmayanlar parmakla, tekerlekle ya da çubuktan kayar. */
const X = 494;
const UST = 184;
const ALT = 674;
const W = 346;
const H = 136;
const SUTUN = W + 12;
const SIRA = H + 8;
const CUBUK_X = 1209;
/** Hiç el oynanmamışken altta duran yazının payı: liste onun üstünde biter. */
const BOS_PAY = 44;

export function kuralKartlari(scene: Phaser.Scene, c: Phaser.GameObjects.Container, kurallar: KuralSayisi[], ilk: number, kaydi: (konum: number) => void) {
  const bos = !kurallar.some((k) => k.oynadi);
  const h = ALT - UST - (bos ? BOS_PAY : 0);
  const boy = Math.ceil(kurallar.length / 2) * SIRA - (SIRA - H);
  const list = scene.add.container(0, 0).setName('kural-kartlari');
  const mg = scene.make.graphics({}, false);
  mg.fillStyle(0xffffff, 1).fillRect(X - 4, UST, SUTUN + W + 8, h);
  list.setMask(mg.createGeometryMask());
  const g = scene.add.graphics();
  list.add(g);
  const yaz = (x: number, y: number, t: string, punto: number, renk: string, ox = 0) => {
    const o = txt(scene, x, y, t, punto, renk, 900).setOrigin(ox, 0.5);
    list.add(o);
    return o;
  };
  kurallar.forEach((k, i) => {
    const x = X + (i % 2) * SUTUN;
    const y = UST + Math.floor(i / 2) * SIRA;
    const ana = k.oynadi ? '#ffffff' : UI.muted;
    g.fillStyle(0x06191b, 0.5).fillRoundedRect(x, y, W, H, 16);
    g.fillStyle(0xffffff, 0.12).fillRoundedRect(x + 18, y + 46, W - 36, 8, 4);
    if (k.bitirdi) g.fillStyle(UI.gold, 1).fillRoundedRect(x + 18, y + 46, Math.max(8, ((W - 36) * k.bitirdi) / k.oynadi), 8, 4);
    const oran = yaz(x + W - 18, y + 26, k.oran, 23, k.oynadi ? UI.goldHex : UI.muted, 1);
    fitText(yaz(x + 18, y + 26, '', 23, ana), `${i + 1}. ${k.ad}`, W - 36 - 12 - oran.width, 23, 19);
    ([['Oynadın', k.oynadi], ['Açtın', k.acti], ['Bitirdin', k.bitirdi]] as const).forEach(([ad, n], j) => {
      const cx = x + 62 + j * 111;
      yaz(cx, y + 80, String(n), 27, j === 2 && n ? UI.goldHex : ana, 0.5);
      yaz(cx, y + 111, ad, 20, UI.muted, 0.5);
    });
  });

  const golge = scene.add.graphics();
  const cubuk = scene.add.graphics();
  const alan = scene.add.zone(X - 4, UST, CUBUK_X + 20 - (X - 4), h).setOrigin(0).setInteractive();
  c.add([list, golge, cubuk, alan]);
  if (bos) c.add(txt(scene, 855, ALT - 14, 'Henüz el oynamadın, oynadıkça burası dolar.', 20, UI.cream, 800).setOrigin(0.5));

  let konum = 0;
  const git = (v: number) => {
    const k = kaydirma(h, boy, v);
    konum = k.konum;
    kaydi(konum);
    list.y = -konum;
    golge.clear();
    cubuk.clear();
    cubuk.fillStyle(0xffffff, 0.14).fillRoundedRect(CUBUK_X, UST, 7, h, 3.5);
    cubuk.fillStyle(UI.gold, 0.9).fillRoundedRect(CUBUK_X, UST + k.cubukY, 7, k.cubuk, 3.5);
    // altta daha kart var: pencere zemininden saydam gölge (sona gelince kalkar)
    if (konum < k.enCok - 1) for (let j = 0; j < 9; j++) golge.fillStyle(0x0f3338, 0.11 * (j + 1)).fillRect(X - 2, UST + h - 27 + j * 3, SUTUN + W + 4, 3);
  };
  let tut: { y: number; konum: number; cubuk: boolean } | null = null;
  alan.on('pointerdown', (p: Phaser.Input.Pointer) => (tut = { y: p.worldY, konum, cubuk: p.worldX > CUBUK_X - 8 }));
  alan.on('wheel', (_p: Phaser.Input.Pointer, _dx: number, dy: number) => git(konum + dy * 0.6));
  const oynat = (p: Phaser.Input.Pointer) => {
    if (!tut || !p.isDown) return;
    const d = p.worldY - tut.y;
    const k = kaydirma(h, boy, 0);
    git(tut.cubuk ? tut.konum + (d * k.enCok) / (h - k.cubuk) : tut.konum - d); // çubuktan tutunca çubuk parmağı izler
  };
  const birak = () => (tut = null);
  scene.input.on('pointermove', oynat);
  scene.input.on('pointerup', birak);
  scene.input.on('pointerupoutside', birak);
  list.once('destroy', () => {
    mg.destroy();
    scene.input.off('pointermove', oynat);
    scene.input.off('pointerup', birak);
    scene.input.off('pointerupoutside', birak);
  });
  git(ilk);
}
