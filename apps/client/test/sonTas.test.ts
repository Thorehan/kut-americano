import { describe, expect, it } from 'vitest';
import { sonTasAdim, sonTasMs, sonTasYol } from '../src/view/sonTas';

const uc = (kareler: (i: number) => number, ms: number) => {
  let t = 0;
  let once = 0;
  let sicrama = 0;
  let kare = 0;
  while (t < ms) {
    t = sonTasAdim(t, kareler(kare++), ms);
    const y = sonTasYol(t, ms);
    sicrama = Math.max(sicrama, y - once);
    once = y;
  }
  return { sicrama, kare, son: once };
};

describe('son taşın uçuşu', () => {
  it('süre uzaklıkla artar, yarım saniyeyi az aşar; animasyon azsa kısadır', () => {
    expect(sonTasMs(80, false)).toBeLessThan(sonTasMs(640, false));
    expect(sonTasMs(5000, false)).toBeLessThanOrEqual(520);
    expect(sonTasMs(640, true)).toBeLessThan(sonTasMs(80, false));
  });

  it('takılan kare yolu yutmaz: taş ışınlanmaz, yerine tam varır', () => {
    const takilan = uc((i) => (i === 0 || i === 5 ? 450 : 16), 520);
    expect(takilan.sicrama).toBeLessThan(0.2);
    expect(takilan.son).toBe(1);
    const yavas = uc(() => 120, 520); // her karesi ağır cihaz
    expect(yavas.kare).toBeGreaterThanOrEqual(10);
    expect(yavas.son).toBe(1);
  });
});
