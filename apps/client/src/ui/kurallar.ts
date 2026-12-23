import Phaser from 'phaser';
import { CONTRACTS, FULL_ORDER } from '@kut/core';
import { UI } from '../layout';
import { tileKey } from '../textures';
import { kaydirma, kuralSayfalari } from '../view/kurallar';
import { sfx } from '../sfx';
import { howToExample, ornekSayisi } from './howToExamples';
import { txt } from './text';
import { dur } from './tokens';

const PUNTO = 20; // her sayfada aynı
const ARA = 8;
const SATIR = 0x06191b;
/** Örnek satırının sağındaki yenile tuşunun dokunma genişliği (satır boyunca). */
const YENILE_W = 64;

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

/** Satır sonundaki yuvarlak yenile tuşu: başka bir örnek gösterir. */
function yenileTusu(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(0x3a7f86, 1).fillCircle(x, y, 17);
  g.lineStyle(2.5, 0xffffff, 1).beginPath();
  g.arc(x, y, 8, -0.4, 4.6);
  g.strokePath();
  return g.fillStyle(0xffffff, 1).fillTriangle(x + 3, y - 12.5, x + 3, y - 3.5, x + 10, y - 8);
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

  let tut: { x: number; y: number; konum: number; cubuk: boolean } | null = null;
  /** Yenile tuşları: listedeki yer ve basınca ne olacağı. Sürükleme alanı üstte olduğundan dokunuşu o iletir. */
  let tuslar: { ust: number; alt: number; bas: () => void }[] = [];
  alan.on('pointerdown', (p: Phaser.Input.Pointer) => (tut = { x: p.worldX, y: p.worldY, konum, cubuk: p.worldX > cubukX - 14 }));
  alan.on('pointerup', (p: Phaser.Input.Pointer) => {
    // kaydırma değil dokunma: aynı yerde basılıp kalkıldı
    if (!tut || tut.cubuk || Math.abs(p.worldY - tut.y) > 10 || Math.abs(p.worldX - tut.x) > 14) return;
    if (tut.x < x + w - YENILE_W || tut.x > x + w) return;
    const ly = tut.y + konum;
    tuslar.find((t) => ly >= t.ust && ly < t.alt)?.bas();
  });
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

  /** Her elde hangi örnek açık (pencere açık kaldıkça hatırlanır). */
  const acik: number[] = [];

  return {
    goster(sayfa, ornek) {
      scene.tweens.killTweensOf(list);
      list.removeAll(true);
      tut = null;
      tuslar = [];
      let ust = y;
      if (sayfa === 1 && ornek) {
        // solda ad, sağda taşlar; renk adı yazılmaz (taş görünümüne göre renkler değişir)
        const k = 0.35;
        const tw = 104 * k;
        const th = 144 * k;
        const sx = x + 286;
        FULL_ORDER.forEach((ci, n) => {
          const ad = CONTRACTS[ci].name;
          const boyu = th + 20;
          const ust0 = ust;
          satir(ust, boyu);
          baslik(sayfalar[1][n].bas, ust + boyu / 2, 268).setOrigin(0, 0.5);
          let taslar: Phaser.GameObjects.Image[] = [];
          const ciz = () => {
            scene.tweens.killTweensOf(taslar);
            for (const o of taslar) o.destroy();
            taslar = [];
            let gx = sx;
            for (const p of howToExample(ad, acik[n] ?? 0)) {
              p.forEach((t, j) => taslar.push(scene.add.image(gx + tw / 2 + j * (tw + 2), ust0 + 10 + th / 2, tileKey(t)).setScale(k)));
              gx += p.length * (tw + 2) + 12;
            }
            list.add(taslar);
          };
          ciz();
          list.add(yenileTusu(scene, x + w - 26, ust + boyu / 2));
          tuslar.push({
            ust,
            alt: ust + boyu,
            bas: () => {
              acik[n] = ((acik[n] ?? 0) + 1) % ornekSayisi(ad);
              sfx.select();
              ciz();
              scene.tweens.add({ targets: taslar.map((o) => o.setAlpha(0)), alpha: 1, duration: dur(160) });
            },
          });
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
