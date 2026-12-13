import Phaser from 'phaser';
import { GAME_H, GAME_W, RENDER_SCALE } from './layout';
import { CINI_CELL, paintMenuBg, paintTableOuter } from './textures';

/**
 * K24 (N34): oyun 16:9 tuvalde; ekran daha uzunsa (iPhone 19,5:9) ya da daha kısaysa (iPad 4:3)
 * tuvalin dışında kalan alan da sahnenin kendi zeminiyle kesintisiz dolar: aynı renk geçişi,
 * aynı çini deseni (menüde aynı yavaş kayma) ve aynı ışık. Tuvalin üstünde bir karartma
 * (pencere, kural tanıtımı, öğretici ışığı) açıksa dış alan da aynı oranda kararır; kenar belli olmaz.
 *
 * Nasıl: tuvalin arkasında tam ekran üç katman (çizim tuvali, desen, karartma). Her karede sahnelerin
 * çizim listesine bakılır; tam ekran zemin görüntüleri (menu-bg, table-bg, cini-tile) ve tam ekran
 * dikdörtgenler (karartmalar) sırasıyla birleştirilir. Yalnız değişince yeniden çizilir; dokunuşa kapalı.
 * Oyun düzeni, dokunma hedefleri ve güvenli alan payları değişmez (#app aynı yerde).
 */

type Base = { kind: 'menu' } | { kind: 'table' } | { kind: 'solid'; color: number };
type Pattern = { tx: number; ty: number; alpha: number } | null;
type State = { base: Base; pattern: Pattern; dimColor: number; dimAlpha: number };

const FALLBACK = 0x0a2a2e; // oyunun backgroundColor'ı

function layer(id: string, z: number): HTMLElement {
  const el = document.createElement(id === 'kut-page-bg' ? 'canvas' : 'div');
  el.id = id;
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: String(z) });
  return el;
}

/** Tam ekranı kaplıyor mu (dünya koordinatında 0,0'dan başlayıp en az GAME_W × GAME_H). */
function fullScreen(o: Phaser.GameObjects.GameObject & { x: number; y: number }, w: number, h: number): boolean {
  if (w < GAME_W - 1 || h < GAME_H - 1) return false;
  const c = (o as unknown as { parentContainer?: Phaser.GameObjects.Container }).parentContainer;
  let x = o.x;
  let y = o.y;
  if (c) {
    const m = c.getBoundsTransformMatrix();
    if (Math.abs(m.a - 1) > 0.01 || Math.abs(m.d - 1) > 0.01) return false;
    x += m.tx;
    y += m.ty;
  }
  const oo = o as unknown as { originX?: number; originY?: number };
  x -= (oo.originX ?? 0) * w;
  y -= (oo.originY ?? 0) * h;
  return x <= 1 && y <= 1 && x + w >= GAME_W - 1 && y + h >= GAME_H - 1;
}

/** Görünen sahnelerin çizim sırasıyla tam ekran katmanlarını tek duruma indirger. */
function readState(game: Phaser.Game): State {
  let base: Base = { kind: 'solid', color: FALLBACK };
  let pattern: Pattern = null;
  // karartmalar: dış = zemin·T + K (her katman: c·a + önceki·(1−a))
  let T = 1;
  let K = [0, 0, 0];
  const reset = (b: Base) => {
    base = b;
    pattern = null;
    T = 1;
    K = [0, 0, 0];
  };
  const over = (color: number, a: number) => {
    if (a <= 0.003) return;
    const c = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
    K = K.map((k, i) => k * (1 - a) + c[i] * a);
    T *= 1 - a;
  };
  const walk = (list: Phaser.GameObjects.GameObject[], alpha: number, depth: number) => {
    for (const o of list) {
      const v = o as Phaser.GameObjects.GameObject & { visible?: boolean; alpha?: number; x: number; y: number };
      if (v.visible === false || !o.active) continue;
      const a = alpha * (v.alpha ?? 1);
      if (a <= 0.003) continue;
      const tagged = o.getData?.('pageDim');
      if (typeof tagged === 'number') {
        over(0, tagged * a);
        continue;
      }
      if (o instanceof Phaser.GameObjects.Rectangle) {
        if (!fullScreen(v, o.width * o.scaleX, o.height * o.scaleY)) continue;
        const fa = o.isFilled ? o.fillAlpha * a : 0;
        if (fa >= 0.995) reset({ kind: 'solid', color: o.fillColor });
        else over(o.fillColor, fa);
      } else if (o instanceof Phaser.GameObjects.TileSprite) {
        // TileSprite kendi iç dokusunu kurar; asıl doku displayTexture'da
        const tk = (o as unknown as { displayTexture?: Phaser.Textures.Texture }).displayTexture?.key ?? o.texture.key;
        if (tk === 'cini-tile' && fullScreen(v, o.displayWidth, o.displayHeight) && T > 0.999) pattern = { tx: o.tilePositionX, ty: o.tilePositionY, alpha: a };
      } else if (o instanceof Phaser.GameObjects.Image) {
        const key = o.texture.key;
        if ((key === 'menu-bg' || key === 'table-bg') && !o.isCropped && fullScreen(v, o.displayWidth, o.displayHeight) && a >= 0.995)
          reset({ kind: key === 'menu-bg' ? 'menu' : 'table' });
      } else if (o instanceof Phaser.GameObjects.Container && depth < 4) {
        walk(o.list, a, depth + 1);
      }
    }
  };
  for (const s of game.scene.getScenes(true)) {
    if (!s.sys.settings.visible) continue;
    walk(s.sys.displayList.getChildren(), 1, 0);
  }
  const A = 1 - T;
  const dimColor = A > 0 ? ((Math.round(K[0] / A) << 16) | (Math.round(K[1] / A) << 8) | Math.round(K[2] / A)) >>> 0 : 0;
  return { base, pattern, dimColor, dimAlpha: Math.round(A * 1000) / 1000 };
}

export function installPageBackdrop(game: Phaser.Game) {
  const host = document.getElementById('app');
  if (!host) return;
  const cv = layer('kut-page-bg', 0) as HTMLCanvasElement;
  const pat = layer('kut-page-pattern', 0);
  const dim = layer('kut-page-dim', 0);
  document.body.insertBefore(cv, host);
  document.body.insertBefore(pat, host);
  document.body.insertBefore(dim, host);
  // #app bu katmanların üstünde kalsın (kendi z-index'i yok; aynı düzeyde sonra gelen üstte çizilir)
  host.style.zIndex = '1';
  pat.style.backgroundRepeat = 'repeat';
  pat.style.display = 'none';
  dim.style.opacity = '0';

  let baseKey = '';
  let patKey = '';
  let dimKey = '';
  let rectKey = '';
  let tileUrl = '';

  const rect = () => game.canvas.getBoundingClientRect();

  const paintBase = (b: Base, r: DOMRect) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = Math.round(window.innerWidth * dpr);
    const H = Math.round(window.innerHeight * dpr);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const ctx = cv.getContext('2d');
    if (!ctx || r.width <= 0) return;
    const k = r.width / GAME_W; // CSS px / oyun birimi
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * r.left, dpr * r.top);
    // ekranın tamamı oyun koordinatında (tuvalin dışına taşar)
    const x0 = -r.left / k;
    const y0 = -r.top / k;
    const w = window.innerWidth / k;
    const h = window.innerHeight / k;
    if (b.kind === 'menu') paintMenuBg(ctx, x0, y0, w, h);
    else if (b.kind === 'table') paintTableOuter(ctx, x0, y0, w, h);
    else {
      ctx.fillStyle = `#${b.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(x0, y0, w, h);
    }
  };

  const update = (force = false) => {
    const st = readState(game);
    const r = rect();
    const rk = `${r.left.toFixed(1)},${r.top.toFixed(1)},${r.width.toFixed(1)},${window.innerWidth}x${window.innerHeight}`;
    const moved = rk !== rectKey;
    rectKey = rk;
    const bk = st.base.kind === 'solid' ? `s${st.base.color}` : st.base.kind;
    if (force || moved || bk !== baseKey) {
      baseKey = bk;
      paintBase(st.base, r);
    }
    const k = r.width / GAME_W;
    const p = st.pattern;
    const pk = p ? `${(p.tx / RENDER_SCALE).toFixed(1)},${(p.ty / RENDER_SCALE).toFixed(1)},${p.alpha.toFixed(2)}|${rk}` : '';
    if (pk !== patKey) {
      patKey = pk;
      if (p) {
        if (!tileUrl) {
          const src = game.textures.exists('cini-tile') ? (game.textures.get('cini-tile').getSourceImage() as HTMLCanvasElement) : null;
          tileUrl = src && 'toDataURL' in src ? `url(${src.toDataURL()})` : '';
          pat.style.backgroundImage = tileUrl;
        }
        // döşeme sprite'ı dünya (0,0)'da; tilePosition doku pikselinde (RENDER_SCALE kat)
        pat.style.backgroundSize = `${CINI_CELL * k}px ${CINI_CELL * 1.5 * k}px`;
        pat.style.backgroundPosition = `${r.left - (p.tx / RENDER_SCALE) * k}px ${r.top - (p.ty / RENDER_SCALE) * k}px`;
        pat.style.opacity = String(p.alpha);
        pat.style.display = tileUrl ? 'block' : 'none';
      } else pat.style.display = 'none';
    }
    const dk = `${st.dimColor}|${st.dimAlpha}`;
    if (dk !== dimKey) {
      dimKey = dk;
      dim.style.background = `#${st.dimColor.toString(16).padStart(6, '0')}`;
      dim.style.opacity = String(st.dimAlpha);
    }
  };

  game.events.on(Phaser.Core.Events.POST_RENDER, () => update());
  window.addEventListener('resize', () => update(true));
  window.visualViewport?.addEventListener('resize', () => update(true));
  // ölçüm araçları için (yalnız okuma; __game ile aynı koşul)
  if (import.meta.env.DEV || import.meta.env.VITE_E2E) (window as unknown as { __kutPage?: () => State }).__kutPage = () => readState(game);
}
