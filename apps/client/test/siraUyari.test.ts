import { describe, expect, it } from 'vitest';
import { siraUyarisi } from '../src/view/siraUyari';

describe('sıra uyarısı', () => {
  it('sıra bendeyken taş çekmeden atmaya çalışana "sıranı bekle" denmez', () => {
    for (const is of ['at', 'isle', 'bitir'] as const) {
      expect(siraUyarisi(is, { cek: true, yan: true })).toBe('Önce taş çek: ortadan çek ya da soldaki taşı al.');
      expect(siraUyarisi(is, { cek: true, yan: false })).toBe('Önce ortadan taş çek.');
    }
  });
  it('sıra başkasındayken metinler eskisi gibi', () => {
    const d = { cek: false, yan: true };
    expect([siraUyarisi('at', d), siraUyarisi('isle', d), siraUyarisi('bitir', d)]).toEqual(['Taş atmak için sıranı bekle.', 'İşlemek için sıranı bekle.', 'Sıranı bekle.']);
  });
});
