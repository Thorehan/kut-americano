import Phaser from 'phaser';
import { EMOTES } from '@kut/core';
import { Button } from './Button';
import { panel, txt } from './text';
import { UI } from '../layout';
import { profile } from '../profile';
import { dur, EASE } from './tokens';
import { sfx } from '../sfx';
import { ART_OF_ID, SAY_LABEL, TRAY_ART_IDS, emoteArt, makeEmote, type EmoteArt } from './emoteArt';

/** Masada hazır ifadeler (§54 K9): Ayarlar'daki "İfadeler" kapalıysa düğme gizlenir, gelenler gösterilmez. */
export function emotesOn(): boolean {
  return profile().showEmotes !== false;
}

/** İfade balonu rengi: krem (oyun olaylarının renkli balonlarından ayrılır). */
export const EMOTE_BUBBLE = 0xfff8ea;

/**
 * Tepsi yeri: ifade düğmesinin (x 1022) altından sola doğru, masa keçesinin içinde (TABLE x 150…1130;
 * sağ kenar 1120). Sağdaki koltuk kartına (x 1135+), üstteki atılan taş yığınına (y ≤ 78) ve ekran
 * kenarına binmez; alt kenar (428) durum yazısının (≈455) üstünde kalır. Karartma yok (§62, §52 ilkesi).
 */
const TRAY = { x: 548, y: 86, w: 572, pad: 16 };
const CELL = 100;
/** Hazır söz düğmeleri: üç tane, tepsi kenarından 24 px içeride (pencere iç boşluğu ≥ 24). */
const SAY_W = 168;
const SAY_GAP = 10;
const SAY_H = 60;
const GAP = 8;
const EDGE = 24;

/**
 * İfade tepsisi (K22): üstte çizimli emote hücreleri (2 × 5, 100 px; taşçık + adı) ve sahibinin Pass
 * tepkileri, altta hazır sözler (emojisiz). 10'dan fazla hücre olursa satır 6 hücreye çıkar (küçülür);
 * tepsi yeri ve genişliği aynı. Seçince ya da dışına dokununca kapanır.
 * waitMs > 0 ise (10 sn'de 3 doldu) düğmeler soluk ve kalan süre yazılır; seçim yapılmaz.
 */
export function openEmoteTray(scene: Phaser.Scene, onPick: (id: string) => void, waitMs: () => number): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(3200);
  // dışına dokunmak kapatır (karartmasız, şeffaf alan)
  const outside = scene.add.zone(0, 0, 1280, 720).setOrigin(0).setInteractive();
  let down = false;
  outside.on('pointerdown', () => (down = true));
  outside.on('pointerup', () => down && close());
  c.add(outside);
  const known = new Set(EMOTES.map((e) => e.id));
  // §72 B: pass'te kazanılan ay tepkileri yalnız sahibinde (eşya "emote-<id>")
  const owned = profile().ownedThemes;
  const cells: { id: string; art: EmoteArt | null; text: string }[] = [
    ...TRAY_ART_IDS.filter((id) => known.has(id)).map((id) => ({ id, art: emoteArt(id), text: '' })),
    ...EMOTES.filter((e) => e.pass && owned.includes(`emote-${e.id}`)).map((e) => ({ id: e.id, art: null, text: e.text })),
  ];
  const drawn = new Set(cells.map((e) => e.id));
  // çizimli olmayan sözler (Bol şans, Güzel hamle, Hadi ama!); çizimi olan söz (Selam, Tebrikler, Eyvah) yukarıda
  const says = EMOTES.filter((e) => e.kind === 'say' && !drawn.has(e.id) && !ART_OF_ID[e.id]);
  const cols = cells.length > 10 ? 6 : 5;
  const cell = cols === 5 ? CELL : Math.floor((TRAY.w - 2 * TRAY.pad - (cols - 1) * GAP) / cols);
  const rows = Math.ceil(cells.length / cols);
  const gridH = rows * cell + (rows - 1) * GAP;
  const h = TRAY.pad + 26 + gridH + GAP + SAY_H + EDGE;
  const g = scene.add.graphics();
  panel(g, TRAY.x, TRAY.y, TRAY.w, h, 20, UI.panel, 0.98, UI.stroke, 1);
  c.add(g);
  // tepsinin kendisine dokunmak kapatmaz
  c.add(scene.add.zone(TRAY.x, TRAY.y, TRAY.w, h).setOrigin(0).setInteractive());
  const head = txt(scene, TRAY.x + TRAY.pad + 4, TRAY.y + TRAY.pad + 2, 'İfade gönder', 17, UI.muted, 900);
  const left = txt(scene, TRAY.x + TRAY.w - TRAY.pad - 4, TRAY.y + TRAY.pad + 2, '', 15, UI.goldHex, 900).setOrigin(1, 0);
  c.add([head, left]);
  const btns: Button[] = [];
  const pick = (id: string) => {
    if (waitMs() > 0) return void sfx.error();
    sfx.select();
    onPick(id);
    close();
  };
  const k = cell / CELL;
  const x0 = TRAY.x + (TRAY.w - (cols * cell + (cols - 1) * GAP)) / 2 + cell / 2;
  const y0 = TRAY.y + TRAY.pad + 26 + cell / 2;
  const art: Phaser.GameObjects.GameObject[] = [];
  // çizimin taşan süsleri (Şaşırma ışığı, Alkış konfetisi) hücrenin içinde kalsın: hücre biçiminde maske
  const shape = scene.make.graphics({}, false);
  const mask = shape.createGeometryMask();
  c.once('destroy', () => {
    mask.destroy();
    shape.destroy();
  });
  cells.forEach((e, i) => {
    const cx = x0 + (i % cols) * (cell + GAP);
    const cy = y0 + Math.floor(i / cols) * (cell + GAP);
    const b = new Button(scene, cx, cy, cell - 8, cell - 8, '', () => pick(e.id), UI.slate, 18);
    b.setHitSize(cell + GAP, cell + GAP);
    btns.push(b);
    if (e.art) {
      // taşçık durgun bir karede (t 0,3), adı altta; dokunuşu düğme alır (çizim etkileşimsiz)
      shape.fillStyle(0xffffff, 1);
      shape.fillRoundedRect(cx - (cell - 8) / 2, cy - (cell - 8) / 2, cell - 8, cell - 8, 14);
      art.push(makeEmote(scene, e.art, cx, cy - 8 * k, 0.72 * k, { t: e.art.trayT ?? 0.3, word: false }).setMask(mask));
      art.push(txt(scene, cx, cy + 37 * k, e.art.name, 14, UI.cream, 900).setOrigin(0.5));
    } else {
      // Küt Pass kış tepkileri: aynı dille çizilecek (K13 ile); şimdilik emoji, adı "Pass"
      art.push(txt(scene, cx, cy - 6 * k, e.text, Math.round(30 * k), '#ffffff', 900).setOrigin(0.5));
      art.push(txt(scene, cx, cy + 37 * k, 'Pass', 14, UI.goldHex, 900).setOrigin(0.5));
    }
  });
  const sx0 = TRAY.x + (TRAY.w - (3 * SAY_W + 2 * SAY_GAP)) / 2 + SAY_W / 2;
  const sy0 = y0 - cell / 2 + gridH + GAP + SAY_H / 2;
  says.forEach((e, i) => {
    const b = new Button(scene, sx0 + (i % 3) * (SAY_W + SAY_GAP), sy0 + Math.floor(i / 3) * (SAY_H + GAP), SAY_W, SAY_H, SAY_LABEL[e.id] ?? e.text, () => pick(e.id), UI.slate, 18);
    b.setHitSize(SAY_W + SAY_GAP, SAY_H + GAP);
    btns.push(b);
  });
  c.add(btns);
  c.add(art);
  const paint = () => {
    const w = waitMs();
    btns.forEach((b) => b.setAlpha(w > 0 ? 0.5 : 1));
    art.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha(w > 0 ? 0.5 : 1));
    left.setText(w > 0 ? `${Math.ceil(w / 1000)} sn bekle` : '');
  };
  paint();
  const tick = scene.time.addEvent({ delay: 250, loop: true, callback: paint });
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: dur(140), ease: EASE.out });
  function close() {
    if (!c.active || c.getData('closing')) return;
    c.setData('closing', true);
    tick.remove();
    scene.tweens.add({ targets: c, alpha: 0, duration: dur(120), onComplete: () => c.destroy() });
  }
  c.setData('close', close);
  return c;
}
