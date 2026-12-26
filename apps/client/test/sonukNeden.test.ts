import { describe, expect, it } from 'vitest';
import { type MasaDugmesi, type SonukHal, sonukNeden } from '../src/view/sonukNeden';

const H: SonukHal = { oyunda: true, sira: true, cek: false, yan: false, secili: 0, hazir: 0, buSiraAcildi: false, cift: false };
const n = (d: MasaDugmesi, h: Partial<SonukHal> = {}) => sonukNeden(d, { ...H, ...h });

describe('sönük masa düğmesinin nedeni', () => {
  it('sıra bendeyken yapılacak işi söyler', () => {
    expect(n('group')).toBe('Önce per olacak taşları seç.');
    expect(n('cancel')).toBe('Geri alınacak per yok.');
    expect(n('lay')).toBe("Önce taşları seç, Per Ekle'ye bas.");
    expect(n('lay', { hazir: 1, buSiraAcildi: true })).toBe('Kuralı açtığın sırada başka per inmez.');
    expect(n('discard')).toBe('Önce atacağın taşı seç.');
    expect(n('discard', { secili: 3 })).toBe('Atmak için tek taş seç.');
  });
  it('taş çekilmediyse ya da sıra başkasındaysa bugünkü sıra uyarısı', () => {
    expect(n('discard', { sira: false, cek: true, yan: true })).toBe('Önce taş çek: ortadan çek ya da soldaki taşı al.');
    expect(n('lay', { sira: false, cek: true })).toBe('Önce ortadan taş çek.');
    expect(n('discard', { sira: false, secili: 1 })).toBe('Taş atmak için sıranı bekle.');
    expect(n('lay', { sira: false, hazir: 2 })).toBe('Sıranı bekle.');
  });
  it('hazırlık düğmeleri sıra beklemez', () => {
    expect(n('group', { sira: false })).toBe('Önce per olacak taşları seç.');
    expect(n('cancel', { sira: false })).toBe('Geri alınacak per yok.');
  });
  it("Çift Eli açılmadan önce sözler düğmedeki gibi 'çift' der", () => {
    expect([n('group', { cift: true }), n('cancel', { cift: true }), n('lay', { cift: true })]).toEqual([
      'Önce çift olacak iki taşı seç.',
      'Geri alınacak çift yok.',
      "Önce taşları seç, Çift Ekle'ye bas.",
    ]);
  });
  it('taş dağıtılırken ve el bitince hiçbir düğme konuşmaz', () => {
    for (const d of ['group', 'cancel', 'lay', 'discard'] as const) expect(n(d, { oyunda: false, sira: false })).toBeNull();
  });
});
