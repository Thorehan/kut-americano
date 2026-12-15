import Phaser from 'phaser';
import { EMOTES } from '@kut/core';
import { Button } from './Button';
import { panel, txt } from './text';
import { UI } from '../layout';
import { profile } from '../profile';
import { dur, EASE } from './tokens';
import { sfx } from '../sfx';
import { WINTER_SHORT, winterImage } from './kisCiz';
import { TRAY_ART_IDS, emoteArt, makeEmote, type EmoteArt } from './emoteArt';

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
/** Sözler sekmesi sola doğru daha geniş (sağ kenar aynı): 4 sütun, 4 satır. */
const SAY_X = 360;
const SAY_COLS = 4;
/** Sekme düğmeleri (İfadeler · Sözler); açık kalan sekme bir sonraki açılışta da gelir. */
const TAB = { w: 150, h: 46 };
let lastTab: 'ifade' | 'soz' = 'ifade';
const CELL = 100;
/** Hazır söz düğmeleri: tepsi kenarından 24 px içeride (pencere iç boşluğu ≥ 24). */
const SAY_W = 170;
const SAY_GAP = 10;
const SAY_H = 56;
const GAP = 8;
const EDGE = 24;

/**
 * İfade tepsisi (K22, K13): iki sekme. İfadeler: çizimli emote hücreleri (2 × 5, 100 px; taşçık + adı) ve
 * sahibinin Pass tepkileri. Sözler: 16 hazır söz (emojisiz). 10'dan fazla hücre olursa satır 6 hücreye çıkar (küçülür);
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
  // bütün sözler (Selam, Tebrikler ve Eyvah! iki sekmede de var; seçilince taşçık oynar)
  const says = EMOTES.filter((e) => e.kind === 'say');
  const cols = cells.length > 10 ? 6 : 5;
  const cell = cols === 5 ? CELL : Math.floor((TRAY.w - 2 * TRAY.pad - (cols - 1) * GAP) / cols);
  const gridH = Math.ceil(cells.length / cols) * (cell + GAP) - GAP;
  const sayH = Math.ceil(says.length / SAY_COLS) * (SAY_H + GAP) - GAP;
  const right = TRAY.x + TRAY.w;
  const top = TRAY.y + TRAY.pad + TAB.h + GAP;
  const btns: Button[] = [];
  const art: Phaser.GameObjects.GameObject[] = [];
  const left = txt(scene, right - TRAY.pad - 4, TRAY.y + TRAY.pad + TAB.h / 2, '', 15, UI.goldHex, 900).setOrigin(1, 0.5);
  const pick = (id: string) => {
    if (waitMs() > 0) return void sfx.error();
    sfx.select();
    onPick(id);
    close();
  };
  /** Sekmenin paneli ve sekme düğmeleri; sağ kenar iki sekmede de aynı. */
  const page = (key: typeof lastTab, x: number, h: number) => {
    const pg = scene.add.container(0, 0);
    const g = scene.add.graphics();
    panel(g, x, TRAY.y, right - x, h, 20, UI.panel, 0.98, UI.stroke, 1);
    // tepsinin kendisine dokunmak kapatmaz
    pg.add([g, scene.add.zone(x, TRAY.y, right - x, h).setOrigin(0).setInteractive()]);
    (['ifade', 'soz'] as const).forEach((t, i) => {
      const b = new Button(scene, x + EDGE + TAB.w / 2 + i * (TAB.w + GAP), TRAY.y + TRAY.pad + TAB.h / 2, TAB.w, TAB.h, t === 'ifade' ? 'İfadeler' : 'Sözler', () => show(t), UI.slate, 18);
      b.setSelected(t === key, UI.slate);
      pg.add(b);
    });
    c.add(pg);
    return pg;
  };
  const pages = {
    ifade: page('ifade', TRAY.x, TRAY.pad + TAB.h + GAP + gridH + EDGE),
    soz: page('soz', SAY_X, TRAY.pad + TAB.h + GAP + sayH + EDGE),
  };
  function show(t: typeof lastTab) {
    lastTab = t;
    pages.ifade.setVisible(t === 'ifade');
    pages.soz.setVisible(t === 'soz');
  }

  const k = cell / CELL;
  const x0 = TRAY.x + (TRAY.w - (cols * cell + (cols - 1) * GAP)) / 2 + cell / 2;
  const y0 = top + cell / 2;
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
    pages.ifade.add(b);
    if (e.art) {
      // taşçık durgun bir karede (t 0,3), adı altta; dokunuşu düğme alır (çizim etkileşimsiz)
      shape.fillStyle(0xffffff, 1);
      shape.fillRoundedRect(cx - (cell - 8) / 2, cy - (cell - 8) / 2, cell - 8, cell - 8, 14);
      art.push(makeEmote(scene, e.art, cx, cy - 8 * k, 0.72 * k, { t: e.art.trayT ?? 0.3, word: false }).setMask(mask));
      art.push(txt(scene, cx, cy + 37 * k, e.art.name, 14, UI.cream, 900).setOrigin(0.5));
    } else {
      // Küt Pass ay tepkileri (K13): çizim; çizimi olmayan (yeni ay) emojisiyle. Adı altın: pass'ten
      art.push(winterImage(scene, e.id, cx, cy - 8 * k, 68 * k) ?? txt(scene, cx, cy - 6 * k, e.text, Math.round(30 * k), '#ffffff', 900).setOrigin(0.5));
      art.push(txt(scene, cx, cy + 37 * k, WINTER_SHORT[e.id] ?? 'Pass', 14, UI.goldHex, 900).setOrigin(0.5));
    }
  });
  pages.ifade.add(art);
  const sx0 = SAY_X + (right - SAY_X - (SAY_COLS * (SAY_W + SAY_GAP) - SAY_GAP)) / 2 + SAY_W / 2;
  says.forEach((e, i) => {
    const b = new Button(scene, sx0 + (i % SAY_COLS) * (SAY_W + SAY_GAP), top + SAY_H / 2 + Math.floor(i / SAY_COLS) * (SAY_H + GAP), SAY_W, SAY_H, e.text, () => pick(e.id), UI.slate, 18);
    b.setHitSize(SAY_W + SAY_GAP, SAY_H + GAP);
    btns.push(b);
    pages.soz.add(b);
  });
  c.add(left);
  show(lastTab);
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
