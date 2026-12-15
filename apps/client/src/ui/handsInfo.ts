import Phaser from 'phaser';
import { CONTRACTS, RANDOM_MAX_REPEAT, RANDOM_WEIGHTS, contractAt, type CustomContract } from '@kut/core';
import { GAME_H, GAME_W, UI } from '../layout';
import { Button } from './Button';
import { BACKDROP_OUT_MS, isBackdrop } from './backdrop';
import { icon } from './icons';
import { header, onTap, panel, popIn, popOut, pressable, txt } from './text';
import { DUR, EASE, motionReduced } from './tokens';

/**
 * "Oynanacak eller" bilgi penceresi (§53, §54 K2): online tür seçimi, Botlarla Oyna, Oda Kur kartı ve
 * Oda Ayarları aynı pencereyi açar.
 * - Sıralı (list verilir): eller oynanacağı sırayla, numara dairesinde sıra numarası.
 * - Rastgele (list = null): 15 elin hepsi, numara dairesinde çekilme oranı (RANDOM_WEIGHTS, toplam 100).
 * Karartma yerinde solar (§48); × ve dışına dokunma kapatır; uzun listede sürükleme ve fare tekerleğiyle kayar.
 * Alttaki pencerenin içeriği (karartması hariç) bilgi açıkken söner, kapanınca geri gelir (iki başlık, iki ×
 * üst üste binmez; görünmezken dokunuş almaz).
 */
export interface HandsInfoOpts {
  /** Başlık rozetindeki yazı (büyük harfe çevrilir). */
  title: string;
  /** Oynanacak eller sırasıyla; null = rastgele (her el oranlarla çekilir). */
  list: readonly number[] | null;
  /** Listedeki özel ellerin tanımları (§82). */
  customs?: readonly CustomContract[];
  /** Oynanacak el sayısı (rastgelede gerekli; sıralıda list uzunluğu). */
  rounds?: number;
  /** Tahmini süre yazısı ("~15 dk"). */
  time: string;
  depth: number;
  /** Bilgi açıkken sönecek alttaki pencere (karartması yerinde kalır) ya da tek tek nesneler. */
  under?: Under;
  onClose?: () => void;
}

export interface HandsInfo {
  c: Phaser.GameObjects.Container;
  close: () => void;
  /** Alttaki pencere yeniden çizildiyse (aynı karartma, yeni içerik) yenisini de gizler. */
  hideUnder: (under: Under) => void;
}

export type Under = Phaser.GameObjects.Container | Phaser.GameObjects.GameObject[] | null;

/** Alttaki pencerenin karartma dışındaki parçaları. */
function underParts(under: Under | undefined): Phaser.GameObjects.GameObject[] {
  if (Array.isArray(under)) return under.filter((o) => o.active);
  if (!under?.active || under.getData('closing')) return [];
  return under.list.filter((o) => !isBackdrop(o));
}

export function showHandsInfo(scene: Phaser.Scene, o: HandsInfoOpts): HandsInfo {
  const random = !o.list;
  const list: readonly number[] = o.list ?? CONTRACTS.map((_, i) => i);
  const rounds = o.rounds ?? list.length;
  const c = scene.add.container(0, 0).setDepth(o.depth);
  let under: Under = o.under ?? null;
  const showUnder = (on: boolean, instant = false) => {
    type Part = Phaser.GameObjects.GameObject & Partial<Phaser.GameObjects.Components.Alpha> & Phaser.GameObjects.Components.Visible;
    // alanların (Zone) saydamlığı yok: yalnız görünürlükleri değişir
    const parts = underParts(under) as Part[];
    const faders = parts.filter((p) => typeof p.setAlpha === 'function');
    if (!parts.length) return;
    scene.tweens.killTweensOf(faders);
    const vis = (v: boolean) => parts.forEach((p) => p.setVisible(v));
    if (instant || motionReduced()) {
      faders.forEach((p) => p.setAlpha!(on ? 1 : 0));
      vis(on);
      return;
    }
    if (on) vis(true);
    scene.tweens.add({ targets: faders, alpha: on ? 1 : 0, duration: on ? DUR.base : BACKDROP_OUT_MS, ease: EASE.out, onComplete: () => vis(on) });
  };
  showUnder(false);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    showUnder(true);
    popOut(scene, c);
    o.onClose?.();
  };
  const hideUnder = (u: Under) => {
    under = u;
    if (!closed) showUnder(false, true);
  };

  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.45).setOrigin(0).setInteractive();
  onTap(dim, close);
  c.add(dim);
  const W = 900;
  const X0 = GAME_W / 2 - W / 2;
  const RX = X0 + 24; // satır solu
  const RW = W - 64; // satır genişliği (sağda kaydırma çubuğu)
  const GAP = 7;
  // satırlar (yükseklik açıklamanın satır sayısına göre)
  const rows = list.map((ci, n) => {
    const k = contractAt(ci, o.customs) ?? CONTRACTS[0];
    const special = k.mode !== 'normal';
    const name = txt(scene, X0 + 116, 0, k.name, 22, special ? UI.goldHex : '#ffffff', 900).setOrigin(0, 0);
    const desc = txt(scene, X0 + 116, 0, k.description, 18, UI.cream, 700, { wordWrap: { width: W - 180 } }).setOrigin(0, 0);
    const mark = random ? `%${RANDOM_WEIGHTS[ci]}` : String(n + 1);
    return { n, special, mark, name, desc, h: Math.max(70, 38 + desc.height + 10) };
  });
  const contentH = rows.reduce((a, r) => a + r.h, 0) + GAP * (rows.length - 1);
  const maxListH = GAME_H - 40 - 84 - 24 - 24;
  const listH = Math.min(contentH, maxListH);
  const H = 84 + listH + 24;
  const Y0 = Math.max(40, Math.round(GAME_H / 2 - H / 2 + 8));
  const LY = Y0 + 84; // listenin üstü
  c.add(scene.add.zone(GAME_W / 2, Y0 + H / 2, W, H).setInteractive()); // pencereye dokunuş kapatmaz
  const g = scene.add.graphics();
  panel(g, X0, Y0, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, Y0, o.title.toLocaleUpperCase('tr')));
  const sub = random
    ? `${rounds} el · ${o.time} · her el bu listeden çekilir · aynı el art arda gelmez, en çok ${RANDOM_MAX_REPEAT} kez`
    : `${list.length} el · ${o.time} · eller bu sırayla oynanır`;
  c.add(txt(scene, GAME_W / 2, Y0 + 52, sub, 19, UI.cream, 800).setOrigin(0.5));
  // kayan liste
  const lc = scene.add.container(0, LY);
  let y = 0;
  for (const r of rows) {
    const bg = scene.add.graphics();
    bg.fillStyle(r.n % 2 === 0 ? 0x0a2427 : 0x0c2c21, 1);
    bg.fillRoundedRect(RX, y, RW, r.h, 12);
    bg.fillStyle(r.special ? 0x8a6420 : 0x31574a, 1);
    bg.fillCircle(X0 + 68, y + r.h / 2, 24);
    bg.lineStyle(2, r.special ? UI.gold : UI.stroke, 1);
    bg.strokeCircle(X0 + 68, y + r.h / 2, 24);
    lc.add(bg);
    lc.add(txt(scene, X0 + 68, y + r.h / 2, r.mark, random ? 17 : 20, '#ffffff', 900).setOrigin(0.5));
    r.name.setY(y + 9);
    r.desc.setY(y + 38);
    lc.add([r.name, r.desc]);
    y += r.h + GAP;
  }
  c.add(lc);
  const maxScroll = Math.max(0, contentH - listH);
  if (maxScroll > 0) {
    const mg = scene.make.graphics({}, false);
    mg.fillStyle(0xffffff, 1);
    mg.fillRect(RX, LY, RW, listH);
    lc.setMask(mg.createGeometryMask());
    c.once('destroy', () => mg.destroy());
    const fade = scene.add.graphics();
    fade.fillGradientStyle(UI.panel, UI.panel, UI.panel, UI.panel, 0, 0, 1, 1);
    fade.fillRect(RX, LY + listH - 40, RW, 40);
    c.add(fade);
    const bar = scene.add.graphics();
    c.add(bar);
    const BX = X0 + W - 30;
    const thumbH = Math.max(48, (listH * listH) / contentH);
    let scroll = 0;
    const setScroll = (v: number) => {
      const next = Phaser.Math.Clamp(v, 0, maxScroll);
      lc.y -= next - scroll; // popIn nesneleri iç kapsayıcıya taşır: mutlak değil, farkla kaydır
      scroll = next;
      fade.setVisible(scroll < maxScroll - 1);
      bar.clear();
      bar.fillStyle(0x000000, 0.25);
      bar.fillRoundedRect(BX - 3, LY, 6, listH, 3);
      bar.fillStyle(UI.stroke, 1);
      bar.fillRoundedRect(BX - 3, LY + ((listH - thumbH) * scroll) / maxScroll, 6, thumbH, 3);
    };
    setScroll(0);
    // sürükleme alanı listenin üstünde (satırlar dokunulmaz); dokunuş kapatmaz
    const lz = scene.add.zone(RX, LY, RW + 40, listH).setOrigin(0).setInteractive();
    c.add(lz);
    let drag: { y: number; s: number } | null = null;
    lz.on('pointerdown', (p: Phaser.Input.Pointer) => (drag = { y: p.y, s: scroll }));
    const move = (p: Phaser.Input.Pointer) => {
      if (drag && p.isDown) setScroll(drag.s - (p.y - drag.y));
    };
    const up = () => (drag = null);
    scene.input.on('pointermove', move);
    scene.input.on('pointerup', up);
    scene.input.on('pointerupoutside', up);
    c.once('destroy', () => {
      scene.input.off('pointermove', move);
      scene.input.off('pointerup', up);
      scene.input.off('pointerupoutside', up);
    });
    lz.on('wheel', (_p: Phaser.Input.Pointer, _dx: number, dy: number) => setScroll(scroll + dy * 0.6));
  }
  c.add(new Button(scene, X0 + W - 10, Y0 + 10, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  popIn(scene, c);
  return { c, close, hideUnder };
}

/**
 * Bilgi rozeti (§53 B, §54 K2): koyu yeşil daire, altın çizgi, serif "i". Dokunma alanı 86×86 dünya px
 * (812×375'te ≈ 44,8 CSS px); hitDy alanı üstteki düğmelere binmesin diye aşağı kaydırır. Dönen parçalar çağıranın kapsayıcısına eklenir.
 */
export function infoBadge(scene: Phaser.Scene, x: number, y: number, r: number, fn: () => void, hitDy = 0): Phaser.GameObjects.GameObject[] {
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 0.55);
  g.fillCircle(x, y + 3, r);
  g.fillStyle(0x0c2c21, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(2.5, UI.gold, 1);
  g.strokeCircle(x, y, r);
  const t = scene.add.text(x, y + 1, 'i', { fontFamily: 'Georgia, serif', fontSize: `${Math.round((27 * r) / 20)}px`, fontStyle: 'bold', color: '#ffe9a8' }).setOrigin(0.5);
  const z = scene.add.zone(x, y + hitDy, 86, 86).setInteractive({ useHandCursor: true });
  pressable(z, fn, 43);
  return [g, t, z];
}
