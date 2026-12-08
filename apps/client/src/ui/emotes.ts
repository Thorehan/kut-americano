import Phaser from 'phaser';
import { EMOTES } from '@kut/core';
import { Button } from './Button';
import { panel, txt } from './text';
import { UI } from '../layout';
import { profile } from '../profile';
import { dur, EASE } from './tokens';
import { sfx } from '../sfx';

/** Masada hazır ifadeler (§54 K9): Ayarlar'daki "İfadeler" kapalıysa düğme gizlenir, gelenler gösterilmez. */
export function emotesOn(): boolean {
  return profile().showEmotes !== false;
}

/** İfade balonu rengi: krem (oyun olaylarının renkli balonlarından ayrılır). */
export const EMOTE_BUBBLE = 0xfff8ea;

/**
 * Tepsi yeri: ifade düğmesinin (x 1022) altından sola doğru, masa keçesinin içinde (TABLE x 150…1130;
 * sağ kenar 1120). Sağdaki koltuk kartına (x 1135+), üstteki atılan taş yığınına (y ≤ 78) ve ekran
 * kenarına binmez; alt kenar (422) durum yazısının (≈455) üstünde kalır. Karartma yok (§62, §52 ilkesi).
 */
const TRAY = { x: 548, y: 86, w: 572, pad: 16 };
const EMOJI = 86;
const SAY_W = 180;
const GAP = 8;

/**
 * İfade tepsisi: üstte 6 emoji (86×86), altta 6 hazır söz (180×86). Seçince ya da dışına dokununca kapanır.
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
  // §72 B: pass'te kazanılan ay tepkileri yalnız sahibinde (eşya "emote-<id>")
  const owned = profile().ownedThemes;
  const emojis = EMOTES.filter((e) => e.kind === 'emoji' && (!e.pass || owned.includes(`emote-${e.id}`)));
  const says = EMOTES.filter((e) => e.kind === 'say');
  const h = TRAY.pad + 26 + EMOJI + 12 + 2 * EMOJI + GAP + TRAY.pad;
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
  // 6'dan fazla emoji (pass tepkileri) tepsiye sığsın diye hücre küçülür; tepsi yeri ve boyu aynı
  const cell = Math.min(EMOJI, Math.floor((TRAY.w - 2 * TRAY.pad - (emojis.length - 1) * GAP) / emojis.length));
  const ex0 = TRAY.x + (TRAY.w - (emojis.length * cell + (emojis.length - 1) * GAP)) / 2 + cell / 2;
  const ey = TRAY.y + TRAY.pad + 26 + EMOJI / 2;
  emojis.forEach((e, i) => {
    const b = new Button(scene, ex0 + i * (cell + GAP), ey, cell - 6, EMOJI - 6, e.text, () => pick(e.id), UI.slate, cell < EMOJI ? 30 : 36);
    b.setHitSize(cell + GAP, EMOJI);
    btns.push(b);
  });
  const sx0 = TRAY.x + (TRAY.w - (3 * SAY_W + 2 * GAP)) / 2 + SAY_W / 2;
  const sy0 = ey + EMOJI / 2 + 12 + EMOJI / 2;
  says.forEach((e, i) => {
    const b = new Button(scene, sx0 + (i % 3) * (SAY_W + GAP), sy0 + Math.floor(i / 3) * (EMOJI + GAP), SAY_W - 6, 64, e.text, () => pick(e.id), UI.slate, 18);
    b.setHitSize(SAY_W, EMOJI);
    btns.push(b);
  });
  c.add(btns);
  const paint = () => {
    const w = waitMs();
    btns.forEach((b) => b.setAlpha(w > 0 ? 0.5 : 1));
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
