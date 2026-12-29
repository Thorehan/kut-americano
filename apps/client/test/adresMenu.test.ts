import { beforeEach, expect, it, vi } from 'vitest';

/** Hesabı taşıma işi menüye bağlıdır: menüden çıkılınca süreni geçersiz olur, dönünce yenisi başlar (gerçek `adresBak`). */
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});
const d = vi.hoisted(() => ({ isler: [] as { m: { acik: () => boolean }; bitir: () => void }[] }));
vi.mock('../src/ui/adresTasima', () => ({
  adresIsi: () => (m: { acik: () => boolean }) => new Promise<void>((bitir) => void d.isler.push({ m, bitir })),
  getirSatiri: () => false,
  hesabiniGetir: vi.fn(),
}));

beforeEach(() => {
  d.isler = [];
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
});

it('menüden çıkıp dönünce eski iş sürmez, oda bağlantısını da açmaz', async () => {
  const kapan: (() => void)[] = [];
  const m = new ((await import('../src/scenes/MenuScene')).MenuScene as unknown as new () => Record<string, unknown> & { adresBak: () => Promise<void> })();
  Object.assign(m, { sys: { isActive: () => true }, events: { once: (_: string, f: () => void) => void kapan.push(f) }, registry: { get: () => undefined } });
  const biten: string[] = [];
  void m.adresBak().then(() => biten.push('ilk'));
  expect(d.isler[0].m.acik()).toBe(true);
  kapan[0](); // oyuna girdi
  void m.adresBak().then(() => biten.push('dönüş'));
  expect(d.isler.map((i) => i.m.acik())).toEqual([false, true]);
  d.isler.forEach((i) => i.bitir());
  await new Promise((r) => setTimeout(r, 0));
  expect(biten).toEqual(['dönüş']);
});
