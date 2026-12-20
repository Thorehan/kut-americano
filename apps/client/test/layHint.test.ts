import { describe, expect, it } from 'vitest';
import { layWaitText } from '../src/view/layHint';

const base = { opened: false, need: 2, ok: [true], rule: "4'lü Küt + 4'lü Seri" };

describe('yere inemeyen hazırlıkta şerit yazısı', () => {
  it('el açıkken bozuk per: düzeltmeyi söyler', () => {
    expect(layWaitText({ ...base, opened: true, ok: [true, false] })).toBe('Per tamam değil · taş ekle ya da "Geri Al"');
  });
  it('kuralın bir peri hazır: kalanını ister', () => {
    expect(layWaitText(base)).toBe('1/2 per hazır · kalanını da ekle');
  });
  it('kurala uymayan grup ya da fazla per: kuralı yazar', () => {
    expect(layWaitText({ ...base, ok: [false] })).toContain("Kural tamam değil (4'lü Küt + 4'lü Seri)");
    expect(layWaitText({ ...base, ok: [true, true, true] })).toContain('Kural tamam değil');
  });
  it('Çift Eli: kaç çift hazır', () => {
    expect(layWaitText({ ...base, pairs: 5, need: 0, ok: [true, true, true] })).toBe('3/5 çift hazır · 5 çiftle açılır');
    expect(layWaitText({ ...base, pairs: 5, need: 0, ok: [true, true, true, true, true, true] })).toContain('fazlasını geri al');
  });
  it('hiçbir durumda "a bas" demez', () => {
    for (const opened of [true, false]) for (const ok of [[true], [false], [true, true]]) expect(layWaitText({ ...base, opened, ok })).not.toContain('bas');
  });
});
