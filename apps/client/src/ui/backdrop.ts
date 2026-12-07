import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../layout';
import { motionReduced } from './tokens';

/**
 * Arka plan karartması (İstişare §48, docs/GORSEL.md "Arka plan karartması"):
 * karartma ve benzeri arka plan efektleri hiçbir ekranda kayarak ya da ölçeklenerek gelmez;
 * her zaman tam ekran yerinde durur, yalnız saydamlığı değişir. Panel kendi hareketini korur
 * (alttan çıkma, hafif büyüme); karartma panelle aynı kapsayıcıdaysa panel bir iç kapsayıcıya alınır.
 * Süreler: giriş BACKDROP_IN_MS, çıkış BACKDROP_OUT_MS; "Animasyon: az"da anında.
 * Dokunuş davranışı (dışına dokununca kapanma vb.) çağıranda kalır.
 */
export const BACKDROP_IN_MS = 200;
export const BACKDROP_OUT_MS = 150;

/** Tam ekran karartma dikdörtgeni mi? */
export function isBackdrop(o: Phaser.GameObjects.GameObject, w = GAME_W, h = GAME_H): boolean {
  return o instanceof Phaser.GameObjects.Rectangle && o.width >= w && o.height >= h;
}

/**
 * Kapsayıcıdaki karartma dışındaki her şeyi (ox, oy) noktasındaki bir iç kapsayıcıya taşır; konumlar
 * ekranda aynı kalır. Karartma dış kapsayıcıda, yerinde kalır; hareket yalnız iç kapsayıcıya uygulanır.
 */
export function splitBackdrop(scene: Phaser.Scene, c: Phaser.GameObjects.Container, ox = 0, oy = 0, w = GAME_W, h = GAME_H): Phaser.GameObjects.Container {
  const rest = c.list.filter((o) => !isBackdrop(o, w, h));
  const inner = scene.add.container(ox, oy);
  for (const o of rest) {
    c.remove(o);
    const p = o as unknown as { x: number; y: number };
    p.x -= ox;
    p.y -= oy;
    inner.add(o);
  }
  c.add(inner);
  return inner;
}

/** Kapsayıcının ve içindeki her şeyin dokunuşunu kapatır (kapanırken ikinci dokunuş işlenmesin). */
export function disableAll(c: Phaser.GameObjects.Container) {
  c.each((o: Phaser.GameObjects.GameObject) => {
    if (o.input) o.disableInteractive();
    if (o instanceof Phaser.GameObjects.Container) disableAll(o);
  });
}

/**
 * Alttan açılan panel: karartma yerinde solarak belirir, panel `dy` aşağıdan kayarak yerine gelir.
 * Kapsayıcı (0,0)'da ve tam ekran olmalı.
 */
export function sheetIn(scene: Phaser.Scene, c: Phaser.GameObjects.Container, dy = 260, ms = 220): void {
  const inner = splitBackdrop(scene, c);
  c.setData('sheetInner', inner);
  if (motionReduced()) {
    c.setAlpha(1);
    return;
  }
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: BACKDROP_IN_MS, ease: 'Quad.easeOut' });
  inner.y = dy;
  scene.tweens.add({ targets: inner, y: 0, duration: ms, ease: 'Quad.easeOut' });
}

/** Alttan açılan panelin kapanışı: karartma yerinde söner, panel aşağı kayar; sonra kapsayıcı yok edilir. */
export function sheetOut(scene: Phaser.Scene, c: Phaser.GameObjects.Container, dy = 260, onDone?: () => void): void {
  if (!c.active) return;
  disableAll(c);
  scene.tweens.killTweensOf(c);
  const done = () => {
    c.destroy();
    onDone?.();
  };
  if (motionReduced()) return done();
  const inner = c.getData('sheetInner') as Phaser.GameObjects.Container | undefined;
  if (inner?.active) {
    scene.tweens.killTweensOf(inner);
    scene.tweens.add({ targets: inner, y: dy, duration: BACKDROP_OUT_MS, ease: 'Quad.easeIn' });
  }
  scene.tweens.add({ targets: c, alpha: 0, duration: BACKDROP_OUT_MS, ease: 'Quad.easeIn', onComplete: done });
}

/** Tek başına duran karartmayı yerinde belirt (ayrı katmandaki karartmalar için). */
export function backdropIn(scene: Phaser.Scene, dim: Phaser.GameObjects.GameObject & { alpha: number; setAlpha(a: number): unknown }, to = 1): void {
  if (motionReduced()) {
    dim.setAlpha(to);
    return;
  }
  dim.setAlpha(0);
  scene.tweens.add({ targets: dim, alpha: to, duration: BACKDROP_IN_MS, ease: 'Quad.easeOut' });
}

/** Tek başına duran karartmayı yerinde söndür. */
export function backdropOut(scene: Phaser.Scene, dim: Phaser.GameObjects.GameObject & { alpha: number; setAlpha(a: number): unknown }, onDone?: () => void): void {
  if (motionReduced()) {
    dim.setAlpha(0);
    onDone?.();
    return;
  }
  scene.tweens.add({ targets: dim, alpha: 0, duration: BACKDROP_OUT_MS, ease: 'Quad.easeIn', onComplete: () => onDone?.() });
}
