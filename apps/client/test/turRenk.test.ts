import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});

/** Beyazla karşıtlık (WCAG). */
const karsitlik = (renk: number) => {
  const [r, g, b] = [16, 8, 0].map((k) => ((renk >> k) & 255) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
};

describe('Online Maç tür yuvarlakları', () => {
  it('beyaz simge her türün renginde seçilir (en az 3:1)', async () => {
    vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
    vi.stubGlobal('window', { addEventListener: () => {} });
    const { TUR_RENK } = await import('../src/ui/onlineMac');
    for (const [tur, renk] of Object.entries(TUR_RENK)) expect(karsitlik(renk), tur).toBeGreaterThanOrEqual(3);
    vi.unstubAllGlobals();
  });
});
