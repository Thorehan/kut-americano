import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { THEMES, TIERED_BADGES, TIER_NAMES, ThemeItem, ThemeSet, equipTheme, markUstaShown, profile, ustaPending, wearSet } from '../profile';
import { sfx } from '../sfx';
import { createTextures, createThemePreviews } from '../textures';
import { Button } from './Button';
import { avatar } from './hud';
import { icon } from './icons';
import { showNotice } from './notice';
import { rackPreview } from './rackArt';
import { fitText, header, panel, popIn, popOut, star8, txt } from './text';
import { motionReduced } from './tokens';

/**
 * §72 A usta parçaları: ortak çizimler (küçük önizleme, ışıltı) ve açılma kutlaması.
 * Kutlama toplu ve bir kez gösterilir; yalnız menüde açılır, oyun ortasında asla.
 */

/** Kademe renkleri (rozet ekranındaki madalyonla aynı): 3 Altın · 4 Zümrüt · 5 Elmas. */
export const USTA_MEDAL: Record<number, { face: number; edge: number }> = {
  3: { face: 0xffd54a, edge: 0xb35f00 },
  4: { face: 0x4fe0b8, edge: 0x0d7a5e },
  5: { face: 0xc9a8ff, edge: 0x5b2fa8 },
};

/** Usta setinin kademe aralığı (en kolay → en zor parça). */
export function setTiers(st: ThemeSet): [number, number] {
  const ts = st.items.map((id) => THEMES.find((x) => x.id === id)?.usta ?? 0).filter((n) => n > 0);
  return [Math.min(...ts), Math.max(...ts)];
}

/** Parçanın küçük önizlemesi (mağaza kartıyla aynı çizim). */
export function themeThumb(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: ThemeItem, px: number, py: number, k = 1) {
  const p = profile();
  if (t.kind === 'tile' || t.kind === 'back') {
    [-50, 0, 50].forEach((dx, i) =>
      c.add(scene.add.image(px + dx * k, py + Math.abs(i - 1) * 3, `preview-${t.id}`).setScale(0.5 * k).setAngle((i - 1) * 6)),
    );
  } else if (t.kind === 'felt') {
    c.add(scene.add.image(px, py, `preview-${t.id}`).setScale(0.95 * k));
  } else if (t.kind === 'rack') {
    c.add(rackPreview(scene, t.id, px, py + 6 * k, 196 * k));
  } else {
    const g = scene.add.graphics();
    c.add(g);
    c.add(avatar(scene, g, px, py + 4, 46 * k, p.color, p.avatar, t.id));
  }
}

/** Yumuşak ışık çizgisinin dokusu (usta ışıltısı ve alım anı). */
export function isikDokusu(scene: Phaser.Scene): string {
  if (!scene.textures.exists('usta-sheen')) {
    const tx = scene.textures.createCanvas('usta-sheen', 96, 8)!;
    const ctx = tx.getContext();
    const gr = ctx.createLinearGradient(0, 0, 96, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,248,220,0.36)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 96, 8);
    tx.refresh();
  }
  return 'usta-sheen';
}

/** Usta ışıltısı: kutunun üstünden ara ara geçen yumuşak ışık. Azaltılmış animasyonda hiç yok. */
export function ustaSheen(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number) {
  if (motionReduced()) return null;
  const img = scene.add.image(x - 50, y + h / 2, isikDokusu(scene)).setDisplaySize(52, h * 1.7).setAngle(18).setBlendMode(Phaser.BlendModes.ADD);
  const m = scene.make.graphics({}, false);
  m.fillStyle(0xffffff, 1);
  m.fillRoundedRect(x, y, w, h, 16);
  img.setMask(m.createGeometryMask());
  img.once(Phaser.GameObjects.Events.DESTROY, () => m.destroy());
  c.add(img);
  scene.tweens.add({ targets: img, x: x + w + 50, duration: 1100, ease: 'Sine.easeInOut', repeat: -1, repeatDelay: 2600 });
  return img;
}

/** Parçayı açan kademeli rozetin adı ve kademesi ("Okeyci · Altın"). */
function badgeLabel(t: ThemeItem): string {
  const [bid, lv] = (t.requires ?? '').split('_');
  const def = TIERED_BADGES.find((d) => d.id === bid);
  return def ? `${def.name} · ${TIER_NAMES[Number(lv) - 1]}` : '';
}

/** Bekleyen kutlama var mı (menü açılışında sorulur). */
export function hasUstaCelebration(): boolean {
  const q = ustaPending();
  return q.items.length > 0 || q.sets.length > 0;
}

/**
 * Bekleyen usta kutlamalarını sırayla gösterir: önce açılan parçalar (tek pencerede, toplu), sonra
 * tamamlanan setler. Gösterilen her şey işaretlenir, bir daha gösterilmez. onDone: hepsi kapanınca.
 */
export function showUstaCelebration(scene: Phaser.Scene, onDone?: () => void) {
  const q = ustaPending();
  if (!q.items.length && !q.sets.length) return onDone?.();
  // bir kez: pencere açılır açılmaz işaretlenir (kapanmadan uygulama kapansa da tekrar gelmez)
  markUstaShown([...q.items.map((t) => t.id), ...q.sets.map((st) => st.id)]);
  const sets = [...q.sets];
  const next = () => {
    const st = sets.shift();
    if (st) showSetComplete(scene, st, next);
    else onDone?.();
  };
  if (q.items.length) showUstaUnlock(scene, q.items, next);
  else next();
}

/** Usta parçası açıldı: bir parça büyük, birden çok parça yan yana (toplu kutlama). */
export function showUstaUnlock(scene: Phaser.Scene, items: ThemeItem[], onClose?: () => void) {
  sfx.fanfare();
  createThemePreviews(scene);
  const top = Math.max(...items.map((t) => t.usta ?? 3));
  const med = USTA_MEDAL[top];
  const c = scene.add.container(0, 0).setDepth(2600);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.7).setOrigin(0).setInteractive();
  c.add(dim);
  const one = items.length === 1;
  const W = one ? 660 : Math.min(1180, Math.max(660, Math.min(items.length, 5) * 214 + 60));
  const H = one ? 500 : items.length > 5 ? 600 : 410;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 12;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 28, UI.panel, 0.99, med.edge, 1);
  g.lineStyle(2, med.face, 0.9);
  g.strokeRoundedRect(x0 + 6, y0 + 6, W - 12, H - 12, 22);
  c.add(scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
  c.add(g);
  const cx = GAME_W / 2;
  let closed = false;
  const close = (then?: () => void) => {
    if (closed) return;
    closed = true;
    popOut(scene, c, () => {
      then?.();
      onClose?.();
    });
  };
  if (one) {
    const t = items[0];
    const tm = USTA_MEDAL[t.usta ?? 3];
    const cy = y0 + 176;
    // ışık demeti (yavaş döner; azaltılmış animasyonda durur)
    const rays = scene.add.graphics({ x: cx, y: cy });
    rays.fillStyle(tm.face, 0.12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillTriangle(0, 0, Math.cos(a - 0.11) * 190, Math.sin(a - 0.11) * 190, Math.cos(a + 0.11) * 190, Math.sin(a + 0.11) * 190);
    }
    const rm = scene.make.graphics({}, false);
    rm.fillStyle(0xffffff, 1);
    rm.fillRoundedRect(x0 + 14, y0 + 40, W - 28, 252, 20); // ad yazısının üstünde biter
    rays.setMask(rm.createGeometryMask());
    rays.once(Phaser.GameObjects.Events.DESTROY, () => rm.destroy());
    c.add(rays);
    if (!motionReduced()) scene.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    const box = scene.add.graphics();
    box.fillStyle(0x06191b, 0.9);
    box.fillRoundedRect(cx - 170, cy - 110, 340, 220, 20);
    box.lineStyle(2, tm.face, 0.8);
    box.strokeRoundedRect(cx - 170, cy - 110, 340, 220, 20);
    c.add(box);
    themeThumb(scene, c, t, cx, cy + (t.kind === 'felt' ? 4 : 0), 1.5);
    ustaSheen(scene, c, cx - 170, cy - 110, 340, 220);
    c.add(header(scene, cx, y0, 'USTA PARÇASI AÇILDI'));
    c.add(txt(scene, cx, y0 + 322, t.name, 34, '#ffffff', 900).setOrigin(0.5));
    c.add(txt(scene, cx, y0 + 360, `${badgeLabel(t)} rozetiyle açıldı`, 18, UI.goldHex, 900).setOrigin(0.5));
    c.add(txt(scene, cx, y0 + 388, 'Satılmaz · yalnız oynayarak kazanılır', 15, UI.muted, 800).setOrigin(0.5));
    const use = new Button(scene, cx - 125, y0 + H - 53, 230, 58, 'Kullan', () =>
      close(() => {
        equipTheme(t.id);
        createTextures(scene);
        showNotice(scene, 'success', `${t.name} takıldı`);
      }), UI.green, 21);
    use.setIcon(icon('check'), 22);
    c.add(use);
    c.add(new Button(scene, cx + 125, y0 + H - 53, 190, 58, 'Sonra', () => close(), UI.slate, 19));
  } else {
    // birden çok parça (ör. güncellemeden önce kazanılmış kademeler): toplu, tek pencere
    c.add(header(scene, cx, y0, `${items.length} USTA PARÇASI AÇILDI`));
    c.add(txt(scene, cx, y0 + 52, 'Kazandığın rozetler bunları açtı · satılmaz, yalnız oynayarak kazanılır', 16, UI.cream, 800).setOrigin(0.5));
    const bw = 196;
    const bh = items.length > 5 ? 190 : 214;
    const gap = 18;
    items.forEach((t, i) => {
      const row = Math.floor(i / 5);
      const inRow = Math.min(5, items.length - row * 5);
      const bx = cx - (inRow * bw + (inRow - 1) * gap) / 2 + (i % 5) * (bw + gap);
      const by = y0 + 82 + row * (bh + 14);
      const tm = USTA_MEDAL[t.usta ?? 3];
      const bg = scene.add.graphics();
      bg.fillStyle(0x06191b, 0.9);
      bg.fillRoundedRect(bx, by, bw, bh, 16);
      bg.lineStyle(2, tm.face, 0.9);
      bg.strokeRoundedRect(bx, by, bw, bh, 16);
      c.add(bg);
      const ih = bh - 70;
      themeThumb(scene, c, t, bx + bw / 2, by + ih / 2 + 8, t.kind === 'rack' ? 0.84 : t.kind === 'frame' ? 0.8 : 0.86);
      ustaSheen(scene, c, bx, by, bw, bh);
      c.add(fitText(txt(scene, bx + bw / 2, by + bh - 50, '', 18, '#ffffff', 900).setOrigin(0.5), t.name, bw - 16, 18, 13));
      c.add(fitText(txt(scene, bx + bw / 2, by + bh - 24, '', 13, UI.goldHex, 900).setOrigin(0.5), badgeLabel(t), bw - 14, 13, 10));
    });
    c.add(new Button(scene, cx, y0 + H - 53, 260, 58, 'Harika', () => close(), UI.green, 21).setIcon(icon('check'), 22));
  }
  popIn(scene, c);
  return c;
}

/** Usta seti tamamlandı: beş parça, set rozeti ve set ışıltısı (beşi takılıyken oyuncu kartında). */
export function showSetComplete(scene: Phaser.Scene, st: ThemeSet, onClose?: () => void) {
  sfx.fanfare();
  createThemePreviews(scene);
  const med = USTA_MEDAL[setTiers(st)[1]];
  const c = scene.add.container(0, 0).setDepth(2600);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.7).setOrigin(0).setInteractive());
  const W = 760;
  const H = 520;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 12;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 28, UI.panel, 0.99, med.edge, 1);
  g.lineStyle(2, med.face, 0.9);
  g.strokeRoundedRect(x0 + 6, y0 + 6, W - 12, H - 12, 22);
  c.add(scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'SET TAMAMLANDI'));
  const bw = 132;
  const gap = 10;
  const sx = GAME_W / 2 - (5 * bw + 4 * gap) / 2;
  st.items.forEach((id, i) => {
    const t = THEMES.find((x) => x.id === id)!;
    const bx = sx + i * (bw + gap);
    const by = y0 + 50;
    const bg = scene.add.graphics();
    bg.fillStyle(0x06191b, 0.9);
    bg.fillRoundedRect(bx, by, bw, 118, 14);
    bg.lineStyle(2, 0x5fe08a, 0.9);
    bg.strokeRoundedRect(bx, by, bw, 118, 14);
    c.add(bg);
    themeThumb(scene, c, t, bx + bw / 2, by + 50, t.kind === 'rack' ? 0.56 : t.kind === 'frame' ? 0.6 : 0.5);
    c.add(fitText(txt(scene, bx + bw / 2, by + 102, '', 14, '#ffffff', 900).setOrigin(0.5), t.name, bw - 12, 14, 10));
  });
  const cx = GAME_W / 2;
  const ry = y0 + 258;
  const md = scene.add.graphics();
  md.fillStyle(med.edge, 1);
  star8(md, cx, ry + 4, 58, 0.72);
  md.fillStyle(med.face, 1);
  star8(md, cx, ry, 58, 0.72);
  md.fillStyle(0x06191b, 0.35);
  star8(md, cx, ry, 37, 0.72);
  c.add(md);
  c.add(scene.add.image(cx, ry, icon('crown')).setScale(0.46).setTint(0xfff3c4));
  ustaSheen(scene, c, cx - 64, ry - 64, 128, 128);
  c.add(txt(scene, cx, y0 + 346, `${st.name} Seti`, 32, '#ffffff', 900).setOrigin(0.5));
  c.add(txt(scene, cx, y0 + 384, `Set rozeti: ${st.name} Ustası · rozetlerde görünür`, 17, UI.goldHex, 900).setOrigin(0.5));
  c.add(txt(scene, cx, y0 + 412, 'Set ışıltısı: beşi takılıyken oyuncu kartında', 15, UI.cream, 800).setOrigin(0.5));
  let closed = false;
  const close = (then?: () => void) => {
    if (closed) return;
    closed = true;
    popOut(scene, c, () => {
      then?.();
      onClose?.();
    });
  };
  const wear = new Button(scene, cx - 125, y0 + H - 53, 230, 58, 'Seti tak', () =>
    close(() => {
      const n = wearSet(st.id);
      createTextures(scene);
      showNotice(scene, 'success', `${st.name} Seti takıldı · ${n} parça`);
    }), UI.green, 21);
  wear.setIcon(icon('check'), 22);
  c.add(wear);
  c.add(new Button(scene, cx + 125, y0 + H - 53, 190, 58, 'Sonra', () => close(), UI.slate, 19));
  popIn(scene, c);
  return c;
}

/**
 * Set ışıltısı (§72 A R2): beşi takılı usta setinde avatarın çevresinde yumuşak ışık. Avatar çiziminden
 * önce eklenir (arkada kalır). Şimdilik yalnız kendi cihazında, kendi kartında görünür (sunucuya gitmez).
 */
/** Setin ışık rengi: usta setinde en zor kademenin rengi, §72 B pass setinde buz mavisi. */
export function setMedal(st: ThemeSet): { face: number; edge: number } {
  return st.type === 'pass' ? { face: 0xcfe9ff, edge: 0x1d3f7a } : USTA_MEDAL[setTiers(st)[1]];
}

export function setGlow(scene: Phaser.Scene, st: ThemeSet, x: number, y: number, r: number, spread = 20) {
  const med = setMedal(st);
  const g = scene.add.graphics();
  // krem kartta da keçede de seçilsin: içten dışa sönen halkalar + çok hafif dolgu.
  // Dış kenar r + spread + 3: dar pencerede (masa oyuncu kartı) spread küçültülür, ışık kartın dışına taşmaz.
  g.fillStyle(med.face, 0.12);
  g.fillCircle(x, y, r);
  for (let k = 0; k < 5; k++) {
    g.lineStyle(6, med.face, 0.42 - k * 0.08);
    g.strokeCircle(x, y, r + (k * spread) / 4);
  }
  return g;
}

/** Set şeridi: "LALE DEVRİ SETİ" kademe renginde hap (sol kenarı x, dikey ortası y). Genişliği getData('w'). */
export function setRibbon(scene: Phaser.Scene, st: ThemeSet, x: number, y: number, size = 13) {
  const med = setMedal(st);
  const c = scene.add.container(0, 0);
  const t = txt(scene, 0, 0, `${st.name.toLocaleUpperCase('tr')} SETİ`, size, '#2a1a00', 900).setOrigin(0.5);
  const h = size + 11;
  const w = t.width + 28;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1);
  g.fillRoundedRect(x - 1.5, y - h / 2 - 1.5, w + 3, h + 3, (h + 3) / 2);
  g.fillStyle(med.face, 1);
  g.fillRoundedRect(x, y - h / 2, w, h, h / 2);
  t.setPosition(x + w / 2, y);
  c.add([g, t]);
  c.setData('w', w + 3);
  return c;
}
