import { describe, expect, it } from 'vitest';
import { DAVET_DERINLIK, DAVET_H, DAVET_Y, davetAnahtari, davetYeri } from '../src/view/davetKarti';

const inv = (code: string, exp: number, n = 2) => ({ ref: 'A', card: null, room: { code, mode: 'solo' as const, length: 'short' as const, n }, exp });

describe('menüdeki çağrı kartı', () => {
  it('aynı çağrıda kart yeniden kurulmaz (bağlantı tazelenince aynı mesaj yine gelir)', () => {
    expect(davetAnahtari(inv('KUT1', 100))).toBe(davetAnahtari(inv('KUT1', 100)));
  });
  it('aynı arkadaşın yeni odası, yeni süresi ya da kişi sayısı kartı yeniler', () => {
    const k = [inv('KUT1', 100), inv('KUT2', 100), inv('KUT1', 200), inv('KUT1', 100, 3), undefined].map(davetAnahtari);
    expect(new Set(k).size).toBe(5);
  });
  it('menü pencerelerinin (1000–1100) üstünde, onay kutularının (1200+) altında', () => {
    expect(DAVET_DERINLIK).toBeGreaterThan(1100);
    expect(DAVET_DERINLIK).toBeLessThan(1200);
  });
  it('pencere açıkken ekranın üstünde, ortada ve sekmelerin (82) yukarısında; kapanınca eski yerinde', () => {
    const p = davetYeri(true, 1280);
    const ust = p.y + DAVET_Y * p.scale;
    expect(ust).toBeGreaterThanOrEqual(0);
    expect(ust + DAVET_H * p.scale).toBeLessThan(82);
    expect(p.x + 640 * p.scale).toBeCloseTo(640);
    expect(davetYeri(false, 1280)).toEqual({ x: 0, y: 0, scale: 1 });
  });
});
