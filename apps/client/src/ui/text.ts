import Phaser from 'phaser';
import { FONT, TEXT_RES, UI } from '../layout';
import { haptic, sfx } from '../sfx';
import { DUR, EASE, HAPTIC, dur, motionReduced } from './tokens';
import { BACKDROP_OUT_MS, disableAll } from './backdrop';
import { cilaPanel, cilaVar } from './cila';

export type Weight = 600 | 700 | 800 | 900;

/** Keskin (yüksek çözünürlüklü) yazı. */
export function txt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size: number,
  color: string = UI.cream,
  weight: Weight = 700,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, s, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    fontStyle: String(weight),
    resolution: TEXT_RES,
    ...extra,
  });
}

/**
 * §60: yazıyı `maxW` genişliğe sığdırır. Önce boy `size`'dan `min`'e kadar 1'er px küçülür; yine
 * sığmazsa (ellipsis açıkken) sonu "…" ile kısalır. Yazı her değiştiğinde yeniden çağrılır.
 */
export function fitText(t: Phaser.GameObjects.Text, s: string, maxW: number, size: number, min: number, ellipsis = true): Phaser.GameObjects.Text {
  let fs = size;
  t.setFontSize(fs).setText(s);
  while (t.width > maxW && fs > min) t.setFontSize(--fs);
  if (ellipsis) for (let n = s.length - 1; n > 0 && t.width > maxW; n--) t.setText(s.slice(0, n).trimEnd() + '…');
  return t;
}

/**
 * K8 N11: oyuncu adı her yerde aynı kuralla sığar (ad 32 karaktere çıkabilir): önce küçülür (en az 13 px),
 * yine sığmazsa "…" ile kesilir. Tam ad profil kartında görünür.
 */
export function fitName(t: Phaser.GameObjects.Text, name: string, maxW: number, size = 18, min = 13): Phaser.GameObjects.Text {
  return fitText(t, name, maxW, size, Math.min(min, size));
}

/** Panelin üst kenarına oturan safran başlık şeridi (kenarları çini yıldızlı). */
export function header(scene: Phaser.Scene, cx: number, top: number, title: string, color = UI.gold): Phaser.GameObjects.Container {
  const c = scene.add.container(cx, top);
  const label = txt(scene, 0, 0, title, 22, '#ffffff', 900).setOrigin(0.5).setStroke('#7a4a00', 6);
  const w = Math.max(200, label.width + 80);
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1);
  g.fillRoundedRect(-w / 2 - 2, -24, w + 4, 48, 22);
  g.fillStyle(0xbd6d06, 1);
  g.fillRoundedRect(-w / 2, -22, w, 44, 20);
  g.fillStyle(color, 1);
  g.fillRoundedRect(-w / 2, -22, w, 38, 20);
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(-w / 2 + 10, -18, w - 20, 12, 6);
  g.fillStyle(0xffffff, 0.8);
  star8(g, -w / 2 + 22, -3, 7);
  star8(g, w / 2 - 22, -3, 7);
  // K26: başlığın büyük harf bandı sarı yüzün ortasında (yüz −22…16 → −3); Türkçe işaretler sayılmaz
  capCenterY(label, -3);
  c.add([g, label]);
  return c;
}

/** Pencereyi ortadan hafif büyüyerek açar (container 0,0'da, tam ekran). */
/**
 * Pencere açılışı: arka karartma yalnızca solarak gelir (ölçeklenmez — dışarıdan "nefes alma"
 * gibi görünüyordu); panel ve içeriği hafifçe büyüyerek açılır.
 */
export function popIn(scene: Phaser.Scene, c: Phaser.GameObjects.Container, w = 1280, h = 720) {
  const isDim = (o: Phaser.GameObjects.GameObject) => o instanceof Phaser.GameObjects.Rectangle && o.width >= w && o.height >= h;
  const rest = c.list.filter((o) => !isDim(o));
  const inner = scene.add.container(w / 2, h / 2);
  for (const o of rest) {
    c.remove(o);
    const p = o as unknown as { x: number; y: number };
    p.x -= w / 2;
    p.y -= h / 2;
    inner.add(o);
  }
  c.add(inner);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: dur(DUR.base), ease: EASE.out });
  inner.setScale(0.95);
  scene.tweens.add({ targets: inner, scale: 1, duration: dur(DUR.slow), ease: EASE.spring });
}

/**
 * popIn penceresinin kapanışı (§48): dokunuş hemen kapanır (ikinci dokunuş işlenmez), pencere karartmasıyla
 * birlikte yerinde BACKDROP_OUT_MS'de söner, sonra yok edilir. "Animasyon: az"da anında. Çağıranın
 * durum güncellemesi (overlay = null vb.) beklemeden yapılır; onDone yok edildikten sonra çağrılır.
 */
export function popOut(scene: Phaser.Scene, c: Phaser.GameObjects.Container | null | undefined, onDone?: () => void) {
  if (!c?.active || c.getData('closing')) return;
  c.setData('closing', true);
  disableAll(c);
  if (motionReduced()) {
    c.destroy();
    onDone?.();
    return;
  }
  scene.tweens.killTweensOf(c);
  scene.tweens.add({
    targets: c,
    alpha: 0,
    duration: BACKDROP_OUT_MS,
    onComplete: () => {
      c.destroy();
      onDone?.();
    },
  });
}

/** 8 köşeli çini yıldızı (Graphics). */
export function star8(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, inner = 0.62) {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr));
  }
  g.fillPoints(pts, true);
}

/** Eski koyu dolgu renklerini temanın panel tonuna çeker (çağıran kodlar değişmeden). */
const FILL_MAP: Record<number, number> = {
  0x24170c: UI.panel,
  0x3a2414: UI.panelHi,
  0x0c2c21: 0x0f3337,
  0x10372a: 0x123c41,
};

/**
 * "Çini" panel: gece turkuazı zemin, yumuşak köşe, kalın koyu dış hat + renkli kenar,
 * üstte ışık bandı. Büyük panellerin üst köşelerinde küçük çini yıldızları.
 */
export function panel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 14, fill = UI.panel, alpha = 0.92, stroke = UI.stroke, strokeAlpha = 0.9) {
  const rr = Math.min(Math.max(r, 12), 20, h / 2);
  const f = FILL_MAP[fill] ?? fill;
  // N41: ekran denetimi pencere/kart kenarını buradan okur (metin ↔ kap kenarı boşluğu); çizime etkisi yok
  const kap = g as Phaser.GameObjects.Graphics & { __kap?: { x: number; y: number; w: number; h: number }[] };
  if (!kap.__kap) {
    kap.__kap = [];
    const clear = g.clear.bind(g); // yeniden çizilen pencerede eski kenar kalmasın
    g.clear = () => ((kap.__kap = []), clear());
  }
  kap.__kap.push({ x, y, w, h });
  // gölge
  g.fillStyle(0x000000, 0.32);
  g.fillRoundedRect(x, y + 5, w, h, rr);
  // zemin
  g.fillStyle(f, alpha);
  g.fillRoundedRect(x, y, w, h, rr);
  // koyu dış hat + renkli kenar (çizgi: saydam zeminde alttan renk sızmasın)
  g.lineStyle(4, 0x06191b, Math.min(1, alpha + 0.1));
  g.strokeRoundedRect(x - 1, y - 1, w + 2, h + 2, rr + 1);
  g.lineStyle(2.5, stroke, strokeAlpha);
  g.strokeRoundedRect(x + 1.25, y + 1.25, w - 2.5, h - 2.5, Math.max(2, rr - 1.25));
  // üstte ışık bandı
  g.fillStyle(0xffffff, 0.06);
  g.fillRoundedRect(x + 5, y + 5, w - 10, Math.max(4, Math.min(h * 0.38, 60)), { tl: Math.max(1, rr - 5), tr: Math.max(1, rr - 5), bl: 4, br: 4 });
  if (w > 160 && h > 110) {
    g.fillStyle(stroke, 0.55 * strokeAlpha);
    star8(g, x + 16, y + 16, 5.5);
    star8(g, x + w - 16, y + 16, 5.5);
  }
  if (cilaVar(g.scene)) cilaPanel(g, x, y, w, h, rr);
}

/**
 * Dokunma: basış ve parmak kalkışı aynı nesnede olmalı. Başka bir pencereyi kapatan dokunuşun
 * parmak kalkışı altta kalan nesneyi tetiklemesin (Button da aynı kuralla çalışır).
 */
export function onTap(obj: Phaser.GameObjects.GameObject, fn: () => void) {
  let down = false;
  obj.on('pointerdown', () => (down = true));
  obj.on('pointerout', () => (down = false));
  obj.on('pointerup', () => {
    if (down) fn();
    down = false;
  });
}

/**
 * Basılabilir alan (§26 G1): onTap ile aynı güvenli kural (basış da kalkış da burada) + basış hissi:
 * parmak değince alan hafifçe koyulaşır, kısa tık ve titreşim. Buton olmayan kartlar, satırlar ve
 * oyuncu kartları için. radius: koyulaşmanın köşe yuvarlaklığı.
 */
export function pressable(zone: Phaser.GameObjects.Zone, fn: () => void, radius = 14) {
  const scene = zone.scene;
  let shade: Phaser.GameObjects.Graphics | null = null;
  const clear = () => {
    shade?.destroy();
    shade = null;
  };
  onTap(zone, fn);
  zone.on('pointerdown', () => {
    clear();
    shade = scene.add.graphics();
    shade.fillStyle(0x000000, 0.16);
    shade.fillRoundedRect(zone.x - zone.width * zone.originX, zone.y - zone.height * zone.originY, zone.width, zone.height, radius);
    const parent = zone.parentContainer;
    if (parent) parent.addAt(shade, parent.getIndex(zone));
    else shade.setDepth(zone.depth);
    sfx.select();
    haptic(HAPTIC.light);
  });
  zone.on('pointerup', clear);
  zone.on('pointerout', clear);
  zone.once('destroy', clear);
}

type MetricText = Phaser.GameObjects.Text & { style: Phaser.GameObjects.TextStyle & { _font: string; metrics: { ascent: number; descent: number } } };
let inkCtx: CanvasRenderingContext2D | null = null;

/** Yazının taban çizgisinin sahnedeki (kabın içindeki) y'si (Phaser konturlu yazıyı kontur/2 aşağı çizer). */
export function baselineY(t: Phaser.GameObjects.Text): number {
  const m = t as MetricText;
  return t.y - t.displayOriginY + (t.padding.top ?? 0) + m.style.strokeThickness / 2 + m.style.metrics.ascent;
}

/** Yan yana yazılar ortak taban çizgisine oturur: `t`'nin taban çizgisi `y` olur. */
export function setBaseline(t: Phaser.GameObjects.Text, y: number): Phaser.GameObjects.Text {
  return t.setY(t.y + y - baselineY(t));
}

/**
 * K26: yazının büyük harf bandı (taban çizgisi ile 'H' üstü arası) `cy`'ye ortalanır; iniş (g, y, ç) ve
 * Türkçe işaretler sayılmaz. Düğme yazısı (ui/Button.ts) ile aynı ölçü. Harfsiz yazı mürekkeple ortalanır.
 */
export function capCenterY(t: Phaser.GameObjects.Text, cy: number): Phaser.GameObjects.Text {
  if (!/[\p{L}\d]/u.test(t.text)) return inkCenterY(t, cy);
  inkCtx ??= document.createElement('canvas').getContext('2d');
  if (!inkCtx) return t;
  inkCtx.font = (t as MetricText).style._font;
  const cap = inkCtx.measureText('H').actualBoundingBoxAscent;
  return t.setY(t.y + cy - (baselineY(t) - cap / 2));
}

/** Tek başına duran yazı: harflerin gerçek mürekkebi (büyük harf, nokta, çengel dahil) `cy`'ye ortalanır. */
export function inkCenterY(t: Phaser.GameObjects.Text, cy: number): Phaser.GameObjects.Text {
  inkCtx ??= document.createElement('canvas').getContext('2d');
  const m = t as MetricText;
  if (!inkCtx || !t.text) return t;
  inkCtx.font = m.style._font;
  const k = inkCtx.measureText(t.text.replace(/\n/g, ' '));
  const mid = baselineY(t) - (k.actualBoundingBoxAscent - k.actualBoundingBoxDescent) / 2;
  return t.setY(t.y + cy - mid);
}
