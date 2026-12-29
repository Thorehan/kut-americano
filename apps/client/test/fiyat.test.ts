import { expect, it, vi } from 'vitest';
import { PARCA_ESYA } from '@kut/core';

vi.hoisted(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }));
const { SETS, THEMES, setPrice } = await import('../src/profile');

/** Onaylı "Orta" merdivende her basamağın en ucuz ve en pahalı fiyatı. */
const ARALIK = { siradan: [2000, 5500], seyrek: [5000, 12000], nadir: [18000, 36000], efsane: [50000, 80000] } as const;
const satilan = THEMES.filter((t) => t.price > 0);

it('mağaza fiyatları basamağının aralığında; basamağın iki ucu da kullanılıyor', () => {
  for (const [d, [az, cok]] of Object.entries(ARALIK)) {
    const f = satilan.filter((t) => !t.sureli && (PARCA_ESYA[t.id] ?? 'siradan') === d).map((t) => t.price);
    expect([Math.min(...f), Math.max(...f)], d).toEqual([az, cok]);
  }
  expect(satilan.filter((t) => !t.sureli).reduce((a, t) => a + t.price, 0)).toBe(838_750);
});

it('süreli iki ıstaka Nadir fiyatında', () => {
  expect(satilan.filter((t) => t.sureli).map((t) => [t.id, t.price])).toEqual([['rack-gol-kiyisi', 28000], ['rack-sabah-buzu', 22000]]);
});

it('hiçbir parçası olmayan oyuncuya set fiyatları', () => {
  const kp = SETS.filter((s) => s.type === 'kp').map((s) => [s.id, setPrice(s).set]);
  expect(Object.fromEntries(kp)).toEqual({ 'set-gul': 16900, 'set-gece': 18400, 'set-cini': 14050, 'set-nar': 11250 });
});
