import Phaser from 'phaser';
import { Tile } from '@kut/core';
import { TILE_H, TILE_W, tileKey } from '../textures';
import { attachTileGlow, tileGlowKey } from '../ui/glow';
import { decorative } from '../ui/tokens';
import { sonTasAdim, sonTasMs, sonTasYol } from './sonTas';

/**
 * Her görünen taş, kimliğine (id) bağlı tek bir sprite'tır. Oyun durumu değiştiğinde
 * hedef yerler yeniden hesaplanır ve sprite'lar oraya kayar: desteden ıstakaya, ıstakadan
 * atılan taşlara, perlere… Böylece arayüz ile oynanış aynı nesnelerdir.
 */

export type TileKind = 'rack' | 'staged' | 'meld' | 'discard';

export interface Place {
  x: number;
  y: number;
  scale: number;
  depth: number;
  alpha?: number;
  angle?: number;
  /** Koyulaştırma (çarpımsal renk; saydamlık değil). Yoksa taş kendi renginde. */
  tint?: number;
}

export interface Target {
  tile: Tile;
  kind: TileKind;
  place: Place;
  selected?: boolean;
  /** Okeyin yerine geçebilen (işlek) taş: mavi parlama. */
  hint?: boolean;
  /** Öğreticinin işaret ettiği taş: yeşil parlama. */
  focus?: boolean;
  dim?: boolean;
  /** Eli bitiren son taş: ortaya kendi uçuşuyla gider (view/sonTas); yerine varınca çağrılır. */
  varis?: () => void;
}

export interface Origin {
  x: number;
  y: number;
  scale: number;
  /** Kapalı (arka yüz) başlayıp uçarken açılsın. */
  flip?: boolean;
  delay?: number;
}

interface Landing {
  kind: TileKind;
  index: number;
  delay: number;
  /** Yalnız yay; ses ve oturma çağrısı yok (çekilen taş: sesi olay anında çalıyor). */
  silent?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

const FLY_DEPTH = 2000;
/** Parıltı: renk, ekranda yayılma (px), kat sayısı (eski preFX.addGlow renkleri ve uzaklıkları). */
const GLOW: Record<'sel' | 'hint' | 'focus', [number, number, number]> = {
  sel: [0xffd35c, 14, 3],
  focus: [0x6bff8f, 16, 3],
  hint: [0x6fe7ff, 10, 2],
};
/** Yere inen perin taşları arasındaki gecikme (ms; §26 G3). Toplam en çok MELD_STAGGER_MAX. */
const MELD_STAGGER = 40;
const MELD_STAGGER_MAX = 400;

/** Uçuşun sonunda taş yerine oturdu (ses için): tür ve aynı çizimde kaçıncı taş olduğu. */
export type LandFn = (kind: TileKind, index: number) => void;

export class TileLayer {
  readonly sprites = new Map<number, Phaser.GameObjects.Image>();
  private kinds = new Map<number, TileKind>();

  constructor(
    private scene: Phaser.Scene,
    private onTap: (id: number, kind: TileKind) => void,
    private onLand: LandFn = () => {},
  ) {}

  /** Taşın bütün hareketlerini durdurur (yay dahil); sürükleme başlarken de çağrılır. */
  halt(img: Phaser.GameObjects.Image) {
    this.scene.tweens.killTweensOf(img);
    (img.getData('arc') as Phaser.Tweens.Tween | undefined)?.stop();
    img.setData('arc', null);
    (img.getData('sonTas') as (() => void) | undefined)?.();
  }

  get(id: number) {
    return this.sprites.get(id);
  }

  /** Tüm taşları bir noktaya süpürüp siler (el sonu). */
  clearAll(to: Point, dur = 380) {
    let i = 0;
    for (const [id, img] of this.sprites) {
      this.halt(img);
      this.disableGlow(img);
      img.disableInteractive();
      this.scene.tweens.add({
        targets: img,
        x: to.x,
        y: to.y,
        scale: 0.25,
        alpha: 0,
        duration: dur,
        delay: (i++ % 30) * 8,
        ease: 'Cubic.easeIn',
        onComplete: () => img.destroy(),
      });
      this.sprites.delete(id);
      this.kinds.delete(id);
    }
  }

  sync(
    targets: Map<number, Target>,
    origin: (t: Target) => Origin | null,
    depart: (id: number) => Point | null,
    dur = 380,
    /** Taşa özel süre (K28: istekte isteyenin iki taşı hızlı gider). */
    speed: (id: number) => number | undefined = () => undefined,
  ) {
    const tw = this.scene.tweens;

    // Artık görünmeyenler: sahibine uçup kaybolsun
    for (const [id, img] of this.sprites) {
      if (targets.has(id)) continue;
      this.sprites.delete(id);
      this.kinds.delete(id);
      this.halt(img);
      this.disableGlow(img);
      img.disableInteractive();
      const to = depart(id);
      img.setDepth(FLY_DEPTH);
      if (to) {
        // K28: istenen yan taş isteyene giderken görünsün (yavaş kalkıp sönen easeIn yerine hızlı ve okunur)
        const fast = speed(id);
        tw.add({ targets: img, x: to.x, y: to.y, scale: img.scaleY * 0.55, alpha: fast ? { from: 1, to: 0.2 } : 0, duration: fast ?? dur + 60, ease: fast ? 'Cubic.easeInOut' : 'Cubic.easeIn', onComplete: () => img.destroy() });
      } else {
        tw.add({ targets: img, alpha: 0, scale: img.scaleY * 0.8, duration: 160, onComplete: () => img.destroy() });
      }
    }

    // yere inen per taşları soldan sağa sırayla oturur (§26 G3)
    const meldIn = [...targets.values()]
      .filter((t) => t.kind === 'meld' && this.kinds.get(t.tile.id) !== 'meld')
      .sort((a, b) => a.place.y - b.place.y || a.place.x - b.place.x)
      .map((t) => t.tile.id);
    const stagger = Math.min(MELD_STAGGER, meldIn.length > 1 ? MELD_STAGGER_MAX / (meldIn.length - 1) : 0);

    for (const [id, t] of targets) {
      const p = t.place;
      const key = tileKey(t.tile);
      let img = this.sprites.get(id);
      const isNew = !img;
      // tür değişip atılan taşlara / pere giren taş: yay çizer, yere değince oturur ve ses çıkar
      const prev = this.kinds.get(id);
      const landing = (t.kind === 'discard' || t.kind === 'meld') && prev !== t.kind;
      const mi = t.kind === 'meld' ? meldIn.indexOf(id) : -1;
      const land: Landing | null = landing ? { kind: t.kind, index: Math.max(0, mi), delay: mi > 0 && decorative() ? mi * stagger : 0 } : null;
      if (!img) {
        const o = origin(t);
        img = this.scene.add.image(o?.x ?? p.x, o?.y ?? p.y, o?.flip ? 'tile-back' : key);
        img.setScale(o?.scale ?? p.scale).setDepth(p.depth);
        if (!o) img.setAlpha(0);
        img.setData('id', id);
        // Dokunma ancak basış da bu taşta başladıysa sayılır (altından kayıp gelen taş seçilmesin).
        img.on('pointerdown', () => img!.setData('down', true).setData('dragged', false));
        img.on('pointerup', () => {
          const down = img!.getData('down');
          const dragged = img!.getData('dragged');
          img!.setData('down', false).setData('dragged', false);
          if (!down || dragged) return;
          this.onTap(id, this.kinds.get(id) ?? 'meld');
        });
        this.sprites.set(id, img);
        if (t.varis) this.flyLast(img, key, t, o);
        else this.animateTo(img, key, t, speed(id) ?? dur, o, land ?? (o ? { kind: t.kind, index: 0, delay: 0, silent: true } : null));
      } else {
        // §49: sürüklenirken elden çıkan taş (sunucunun önceki atışı onaylaması, süre dolunca otomatik atış)
        // parmakta kalmaz; sürükleme bırakılır ve taş yeni yerine gider. Elde kalan taş sürüklenirken dokunulmaz.
        // parmaktaki yan taş (view/yanSurukle) alınana ya da bırakılana dek yerine çekilmez
        if (img.getData('yanda')) {
          if (t.kind === 'discard') continue;
          img.setData('yanda', false);
        }
        if (img.getData('dragging') && t.kind !== 'rack') img.setData('dragging', false).setData('dragged', false);
        if (t.varis) {
          if (!img.getData('sonTas')) this.flyLast(img, key, t, null);
        } else if (!img.getData('dragging')) {
          const moved =
            Math.abs(img.x - p.x) > 0.5 || Math.abs(img.y - p.y) > 0.5 || Math.abs(img.scaleY - p.scale) > 0.002 || img.texture.key !== key;
          if (moved) this.animateTo(img, key, t, speed(id) ?? dur, null, land);
          else {
            img.setDepth(p.depth).setData('birakildi', false);
            if (land) this.onLand(land.kind, land.index);
          }
          img.setAlpha(t.dim ? 0.55 : p.alpha ?? 1);
        }
      }

      if (p.tint !== undefined) img.setTint(p.tint);
      else if (img.isTinted) img.clearTint();

      // etkileşim türü
      const prevKind = this.kinds.get(id);
      if (isNew || prevKind !== t.kind) {
        this.kinds.set(id, t.kind);
        if (t.kind === 'rack') {
          img.setInteractive({ draggable: true, useHandCursor: true });
          this.scene.input.setDraggable(img, true);
        } else if (t.kind === 'staged') {
          img.setInteractive({ useHandCursor: true });
          this.scene.input.setDraggable(img, false);
        } else {
          img.disableInteractive();
        }
      }

      // seçili taş altın, işlek taş mavi parlar
      if (t.selected) this.setGlow(img, 'sel', p.scale);
      else if (t.focus) this.setGlow(img, 'focus', p.scale);
      else if (t.hint) this.setGlow(img, 'hint', p.scale);
      else this.disableGlow(img);
    }
  }

  /** Yalnız ıstakada yer açan taşları kaydırır (sürüklerken): masanın geri kalanı yeniden çizilmez. */
  kaydir(targets: Map<number, Target>) {
    for (const [id, t] of targets) {
      const img = this.sprites.get(id);
      if (!img || img.getData('dragging') || this.kinds.get(id) !== 'rack') continue;
      if (img.depth >= FLY_DEPTH || img.texture.key !== tileKey(t.tile)) continue; // çekilen taş hâlâ uçuyor: yolunu bozma
      const p = t.place;
      if (img.getData('yerX') === p.x && img.getData('yerY') === p.y) continue; // zaten oraya gidiyor
      this.halt(img);
      img.setDepth(p.depth).setData('yerX', p.x).setData('yerY', p.y);
      this.scene.tweens.add({ targets: img, x: p.x, y: p.y, scaleX: p.scale, scaleY: p.scale, angle: p.angle ?? 0, alpha: p.alpha ?? 1, duration: 140, ease: 'Quad.easeOut' });
    }
  }

  /**
   * Taşı hedefine götürür. `land` verilirse (desteden/yandan çekilen, atılan, pere inen taş) uzak
   * uçuş hafif bir yay çizer, altında yumuşak gölge gider, yere değince 2 px oturur (§26 G3).
   * Animasyonlar azaltılmışsa düz yol. Süre aynıdır: oyun akışı animasyonu beklemez.
   */
  private animateTo(img: Phaser.GameObjects.Image, key: string, t: Target, dur: number, o: Origin | null, land: Landing | null = null) {
    const tw = this.scene.tweens;
    const p = t.place;
    this.halt(img);
    img.setData('yerX', p.x).setData('yerY', p.y);
    const delay = (o?.delay ?? 0) + (land?.delay ?? 0);
    const alpha = t.dim ? 0.55 : p.alpha ?? 1;
    const dist = Phaser.Math.Distance.Between(img.x, img.y, p.x, p.y);
    const far = dist > 40;
    // parmaktan bırakılan taş, yer açan komşularının üstünde oturur
    img.setDepth(img.getData('birakildi') ? FLY_DEPTH + 500 + p.depth : far ? FLY_DEPTH + p.depth : p.depth);
    const arc = !!land && far && decorative();
    const done = () => {
      img.setDepth(p.depth).setData('birakildi', false);
      if (!land) return;
      if (!land.silent) this.onLand(land.kind, land.index);
      if (arc && img.active) tw.add({ targets: img, y: p.y + 2, duration: 60, yoyo: true, ease: 'Quad.easeOut' });
    };
    if (arc) this.flyArc(img, p, dist, dur, delay);

    if (o?.flip) {
      img.setTexture('tile-back');
      tw.add({ targets: img, ...(arc ? {} : { x: p.x, y: p.y }), scaleY: p.scale, alpha, angle: p.angle ?? 0, duration: dur, delay, ease: 'Cubic.easeOut', onComplete: done });
      tw.add({
        targets: img,
        scaleX: 0,
        duration: dur * 0.42,
        delay,
        ease: 'Sine.easeIn',
        onComplete: () => {
          img.setTexture(key);
          tw.add({ targets: img, scaleX: p.scale, duration: dur * 0.42, ease: 'Sine.easeOut' });
        },
      });
    } else {
      if (img.texture.key !== key) img.setTexture(key);
      tw.add({
        targets: img,
        ...(arc ? {} : { x: p.x, y: p.y }),
        scaleX: p.scale,
        scaleY: p.scale,
        alpha,
        angle: p.angle ?? 0,
        duration: far ? dur : Math.min(dur, 170),
        delay,
        ease: far ? 'Cubic.easeOut' : 'Quad.easeOut',
        onComplete: done,
      });
    }
  }

  /**
   * Eli bitiren son taş: çıktığı yerden (ıstaka, parmak, rakibin kartı) ortaya uçar. Süreyi karelerden sayar
   * (view/sonTas): bitiş anındaki takılma yolu yutmaz. Araya giren çizimler uçuşu baştan başlatmaz.
   */
  private flyLast(img: Phaser.GameObjects.Image, key: string, t: Target, o: Origin | null) {
    const p = t.place;
    this.halt(img);
    const from = { x: img.x, y: img.y, sc: img.scaleY, angle: img.angle };
    const dist = Phaser.Math.Distance.Between(from.x, from.y, p.x, p.y);
    const ms = sonTasMs(dist, !decorative());
    const lift = decorative() ? Math.min(46, dist * 0.16) : 0;
    if (!o?.flip && img.texture.key !== key) img.setTexture(key);
    img.setAlpha(1).setDepth(FLY_DEPTH + p.depth);
    const shadow = lift ? this.scene.add.image(from.x, from.y, img.texture.key).setTintFill(0x000000).setAlpha(0).setDepth(FLY_DEPTH + p.depth - 1) : null;
    let gecen = 0;
    let ilk = true;
    const kare = (_: number, delta: number) => {
      if (!img.active) return birak(); // sahne kapandı
      // ilk kare bitişin ağır işini taşır: taş çıkış yerinde bir kez görünsün
      if (ilk) return void (ilk = false);
      gecen = sonTasAdim(gecen, delta, ms);
      const e = sonTasYol(gecen, ms);
      const h = lift * Math.sin(Math.PI * e);
      const x = from.x + (p.x - from.x) * e;
      const y = from.y + (p.y - from.y) * e;
      const sc = from.sc + (p.scale - from.sc) * e;
      // kapalı gelen taş yolun ortasında açılır
      const cevir = o?.flip ? Phaser.Math.Clamp((e - 0.3) / 0.4, 0, 1) : 1;
      if (cevir >= 0.5 && img.texture.key !== key) img.setTexture(key);
      img
        .setPosition(x, y - h)
        .setScale(sc * (o?.flip ? Math.max(0.04, Math.abs(1 - 2 * cevir)) : 1), sc)
        .setAngle(from.angle + ((p.angle ?? 0) - from.angle) * e);
      shadow?.setPosition(x + h * 0.12, y + 4).setScale(img.scaleX, img.scaleY).setAlpha(0.22 * (h / lift));
      if (gecen < ms) return;
      bitir();
      if (decorative()) this.scene.tweens.add({ targets: img, y: p.y + 2, duration: 60, yoyo: true, ease: 'Quad.easeOut' });
    };
    const birak = () => {
      this.scene.events.off('update', kare);
      shadow?.destroy();
    };
    const bitir = () => {
      birak();
      img.setData('sonTas', null).setDepth(p.depth);
      t.varis?.();
    };
    img.setData('sonTas', bitir);
    this.scene.events.on('update', kare);
  }

  /** Yay: konum Cubic.easeOut ile ilerler, yükseklik ortada en fazla; gölge yerde düz gider. */
  private flyArc(img: Phaser.GameObjects.Image, p: Place, dist: number, dur: number, delay: number) {
    const tw = this.scene.tweens;
    const sx = img.x;
    const sy = img.y;
    const lift = Math.min(46, dist * 0.16);
    const shadow = this.scene.add
      .image(sx, sy, img.texture.key)
      .setTintFill(0x000000)
      .setAlpha(0)
      .setScale(img.scaleX, img.scaleY)
      .setDepth(img.depth - 1);
    const st = { t: 0 };
    const arc = tw.add({
      targets: st,
      t: 1,
      duration: dur,
      delay,
      onUpdate: () => {
        if (!img.active) return;
        const e = Phaser.Math.Easing.Cubic.Out(st.t);
        const h = lift * Math.sin(Math.PI * st.t);
        const x = sx + (p.x - sx) * e;
        const y = sy + (p.y - sy) * e;
        img.setPosition(x, y - h);
        shadow.setPosition(x + h * 0.12, y + 4).setScale(img.scaleX, img.scaleY).setAlpha(lift ? 0.22 * (h / lift) : 0);
      },
      onComplete: () => shadow.destroy(),
      onStop: () => shadow.destroy(),
    });
    img.setData('arc', arc);
    img.once('destroy', () => shadow.destroy());
  }

  /**
   * Seçili taş altın, öğretici odağı yeşil, işlek taş mavi parlar. §63 D1: parıltı GPU efekti (preFX) değil,
   * taşın arkasında tuvalde çizilmiş doku (ui/glow.ts); taş hiçbir zaman FX boru hattına girmez.
   */
  private setGlow(img: Phaser.GameObjects.Image, kind: 'sel' | 'hint' | 'focus', scale: number) {
    if (img.getData('glow') === kind) return;
    this.disableGlow(img);
    const [color, dist, strength] = GLOW[kind];
    const g = attachTileGlow(this.scene, img, tileGlowKey(this.scene, color, dist, scale, strength));
    img.setData('glow', kind).setData('glowObj', g);
  }

  private disableGlow(img: Phaser.GameObjects.Image) {
    if (!img.getData('glow')) return;
    (img.getData('glowObj') as { off: () => void } | null)?.off();
    img.setData('glow', null).setData('glowObj', null);
  }

  /** Kapalı bir taşın bir yerden bir yere uçuşu (rakibin çektiği taş gibi). */
  flyBack(from: Point, to: Point, delay = 0, dur = 320) {
    const img = this.scene.add.image(from.x, from.y, 'tile-back').setScale(0.46).setDepth(FLY_DEPTH);
    this.scene.tweens.add({
      targets: img,
      x: to.x,
      y: to.y,
      scale: 0.3,
      duration: dur,
      delay,
      ease: 'Cubic.easeInOut',
      onComplete: () => this.scene.tweens.add({ targets: img, alpha: 0, duration: 120, onComplete: () => img.destroy() }),
    });
  }
}

export const tileSize = (scale: number) => ({ w: TILE_W * scale, h: TILE_H * scale });
