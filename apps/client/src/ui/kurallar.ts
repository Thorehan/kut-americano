import Phaser from 'phaser';
import { CONTRACTS, FULL_ORDER } from '@kut/core';
import { UI } from '../layout';
import { tileKey } from '../textures';
import { kaydirma, kuralSayfalari } from '../view/kurallar';
import { howToExample } from './howToExamples';
import { txt } from './text';

const PUNTO = 20; // her sayfada aynı
const ARA = 8;
const SATIR = 0x06191b;

/** Çok satırlı yazının son satırında tek kelime kalmasın: satır sayısı artmadan genişlik daralır. */
function dulsuz(t: Phaser.GameObjects.Text, w: number): Phaser.GameObjects.Text {
  t.setWordWrapWidth(w);
  const n = t.getWrappedText().length;
  if (n < 2) return t;
  for (let k = w; k > w * 0.6; k -= 10) {
    t.setWordWrapWidth(k);
    const l = t.getWrappedText();
    if (l.length > n) break;
    if (l[n - 1].trim().includes(' ')) return t;
  }
  return t.setWordWrapWidth(w);
}

export interface KuralListesi {
  /** Sekmenin satırlarını çizer ve başa döner (ornek: Eller sekmesinde taşlı örnekler). */
  goster(sayfa: number, ornek: boolean): void;
}

/**
 * Nasıl Oynanır'ın kayan listesi: başlıklı satırlar tek boyda, sığmayan sayfa parmakla, tekerlekle ya da
 * çubuktan kayar. Görünen alan [y, y + h]; alttaki düğmeler bunun dışında sabit durur. Çubuk `cubukX`'te.
 */
export function kuralListesi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, cubukX: number): KuralListesi {
  const sayfalar = kuralSayfalari();
  const list = scene.add.container(0, 0).setName('kural-liste');
  const mg = scene.make.graphics({}, false);
  mg.fillStyle(0xffffff, 1).fillRect(x - 6, y - 2, w + 12, h + 2);
  list.setMask(mg.createGeometryMask());
  const golge = scene.add.graphics();
  const cubuk = scene.add.graphics();
  // sürükleme alanı listenin ve çubuğun üstünde; pencerenin düğmelerine değmez
  const alan = scene.add.zone(x - 6, y, cubukX + 20 - (x - 6), h).setOrigin(0).setInteractive();
  c.add([list, golge, cubuk, alan]);

  let boy = 0;
  let konum = 0;
  const git = (v: number) => {
    const k = kaydirma(h, boy, v);
    konum = k.konum;
    list.y = -konum;
    list.setData('kaydir', { konum, enCok: k.enCok });
    golge.clear();
    cubuk.clear();
    if (!k.enCok) return;
    cubuk.fillStyle(0xffffff, 0.14).fillRoundedRect(cubukX, y, 7, h, 3.5);
    cubuk.fillStyle(UI.gold, 0.9).fillRoundedRect(cubukX, y + k.cubukY, 7, k.cubuk, 3.5);
    // altta daha satır var: pencere zemininden saydam gölge (sona gelince kalkar)
    if (konum < k.enCok - 1) for (let j = 0; j < 9; j++) golge.fillStyle(0x0f3338, 0.11 * (j + 1)).fillRect(x - 4, y + h - 27 + j * 3, w + 8, 3);
  };

  let tut: { y: number; konum: number; cubuk: boolean } | null = null;
  alan.on('pointerdown', (p: Phaser.Input.Pointer) => (tut = { y: p.worldY, konum, cubuk: p.worldX > cubukX - 14 }));
  alan.on('wheel', (_p: Phaser.Input.Pointer, _dx: number, dy: number) => git(konum + dy * 0.6));
  const move = (p: Phaser.Input.Pointer) => {
    if (!tut || !p.isDown) return;
    const d = p.worldY - tut.y;
    if (!tut.cubuk) return git(tut.konum - d);
    const k = kaydirma(h, boy, 0); // çubuktan tutunca çubuk parmağı izler
    if (k.enCok) git(tut.konum + (d * k.enCok) / (h - k.cubuk));
  };
  const up = () => (tut = null);
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  scene.input.on('pointerupoutside', up);
  c.once('destroy', () => {
    mg.destroy();
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
    scene.input.off('pointerupoutside', up);
  });

  const satir = (ust: number, boyu: number) => list.addAt(scene.add.graphics().fillStyle(SATIR, 0.55).fillRoundedRect(x, ust, w, boyu, 14), 0);
  const baslik = (t: string, ust: number, en: number) => {
    const o = txt(scene, x + 18, ust, t, PUNTO, UI.goldHex, 900, { lineSpacing: 6, wordWrap: { width: en } });
    list.add(o);
    return o;
  };

  return {
    goster(sayfa, ornek) {
      scene.tweens.killTweensOf(list);
      list.removeAll(true);
      tut = null;
      let ust = y;
      if (sayfa === 1 && ornek) {
        // solda ad, sağda taşlar; renk adı yazılmaz (taş görünümüne göre renkler değişir)
        const k = 0.35;
        const tw = 104 * k;
        const th = 144 * k;
        const sx = x + 300;
        FULL_ORDER.forEach((ci, n) => {
          const pers = howToExample(CONTRACTS[ci].name);
          const boyu = th + 20;
          satir(ust, boyu);
          baslik(sayfalar[1][n].bas, ust + boyu / 2, 268).setOrigin(0, 0.5);
          let gx = sx;
          for (const p of pers) {
            p.forEach((t, j) => list.add(scene.add.image(gx + tw / 2 + j * (tw + 2), ust + 10 + th / 2, tileKey(t)).setScale(k)));
            gx += p.length * (tw + 2) + 12;
          }
          ust += boyu + ARA;
        });
      } else {
        const eller = sayfa === 1;
        const sol = eller ? 310 : 200;
        const pay = eller ? 13 : 11;
        for (const s of sayfalar[sayfa]) {
          const b = baslik(s.bas, ust + pay, sol - 40);
          const g = txt(scene, x + sol, ust + pay, s.govde, PUNTO, UI.cream, 700, { lineSpacing: 6 });
          list.add(dulsuz(g, w - sol - 24));
          const boyu = Math.max(eller ? 50 : 46, Math.max(b.height, g.height) + 2 * pay);
          satir(ust, boyu);
          ust += boyu + ARA;
        }
      }
      boy = ust - ARA - y;
      git(0);
      list.setAlpha(0);
      scene.tweens.add({ targets: list, alpha: 1, duration: 160 });
    },
  };
}
