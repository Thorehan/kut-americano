import Phaser from 'phaser';
import { DEAL_MS, SEATS, Tile } from '@kut/core';
import { DECK, RENDER_SCALE, UI } from '../layout';
import { TILE_H, TILE_W, tileKey } from '../textures';
import { txt } from '../ui/text';
import { HAPTIC } from '../ui/tokens';
import { haptic, sfx } from '../sfx';
import { centerCount, waitingCount } from './deckMath';
import { type At, gridFrac } from '../ui/bake';

/**
 * Dağıtma, dökülme, karıştırma (İstişare §34, §44 D1–D12; docs/GORSEL.md "Dağıtma, dökülme, karıştırma" 7. bölüm).
 * Bütünüyle görseldir: eller el başında çekirdekte belirlenir; dağıtma yalnız animasyonun temposunu sürer.
 *
 * - `TableSpill`: el sonunda ıstakalar devrilir, taşlar ortaya dökülür (≈%55'i yüzü açık).
 * - `DealView`: yeni el: dökülenler ters döner, karışır, 22 yer (21 beşli + 1 tek) dizilir; dağıtan iki kez dokunur:
 *   1. dokunuş sırayla herkese 5 (fazlalık hemen başlayana, yüzü bir an açık) + yine sırayla 5; 2. dokunuş sırayla 4.
 *   Artan 49 taş: ortada küçük yığın (deste), 8 beşli ıstakaların arkasında bekler.
 * - `WaitingStacks`: bekleyen beşliler; ortada ≤2 taş kalınca sıradakinin ortaya alttan girişi (D6, D7).
 * - `DeckPile`: ortadaki deste gerçek yığın (§71): her taş bir katman; çekince incelir, beşli gelince kalınlaşır.
 */

/** Masadaki yığınların taş arkası ölçeği (≈46×63 birim). */
const S = 0.44;
/** Yığında taş başına kalınlık (birim). */
const TH = 4.2;
/** 22 yer: 2 sıra × 11, ortada. */
const GRID = { x0: 405, dx: 47, rows: [214, 294] };
/** Kendi yığınlarımın ıstakada indiği yer. */
const MY_RACK = { x: 474, y: 560 };
/** Uçan yığınlar her şeyin üstünde. */
const FLY = 2100;
/** Bekleyen yığınların yeri (görünüm koltuğu başına 2; GORSEL 7. bölüm). */
export const WAITING_POS: { x: number; y: number }[][] = [
  [
    { x: 53, y: 429 },
    { x: 104, y: 429 },
  ],
  [
    { x: 1176, y: 429 },
    { x: 1229, y: 429 },
  ],
  [
    { x: 840, y: 35 },
    { x: 888, y: 35 },
  ],
  [
    { x: 53, y: 136 },
    { x: 104, y: 136 },
  ],
];
export { waitingCount };

/** Bekleme sırası: başlayanın iki yığını önce, sonra sıra yönünde (D6: ekleme başlayanınkilerden başlar). */
function waitingOrder(starter: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let j = 0; j < SEATS; j++) out.push(...WAITING_POS[(starter + j) % SEATS]);
  return out;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * K27: yığının alt katmanları (taş başına gölge + gövde + kenar çizgisi; üstteki taş arkası hepsini örter)
 * eskiden Graphics'ti ve her karede yeniden üçgenleniyordu (masada 8 yığın × ~680 komut). Artık katman sayısı
 * başına bir kez tuvale çizilir (RENDER_SCALE keskinliğinde, önbellekli) ve görüntü olarak durur; görünüm aynı.
 * Tuval dokusu WebGL bağlamı yenilenince kendi tuvalinden geri yüklenir. Dönen x/y üst taşın merkezine göre sol üst.
 * `at`: üst taş merkezinin dünya konumu; dokunun sol üstü tuval pikseline oturur (ui/bake.ts, bulanıklaşmasın).
 */
function layersTexture(scene: Phaser.Scene, w: number, h: number, th: number, n: number, at: At): { key: string; x: number; y: number } | null {
  if (n <= 1) return null;
  const R = RENDER_SCALE;
  const x0 = -w / 2 + 1;
  const x1 = w / 2 - 1;
  const y0 = -h / 2 + th - 1;
  const y1 = -h / 2 + (n - 1) * th + h - 5 + 3;
  const fx = gridFrac(x0, at.x);
  const fy = gridFrac(y0, at.y);
  const key = `deal-layers-${w.toFixed(1)}-${h.toFixed(1)}-${th}-${n}@${fx},${fy}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, Math.ceil((x1 - x0) * R + fx), Math.ceil((y1 - y0) * R + fy));
    if (!tex) return null;
    const ctx = tex.getContext();
    ctx.translate(fx, fy);
    ctx.scale(R, R);
    ctx.translate(-x0, -y0);
    ctx.lineWidth = 1;
    for (let k = n - 1; k >= 1; k--) {
      const y = -h / 2 + k * th;
      roundRect(ctx, -w / 2 + 2, y + 2, w - 4, h - 5, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fill();
      roundRect(ctx, -w / 2 + 2, y, w - 4, h - 5, 6);
      ctx.fillStyle = '#f1e6c8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(169,150,104,0.9)';
      ctx.stroke();
    }
    tex.refresh();
  }
  return { key, x: x0 - fx / R, y: y0 - fy / R };
}

/** Üst üste n taşlık yığın: üstte taş arkası, altında taşların kenar çizgileri (K27: tek görüntü). */
function stackParts(scene: Phaser.Scene, n: number, at: At): Phaser.GameObjects.GameObject[] {
  const L = layersTexture(scene, TILE_W * S, TILE_H * S, TH, n, at);
  const top = scene.add.image(0, 0, 'tile-back').setScale(S);
  return L ? [scene.add.image(L.x, L.y, L.key).setOrigin(0).setScale(1 / RENDER_SCALE), top] : [top];
}

export function makeStack(scene: Phaser.Scene, x: number, y: number, n: number, depth: number): Phaser.GameObjects.Container {
  return scene.add.container(x, y, stackParts(scene, n, { x, y })).setDepth(depth).setData('n', n);
}

function setStackSize(c: Phaser.GameObjects.Container, n: number) {
  c.removeAll(true);
  c.add(stackParts(c.scene, n, { x: c.x, y: c.y }));
  c.setData('n', n);
}

// ------------------------------------------------------------------ el sonu: dökülme

export interface SpillSource {
  /** Taşların döküldüğü yer (ıstaka ya da koltuk). */
  from: { x: number; y: number };
  /** Taşlar; bilinmeyen (rakibin gizli eli) null: ters düşer (§34 A3). */
  tiles: (Tile | null)[];
}

/** Dökülmede en çok bu kadar taş ayrı çizilir (performans, §34 D). */
const SPILL_MAX = 64;

export class TableSpill {
  readonly items: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    sources: SpillSource[],
    reduced: boolean,
  ) {
    const all = sources.flatMap((src) => src.tiles.map((t) => ({ src, t })));
    const keep = all.length > SPILL_MAX ? Phaser.Utils.Array.Shuffle(all.slice()).slice(0, SPILL_MAX) : all;
    keep.forEach(({ src, t }, i) => {
      const face = !!t && Math.random() < 0.55;
      // ortada dağınık: elips içinde rastgele, hafif üst üste
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      const x = DECK.x + Math.cos(a) * r * 250;
      const y = DECK.y - 6 + Math.sin(a) * r * 82;
      const img = scene.add
        .image(reduced ? x : src.from.x, reduced ? y : src.from.y, face ? tileKey(t!) : 'tile-back')
        .setScale(0.38)
        .setAngle(Phaser.Math.Between(-80, 80))
        .setDepth(15 + (i % 20))
        .setData('face', face);
      this.items.push(img);
      if (reduced) {
        img.setAlpha(0);
        scene.tweens.add({ targets: img, alpha: 1, duration: 150 });
        return;
      }
      // ıstakalar devrilir (0,25 sn), taşlar art arda kayıp düşer (0,6 sn)
      scene.tweens.add({
        targets: img,
        x,
        y,
        angle: Phaser.Math.Between(-170, 170),
        duration: 420 + Math.random() * 180,
        delay: 250 + Math.random() * 300,
        ease: 'Cubic.easeOut',
      });
    });
  }

  /** Yeni el: yüzü açıklar ters döner (dalga), hepsi ortaya toplanır; sonra yok olur. */
  gather(flipMs: number, gatherMs: number) {
    const sc = this.scene;
    this.items.forEach((img, i) => {
      if (!img.active) return;
      if (img.getData('face')) {
        const sx = img.scaleX;
        sc.tweens.add({
          targets: img,
          scaleX: 0,
          duration: flipMs / 2,
          delay: (i % 12) * (flipMs / 30),
          onComplete: () => {
            img.setTexture('tile-back');
            sc.tweens.add({ targets: img, scaleX: sx, duration: flipMs / 2 });
          },
        });
      }
      sc.tweens.add({
        targets: img,
        x: DECK.x + Phaser.Math.Between(-60, 60),
        y: DECK.y - 10 + Phaser.Math.Between(-24, 24),
        angle: Phaser.Math.Between(-30, 30),
        duration: gatherMs,
        delay: flipMs,
        ease: 'Cubic.easeIn',
        onComplete: () => img.destroy(),
      });
    });
  }

  destroy() {
    for (const img of this.items) {
      this.scene.tweens.killTweensOf(img);
      img.destroy();
    }
    this.items.length = 0;
  }
}

// ------------------------------------------------------------------ bekleyen yığınlar

export class WaitingStacks {
  private stacks: Phaser.GameObjects.Container[] = [];
  private order: { x: number; y: number }[] = [];
  /** Kaç yığın ortaya girdi (0–8). */
  private used = 0;

  constructor(private scene: Phaser.Scene) {}

  /** Yerleri başlayana göre kur ve deste sayısına göre göster (animasyonsuz). */
  reset(starter: number, deck: number) {
    this.clear();
    this.order = waitingOrder(starter);
    this.stacks = this.order.map((p, i) => makeStack(this.scene, p.x, p.y, 5, 8 + (i % 2)));
    this.used = 8 - waitingCount(deck);
    this.stacks.forEach((c, i) => c.setVisible(i >= this.used));
  }

  /**
   * Deste azaldı: sıradaki bekleyen yığın ortaya kayar ve destenin altına girer (D7). Kayma olduysa
   * true; `arrive` beşli yığına varınca çağrılır (§71: yığın o an kalınlaşır, beşli söner).
   */
  update(deck: number, animate: boolean, arrive?: () => void): boolean {
    if (!this.stacks.length) return false;
    const used = 8 - waitingCount(deck);
    if (used === this.used) return false;
    if (used < this.used || !animate) {
      this.used = used;
      this.stacks.forEach((c, i) => c.setVisible(i >= used).setPosition(this.order[i].x, this.order[i].y).setAlpha(1).setScale(1));
      return false;
    }
    for (let i = this.used; i < used; i++) {
      const c = this.stacks[i];
      const last = i === used - 1;
      // destenin (derinlik 10–11) altından girer; yolda ortadaki taş boyuna büyür
      c.setDepth(9);
      this.scene.tweens.add({
        targets: c,
        x: DECK.x,
        // alt kenarı yığınınkiyle bir: yığın beşli kadar yükselip onu örter
        y: PILE_BOTTOM - ((TILE_H * S) / 2 + 4 * TH) * (PILE_S / S),
        scale: PILE_S / S,
        duration: 350,
        ease: 'Cubic.easeInOut',
        onComplete: () => {
          if (last) arrive?.();
          this.scene.tweens.add({ targets: c, alpha: 0, duration: 120, onComplete: () => c.setVisible(false).setAlpha(1).setScale(1) });
        },
      });
    }
    this.used = used;
    return true;
  }

  setVisible(v: boolean) {
    this.stacks.forEach((c, i) => c.setVisible(v && i >= this.used));
  }

  /** Istaka yükselirken sol alttaki iki yığın onun arkasına iner (k 0–1). */
  tuck(k: number) {
    this.stacks.forEach((c, i) => {
      const p = this.order[i];
      if (i >= this.used && p.x < 140 && p.y > 380) c.setY(p.y + 24 * k);
    });
  }

  /** Odak kipi: bekleyen yığınlar en yakın kenardan dışarı kayar (k 0–1). */
  away(k: number) {
    this.stacks.forEach((c, i) => {
      if (i < this.used) return;
      const p = this.order[i];
      if (p.y < 100) c.setY(p.y - 130 * k);
      else c.setX(p.x + (p.x < DECK.x ? -190 : 190) * k);
    });
  }

  clear() {
    for (const c of this.stacks) {
      this.scene.tweens.killTweensOf(c);
      c.destroy();
    }
    this.stacks = [];
    this.used = 0;
  }
}

// ------------------------------------------------------------------ ortadaki deste (§71)

/** Ortadaki deste: taş arkası ölçeği (≈52×72 birim). */
export const PILE_S = 0.5;
/** Ortadaki yığında taş başına kalınlık (birim): 9 katmanda üst yüz altın halkanın içinde kalır. */
const PILE_TH = 2.6;
/** Yığının alt kenarı sabit; kalınlaşınca yukarı doğru büyür. */
export const PILE_BOTTOM = DECK.y + 45;
/** Beşlinin yığına katılması (katman katman yükselme). */
const PILE_GROW_MS = 120;
/** Fare üstündeyken üstteki taşın kalkışı. */
const PILE_LIFT = 8;
/**
 * Kalkan taşın üst yüz merkezi bundan yukarı çıkmaz: köşesi altın halkanın (r 58, kalınlık 4) iç
 * kenarına en az 4 birim uzak kalır. Uzun yığında (8–9 katman) kalkış bu yüzden kısalır.
 */
const PILE_MIN_Y = DECK.y - 14;

/**
 * n katmanlık ortadaki yığının alt katmanlarını çizer (üstteki taş arkası ayrı görüntü). Alt kenar
 * `bottom`'da sabit; üst yüzün merkezini döndürür.
 */
export function drawPileLayers(g: Phaser.GameObjects.Graphics, x: number, bottom: number, n: number): number {
  const w = TILE_W * PILE_S;
  const h = TILE_H * PILE_S;
  const ty = bottom - h / 2 - Math.max(0, n - 1) * PILE_TH;
  // alttaki katmanların kenarları (üstteki taş arkası hepsini örter, alt kenarları görünür)
  for (let k = n - 1; k >= 1; k--) {
    const y = ty - h / 2 + k * PILE_TH;
    g.fillStyle(0x000000, 0.16);
    g.fillRoundedRect(x - w / 2 + 2, y + 2, w - 4, h - 5, 6);
    g.fillStyle(0xf1e6c8, 1);
    g.fillRoundedRect(x - w / 2 + 2, y, w - 4, h - 5, 6);
    g.lineStyle(1, 0xa99668, 0.9);
    g.strokeRoundedRect(x - w / 2 + 2, y, w - 4, h - 5, 6);
  }
  return ty;
}

/** Ortadaki deste: gerçek yığın. Her taş bir katman; 0'da ince boş yuva çizgisi. */
export class DeckPile {
  private g: Phaser.GameObjects.Graphics;
  /** K27: alt katmanlar tek görüntü (katman sayısı başına bir kez çizilen doku). */
  private layers: Phaser.GameObjects.Image;
  /** Üstteki taş (yığının üst yüzü). */
  readonly top: Phaser.GameObjects.Image;
  /** Çizili katman sayısı. */
  private n = -1;
  private shown = true;
  /** Beşli ortaya kayarken yığın eski hâlinde bekler; varınca `want`'a yükselir. */
  private holding = false;
  private want = 0;
  private lifted = false;
  private grow: Phaser.Tweens.Tween | null = null;

  constructor(private scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(10);
    this.layers = scene.add.image(DECK.x, DECK.y, '__DEFAULT').setOrigin(0).setScale(1 / RENDER_SCALE).setDepth(10).setVisible(false);
    this.top = scene.add.image(DECK.x, DECK.y, 'tile-back').setScale(PILE_S).setDepth(11);
  }

  /** n katmanlık yığının üst yüzünün merkezi (taş buradan kalkar). */
  topY(n = this.n): number {
    return PILE_BOTTOM - (TILE_H * PILE_S) / 2 - Math.max(0, n - 1) * PILE_TH;
  }

  /** Deste `deck` taşken; `visible` false ise (dağıtma) hiçbir şey görünmez. */
  set(deck: number, visible: boolean) {
    const n = centerCount(deck);
    this.want = n;
    if (visible !== this.shown) {
      this.shown = visible;
      this.g.setVisible(visible);
      this.layers.setVisible(visible && this.n > 1);
      this.top.setVisible(visible && this.n > 0);
    }
    if (this.holding || this.grow) return;
    this.draw(n);
  }

  /** Beşli kayıyor: varana dek yığın eski kalınlığında kalır. */
  hold() {
    this.holding = true;
  }

  /** Beşli vardı: yığın katman katman yükselir (azaltılmış animasyonda anında). */
  arrive(reduced: boolean) {
    this.holding = false;
    if (!this.scene.sys.isActive() && !this.scene.sys.isPaused()) return;
    const from = Math.max(0, this.n);
    const to = this.want;
    if (reduced || to <= from) return this.draw(to);
    const o = { k: from };
    this.grow = this.scene.tweens.add({
      targets: o,
      k: to,
      duration: PILE_GROW_MS,
      ease: 'Sine.easeOut',
      onUpdate: () => this.draw(Math.round(o.k)),
      onComplete: () => {
        this.grow = null;
        this.draw(this.want);
      },
    });
  }

  /** Fare üstü: üstteki taş kalkar ya da iner. */
  setLift(on: boolean, ms = 120) {
    this.lifted = on;
    this.scene.tweens.killTweensOf(this.top);
    this.scene.tweens.add({ targets: this.top, y: this.topY() - this.lift(), duration: ms });
  }

  /** Şu anki kalkış (halkaya değmeyecek kadar). */
  private lift(): number {
    return this.lifted ? Phaser.Math.Clamp(this.topY() - PILE_MIN_Y, 0, PILE_LIFT) : 0;
  }

  /** Yığının dış sınırı (bindirme ölçümü, kaçınma alanı). */
  bounds(): Phaser.Geom.Rectangle {
    const w = TILE_W * PILE_S;
    const top = this.n > 0 ? this.topY() - (TILE_H * PILE_S) / 2 : PILE_BOTTOM - TILE_H * PILE_S;
    return new Phaser.Geom.Rectangle(DECK.x - w / 2, top, w, PILE_BOTTOM - top);
  }

  private draw(n: number) {
    if (n === this.n) return;
    this.n = n;
    const g = this.g;
    const w = TILE_W * PILE_S;
    const h = TILE_H * PILE_S;
    g.clear();
    if (n <= 0) {
      // boş yuva: atma yuvalarıyla aynı ince çizgi
      g.lineStyle(2, 0xffffff, 0.28);
      g.strokeRoundedRect(DECK.x - w / 2, PILE_BOTTOM - h, w, h, 8);
      this.layers.setVisible(false);
      this.top.setVisible(false);
      return;
    }
    const ty = this.topY(n);
    const L = layersTexture(this.scene, w, h, PILE_TH, n, { x: DECK.x, y: ty });
    if (L) this.layers.setTexture(L.key).setPosition(DECK.x + L.x, ty + L.y).setVisible(this.shown);
    else this.layers.setVisible(false);
    this.scene.tweens.killTweensOf(this.top);
    this.top.setY(ty - this.lift()).setVisible(this.shown);
  }

  destroy() {
    this.grow?.stop();
    this.grow = null;
    this.scene.tweens.killTweensOf(this.top);
    this.g.destroy();
    this.layers.destroy();
    this.top.destroy();
  }
}

// ------------------------------------------------------------------ dağıtma

export type DealMode = 'full' | 'fast' | 'instant';

export interface DealOptions {
  /** Görünüm koltukları (ben 0). */
  dealer: number;
  starter: number;
  /** Dağıtan benim ve dokunarak dağıtıyorum. */
  mine: boolean;
  /** Koltuk adları (görünüm sırası). */
  names: string[];
  /** Fazlalık taş (herkese gösterilir). */
  extra: Tile | null;
  /** full: oyunun temposu · fast: eski sunucuda kısa otomatik · instant: "Animasyon: az" (tek geçiş). */
  mode: DealMode;
  /** Önceki elin dökülmüş taşları (ilk elde yok, §34 B4). */
  spill: TableSpill | null;
  /** Koltuğun merkezi (rakiplere giden yığınlar oraya uçar). */
  anchor(seat: number): { x: number; y: number };
  /** Koltuk etiketlerinin yeri (DAĞITAN / BAŞLAR). */
  tagAt(seat: number): { x: number; y: number };
  /** Istakama n taş vardı (sırayla açılır); extra: fazlalık taş benim. */
  reveal(n: number, extra?: boolean): void;
  /** Dağıtma görsel olarak bitti (deste ve bekleyen yığınlar yerine geçer). */
  done(): void;
}

type Phase = 'prep' | 'ready' | 'step1' | 'gap' | 'step2' | 'rest' | 'done';

export class DealView {
  private phase: Phase = 'prep';
  /** Sunucunun (ya da yerel denetçinin) bildirdiği tamamlanan dokunuş. */
  private target = 0;
  private auto = false;
  private endsAt = 0;
  private stacks: Phaser.GameObjects.Container[] = [];
  private objs: Phaser.GameObjects.GameObject[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private shuffle: Phaser.GameObjects.Image[] = [];
  private hint: Phaser.GameObjects.Container | null = null;
  private hintKey = '';
  private tags: Phaser.GameObjects.Container[] = [];
  private dead = false;

  constructor(
    private scene: Phaser.Scene,
    private o: DealOptions,
  ) {
    this.buildTags();
    if (o.mode === 'instant') {
      this.phase = 'ready';
      this.later(0, () => this.pump());
      return;
    }
    this.prep();
  }

  /** Dokunuş şimdi sayılır mı (dağıtan benim, hazırlık bitti, dokunuş kaldı). */
  get canTap(): boolean {
    return !this.dead && this.o.mine && !this.auto && this.target < 2 && this.phase !== 'prep' && this.phase !== 'rest' && this.phase !== 'done';
  }

  get busy(): boolean {
    return !this.dead && this.phase !== 'done';
  }

  /** Denetçinin yeni durumu: adımlar sırayla oynar (hızlı dokunuşlar kuyruğa girer). */
  setState(step: number, auto: boolean, endsAt: number) {
    if (this.dead) return;
    this.target = Math.max(this.target, step);
    this.auto = this.auto || auto;
    this.endsAt = endsAt;
    this.pump();
    this.updateHint();
  }

  /** Dokunuşu hemen görünür kıl (sunucunun cevabını beklemeden hafif titreşim). */
  tapped() {
    haptic(HAPTIC.light);
  }

  /** Oyun dağıtmanın önüne geçti (yavaş cihaz, gecikme): kalanı beklemeden bitir. */
  skip() {
    if (this.dead || this.phase === 'done') return;
    this.finish();
  }

  private t(ms: number) {
    return this.o.mode === 'fast' ? ms * 0.55 : ms;
  }

  private later(ms: number, fn: () => void) {
    this.timers.push(this.scene.time.delayedCall(ms, () => !this.dead && fn()));
  }

  private place(i: number) {
    return { x: GRID.x0 + (i % 11) * GRID.dx, y: GRID.rows[Math.floor(i / 11)] };
  }

  // ---------------------------------------------------------------- hazırlık

  /** Ters dönme + toplanma + karıştırma + dizme (D2: ≈1,5 sn). */
  private prep() {
    const sc = this.scene;
    const total = this.t(DEAL_MS.prep);
    const spill = this.o.spill;
    // dökülme varsa: ters dön (0,25) + topla (0,25); yoksa ters yığın kısa karışır (§34 B4)
    const gatherEnd = spill ? total * 0.34 : 0;
    if (spill) spill.gather(total * 0.17, total * 0.17);
    const shuffleEnd = total * (spill ? 0.62 : 0.5);
    sfx.shuffle();
    // karıştırma: ortada hızlı dalgalar, takip edilemez (B2)
    this.later(gatherEnd, () => {
      for (let i = 0; i < 18; i++) {
        const img = sc.add
          .image(DECK.x + Phaser.Math.Between(-70, 70), DECK.y - 10 + Phaser.Math.Between(-30, 30), 'tile-back')
          .setScale(S)
          .setAngle(Phaser.Math.Between(-60, 60))
          .setDepth(30 + i);
        this.shuffle.push(img);
        const waves = 3;
        const wave = (shuffleEnd - gatherEnd) / waves;
        sc.tweens.chain({
          targets: img,
          tweens: Array.from({ length: waves }, () => ({
            x: DECK.x + Phaser.Math.Between(-110, 110),
            y: DECK.y - 10 + Phaser.Math.Between(-40, 40),
            angle: Phaser.Math.Between(-120, 120),
            duration: wave,
            ease: 'Sine.easeInOut',
          })),
        });
      }
    });
    // dizme: 22 yer, ortadan sırayla yerine (21 beşli + 1 tek)
    this.later(shuffleEnd, () => {
      for (const img of this.shuffle) img.destroy();
      this.shuffle = [];
      const span = total - shuffleEnd;
      const fly = span * 0.45;
      const gap = (span - fly) / 22;
      for (let i = 0; i < 22; i++) {
        const p = this.place(i);
        const c = makeStack(sc, DECK.x, DECK.y - 10, i === 21 ? 1 : 5, 30 + i).setAngle(Phaser.Math.Between(-40, 40));
        this.stacks.push(c);
        sc.tweens.add({ targets: c, x: p.x, y: p.y, angle: 0, duration: fly, delay: i * gap, ease: 'Cubic.easeOut' });
      }
    });
    this.later(total, () => {
      this.phase = 'ready';
      this.pump();
      this.updateHint();
    });
  }

  // ---------------------------------------------------------------- adımlar

  /** Sıradaki adımı oynat: hazırlık ya da önceki adım bittiyse ve dokunuş geldiyse. */
  private pump() {
    if (this.dead) return;
    if (this.o.mode === 'instant') {
      if (this.phase === 'ready' && this.target >= 2) {
        this.phase = 'rest';
        this.o.reveal(15);
        this.later(300, () => this.finish());
      }
      this.updateHint();
      return;
    }
    if (this.phase === 'ready' && this.target >= 1) this.step1();
    else if (this.phase === 'gap' && this.target >= 2) this.step2();
  }

  /** Bir yığını koltuğa uçur; benimse ıstakama varınca n taş açılır. */
  private fly(c: Phaser.GameObjects.Container, seat: number, delay: number, dur: number, n: number, extra = false) {
    const sc = this.scene;
    const to = seat === 0 ? MY_RACK : this.o.anchor(seat);
    this.later(delay, () => {
      c.setDepth(FLY + delay / 10);
      sc.tweens.add({
        targets: c,
        x: to.x,
        y: to.y,
        scale: seat === 0 ? 1.2 : 0.7,
        duration: dur,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (seat === 0) this.o.reveal(n, extra);
          sc.tweens.add({ targets: c, alpha: 0, duration: 90, onComplete: () => c.destroy() });
        },
      });
    });
  }

  /** 1. dokunuş: sırayla herkese 5, fazlalık başlayana (yüzü bir an açık), sonra sırayla yine 5 (D10, D11). */
  private step1() {
    this.phase = 'step1';
    this.updateHint();
    sfx.draw();
    const sc = this.scene;
    const total = this.t(DEAL_MS.step1);
    const dep = this.t(70);
    const dur = this.t(220);
    const st = this.o.starter;
    for (let j = 0; j < 4; j++) this.fly(this.stacks[j], (st + j) % SEATS, j * dep, dur, 5);
    // fazlalık: tek taş başlayana; yüzü bir an büyük açılır (C4)
    const one = this.stacks[21];
    const xt = this.o.extra;
    const popAt = 4 * dep;
    this.later(popAt, () => {
      one.setDepth(FLY + 50);
      const face = xt ? sc.add.image(one.x, one.y, tileKey(xt)).setScale(S).setDepth(FLY + 200) : null;
      if (face) {
        one.setVisible(false);
        this.objs.push(face);
        sc.tweens.add({ targets: face, y: one.y - 40, scale: 0.8, duration: this.t(150), ease: 'Back.easeOut' });
      }
      const to = st === 0 ? MY_RACK : this.o.anchor(st);
      const target = face ?? one;
      sc.tweens.add({
        targets: target,
        x: to.x,
        y: to.y,
        scale: st === 0 ? 0.56 : 0.3,
        // büyük açık yüz 0,25 sn görünür, sonra başlayana uçar
        delay: this.t(400),
        duration: this.t(200),
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (st === 0) this.o.reveal(1, true);
          sc.tweens.add({ targets: target, alpha: 0, duration: 90, onComplete: () => target.destroy() });
          if (face) one.destroy();
        },
      });
    });
    const second = popAt + this.t(300);
    for (let j = 0; j < 4; j++) this.fly(this.stacks[4 + j], (st + j) % SEATS, second + j * dep, dur, 5);
    this.later(total, () => {
      this.phase = 'gap';
      // otomatikte iki adım arada kısa bekler (toplam ≈2 sn)
      if (this.target >= 2 && this.auto) this.later(this.t(300), () => this.pump());
      else this.pump();
      this.updateHint();
    });
  }

  /** 2. dokunuş: sırayla herkese 4 (dört beşliden 4'er; her yığında 1 kalır, D12). */
  private step2() {
    this.phase = 'step2';
    this.updateHint();
    sfx.draw();
    const sc = this.scene;
    const dep = this.t(60);
    const dur = this.t(200);
    const st = this.o.starter;
    for (let j = 0; j < 4; j++) {
      const src = this.stacks[8 + j];
      const four = makeStack(sc, src.x, src.y - TH, 4, FLY);
      this.objs.push(four); // dağıtma yarıda kesilirse (rakip oynadı) masada kalmasın
      setStackSize(src, 1);
      this.fly(four, (st + j) % SEATS, j * dep, dur, 4);
    }
    this.later(this.t(DEAL_MS.step2), () => this.rest());
  }

  /** Artanlar: ortada küçük yığın (bir beşli + 4 tek = 9), 8 beşli ıstakaların arkasına (D5–D8). */
  private rest() {
    this.phase = 'rest';
    this.updateHint();
    const sc = this.scene;
    const dur = this.t(DEAL_MS.rest) * 0.85;
    const center = [12, 8, 9, 10, 11];
    for (const i of center) {
      const c = this.stacks[i];
      sc.tweens.add({ targets: c, x: DECK.x, y: DECK.y, scale: 0.5 / S, duration: dur, ease: 'Cubic.easeInOut' });
    }
    const order = waitingOrder(this.o.starter);
    for (let k = 0; k < 8; k++) {
      const c = this.stacks[13 + k];
      sc.tweens.add({ targets: c, x: order[k].x, y: order[k].y, duration: dur, delay: k * 8, ease: 'Cubic.easeInOut' });
    }
    sfx.tok();
    this.later(this.t(DEAL_MS.rest), () => this.finish());
  }

  private finish() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.o.reveal(15);
    this.o.done();
    this.destroy();
  }

  // ---------------------------------------------------------------- etiketler, ipucu

  private buildTags() {
    const mk = (seat: number, text: string, fill: number, ink: string) => {
      const p = this.o.tagAt(seat);
      const t = txt(this.scene, 0, 0, text, 15, ink, 900).setOrigin(0.5);
      const w = t.width + 22;
      const g = this.scene.add.graphics();
      g.fillStyle(0x000000, 0.3);
      g.fillRoundedRect(-w / 2, -13 + 2, w, 26, 13);
      g.fillStyle(fill, 1);
      g.fillRoundedRect(-w / 2, -13, w, 26, 13);
      g.lineStyle(1.5, 0xffffff, 0.35);
      g.strokeRoundedRect(-w / 2, -13, w, 26, 13);
      const c = this.scene.add.container(p.x, p.y, [g, t]).setDepth(1900);
      this.tags.push(c);
    };
    mk(this.o.dealer, this.o.dealer === 0 ? 'DAĞITAN · SEN' : 'DAĞITAN', UI.gold, '#2a1d02');
    mk(this.o.starter, 'BAŞLAR · +1', UI.green, '#ffffff');
  }

  /**
   * İpucu hapı: "X dağıtıyor". K23'ten beri dağıtma her zaman kendiliğinden olduğu için dağıtanın
   * "ekrana dokun" çağrısı, iki dokunuş noktaları ve süre halkası kalktı (o yol artık hiç çizilmiyordu).
   */
  private updateHint() {
    if (this.dead) return;
    const key = this.phase === 'prep' || this.phase === 'done' ? '' : 'other';
    if (key === this.hintKey) return;
    this.hintKey = key;
    this.hint?.destroy();
    this.hint = null;
    if (!key) return;
    const sc = this.scene;
    const main = this.o.dealer === 0 ? 'Taşlar dağıtılıyor' : `${this.o.names[this.o.dealer]} dağıtıyor`;
    // y −1: mürekkep (B/t yukarı, ğ/y aşağı) hapın ortasında ≤ 1 px (ölçüldü: 0'da +1.3)
    const t = txt(sc, 0, -1, main, 18, '#ffffff', 900).setOrigin(0, 0.5);
    const w = 28 + t.width + 28;
    const h = 40;
    const g = sc.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, h / 2);
    g.fillStyle(0x06191b, 0.94);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(2.5, 0x2c5b5f, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    t.setX(-w / 2 + 28);
    this.hint = sc.add.container(DECK.x, 392, [g, t]).setDepth(1950);
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    for (const tm of this.timers) tm.remove(false);
    this.timers = [];
    const fade = (o: Phaser.GameObjects.GameObject & { alpha?: number }) => {
      if (!o.active) return;
      this.scene.tweens.killTweensOf(o);
      this.scene.tweens.add({ targets: o, alpha: 0, duration: 160, onComplete: () => o.destroy() });
    };
    for (const c of this.stacks) {
      this.scene.tweens.killTweensOf(c);
      c.destroy();
    }
    this.stacks = [];
    for (const o of [...this.shuffle, ...this.objs]) {
      this.scene.tweens.killTweensOf(o);
      o.destroy();
    }
    this.shuffle = [];
    this.objs = [];
    for (const c of this.tags) fade(c);
    this.tags = [];
    if (this.hint) fade(this.hint);
    this.hint = null;
  }
}
