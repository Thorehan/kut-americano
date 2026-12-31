import { describe, expect, it } from 'vitest';
import { YanSurukle } from '../src/view/yanSurukle';

const kur = () => {
  const d = { var: true, olay: [] as string[] };
  const y = new YanSurukle<string>(
    {
      tas: () => (d.var ? { id: 7, img: 'taş', x: 200, y: 416 } : null),
      kaldir: () => d.olay.push('kalktı'),
      tasi: (_i, x, y) => d.olay.push(`${x},${y}`),
      yuva: (_x, y) => (y > 480 ? 12 : null),
      al: (id, yuva) => d.olay.push(`al ${id}→${yuva}`),
      don: (_i, bosa) => d.olay.push(bosa ? 'döndü boşa' : 'döndü'),
    },
    8,
  );
  return { d, y };
};

describe('yan taşı sürükleme', () => {
  it('taş tutulduğu yerden parmağı izler, ıstakaya bırakılınca o yuvaya alınır', () => {
    const { d, y } = kur();
    y.basti(1, 210, 420);
    y.kaydi(1, 214, 424);
    expect([d.olay, y.tutulan]).toEqual([[], null]); // dokunma payı
    y.kaydi(1, 400, 560);
    expect(y.tutulan).toBe(7);
    y.birakti(1, 400, 560);
    expect(d.olay).toEqual(['kalktı', '390,556', 'al 7→12']);
    expect(y.tutulan).toBe(null);
  });

  it('ıstaka dışına bırakılan taş döner; dokunuş ve başka parmak sürükleme sayılmaz', () => {
    const { d, y } = kur();
    y.basti(1, 200, 416);
    y.birakti(1, 202, 416);
    y.basti(1, 200, 416);
    y.kaydi(2, 400, 560);
    y.birakti(2, 400, 560);
    expect(d.olay).toEqual([]);
    y.kaydi(1, 600, 300);
    y.birakti(1, 600, 300);
    expect(d.olay.pop()).toBe('döndü boşa');
  });

  it('taş alınamaz olunca (süre doldu) sürükleme biter, bırakış hamle yapmaz', () => {
    const { d, y } = kur();
    y.basti(1, 200, 416);
    y.kaydi(1, 400, 560);
    y.bak();
    expect(y.tutulan).toBe(7);
    d.var = false;
    y.bak();
    y.birakti(1, 400, 560);
    expect(d.olay.slice(2)).toEqual(['döndü']);
    y.basti(1, 200, 416);
    y.kaydi(1, 400, 560);
    expect(d.olay.length).toBe(3);
  });
});
