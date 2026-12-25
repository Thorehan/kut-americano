import Phaser from 'phaser';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { CINI_CELL } from '../textures';
import { Button } from './Button';
import { icon } from './icons';
import { botFace } from './badgeIcons';
import { fitText, pressable, txt } from './text';
import { fmt } from './rewards';
import { type KpTarget, registerKp } from './kpFly';
import { EASE, decorative } from './tokens';
import { faceImage } from './yuzCiz';
import { CEMRE_CERCEVE } from './cemreCerceve';
import { KIS_CERCEVE } from './kisCerceve';

/**
 * Menü arka planı: düz zemin + üstte çini deseni (tek döşeme katmanı). `drift` ile desen çok yavaş
 * kayar (ana menü, §26 G2); "Animasyonları azalt" açıkken durur.
 */
export function menuBackdrop(scene: Phaser.Scene, drift = false) {
  const S = RENDER_SCALE;
  scene.add.image(0, 0, 'menu-bg').setOrigin(0).setDisplaySize(GAME_W, GAME_H);
  // K31: sprite dünya boyutunda, doku 1/S ölçekte döşenir (görünüm aynı). Phaser döşeme sprite'ı kendi
  // boyunda boş bir tuval açıp yükler: 1920×1080 yerine 1280×720. tilePosition yine doku pikselinde.
  const tile = scene.add.tileSprite(0, 0, GAME_W, GAME_H, 'cini-tile').setOrigin(0).setTileScale(1 / S);
  if (drift && decorative()) {
    // desen x'te 1, y'de 1.5 hücrede bir tekrarlar: bir dönem sonunda başa sarmak dikişsiz (≈4 px/sn)
    scene.tweens.add({ targets: tile, tilePositionX: CINI_CELL * S, duration: 24_000, repeat: -1 });
    scene.tweens.add({ targets: tile, tilePositionY: CINI_CELL * 1.5 * S, duration: 48_000, repeat: -1 });
  }
  return tile;
}

/**
 * KP sayarak artar (400 ms) ve jeton parlar (§26 G2). Azalış ve azaltılmış animasyonda anında yazılır.
 * Dönen fonksiyon yeni değeri gösterir; aynı yazı için önceki sayımı keser.
 */
export function kpCounter(scene: Phaser.Scene, text: Phaser.GameObjects.Text, coin: Phaser.GameObjects.Image, start: number, maxW = 0) {
  // §60: 7 haneli KP "+" düğmesine binmesin: sığmazsa boy 1–4 px küçülür (sayı kısaltılmaz)
  const size = parseInt(String(text.style.fontSize), 10) || 25;
  const show = (v: number) => (maxW ? fitText(text, fmt(v), maxW, size, size - 4, false) : text.setText(fmt(v)));
  show(start);
  let shown = start;
  const baseScale = coin.scale;
  const state = { v: start };
  // K38: kazanılan KP jetonları buraya uçar; uçuş boyunca sayıyı onlar artırır
  const target: KpTarget = {
    coin,
    text,
    held: false,
    reserve: 0,
    shown: () => shown,
    write: (v) => {
      scene.tweens.killTweensOf(state);
      shown = v;
      state.v = v;
      show(v);
    },
  };
  registerKp(scene, target);
  return (to: number) => {
    if (target.held) return; // son jeton gerçek KP'yi yazar
    scene.tweens.killTweensOf(state);
    if (to <= shown || !decorative() || !text.active) {
      shown = to;
      state.v = to;
      show(to);
      return;
    }
    state.v = shown;
    shown = to;
    scene.tweens.add({
      targets: state,
      v: to,
      duration: 400,
      ease: EASE.out,
      onUpdate: () => text.active && show(Math.round(state.v)),
      onComplete: () => text.active && show(to),
    });
    // jeton: kısa beyaz parlama + büyüyüp yerine oturma
    scene.tweens.killTweensOf(coin);
    coin.setScale(baseScale).setTintFill(0xfff1b0);
    scene.time.delayedCall(90, () => coin.active && coin.clearTint());
    scene.tweens.add({ targets: coin, scale: baseScale * 1.25, duration: 140, yoyo: true, ease: EASE.out });
  };
}

/**
 * Ekranlar arasında ortak "Çini" parçaları: KP hapı, krem taş kart, koyu oluk.
 * Hepsi Graphics/metin; doku üretmez, ucuzdur.
 */

/** Koyu hap + jeton + miktar (+ isteğe bağlı yeşil "+" butonu). */
export function kpPill(scene: Phaser.Scene, x: number, y: number, value: number, onTap?: () => void, onPlus?: () => void) {
  const w = 206;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 0.9);
  g.fillRoundedRect(x, y - 22, w, 44, 22);
  g.lineStyle(2, UI.gold, 0.55);
  g.strokeRoundedRect(x, y - 22, w, 44, 22);
  const coin = scene.add.image(x + 12, y, 'coin').setScale(0.66);
  const t = txt(scene, x + 42, y, fmt(value), 25, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 4);
  // sayı "+" düğmesinin 6 px solunda biter (düğme yoksa hapın iç kenarında)
  const count = kpCounter(scene, t, coin, value, onPlus ? w - 41 - 6 - 42 : w - 42 - 16);
  // basınca koyulaşır, parmak kalkınca açılır, kayarsa iptal (diğer düğmelerle aynı kural)
  if (onTap) pressable(scene.add.zone(x + w / 2, y, w, 44).setInteractive({ useHandCursor: true }), onTap, 22);
  const plus = onPlus ? new Button(scene, x + w - 20, y, 42, 42, '', onPlus, UI.green).setIcon(icon('plus'), 22) : null;
  return {
    objects: [g, coin, t, ...(plus ? [plus] : [])] as Phaser.GameObjects.GameObject[],
    set(v: number) {
      count(v);
    },
  };
}

/** Krem okey taşı yüzü: koyu dış hat, alt kalınlık, üstte ışık. */
export function creamTile(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 22, depth = 8) {
  g.fillStyle(0x000000, 0.3);
  g.fillRoundedRect(x + 2, y + depth + 2, w, h, r);
  g.fillStyle(0x06191b, 1);
  g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);
  g.fillStyle(0xcdb98e, 1);
  g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(0xfff8ea, 1);
  g.fillRoundedRect(x, y, w, h - depth, r);
  g.fillStyle(0xffffff, 0.7);
  g.fillRoundedRect(x + 10, y + 6, w - 20, Math.min(14, h * 0.12), 7);
}

/** Koyu oluk (segmentli seçicilerin, listelerin zemini). */
export function groove(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 22, alpha = 0.75) {
  g.fillStyle(0x06191b, alpha);
  g.fillRoundedRect(x, y, w, h, r);
  g.lineStyle(2, UI.stroke, 0.35);
  g.strokeRoundedRect(x, y, w, h, r);
}

function starPts(cx: number, cy: number, r: number, inner = 0.62) {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr));
  }
  return pts;
}

/**
 * Avatar: renkli daire + seçili çerçeve (kozmetik). Çerçeve dairenin etrafına çizilir;
 * içindeki resim ayrıca eklenir (dönen nesne).
 */
export function avatar(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, emoji: string, frame = 'frame-yok') {
  const w = Math.max(3, r * 0.12);
  if (frame === 'frame-altin') {
    g.fillStyle(0x06191b, 1);
    g.fillPoints(starPts(x, y + r + w * 0.2, r * 0.42), true);
    g.fillStyle(UI.gold, 1);
    g.fillPoints(starPts(x, y + r, r * 0.36), true);
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.4);
    g.fillStyle(0xbd6d06, 1);
    g.fillCircle(x, y, r + w * 2);
    g.fillStyle(UI.gold, 1);
    g.fillCircle(x, y, r + w * 1.6);
    g.fillStyle(0xfff1b0, 1);
    g.fillCircle(x, y, r + w * 0.7);
  } else if (frame === 'frame-cini') {
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2);
    g.fillStyle(0x4cc0b2, 1);
    g.fillCircle(x, y, r + w * 1.5);
    g.fillStyle(0xffffff, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.fillPoints(starPts(x + Math.cos(a) * (r + w * 0.75), y + Math.sin(a) * (r + w * 0.75), w * 0.8, 0.55), true);
    }
  } else if (frame === 'frame-lale') {
    // üstte üç lale yaprağı
    g.fillStyle(0x06191b, 1);
    for (const dx of [-0.45, 0, 0.45]) g.fillEllipse(x + dx * r, y - r - w * 0.6, r * 0.46, r * 0.62);
    g.fillStyle(0xe8483c, 1);
    for (const dx of [-0.45, 0, 0.45]) g.fillEllipse(x + dx * r, y - r - w * 0.4, r * 0.36, r * 0.52);
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 1.8);
    g.fillStyle(0xe8483c, 1);
    g.fillCircle(x, y, r + w * 1.3);
    g.fillStyle(0x21a957, 1);
    g.fillCircle(x, y, r + w * 0.55);
  } else if (frame === 'frame-gumus') {
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.2);
    g.fillStyle(0x7f8a96, 1);
    g.fillCircle(x, y, r + w * 1.8);
    g.fillStyle(0xdfe5ec, 1);
    g.fillCircle(x, y, r + w * 1.35);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x, y, r + w * 0.6);
  } else if (frame === 'frame-zumrut') {
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.2);
    g.fillStyle(0x0e6b45, 1);
    g.fillCircle(x, y, r + w * 1.8);
    g.fillStyle(0x21c27a, 1);
    g.fillCircle(x, y, r + w * 1.1);
    g.fillStyle(UI.gold, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g.fillCircle(x + Math.cos(a) * (r + w * 1.45), y + Math.sin(a) * (r + w * 1.45), w * 0.42);
    }
  } else if (frame === 'frame-nar') {
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.2);
    g.fillStyle(0x7a1f26, 1);
    g.fillCircle(x, y, r + w * 1.8);
    g.fillStyle(0xcf4a40, 1);
    g.fillCircle(x, y, r + w * 1.2);
    g.fillStyle(0xffe1d6, 1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillCircle(x + Math.cos(a) * (r + w * 1.5), y + Math.sin(a) * (r + w * 1.5), w * 0.28);
    }
  } else if (frame === 'frame-gul') {
    // altı gül yaprağı
    g.fillStyle(0x06191b, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      g.fillCircle(x + Math.cos(a) * (r + w * 1.2), y + Math.sin(a) * (r + w * 1.2), w * 2.1);
    }
    g.fillStyle(0xe05d9a, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      g.fillCircle(x + Math.cos(a) * (r + w * 1.2), y + Math.sin(a) * (r + w * 1.2), w * 1.7);
    }
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 1.1);
    g.fillStyle(0xffb3cf, 1);
    g.fillCircle(x, y, r + w * 0.6);
  } else if (frame === 'frame-usta-lale') {
    // §72 A Lale Halkası: altın halka, zümrüt iç bant, köşegenlerde dört yakut lale
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.4);
    g.fillStyle(0x9a5a00, 1);
    g.fillCircle(x, y, r + w * 2);
    g.fillStyle(0xffc93d, 1);
    g.fillCircle(x, y, r + w * 1.5);
    g.fillStyle(0x0d5a3b, 1);
    g.fillCircle(x, y, r + w * 0.75);
    const tulip = [[0, 0.95], [-0.7, 0.35], [-0.78, -0.65], [-0.34, -0.22], [0, -0.9], [0.34, -0.22], [0.78, -0.65], [0.7, 0.35]];
    for (const a of [-Math.PI / 4, Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4]) {
      const bx = x + Math.cos(a) * (r + w * 1.6);
      const by = y + Math.sin(a) * (r + w * 1.6);
      const s = w * 1.5;
      const rot = a + Math.PI / 2;
      const pts = (k: number) => tulip.map(([px, py]) => new Phaser.Math.Vector2(bx + (px * Math.cos(rot) - py * Math.sin(rot)) * s * k, by + (px * Math.sin(rot) + py * Math.cos(rot)) * s * k));
      g.fillStyle(0x06191b, 1);
      g.fillPoints(pts(1.35), true);
      g.fillStyle(0xd0303c, 1);
      g.fillPoints(pts(1), true);
    }
  } else if (frame === 'frame-usta-saray') {
    // §72 A Saray Hilali: sedef halka, altın iç halka, tepede hilal ve yıldız (karar: hilal küçük, kart düzeni aynı)
    const hy = y - r - w * 2.0;
    const R = r * 0.26;
    const crescent: Phaser.Math.Vector2[] = [];
    const ix = x + R * 0.38;
    const iy = hy - R * 0.12;
    const IR = R * 0.82;
    for (let i = 0; i <= 40; i++) {
      const a = Math.PI * 0.5 + (i / 40) * Math.PI * 2;
      const px = x + Math.cos(a) * R;
      const py = hy + Math.sin(a) * R;
      if (Math.hypot(px - ix, py - iy) > IR) crescent.push(new Phaser.Math.Vector2(px, py));
    }
    for (let i = 40; i >= 0; i--) {
      const a = Math.PI * 0.5 + (i / 40) * Math.PI * 2;
      const px = ix + Math.cos(a) * IR;
      const py = iy + Math.sin(a) * IR;
      if (Math.hypot(px - x, py - hy) < R) crescent.push(new Phaser.Math.Vector2(px, py));
    }
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, hy, R + w * 0.5);
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.6);
    g.fillStyle(0xb7a9d6, 1);
    g.fillCircle(x, y, r + w * 2.2);
    g.fillStyle(0xf3eefc, 1);
    g.fillCircle(x, y, r + w * 1.8);
    g.fillStyle(0x9fd8d0, 1);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.fillCircle(x + Math.cos(a) * (r + w * 1.8), y + Math.sin(a) * (r + w * 1.8), w * 0.32);
    }
    g.fillStyle(UI.gold, 1);
    g.fillCircle(x, y, r + w * 1.05);
    g.fillStyle(0x18224d, 1);
    g.fillCircle(x, y, r + w * 0.5);
    g.fillStyle(UI.gold, 1);
    g.fillPoints(crescent, true);
    g.fillPoints(starPts(x + R * 0.42, hy - R * 0.05, R * 0.34, 0.45), true);
  } else if (frame === 'frame-gece') {
    // §72 A Yıldızlı Gece (KP Gece seti): gece laciverti halka, altın yıldızlar, tepede ince hilal
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.3);
    g.fillStyle(0x2c3a4c, 1);
    g.fillCircle(x, y, r + w * 1.9);
    g.fillStyle(0x151b23, 1);
    g.fillCircle(x, y, r + w * 0.8);
    g.fillStyle(UI.gold, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2 + Math.PI / 8;
      g.fillPoints(starPts(x + Math.cos(a) * (r + w * 1.35), y + Math.sin(a) * (r + w * 1.35), w * (i % 2 ? 0.55 : 0.8), 0.45), true);
    }
    g.fillStyle(0xfff1b0, 1);
    g.fillCircle(x, y - r - w * 1.35, w * 0.75);
    g.fillStyle(0x2c3a4c, 1);
    g.fillCircle(x + w * 0.35, y - r - w * 1.5, w * 0.62);
  } else if (frame === 'frame-kis') {
    // §72 B Kış Masalı: iki tonlu buz halkası (dışı kar beyazı, içi buz mavisi), tepede kar tanesi madalyonu.
    // Taşma eskisiyle aynı (madalyon).
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.3);
    g.fillStyle(0xeef7ff, 1);
    g.fillCircle(x, y, r + w * 1.95);
    g.fillStyle(0x9fd0f5, 1);
    g.fillCircle(x, y, r + w * 1.35);
    g.fillStyle(0x1d3f7a, 1);
    g.fillCircle(x, y, r + w * 0.8);
    // tepede kar tanesi madalyonu (halkanın üstüne taşar)
    const ty = y - r - w * 1.35;
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, ty, w * 1.25);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x, ty, w * 1.0);
    const fr = w * 0.74;
    g.lineStyle(Math.max(1.2, w * 0.24), 0x1d3f7a, 1);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 2;
      g.lineBetween(x - Math.cos(a) * fr, ty - Math.sin(a) * fr, x + Math.cos(a) * fr, ty + Math.sin(a) * fr);
    }
  } else if (frame === 'frame-kis-orgu') {
    // Küt Pass Kar Örgüsü: krem halkada buz mavisi örgü ilmekleri (balıksırtı), içte petrol mavisi ince bant
    for (const [renk, d] of [[0x06191b, 2.2], [0xfff4dc, 1.85], [0x2f7f9a, 0.55]]) g.fillStyle(renk, 1).fillCircle(x, y, r + w * d);
    const n = Math.max(16, Math.round(((r + w * 1.2) * 2 * Math.PI) / (w * 1.35)));
    const b = ((2 * Math.PI) / n) * 0.62;
    g.lineStyle(w * 0.36, 0x4fa3c4, 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      const R = r + w * 1.2;
      for (const uc of [1.68, 0.74]) g.lineBetween(x + Math.cos(a) * R, y + Math.sin(a) * R, x + Math.cos(a + b) * (r + w * uc), y + Math.sin(a + b) * (r + w * uc));
    }
  } else if (frame === 'frame-kis-ustun') {
    // Kış Sarayı (pass yolu): arkada kuzey ışığı halesi, altın + gümüş çift halka, iki yanda sarkan buz, tepede kristal taç
    for (const [renk, a, d] of [[0xb69cff, 0.16, 3.8], [0x8f9cff, 0.2, 3.35], [0x7ef0c8, 0.3, 2.9]]) {
      g.fillStyle(renk, a);
      g.fillCircle(x, y, r + w * d);
    }
    const V = (px: number, py: number) => new Phaser.Math.Vector2(px, py);
    // sarkan buz: halkanın alt yanlarından aşağı, dıştakiler uzun
    for (const s of [-1, 1])
      for (const [derece, boy] of [[8, 2.5], [24, 2.9], [40, 2.1]]) {
        const a = Phaser.Math.DegToRad(derece);
        const bx = x + s * Math.cos(a) * (r + w * 2);
        const by = y + Math.sin(a) * (r + w * 2);
        const en = w * 0.72;
        g.fillStyle(0x06191b, 1).fillPoints([V(bx - en * 1.5, by), V(bx + en * 1.5, by), V(bx, by + w * (boy + 0.7))], true);
        g.fillStyle(0xe8f6ff, 1).fillPoints([V(bx - en, by), V(bx, by), V(bx, by + w * boy)], true);
        g.fillStyle(0x7fb8ea, 1).fillPoints([V(bx, by), V(bx + en, by), V(bx, by + w * boy)], true);
      }
    for (const [renk, d] of [[0x06191b, 2.4], [0x8a5a00, 2.05], [0xffcf52, 1.85], [0x0f1c4a, 1.3], [0xeef4fd, 1.12], [0x9db4d4, 0.68], [0x0f1c4a, 0.42]]) g.fillStyle(renk, 1).fillCircle(x, y, r + w * d);
    // taç: halkanın tepesinden yelpaze gibi açılan beş kristal (kenardakiler önce, ortadaki üstte)
    for (const [derece, boy, en] of [[-42, 1.45, 0.62], [42, 1.45, 0.62], [-22, 1.95, 0.76], [22, 1.95, 0.76], [0, 2.5, 0.95]]) {
      const a = Phaser.Math.DegToRad(derece - 90);
      const u = (yan: number, uz: number) => V(x + Math.cos(a) * (r + w * 0.9 + w * uz) - Math.sin(a) * w * yan, y + Math.sin(a) * (r + w * 0.9 + w * uz) + Math.cos(a) * w * yan);
      const orta = boy * 0.55;
      g.fillStyle(0x06191b, 1).fillPoints([u(0, -0.4), u(en + 0.32, orta), u(0, boy + 0.5), u(-en - 0.32, orta)], true);
      g.fillStyle(0xffffff, 1).fillPoints([u(0, 0), u(0, boy), u(-en, orta)], true);
      g.fillStyle(0x6fb0ea, 1).fillPoints([u(0, 0), u(en, orta), u(0, boy)], true);
      g.fillStyle(0xbfe3ff, 1).fillPoints([u(0, boy * 0.5), u(en * 0.55, orta), u(0, boy)], true);
    }
    g.fillStyle(0x06191b, 1).fillCircle(x, y - r - w * 1.05, w * 0.62);
    g.fillStyle(0xffcf52, 1).fillCircle(x, y - r - w * 1.05, w * 0.42);
  } else if (KIS_CERCEVE[frame]) KIS_CERCEVE[frame](g, x, y, r, w);
  else if (CEMRE_CERCEVE[frame]) CEMRE_CERCEVE[frame](g, x, y, r, w);
  else if (frame === 'frame-tac') {
    // altın halka + üstte taç
    const cy = y - r - w * 1.2;
    const crown = [
      [-0.62, 0.25], [-0.62, -0.35], [-0.32, -0.05], [0, -0.52], [0.32, -0.05], [0.62, -0.35], [0.62, 0.25],
    ].map(([dx, dy]) => new Phaser.Math.Vector2(x + dx * r, cy + dy * r));
    g.fillStyle(0x06191b, 1);
    g.fillPoints(crown.map((v) => new Phaser.Math.Vector2(v.x + (v.x - x) * 0.12, v.y + (v.y - cy) * 0.12)), true);
    g.fillStyle(UI.gold, 1);
    g.fillPoints(crown, true);
    g.fillStyle(0xe8483c, 1);
    g.fillCircle(x, cy - r * 0.05, w * 0.55);
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w * 2.4);
    g.fillStyle(0xb35f00, 1);
    g.fillCircle(x, y, r + w * 2);
    g.fillStyle(0xffd54a, 1);
    g.fillCircle(x, y, r + w * 1.5);
    g.fillStyle(0xfff1b0, 1);
    g.fillCircle(x, y, r + w * 0.6);
  } else {
    g.fillStyle(0x06191b, 1);
    g.fillCircle(x, y, r + w);
  }
  g.fillStyle(color, 1);
  g.fillCircle(x, y, r);
  g.fillStyle(0xffffff, 0.2);
  g.fillCircle(x, y - r * 0.28, r * 0.66);
  return avatarFace(scene, x, y, r, emoji);
}

/** Avatarın içi: oyuncunun profil resmi (K13) ya da harfi; bot ise çizim ikon (§26 G5). */
export function avatarFace(scene: Phaser.Scene, x: number, y: number, r: number, look: string): Phaser.GameObjects.Text | Phaser.GameObjects.Image {
  const bot = botFace(look);
  if (bot) return scene.add.image(x, y, icon(bot)).setScale((r * 1.45) / 96);
  const face = faceImage(scene, x, y, r, look);
  if (face) return face;
  return txt(scene, x, y + 1, look, Math.round(r * 1.05), '#fff', 900).setOrigin(0.5);
}

/** Bölüm başlığı: safran küçük yıldız + büyük harf etiket. */
export function sectionTitle(scene: Phaser.Scene, x: number, y: number, title: string) {
  const g = scene.add.graphics();
  g.fillStyle(UI.gold, 1);
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? 7 : 4.4;
    pts.push(new Phaser.Math.Vector2(x + 7 + Math.cos(a) * r, y + Math.sin(a) * r));
  }
  g.fillPoints(pts, true);
  const t = txt(scene, x + 22, y, title, 17, UI.goldHex, 900, { letterSpacing: 2 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0, 0.5);
  return [g, t] as Phaser.GameObjects.GameObject[];
}
