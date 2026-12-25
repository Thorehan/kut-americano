import { describe, expect, it } from 'vitest';
import { PAID_ITEMS } from '@kut/core';
import { THEMES } from '../src/profile';
import { CEMRE_CERCEVE } from '../src/ui/cemreCerceve';
import { KIS_CERCEVE } from '../src/ui/kisCerceve';

/** Çizilen her noktayı toplayan sahte çizim yüzeyi. */
function noktalar(ciz: (typeof KIS_CERCEVE)[string], r: number) {
  const p: [number, number][] = [];
  const g = {
    fillStyle: () => g,
    fillCircle: (x: number, y: number, R: number) => {
      for (let i = 0; i < 180; i++) p.push([x + R * Math.cos((i * Math.PI) / 90), y + R * Math.sin((i * Math.PI) / 90)]);
      return g;
    },
    fillPoints: (l: { x: number; y: number }[]) => {
      l.forEach((a, i) => {
        const b = l[(i + 1) % l.length];
        for (let k = 0; k < 20; k++) p.push([a.x + ((b.x - a.x) * k) / 20, a.y + ((b.y - a.y) * k) / 20]);
      });
      return g;
    },
  };
  ciz(g as never, 0, 0, r, Math.max(3, r * 0.12));
  return p;
}

/** Çerçeveli dairenin yanındaki ad: yarıçap, adın sol kenarı, adın üst ve alt sınırı (dairenin ortasına göre). */
const YERLER: [string, number, number, number, number][] = [
  ['lobideki oyuncu çipi', 22, 32, -10, 10],
  ['menüdeki profil çipi', 22, 42, -23, 20],
  ['lobideki koltuk', 27, 42, -30, 30],
  ['el sonu satırı', 19, 32, -19, 20],
  ['oyuncu kartı', 40, 58, -30, 40],
];

it('ücretli yolun set dışı her çerçevesinin çizimi ve adı var', () => {
  const ids = [...PAID_ITEMS].filter((i) => i.startsWith('frame-') && i !== 'frame-kis-ustun').sort();
  const ucretsiz = ['frame-cemre', 'frame-cemre-filiz'];
  expect([...Object.keys(KIS_CERCEVE), ...Object.keys(CEMRE_CERCEVE)].filter((i) => !ucretsiz.includes(i)).sort()).toEqual(ids);
  for (const id of ucretsiz) expect([!!CEMRE_CERCEVE[id], THEMES.find((t) => t.id === id)?.ucretli], id).toEqual([true, undefined]);
  for (const id of ids) expect(THEMES.find((t) => t.id === id), id).toMatchObject({ kind: 'frame', price: 0, ucretli: true });
});

describe.each([...Object.entries(KIS_CERCEVE), ...Object.entries(CEMRE_CERCEVE)])('%s', (_, ciz) => {
  it.each(YERLER)('%s: adla arasında en az 3 birim kalır', (_yer, r, x, ust, alt) => {
    const sag = Math.max(...noktalar(ciz, r).filter(([, y]) => y >= ust && y <= alt).map(([px]) => px));
    expect(x - sag).toBeGreaterThanOrEqual(3);
  });

  it('iki yanı eşit, yukarı ve aşağı taşması sınırlı', () => {
    const p = noktalar(ciz, 50);
    const w = 6;
    expect(Math.max(...p.map(([x]) => x))).toBeCloseTo(-Math.min(...p.map(([x]) => x)), 0);
    expect(-Math.min(...p.map(([, y]) => y))).toBeLessThanOrEqual(50 + w * 4.4);
    expect(Math.max(...p.map(([, y]) => y))).toBeLessThanOrEqual(50 + w * 3.1);
  });
});
