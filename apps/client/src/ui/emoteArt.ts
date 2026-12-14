import Phaser from 'phaser';
import { txt } from './text';

/**
 * K22: oyuna özgü hareketli emote'lar. Kahraman "taşçık": yüzü ve küçük elleri olan krem okey taşı,
 * altta kırmızı renk noktası, kalın koyu kontur. Hepsi kodla çizilir (resim dosyası yok); her karede
 * yeniden çizilir. Tasarım: docs/ui-cila/k22-emote*, kararlar ISTISARE K22 (tur 1–3).
 * Başka bir oyunun karakteri, çizimi ya da sesi kullanılmadı.
 */

const INK = 0x2b2118;
const CREAM = 0xfff4dc;
const SHADE = 0xe8d4a6;
const BLUSH = 0xff8f8f;
const TAU = Math.PI * 2;
const ease = (t: number) => 0.5 - Math.cos(t * Math.PI) / 2;
const wave = (t: number, n = 1) => Math.sin(t * TAU * n);

type G = Phaser.GameObjects.Graphics;
type Eyes = 'up' | 'angry' | 'sad' | 'wide' | 'happy' | 'squeeze' | 'closed';
type Mouth = 'smile' | 'laugh' | 'o' | 'hmm' | 'frown' | 'shout' | 'sip' | 'wavy';
interface Pose {
  eyes: Eyes;
  mouth: Mouth;
  /** ağız açıklığı (laugh, o) */
  open?: number;
  brows?: 'up';
  blush?: number;
  /** kızarma (0…1): yüz kremden turuncuya */
  tint?: number;
  dx?: number;
  dy?: number;
  tilt?: number;
  /** dikey basılma (1 = yok) */
  sq?: number;
  extra?: (g: G) => void;
}
export interface EmoteArt {
  /** çizim anahtarı (selam, gul…); ses de bununla seçilir */
  key: string;
  /** taşçığın üstündeki söz */
  label: string;
  /** tepsideki hücre adı */
  name: string;
  /** döngü süresi (ms); masada 2 döngü oynar */
  ms: number;
  color: string;
  /** tepsideki durgun kare (varsayılan 0,3) */
  trayT?: number;
  pose: (t: number) => Pose;
}

// ------------------------------------------------------------ çizim parçaları

function body(g: G, p: Pose) {
  const w = 60;
  const h = 76;
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(0, h / 2 + 6, w * 0.9, 12);
  let face = CREAM;
  if (p.tint) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(CREAM), Phaser.Display.Color.ValueToColor(0xff9a7a), 100, Math.round(p.tint * 100));
    face = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  }
  g.fillStyle(SHADE, 1);
  g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 12);
  g.fillStyle(face, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h - 6, 12);
  g.fillStyle(0xffffff, 0.5);
  g.fillRoundedRect(-w / 2 + 6, -h / 2 + 4, w - 12, 8, 4);
  g.lineStyle(3, INK, 1);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h + 4, 12);
  g.fillStyle(0xd9453b, 1);
  g.fillCircle(0, h / 2 - 8, 3.5);
}

function eyes(g: G, p: Pose) {
  const y = -12;
  g.lineStyle(3, INK, 1);
  [-12, 12].forEach((x, i) => {
    const k = p.eyes;
    const d = i ? -1 : 1;
    if (k === 'up' || k === 'angry' || k === 'sad') {
      const dx = k === 'up' ? 2 : 0;
      const dy = k === 'up' ? -2.5 : k === 'sad' ? 1.5 : 0;
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x, y, 6.5);
      g.strokeCircle(x, y, 6.5);
      g.fillStyle(INK, 1);
      g.fillCircle(x + dx, y + dy + 0.5, 3.6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x + dx + 1.4, y + dy - 1, 1.2);
    } else if (k === 'wide') {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x, y, 8.5);
      g.strokeCircle(x, y, 8.5);
      g.fillStyle(INK, 1);
      g.fillCircle(x, y, 3);
    } else if (k === 'happy') {
      g.beginPath();
      g.arc(x, y + 3, 6, Math.PI * 1.1, Math.PI * 1.9, false);
      g.strokePath();
    } else if (k === 'squeeze') {
      g.beginPath();
      g.moveTo(x - 5 * d, y - 5);
      g.lineTo(x + 4 * d, y);
      g.lineTo(x - 5 * d, y + 5);
      g.strokePath();
    } else if (k === 'closed') {
      g.beginPath();
      g.arc(x, y - 2, 6, Math.PI * 0.1, Math.PI * 0.9, false);
      g.strokePath();
    }
    if (k === 'angry') {
      g.lineStyle(3.5, INK, 1);
      g.lineBetween(x - 8 * d, y - 14, x + 6 * d, y - 8);
    }
    if (k === 'sad') {
      g.lineStyle(3, INK, 1);
      g.lineBetween(x - 7 * d, y - 9, x + 6 * d, y - 13);
    }
    if (p.brows === 'up') {
      g.lineStyle(3, INK, 1);
      g.beginPath();
      g.arc(x, y - 10, 6, Math.PI * 1.15, Math.PI * 1.85, false);
      g.strokePath();
    }
  });
}

function mouth(g: G, p: Pose) {
  const y = 12;
  const o = p.open ?? 1;
  g.lineStyle(3, INK, 1);
  switch (p.mouth) {
    case 'smile':
      g.beginPath();
      g.arc(0, y - 4, 9, Math.PI * 0.15, Math.PI * 0.85, false);
      g.strokePath();
      break;
    case 'laugh':
      g.fillStyle(0x7a1f22, 1);
      g.beginPath();
      g.arc(0, y - 3, 12, 0, Math.PI, false);
      g.closePath();
      g.fillPath();
      g.fillStyle(0xff7a8a, 1);
      g.fillEllipse(0, y + 5 + 1.5 * o, 12, 5);
      g.lineStyle(3, INK, 1);
      g.beginPath();
      g.arc(0, y - 3, 12, 0, Math.PI, false);
      g.closePath();
      g.strokePath();
      break;
    case 'o':
      g.fillStyle(0x7a1f22, 1);
      g.fillEllipse(0, y + 2, 11 * o, 14 * o);
      g.strokeEllipse(0, y + 2, 11 * o, 14 * o);
      break;
    case 'hmm':
      g.beginPath();
      g.moveTo(-8, y + 2);
      g.lineTo(-3, y);
      g.lineTo(2, y + 2);
      g.lineTo(7, y);
      g.strokePath();
      break;
    case 'frown':
      g.beginPath();
      g.arc(0, y + 10, 8, Math.PI * 1.2, Math.PI * 1.8, false);
      g.strokePath();
      break;
    case 'shout': {
      // K22 tur 3, seçenek 1 "Bağırır": açık, dişsiz; ∩ biçimi (üst yay, alt düz), altta dil
      const path = () => {
        g.beginPath();
        g.moveTo(-12, y + 8);
        g.arc(0, y + 8, 12, Math.PI, 0, false);
        g.closePath();
      };
      g.fillStyle(0x7a1f22, 1);
      path();
      g.fillPath();
      g.fillStyle(0xff7a8a, 1);
      g.fillEllipse(0, y + 6, 12, 4);
      g.lineStyle(3, INK, 1);
      path();
      g.strokePath();
      break;
    }
    case 'sip':
      g.fillStyle(INK, 1);
      g.fillCircle(2, y + 1, 3);
      break;
    case 'wavy':
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const x = -10 + i * 2.5;
        const yy = y + 2 + (i % 2 ? -2.5 : 2.5);
        if (i) g.lineTo(x, yy);
        else g.moveTo(x, yy);
      }
      g.strokePath();
      break;
  }
  if (p.blush) {
    g.fillStyle(BLUSH, 0.55 * p.blush);
    g.fillEllipse(-19, 3, 10, 6);
    g.fillEllipse(19, 3, 10, 6);
  }
}

/** Kol: gövdenin yanından (sx, 10) ele (hx, hy). */
function arm(g: G, sx: number, hx: number, hy: number) {
  const mx = (sx + hx) / 2 + (sx < 0 ? -4 : 4);
  const my = (10 + hy) / 2 + 2;
  for (const [w, col] of [
    [8, INK],
    [3.5, CREAM],
  ]) {
    g.lineStyle(w, col, 1);
    g.beginPath();
    g.moveTo(sx, 10);
    g.lineTo(mx, my);
    g.lineTo(hx, hy);
    g.strokePath();
  }
  g.fillStyle(CREAM, 1);
  g.fillCircle(hx, hy, 6.5);
  g.lineStyle(2.5, INK, 1);
  g.strokeCircle(hx, hy, 6.5);
}

function drop(g: G, x: number, y: number, s: number, color = 0x6fc3ff, a = 1) {
  g.fillStyle(color, a);
  g.fillCircle(x, y, 4 * s);
  g.fillTriangle(x - 3.6 * s, y - 1.5 * s, x + 3.6 * s, y - 1.5 * s, x, y - 10 * s);
  g.lineStyle(1.5, INK, 0.7 * a);
  g.strokeCircle(x, y, 4 * s);
}

function teaGlass(g: G, x: number, y: number) {
  // ince belli çay bardağı + tabak
  g.fillStyle(0xffffff, 0.9);
  g.fillEllipse(x, y + 15, 30, 7);
  g.lineStyle(2, INK, 1);
  g.strokeEllipse(x, y + 15, 30, 7);
  g.fillStyle(0xb8441c, 1);
  g.beginPath();
  g.moveTo(x - 9, y - 12);
  g.lineTo(x + 9, y - 12);
  g.lineTo(x + 4, y + 1);
  g.lineTo(x + 8, y + 12);
  g.lineTo(x - 8, y + 12);
  g.lineTo(x - 4, y + 1);
  g.closePath();
  g.fillPath();
  g.fillStyle(0xffffff, 0.35);
  g.fillRect(x - 6, y - 10, 3, 9);
  g.lineStyle(2, INK, 1);
  g.beginPath();
  g.moveTo(x - 10, y - 15);
  g.lineTo(x + 10, y - 15);
  g.lineTo(x + 4, y + 1);
  g.lineTo(x + 9, y + 12);
  g.lineTo(x - 9, y + 12);
  g.lineTo(x - 4, y + 1);
  g.closePath();
  g.strokePath();
}

function steam(g: G, x: number, y: number, t: number, a = 0.8) {
  g.lineStyle(2.5, 0xffffff, a);
  [-5, 4].forEach((dx, i) => {
    g.beginPath();
    for (let k = 0; k <= 6; k++) {
      const yy = y - k * 4;
      const xx = x + dx + Math.sin(k * 1.3 + t * TAU + i) * 3;
      if (k) g.lineTo(xx, yy);
      else g.moveTo(xx, yy);
    }
    g.strokePath();
  });
}

// ------------------------------------------------------------ emote'lar

/** Çizimli emote'lar (anahtar: çizim adı → EMOTE_ART). Pozlar tasarım maketiyle (tur 3) aynı. */
const ART: Record<string, Omit<EmoteArt, 'key'>> = {
  selam: {
    label: 'Selam!',
    name: 'Selam',
    ms: 1000,
    color: '#ffffff',
    pose: (t) => ({
      eyes: 'happy',
      mouth: 'smile',
      blush: 0.7,
      tilt: wave(t) * 0.05,
      extra: (g) => {
        const a = -1.2 + wave(t, 2) * 0.35;
        arm(g, 28, 28 + Math.cos(a) * 30, 10 + Math.sin(a) * 34);
        arm(g, -28, -34, 30);
      },
    }),
  },
  gul: {
    label: 'Hı hı hı!',
    name: 'Gülme',
    ms: 1000,
    color: '#ffc845',
    pose: (t) => ({
      eyes: 'squeeze',
      mouth: 'laugh',
      open: 0.6 + 0.4 * Math.abs(wave(t, 2)),
      blush: 1,
      dy: -Math.abs(wave(t, 2)) * 6,
      tilt: wave(t, 2) * 0.08,
      sq: 1 + Math.abs(wave(t, 2)) * 0.05,
      extra: (g) => {
        const k = (t * 2) % 1;
        drop(g, -32 - k * 14, -16 + k * 12, 1);
        drop(g, 32 + k * 14, -16 + k * 12, 1);
        arm(g, -28, -36, 22 + wave(t, 2) * 3);
        arm(g, 28, 36, 22 - wave(t, 2) * 3);
      },
    }),
  },
  dusun: {
    label: 'Hımmm…',
    name: 'Düşünme',
    ms: 1600,
    color: '#bfe3ff',
    pose: (t) => ({
      eyes: 'up',
      mouth: 'hmm',
      brows: 'up',
      tilt: -0.1 + wave(t) * 0.04,
      extra: (g) => {
        arm(g, 26, 10, 26);
        arm(g, -28, -34, 30);
        const n = Math.floor(t * 4) % 4;
        for (let i = 0; i < n; i++) {
          g.fillStyle(0xffffff, 1);
          g.fillCircle(30 + i * 9, -42 - i * 7, 3 + i);
          g.lineStyle(1.5, INK, 0.6);
          g.strokeCircle(30 + i * 9, -42 - i * 7, 3 + i);
        }
      },
    }),
  },
  vay: {
    label: 'Vay be!',
    name: 'Şaşırma',
    ms: 1200,
    color: '#ffffff',
    trayT: 0.03,
    pose: (t) => {
      const j = Math.max(0, wave(t));
      return {
        eyes: 'wide',
        mouth: 'o',
        open: 0.8 + j * 0.3,
        dy: -j * 12,
        sq: 1 - j * 0.04,
        extra: (g) => {
          arm(g, -28, -18, 2);
          arm(g, 28, 18, 2);
          if (j > 0.2) {
            g.lineStyle(4, 0xffc845, 1);
            [-0.5, 0, 0.5].forEach((a) => g.lineBetween(Math.sin(a) * 40, -48 - Math.cos(a) * 4, Math.sin(a) * 52, -58 - Math.cos(a) * 8));
          }
        },
      };
    },
  },
  sinir: {
    // K22 tur 2 "A: masaya vurur, Of be!" + tur 3 çarpma anında "Bağırır" ağzı
    label: 'Of be!',
    name: 'Sinir',
    ms: 1200,
    color: '#ff9a7a',
    pose: (t) => {
      const up = t < 0.45;
      const k = up ? ease(t / 0.45) : 1 - ease(Math.min(1, (t - 0.45) / 0.12));
      const hit = t >= 0.55 && t < 0.8;
      return {
        eyes: 'angry',
        mouth: hit ? 'shout' : 'frown',
        tint: 0.15 + (hit ? 0.45 : 0.15),
        dy: hit ? -5 * (1 - (t - 0.55) / 0.25) : 0,
        dx: hit ? wave(t, 8) * 1.5 : 0,
        extra: (g) => {
          // önünde küçük ahşap ıstaka parçası; yumruk iner, çarpma çizgileri
          g.fillStyle(0x6b3f1b, 1);
          g.fillRoundedRect(-44, 40, 88, 10, 4);
          g.lineStyle(2.5, INK, 1);
          g.strokeRoundedRect(-44, 40, 88, 10, 4);
          arm(g, -28, -34, 28);
          arm(g, 28, 34, 36 - k * 46);
          if (hit) {
            g.lineStyle(3, 0xffc845, 1);
            [
              [-1, 0],
              [-0.6, -0.8],
              [0.6, -0.8],
              [1, 0],
            ].forEach(([a, b]) => g.lineBetween(34 + a * 10, 36 + b * 10, 34 + a * 18, 36 + b * 18));
          }
        },
      };
    },
  },
  cay: {
    label: 'Çay!',
    name: 'Çay',
    ms: 1600,
    color: '#ffd29a',
    pose: (t) => {
      const sip = t > 0.45 && t < 0.8;
      return {
        eyes: sip ? 'closed' : 'happy',
        mouth: sip ? 'sip' : 'smile',
        blush: 0.6,
        tilt: sip ? -0.06 : 0,
        extra: (g) => {
          const gy = sip ? 14 : 24;
          const gx = sip ? 14 : 30;
          teaGlass(g, gx, gy);
          steam(g, gx, gy - 18, t);
          arm(g, 28, gx - 2, gy + 6);
          arm(g, -28, -34, 30);
        },
      };
    },
  },
  bravo: {
    label: 'Bravo!',
    name: 'Alkış',
    ms: 900,
    color: '#7ee2a0',
    pose: (t) => {
      const c = Math.abs(wave(t, 2));
      return {
        eyes: 'happy',
        mouth: 'laugh',
        open: 0.7,
        blush: 0.8,
        dy: -c * 3,
        extra: (g) => {
          arm(g, -28, -4 - c * 12, 18);
          arm(g, 28, 4 + c * 12, 18);
          const cols = [0xffc845, 0x7fb8ff, 0xff8f8f, 0x7ee2a0];
          for (let i = 0; i < 8; i++) {
            const k = (t + i / 8) % 1;
            g.fillStyle(cols[i % 4], 1);
            g.fillRect(-44 + i * 12 + Math.sin(k * 6 + i) * 4, -60 + k * 50, 5, 8);
          }
        },
      };
    },
  },
  eyvah: {
    label: 'Eyvah!',
    name: 'Eyvah',
    ms: 1200,
    color: '#bfe3ff',
    pose: (t) => ({
      eyes: 'wide',
      mouth: 'wavy',
      dx: wave(t, 3) * 1.5,
      extra: (g) => {
        arm(g, -28, -24, -30);
        arm(g, 28, 24, -30);
        drop(g, 34, -24 + (t % 1) * 10, 1.2);
      },
    }),
  },
  ahbe: {
    // K22 tur 1 kararı: üzülme için "Ah be…" (😢 yerine). Omuzlar düşük, başı öne eğik, tek gözyaşı süzülür.
    label: 'Ah be…',
    name: 'Üzülme',
    ms: 1600,
    color: '#c9d6ff',
    pose: (t) => {
      const sag = ease(Math.min(1, t / 0.35)) * (t < 0.85 ? 1 : 1 - ease((t - 0.85) / 0.15));
      return {
        eyes: 'sad',
        mouth: 'frown',
        dy: sag * 5,
        sq: 1 - sag * 0.05,
        tilt: -sag * 0.06,
        extra: (g) => {
          arm(g, -28, -30, 36 + sag * 2);
          arm(g, 28, 30, 36 + sag * 2);
          const k = Math.min(1, Math.max(0, (t - 0.25) / 0.6));
          if (t > 0.25) drop(g, -12, -4 + k * 18, 0.9, 0x6fc3ff, 1 - Math.max(0, k - 0.8) * 5);
        },
      };
    },
  },
};

export const EMOTE_ART: Record<string, EmoteArt> = Object.fromEntries(Object.entries(ART).map(([key, a]) => [key, { key, ...a }]));

/** Çekirdekteki emote kimliği → çizim (yalnız çizimli olanlar). Kimlikler korunur: eski istemci emojiyi gösterir. */
export const ART_OF_ID: Record<string, keyof typeof EMOTE_ART> = {
  hi: 'selam',
  smile: 'selam',
  laugh: 'gul',
  think: 'dusun',
  wow: 'vay',
  huff: 'sinir',
  tea: 'cay',
  congrats: 'bravo',
  oops: 'eyvah',
  sad: 'ahbe',
};

/** Tepside çizimli hücrelerin sırası (smile tepside yok: Selam ikisini birden karşılar). */
export const TRAY_ART_IDS = ['hi', 'laugh', 'think', 'wow', 'huff', 'tea', 'congrats', 'oops', 'sad'];

/** Hazır sözlerin emojisiz hâli (K22 kararı: söz kalır, emoji süsü kalkar). */
export const SAY_LABEL: Record<string, string> = { luck: 'Bol şans', nice: 'Güzel hamle', hurry: 'Hadi ama!' };

export function emoteArt(id: string): EmoteArt | null {
  const k = ART_OF_ID[id];
  return k ? EMOTE_ART[k] : null;
}

/**
 * Bir emote'u (x, y) gövde merkezine kurar; s ölçek. t verilirse o kare sabit çizilir,
 * yoksa döngü (her karede yeniden çizilir). word: üstteki söz.
 */
export function makeEmote(scene: Phaser.Scene, art: EmoteArt, x: number, y: number, s = 1, opts: { t?: number; word?: boolean } = {}): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const inner = scene.add.container(0, 0);
  const g = scene.add.graphics();
  inner.add(g);
  c.add(inner);
  const word = opts.word === false ? null : txt(scene, 0, -66, art.label, 22, art.color, 900).setOrigin(0.5).setStroke('#2b2118', 6);
  if (word) c.add(word);
  c.setScale(s);
  const paint = (t: number) => {
    const p = art.pose(t);
    g.clear();
    inner
      .setPosition(p.dx ?? 0, p.dy ?? 0)
      .setRotation(p.tilt ?? 0)
      .setScale(1 / (p.sq ?? 1), p.sq ?? 1);
    body(g, p);
    eyes(g, p);
    mouth(g, p);
    p.extra?.(g);
    word?.setAngle(-4 + wave(t) * 3).setScale(1 + Math.abs(wave(t, 2)) * 0.04);
  };
  if (opts.t !== undefined) paint(opts.t);
  else {
    const t0 = scene.time.now;
    const fn = () => {
      if (c.active) paint(((scene.time.now - t0) % art.ms) / art.ms);
    };
    scene.events.on('update', fn);
    c.once('destroy', () => scene.events.off('update', fn));
    paint(0);
  }
  return c;
}

/** Emote kutusu (ölçek s, söz dahil): 100s × 132s, gövde merkezinin 14s üstünde ortalanır (K22 tur 3). */
export function emoteBox(x: number, y: number, s: number): Phaser.Geom.Rectangle {
  return new Phaser.Geom.Rectangle(x - 50 * s, y - 80 * s, 100 * s, 132 * s);
}
