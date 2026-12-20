import { describe, expect, it } from 'vitest';
import { nextRoundView } from '../src/view/nextRound';

const P = [{ name: 'Ali', isBot: false }, { name: 'Bot 1', isBot: true }, { name: 'Banu', isBot: false }, { name: 'Can', isBot: false }];
const on = [true, false, true, true];

describe('el sonu düğmesi', () => {
  it('kimse hazır değil / ben hazırım / başkası hazır / sayım', () => {
    expect(nextRoundView([false, false, false, false], false, on, P, null)).toEqual({ label: 'Hazırım 0/3', tone: 'go', info: '' });
    const me = nextRoundView([true, false, false, true], false, on, P, null);
    expect(me.label).toBe('Bekleniyor 2/3');
    expect(me.info).toContain('Beklenen: Banu');
    expect(nextRoundView([false, false, true, true], false, on, P, null).info).toBe('Hazır: Banu, Can · sen hazır olunca başlar');
    expect(nextRoundView([true, false, true, true], true, on, P, 2400).label).toBe('Başlıyor · 3');
  });
  it('kopan sayılmaz; maçta süre yazılır; tek insan ve eski sunucu eskisi gibi', () => {
    expect(nextRoundView([true, false, false, false], false, [true, false, false, true], P, 18_000).label).toBe('Bekleniyor 1/2 · 18');
    expect(nextRoundView([false, false, false, false], false, [true, false, false, false], P, null).label).toBe('Sonraki El');
    expect(nextRoundView(null, false, on, P, 4000)).toEqual({ label: 'Sonraki El · 4', tone: 'amber', info: '' });
  });
});
