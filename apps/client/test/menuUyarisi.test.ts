import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)) }, GameObjects: { Container: class {} } } }));

type Nesne = Record<string, unknown> & { active: boolean };
/** Zincirlenen sahne nesnesi: bilinmeyen her çağrı kendini döner. */
const nesne = (): Nesne => {
  const veri: Record<string, unknown> = {};
  const o: Nesne = { active: true, visible: true, width: 100, height: 27, destroy: () => void (o.active = false), getData: (k: string) => veri[k] };
  const p: Nesne = new Proxy(o, {
    get: (t, k) => (k in t ? t[k as string] : k === 'setData' ? (a: string, b: unknown) => ((veri[a] = b), p) : () => p),
  });
  return p;
};
let isler: { at: number; f: () => void; iptal: boolean }[];
let biten: (() => void)[];
const saat = { now: 0 };
const sahne = () =>
  ({
    time: Object.assign(saat, {
      delayedCall: (ms: number, f: () => void) => { const e = { at: saat.now + ms, f, iptal: false }; isler.push(e); return { remove: () => void (e.iptal = true) }; },
      addEvent: () => ({ remove: () => {} }),
    }),
    tweens: { add: (q: { onComplete?: () => void }) => q.onComplete && biten.push(q.onComplete), killTweensOf: () => {} },
    events: { once: () => {} },
    add: { graphics: nesne, text: nesne, zone: nesne, container: nesne },
  }) as never;
const ilerle = (ms: number) => {
  saat.now += ms;
  for (const e of isler.filter((x) => !x.iptal && x.at <= saat.now)) { e.iptal = true; e.f(); }
};

beforeEach(() => {
  isler = [];
  biten = [];
  saat.now = 0;
});

describe('menüde uyarı var mı', () => {
  it('uyarı ve ceza kartı görünürken ve sönerken var; bilgi ve başarı kartı sayılmaz', async () => {
    const { menuUyarisiVar, noticeMs, showNotice, stackNotices } = await import('../src/ui/notice');
    for (const tur of ['warn', 'penalty'] as const) {
      const s = sahne();
      expect(menuUyarisiVar(s)).toBe(false);
      stackNotices(s, () => false);
      showNotice(s, 'info', 'Bilgi');
      showNotice(s, 'success', 'Tamam');
      expect(menuUyarisiVar(s)).toBe(false);
      ilerle(6000);
      biten = [];
      showNotice(s, tur, 'Dikkat');
      expect(menuUyarisiVar(s)).toBe(true);
      ilerle(noticeMs('Dikkat') + 200);
      expect(menuUyarisiVar(s)).toBe(true); // sönüyor
      biten.forEach((f) => f());
      expect(menuUyarisiVar(s)).toBe(false);
    }
  });
});
