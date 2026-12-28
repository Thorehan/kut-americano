import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  const Clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  return { default: { Math: new Proxy({ Clamp }, { get: (t, k) => (k === 'Clamp' ? t.Clamp : bos) }), GameObjects: bos, Scene: class {}, Display: bos } };
});

type Nesne = Record<string, unknown> & { active: boolean; y: number; list: Nesne[]; destroy: () => void; getData: (k: string) => unknown };
/** Zincirlenen sahne nesnesi: bilinmeyen her çağrı kendini döner. */
const nesne = (y = 0): Nesne => {
  const veri: Record<string, unknown> = {};
  const o: Nesne = { active: true, x: 0, y, width: 100, height: 27, list: [], destroy: () => void (o.active = false), getData: (k) => veri[k] };
  const p: Nesne = new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k as string];
      if (k === 'setY') return (v: number) => ((o.y = v), p);
      if (k === 'setData') return (a: string, b: unknown) => ((veri[a] = b), p);
      if (k === 'add') return (q: Nesne) => (o.list.push(q), p);
      return () => p;
    },
  });
  return p;
};
let sonra: { ms: number; f: () => void; iptal: boolean }[];
const sahne = () => ({
  time: { now: 0, delayedCall: (ms: number, f: () => void) => { const e = { ms, f, iptal: false }; sonra.push(e); return { remove: () => void (e.iptal = true) }; } },
  tweens: { add: (q: { onComplete?: () => void }) => q.onComplete?.(), killTweensOf: () => {} },
  events: { once: () => {} },
  add: { graphics: () => nesne(), text: () => nesne(), zone: () => nesne(), container: (_x: number, y: number) => nesne(y) },
});

beforeEach(() => {
  sonra = [];
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
});
afterEach(() => vi.unstubAllGlobals());

describe('Online Maç: "KP daha gerekli" uyarısı', () => {
  it('konum çizgisi ile Maç Ara düğmesi arasına en az 4 boşlukla sığar', async () => {
    const { MAC_UYARI_BANDI: b, MAC_UYARI_Y: y } = await import('../src/ui/onlineMac');
    const { PENCERE_H } = await import('../src/ui/notice');
    expect(y - PENCERE_H / 2 - b.ust).toBeGreaterThanOrEqual(4);
    expect(b.alt - (y + PENCERE_H / 2)).toBeGreaterThanOrEqual(4);
  });

  it('pencerenin içine çizilir; yenisi beklemeden eskisinin yerini alır, aynısı yeniden açılmaz', async () => {
    const { showNotice, stackNotices } = await import('../src/ui/notice');
    const s = sahne() as never;
    stackNotices(s, () => true);
    const kap = nesne();
    const uyar = (t: string) => showNotice(s, 'warn', t, { pencere: { kap: kap as never, y: 568 } });
    uyar('100 KP daha gerekli');
    uyar('100 KP daha gerekli');
    expect(kap.list).toHaveLength(1);
    expect(kap.list[0].active).toBe(true);
    uyar('900 KP daha gerekli');
    expect(kap.list.map((k) => k.active)).toEqual([false, true]);
    // süresi dolunca söner; pencere önce kapandıysa sorun çıkmaz, sonraki uyarı yine açılır
    sonra.filter((e) => !e.iptal && e.ms > 2000).forEach((e) => e.f());
    expect(kap.list[1].active).toBe(false);
    uyar('900 KP daha gerekli');
    kap.list[2].destroy();
    uyar('900 KP daha gerekli');
    expect(kap.list[3].active).toBe(true);
  });
});
