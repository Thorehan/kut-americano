import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/layout', () => ({ GAME_W: 1280, GAME_H: 720, UI: {} }));
vi.mock('../src/textures', () => ({ TILE_W: 104, TILE_H: 144, tileKey: () => '' }));
vi.mock('../src/ui/Button', () => ({ Button: class {} }));
vi.mock('../src/ui/icons', () => ({ icon: () => '' }));
vi.mock('../src/ui/rackArt', () => ({ rackImage: () => null }));
vi.mock('../src/ui/roomRules', () => ({ resultName: () => '' }));
vi.mock('../src/ui/team', () => ({ TEAMS: [] }));
vi.mock('../src/ui/text', () => ({}));

import { meldFlow, rackLines, rowHeight, scrollPlan } from '../src/ui/finishView';

const seri = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('Biten el: satır içeriğe göre ölçülür', () => {
  it('en uzun per (13 taş) alanın genişliğine sığar', () => {
    const f = meldFlow([seri(13), seri(4), seri(9)], 358, 12, 0.3, 0.26);
    const w = 13 * (104 * f.ts + 2) - 2;
    expect(w).toBeLessThanOrEqual(358 + 0.01);
    expect(Math.max(...f.pos.map((q) => q.x + (104 * f.ts) / 2))).toBeLessThanOrEqual(358 + 0.01);
  });
  it('satır yüksekliği per satırı kadar büyür, tek satırda eskisi gibi 112', () => {
    expect(rowHeight(1, 0.3)).toBe(112);
    const h3 = rowHeight(3, 0.26);
    expect(h3).toBeGreaterThan(rowHeight(2, 0.26));
    // son per satırının altı satırın içinde kalır
    const th = 144 * 0.26;
    expect(30 + 3 * (th + 4) - 4).toBeLessThanOrEqual(h3);
  });
  it('sığmayan satırlar kaydırılır, pencere ekrandan taşmaz', () => {
    const a = scrollPlan([112, 112, 112], 68 + 168 + 66);
    expect(a.scroll).toBe(false);
    const b = scrollPlan([200, 200, 200], 68 + 213 + 66);
    expect(b.scroll).toBe(true);
    expect(b.H).toBeLessThanOrEqual(720 - 36);
    expect(b.viewH + 68 + 213 + 66).toBe(b.H);
  });
  it('20+ taşlı ıstaka iki sıraya iner, her sıra şeride sığar', () => {
    const order: (number | null)[] = [...seri(6), null, ...seri(5).map((x) => x + 10), null, ...seri(5).map((x) => x + 20), null, ...seri(5).map((x) => x + 30)];
    const r = rackLines(order, 458);
    expect(r.lines.length).toBe(2);
    expect(r.lines.flat().filter((x) => x !== null).length).toBe(21);
    for (const l of r.lines) {
      const n = l.filter((x) => x !== null).length;
      expect(n * (104 * r.scale + 2) - 2 + (l.length - n) * r.gap).toBeLessThanOrEqual(458);
      expect(l[0]).not.toBeNull();
      expect(l.at(-1)).not.toBeNull();
    }
    expect(rackLines(seri(14), 458).lines.length).toBe(1);
  });
});
