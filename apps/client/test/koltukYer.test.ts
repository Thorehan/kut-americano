import { describe, expect, it } from 'vitest';
import { HALKA_DIS, UST, YAN } from '../src/view/koltukYer';

/** "AÇMADI" 13 punto en geniş durum yazısı (ölçülen 58), rozetin koyu kenarı 1,5. */
const ACMADI = 58;
type Kutu = { x: number; y: number; w: number; h: number };
const uzaklik = (k: Kutu, p: { x: number; y: number }) => Math.hypot(Math.max(k.x - p.x, 0, p.x - k.x - k.w), Math.max(k.y - p.y, 0, p.y - k.y - k.h));
const rozet = (y: typeof YAN | typeof UST): Kutu => {
  const w = ACMADI + y.rozet.pay + 3;
  return { x: y.rozet.x - w / 2, y: y.rozet.y - 11.5, w, h: 23 };
};

describe('rakip kartının yerleşimi', () => {
  it('kart ölçüleri aynı: masadaki komşular ve dokunma alanı kaymaz', () => {
    expect([YAN.w, YAN.h, UST.w, UST.h]).toEqual([140, 154, 290, 62]);
  });

  it('süre halkası kartın içinde; mini ıstaka ve AÇMADI rozeti halkaya değmez', () => {
    expect(YAN.avatar.x - HALKA_DIS).toBeGreaterThan(-YAN.w / 2);
    expect(YAN.avatar.y - HALKA_DIS).toBeGreaterThan(-YAN.h / 2);
    for (const y of [YAN, UST]) {
      expect(uzaklik(rozet(y), y.avatar)).toBeGreaterThan(HALKA_DIS + 1);
      expect(uzaklik(y.istaka, y.avatar)).toBeGreaterThan(HALKA_DIS);
    }
  });

  it('AÇMADI rozeti kartın kenarından en az 3 birim içeride, mini ıstakaya değmez', () => {
    const r = rozet(YAN);
    expect(YAN.w / 2 - r.x - r.w).toBeGreaterThanOrEqual(3);
    expect(r.y - YAN.istaka.y - YAN.istaka.h).toBeGreaterThanOrEqual(2);
    const u = rozet(UST);
    expect(UST.h / 2 - u.y - u.h).toBeGreaterThanOrEqual(3);
    expect(UST.ad.x - u.x - u.w).toBeGreaterThanOrEqual(4);
  });

  it('küçük hediye etiketi taş sayısını, durumu ve puan şeridini örtmez', () => {
    // simge 24, yanında en çok "×99+"
    const t = { x: YAN.sira.hediyeX - 12, y: YAN.sira.hediyeY - 12, w: 26 + 28, h: 24 };
    const r = rozet(YAN);
    expect(t.y).toBeGreaterThan(r.y + r.h);
    expect(t.y + t.h).toBeLessThanOrEqual(YAN.serit.y);
    expect(t.x + t.w).toBeLessThanOrEqual(YAN.w / 2 - 1.5);
    expect(t.x).toBeGreaterThan(9.5 * 1.18 + 2); // ortadaki çift okey rozeti
  });
});
