import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { KP, profile } from '../profile';
import { fmt } from './rewards';
import { fitText, txt } from './text';
import { EASE, decorative } from './tokens';

/**
 * K38: kazanılan KP jeton olarak KP balonuna süzülür; her varışta balon zıplar ve sayı eskiden yeniye artar.
 * - Balonu olan sahne (menü, profil) `registerKp` ile bildirir; balonu olmayan ya da balonu tam ekran bir
 *   pencerenin altında kalan yerde küçük geçici balon belirir.
 * - Art arda kazançlar aynı uçuşa katılır; son jeton inince sayı profildeki gerçek KP olur.
 * - Geçici balonda bakiye ile kazanç yan yana sığmaz: sayı durunca bakiyenin yerinde kazanç ("+1.500 KP") görünür.
 * - "Animasyon" azaltılmışsa jeton yok: sayı doğrudan yazılır.
 */

export interface KpTarget {
  coin: Phaser.GameObjects.Image;
  text: Phaser.GameObjects.Text;
  /** Ekrandaki sayı. */
  shown(): number;
  /** Sayıyı anında yazar (sayma animasyonu yok). */
  write(v: number): void;
  /** Uçuş sürüyor: balonun kendi sayacı araya girmez, sayıyı jetonlar artırır. */
  held: boolean;
  /** Profile yazılmış ama jetonları henüz uçmamış KP (holdKp): sayıya katılmaz. */
  reserve: number;
}

interface Flight {
  target: KpTarget;
  /** Havadaki jeton sayısı. */
  left: number;
  /** Bu uçuşta gelen toplam KP (küçük "+N" yazısı). */
  sum: number;
  label: Phaser.GameObjects.Text;
  temp: Phaser.GameObjects.Container | null;
}

const targets = new Map<Phaser.Scene, KpTarget>();
const flights = new Map<Phaser.Scene, Flight>();
/** Uçuşu bitmiş, sönmeyi bekleyen geçici balon: yeni kazanç gelirse hemen kalkar (üst üste binmesin). */
const sonen = new Map<Phaser.Scene, Phaser.GameObjects.Container>();

const COIN_MS = 470;
const COIN_GAP = 45;
const DEPTH = 9500;
/** Masadaki geçici balon: kural kutusunun sağı ile üstteki oyuncunun solu arası (iki yanda en az 4 px). */
const PILL_X = 351;
const PILL_W = 138;
/** Geçici balonda jetonun sağından iç kenara kadar yazı yeri: bakiye ve kazanç sırayla aynı yeri kullanır. */
const PILL_TEXT = PILL_W - 36 - 14;
/** Sayı durduktan sonra bakiyenin, ardından kazancın görünme süresi. */
const BAKIYE_MS = 600;
const KAZANC_MS = 1100;

/** KP balonu olmayan sahnede (masa) kısa XP yazısının yeri: geçici balonun altı; balonu olanda null. */
export function xpSpot(scene: Phaser.Scene): { x: number; y: number } | null {
  return targets.has(scene) ? null : { x: PILL_X + PILL_W / 2, y: 62 };
}

export function registerKp(scene: Phaser.Scene, t: KpTarget) {
  targets.set(scene, t);
  scene.events.once('shutdown', () => {
    if (targets.get(scene) === t) targets.delete(scene);
  });
}

/** KP çoktan yazıldı ama jetonlar birazdan uçacak (çay parası, hediye kodu): balon o ana dek eski sayıda bekler. */
export function holdKp(scene: Phaser.Scene, kp: number) {
  const t = targets.get(scene);
  if (!t) return;
  t.held = true;
  t.reserve += kp;
  t.write(real(t));
}

/** Bekletilen KP'nin jetonları şimdi uçuyor (hemen ardından showGain çağrılır). */
export function releaseKp(scene: Phaser.Scene, kp: number) {
  const t = targets.get(scene);
  if (t) t.reserve = Math.max(0, t.reserve - kp);
}

/** Balonun varması gereken sayı. */
const real = (t: KpTarget): number => Math.max(0, profile().kp - t.reserve);

/** Kazanca göre jeton: 25'ten az 3, 100 → 6, 400 ve üstü 8. */
export function coinCount(kp: number): number {
  return Phaser.Math.Clamp(4 + Math.floor(Math.log2(Math.max(1, kp) / 25)), 3, 8);
}

/** Kalan jetonlardan biri indi (harcarken: ayrıldı): ekrandaki sayı gerçeğe bir adım yaklaşır, sonuncuda eşitlenir. */
export function nextShown(shown: number, real: number, left: number): number {
  return left <= 1 ? real : Math.round(shown + (real - shown) / left);
}

/** Balon, tam ekran (saydam olmayan) bir pencerenin altında mı (ör. Küt Pass ekranı). */
function covered(scene: Phaser.Scene): boolean {
  return scene.children.list.some((o) => {
    const r = o instanceof Phaser.GameObjects.Container && o.active && o.visible && o.depth >= 1000 ? o.list[0] : null;
    return r instanceof Phaser.GameObjects.Rectangle && r.width >= GAME_W && r.height >= GAME_H && r.fillAlpha >= 0.95;
  });
}

/**
 * Geçici küçük balon. Masada üst kenarda, kural kutusu ile üstteki oyuncu arasındaki boşlukta durur
 * (taş, düğme ve el sonu tablosuna değmez); tam ekran pencerede üst şeridin altında, ortada.
 */
function tempPill(scene: Phaser.Scene, from: number, center: boolean): { target: KpTarget; c: Phaser.GameObjects.Container } {
  const w = PILL_W;
  const h = 34;
  const x = center ? GAME_W / 2 - w / 2 : PILL_X;
  const y = center ? 86 : 22;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 0.95).fillRoundedRect(x, y - h / 2, w, h, h / 2);
  g.lineStyle(2, UI.gold, 0.7).strokeRoundedRect(x, y - h / 2, w, h, h / 2);
  const coin = scene.add.image(x + 18, y, 'coin').setScale(0.42);
  const text = txt(scene, x + 36, y, '', 18, '#ffffff', 900).setOrigin(0, 0.5);
  const c = scene.add.container(0, 0, [g, coin, text]).setDepth(DEPTH - 50).setData('notice', true);
  let shown = from;
  const write = (v: number) => {
    shown = v;
    fitText(text, fmt(v), PILL_TEXT, 18, 13, false);
  };
  return { c, target: { coin, text, shown: () => shown, write, held: true, reserve: 0 } };
}

function pulse(scene: Phaser.Scene, t: KpTarget) {
  for (const o of [t.coin, t.text]) {
    if (!o.active) continue;
    const base = (o.getData('kpBase') as number | undefined) ?? o.scale;
    o.setData('kpBase', base);
    scene.tweens.killTweensOf(o);
    o.setScale(base);
    scene.tweens.add({ targets: o, scale: base * (o === t.coin ? 1.28 : 1.1), duration: 70, yoyo: true, ease: EASE.out });
  }
}

function finish(scene: Phaser.Scene, f: Flight) {
  if (flights.get(scene) === f) flights.delete(scene);
  f.target.held = f.target.reserve > 0;
  if (f.target.text.active) f.target.write(real(f.target));
  if (f.temp) return kazancGoster(scene, f, f.temp);
  const gone = [f.label];
  const end = () => f.label.destroy();
  if (decorative()) scene.tweens.add({ targets: gone, alpha: 0, delay: 800, duration: 260, onComplete: end });
  else scene.time.delayedCall(1200, end);
}

/** Geçici balon: bakiye durur, yerini kazanca bırakır, balon söner. */
function kazancGoster(scene: Phaser.Scene, f: Flight, c: Phaser.GameObjects.Container) {
  sonen.set(scene, c);
  const ms = decorative() ? 160 : 0;
  scene.tweens.add({ targets: f.target.text, alpha: 0, delay: BAKIYE_MS, duration: ms });
  scene.tweens.add({ targets: f.label, alpha: 1, delay: BAKIYE_MS + ms, duration: ms });
  scene.tweens.add({
    targets: c,
    alpha: 0,
    delay: BAKIYE_MS + 2 * ms + KAZANC_MS,
    duration: decorative() ? 260 : 0,
    onComplete: () => {
      if (sonen.get(scene) === c) sonen.delete(scene);
      c.destroy();
    },
  });
}

/** (x, y): kazancın çıktığı nokta. KP çağırandan ÖNCE profile yazılmış olmalı (grant). `labelDy`: "+N KP" yazısı balonun ne kadar altında. */
export function flyKp(scene: Phaser.Scene, kp: number, x: number, y: number, labelDy = 36) {
  if (kp <= 0) return;
  let f = flights.get(scene);
  if (!f) {
    const own = targets.get(scene);
    const over = !!own && covered(scene);
    let target = own;
    let temp: Phaser.GameObjects.Container | null = null;
    const eski = sonen.get(scene);
    if (eski?.active) {
      scene.tweens.killTweensOf([eski, ...eski.list]);
      eski.destroy();
    }
    sonen.delete(scene);
    if (!own?.coin.active || over) ({ target, c: temp } = tempPill(scene, Math.max(0, profile().kp - kp), over));
    const { coin, text } = target!;
    const label = temp ? txt(scene, text.x, text.y, '', 18, UI.goldHex, 900).setOrigin(0, 0.5).setAlpha(0) : txt(scene, coin.x + 30, coin.y + labelDy, '', 18, UI.goldHex, 900).setOrigin(0, 0.5).setStroke('#06191b', 5).setDepth(DEPTH);
    temp?.add(label);
    f = { target: target!, left: 0, sum: 0, label, temp };
    flights.set(scene, f);
    const started = f;
    scene.events.once('shutdown', () => {
      if (flights.get(scene) === started) flights.delete(scene);
    });
  }
  const cur = f;
  const { target } = cur;
  target.held = true;
  cur.sum += kp;
  if (cur.temp) fitText(cur.label, `+${fmt(cur.sum)} ${KP}`, PILL_TEXT, 18, 13, false);
  else cur.label.setText(`+${fmt(cur.sum)} ${KP}`);
  target.write(target.shown());
  if (!decorative()) return finish(scene, cur);

  const n = coinCount(kp);
  cur.left += n;
  const bx = target.coin.x;
  const by = target.coin.y;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6;
    const sx = x + Math.cos(a) * 30;
    const sy = y + Math.sin(a) * 22;
    // kavis: yolun ortası yana açılır, jetonlar yelpaze gibi ayrılır
    const cx = (sx + bx) / 2 + ((by - sy) / 4) * (i % 2 ? 1 : -0.5);
    const cy = Math.min(sy, by) + Math.abs(sy - by) * 0.25 + (i % 3) * 22;
    const path = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(sx, sy), new Phaser.Math.Vector2(cx, cy), new Phaser.Math.Vector2(bx, by));
    const img = scene.add.image(sx, sy, 'coin').setScale(0).setDepth(DEPTH + 1);
    const st = { t: 0 };
    const p = new Phaser.Math.Vector2();
    scene.tweens.add({ targets: img, scale: 0.5, duration: 110, delay: i * COIN_GAP, ease: EASE.out });
    scene.tweens.add({
      targets: st,
      t: 1,
      delay: i * COIN_GAP,
      duration: COIN_MS,
      ease: 'Cubic.easeIn',
      onUpdate: () => {
        path.getPoint(st.t, p);
        img.setPosition(p.x, p.y);
      },
      onComplete: () => {
        img.destroy();
        if (target.text.active) {
          target.write(nextShown(target.shown(), real(target), cur.left));
          pulse(scene, target);
        }
        if (--cur.left === 0) finish(scene, cur);
      },
    });
  }
}

// ------------------------------------------------------------ harcama: balondan alınan parçaya

/** Harcanan KP'nin jetonları. Alımdan ÖNCE alınır: balon eski sayıda bekler, sayıyı ayrılan jetonlar düşürür. */
export interface KpHarcama {
  /** Jetonlar balondan (x, y) noktasına süzülür. */
  ucur(x: number, y: number): void;
  /** Alım olmadı ya da an geçildi: havadaki jetonlar silinir, balon gerçek KP'yi yazar. */
  birak(): void;
}

const SPEND_COINS = 5;
const SPEND_MS = 270;

export function harcamaTut(scene: Phaser.Scene): KpHarcama {
  const t = targets.get(scene);
  // balon yok ya da kazanç jetonları havada: sayıya karışılmaz
  if (!t?.coin.active || t.held || flights.has(scene)) return { ucur: () => undefined, birak: () => undefined };
  t.held = true;
  const coins = new Set<Phaser.GameObjects.Image>();
  let done = false;
  const birak = () => {
    if (done) return;
    done = true;
    for (const img of coins) {
      scene.tweens.killTweensOf(img);
      img.destroy();
    }
    coins.clear();
    if (flights.has(scene)) return; // bu arada kazanç geldi: sayıyı o bitirir
    t.held = t.reserve > 0;
    if (t.text.active) t.write(real(t));
  };
  const ucur = (x: number, y: number) => {
    if (done) return;
    if (!decorative()) return birak();
    for (let i = 0; i < SPEND_COINS; i++) {
      const img = scene.add.image(t.coin.x, t.coin.y, 'coin').setScale(0.5).setAlpha(0).setDepth(DEPTH + 1);
      coins.add(img);
      const dx = (i - (SPEND_COINS - 1) / 2) * 26;
      scene.tweens.add({
        targets: img,
        x: { value: x + dx, ease: 'Sine.easeIn' },
        y: { value: y, ease: 'Quad.easeOut' },
        delay: i * COIN_GAP,
        duration: SPEND_MS,
        onStart: () => {
          img.setAlpha(1);
          if (t.text.active && !flights.has(scene)) t.write(nextShown(t.shown(), real(t), SPEND_COINS - i));
        },
        onComplete: () => {
          coins.delete(img);
          img.destroy();
          if (!coins.size) birak();
        },
      });
    }
  };
  return { ucur, birak };
}
