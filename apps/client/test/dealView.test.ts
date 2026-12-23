import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEAL_MS } from '@kut/core';

// Phaser'sız deneme sahnesi: yalnız DealView'in kullandığı kadarı. Saat elle ilerler.
vi.mock('phaser', () => ({ default: { Math: { Between: (a: number, b: number) => (a + b) / 2 }, Utils: { Array: { Shuffle: <T>(a: T[]) => a } } } }));
vi.mock('../src/ui/text', () => ({ txt: (s: Sahne) => s.obj(0, 0) }));
vi.mock('../src/sfx', () => ({ haptic: () => {}, sfx: new Proxy({}, { get: () => () => {} }) }));
vi.mock('../src/ui/bake', () => ({ gridFrac: () => 0 }));
vi.mock('../src/textures', () => ({ TILE_W: 104, TILE_H: 144, tileKey: () => 'tas' }));

import { DealView } from '../src/view/DealView';

type Is = { at: number; fn: () => void; dead: boolean };
type Nesne = { x: number; y: number; width: number; active: boolean; data: Record<string, unknown>; [k: string]: unknown };

class Sahne {
  now = 0;
  isler: Is[] = [];
  nesneler: Nesne[] = [];
  private is(ms: number, fn: () => void): Is {
    const i = { at: this.now + ms, fn, dead: false };
    this.isler.push(i);
    return i;
  }
  obj(x: number, y: number): Nesne {
    const zincir = ['setScale', 'setDepth', 'setAngle', 'setOrigin', 'setVisible', 'setX', 'setTexture', 'setAlpha', 'add', 'removeAll', 'fillStyle', 'fillRoundedRect', 'lineStyle', 'strokeRoundedRect'];
    const o: Nesne = { x, y, width: 10, active: true, data: {} };
    for (const k of zincir) o[k] = () => o;
    o.setData = (k: string, v: unknown) => ((o.data[k] = v), o);
    o.destroy = () => void (o.active = false);
    o.scene = this;
    this.nesneler.push(o);
    return o;
  }
  add = { image: (x: number, y: number) => this.obj(x, y), graphics: () => this.obj(0, 0), container: (x: number, y: number) => this.obj(x, y) };
  textures = { exists: () => true, createCanvas: () => null };
  time = { delayedCall: (ms: number, fn: () => void) => { const i = this.is(ms, fn); return { remove: () => void (i.dead = true) }; } };
  private twn = new Map<unknown, Is[]>();
  tweens = {
    add: (c: { targets: Nesne; x?: number; y?: number; delay?: number; duration: number; onComplete?: () => void }) => {
      const i = this.is((c.delay ?? 0) + c.duration, () => {
        if (c.x !== undefined) c.targets.x = c.x;
        if (c.y !== undefined) c.targets.y = c.y;
        c.onComplete?.();
      });
      this.twn.set(c.targets, [...(this.twn.get(c.targets) ?? []), i]);
    },
    chain: () => {},
    killTweensOf: (o: unknown) => this.twn.get(o)?.forEach((i) => (i.dead = true)),
  };
  ilerle(ms: number) {
    const son = this.now + ms;
    for (;;) {
      const i = this.isler.filter((x) => !x.dead && x.at <= son).sort((a, b) => a.at - b.at)[0];
      if (!i) break;
      this.now = i.at;
      i.dead = true;
      i.fn();
    }
    this.now = son;
  }
}

let s: Sahne;
let bitti: number;
/** Masada duran yığınlar: [x, y, kaç taş]. */
const yiginlar = () => s.nesneler.filter((o) => o.active && o.data.n).map((o) => [o.x, Math.round(o.y), o.data.n]);
const kur = () => {
  const v = new DealView(s as never, {
    dealer: 1, starter: 2, mine: false, names: ['a', 'b', 'c', 'd'], extra: null, mode: 'full', spill: null,
    anchor: () => ({ x: 50, y: 250 }), tagAt: () => ({ x: 0, y: 0 }), reveal: () => {}, done: () => void bitti++,
  });
  v.setState(2, true, 0);
  return v;
};

describe('dağıtma görseli masada yığın bırakmaz', () => {
  beforeEach(() => {
    s = new Sahne();
    bitti = 0;
  });

  it('kendi süresinde bitince bütün yığınlar gider', () => {
    kur();
    s.ilerle(8000);
    expect(bitti).toBe(1);
    expect(yiginlar()).toEqual([]);
  });

  // Çevrimiçinde biri dağıtma sürerken oynarsa görsel hemen biter (TableScene.pollDeal → skip).
  it('hangi anda kesilirse kesilsin: 20 ms adımla bütün dağıtma', () => {
    const toplam = DEAL_MS.prep + DEAL_MS.step1 + 300 + DEAL_MS.step2 + DEAL_MS.rest + 100;
    const kalan: string[] = [];
    for (let at = 0; at <= toplam; at += 20) {
      s = new Sahne();
      const v = kur();
      s.ilerle(at);
      v.skip();
      s.ilerle(3000);
      for (const y of yiginlar()) kalan.push(`${at} ms: ${y.join(' ')}`);
    }
    expect(kalan).toEqual([]);
  });
});
