import type Phaser from 'phaser';
import { UI } from '../layout';
import { onFriends, socialView } from '../net/friends';
import { hazirMesajlar, onHazir } from '../net/hazirmesaj';
import { isOffline } from '../net/online';
import { mesajDurumu, sayiYazi } from './arkadasMesajPlan';
import { Button } from './Button';
import { NET_GRI, NET_SOLUK } from './internetsiz';
import { txt } from './text';

/** Okunmamış mesajın ana menüdeki düğmesi ve masadaki sayısı. Özellik sunucuda kapalıyken hiçbir şey çizilmez. */

const TURKUAZ = 0x1f8a8a;
const durum = () => mesajDurumu(hazirMesajlar(), (socialView()?.friends ?? []).map((f) => f.ref));

function izle(scene: Phaser.Scene, fn: () => void) {
  const off = [onHazir(fn), onFriends(fn)];
  scene.events.once('shutdown', () => off.forEach((f) => f()));
  fn();
}

/** Okunmamış sayısı: "3", dokuzdan çoksa "+9". */
export function sayiBalonu(scene: Phaser.Scene, x: number, y: number, n: number): Phaser.GameObjects.Container {
  const t = sayiYazi(n);
  const w = t.length > 1 ? 36 : 28;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(-w / 2, -14, w, 28, 14);
  g.fillStyle(0xe8483c, 1).fillRoundedRect(-w / 2 + 2, -12, w - 4, 24, 12);
  return scene.add.container(x, y, [g, txt(scene, 0, 0.5, t, 15, '#fff', 900).setOrigin(0.5)]);
}

/** Ana menüdeki "Mesajlar" düğmesi: en az bir konuşma varken görünür. Dönen işlev internetsiz görünümü boyar. */
export function mesajlarDugmesi(scene: Phaser.Scene, x: number, y: number, ac: () => void): (kapali: boolean) => void {
  let parca: Phaser.GameObjects.GameObject[] = [];
  let boya: (() => void) | null = null;
  let son = '';
  let internetsiz = isOffline();
  izle(scene, () => {
    const d = durum();
    const simdi = d.konusmaVar ? String(d.yeni) : '';
    if (simdi === son) return;
    son = simdi;
    for (const o of parca) o.destroy();
    parca = [];
    boya = null;
    if (!d.konusmaVar) return;
    const b = new Button(scene, x, y, 64, 58, '', ac, TURKUAZ).setHitSize(88, 92);
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1).fillRoundedRect(-18, -17, 36, 25, 8).fillTriangle(-10, 6, 2, 6, -10, 16);
    g.fillStyle(TURKUAZ, 1).fillCircle(-9, -4.5, 2.8).fillCircle(0, -4.5, 2.8).fillCircle(9, -4.5, 2.8);
    b.add(g);
    const t = txt(scene, x, y + 45, 'Mesajlar', 16, UI.cream, 900).setOrigin(0.5).setStroke('#06191b', 4);
    parca = [b, t];
    if (d.yeni) parca.push(sayiBalonu(scene, x + 30, y - 28, d.yeni).setDepth(6));
    boya = () => {
      b.setColor(internetsiz ? NET_GRI : TURKUAZ).setAlpha(internetsiz ? NET_SOLUK : 1);
      t.setAlpha(internetsiz ? NET_SOLUK : 1);
    };
    boya();
  });
  return (kapali) => {
    internetsiz = kapali;
    boya?.();
  };
}

/** Masada yalnız sayı: ☰ düğmesinin sağ üstünde küçük konuşma balonu. Dokunulmaz, oyunu bölmez. */
export function masaMesajSayisi(scene: Phaser.Scene, x: number, y: number, derinlik: number): void {
  let balon: Phaser.GameObjects.Container | null = null;
  let son = 0;
  izle(scene, () => {
    const n = durum().yeni;
    if (n === son) return;
    son = n;
    balon?.destroy();
    balon = null;
    if (!n) return;
    const t = sayiYazi(n);
    const w = t.length > 1 ? 40 : 34;
    const g = scene.add.graphics();
    g.fillStyle(0x06191b, 1).fillRoundedRect(-w / 2, -14, w, 28, 12).fillTriangle(-12, 9, 2, 11, -12, 21);
    g.fillStyle(0xe8483c, 1).fillRoundedRect(-w / 2 + 2, -12, w - 4, 24, 10).fillTriangle(-10, 9, 0, 10, -10, 17);
    balon = scene.add.container(x, y, [g, txt(scene, 0, 0.5, t, 15, '#fff', 900).setOrigin(0.5)]).setDepth(derinlik);
  });
}
