import { describe, expect, it } from 'vitest';
import type { PlayerState } from '@kut/core';
import { eslesmeKisileri, eslesmeVar } from '../src/eslesme';

const p = (seat: number, ek: Partial<PlayerState> = {}) => ({ seat, name: `Oyuncu ${seat}`, isBot: false, color: 0x111111, card: { level: 5 + seat, badges: 0, games: 1, wins: 0 }, ...ek }) as PlayerState;
const cer = (i: number) => (i === 2 ? 'frame-lale' : 'frame-yok');

describe('eşleşme kartı', () => {
  it('dört insan: ad, çerçeve ve seviye; kendi seviyem güncel profilden', () => {
    const k = eslesmeKisileri([0, 1, 2, 3].map((i) => p(i)), cer, 12);
    expect(k.map((x) => x.seviye)).toEqual([12, 6, 7, 8]);
    expect(k[2]).toMatchObject({ ad: 'Oyuncu 2', cerceve: 'frame-lale', ben: false });
    expect(k[0].ben).toBe(true);
  });
  it('masada bot varsa seviye kimsede yazılmaz, renk ötekiler gibi', () => {
    const k = eslesmeKisileri([p(0), p(1), p(2), p(3, { isBot: true, color: 0x4a4f57 })], cer, 12);
    expect(k.every((x) => x.seviye === null)).toBe(true);
    expect(k[3].renk).not.toBe(0x4a4f57);
  });
  it('kartı gelmeyen oyuncu varsa da seviye yazılmaz', () => {
    expect(eslesmeKisileri([p(0), p(1), p(2, { card: undefined }), p(3)], cer, 12).every((x) => x.seviye === null)).toBe(true);
  });
  it('yalnız Maç Ara oyununun ilk elinin başında', () => {
    const o = { mac: true, yeni: true, el: 0, biten: 0 };
    expect(eslesmeVar(o)).toBe(true);
    expect(eslesmeVar({ ...o, mac: false })).toBe(false); // arkadaş odası
    expect(eslesmeVar({ ...o, yeni: false })).toBe(false); // maça dönüş
    expect(eslesmeVar({ ...o, el: 1, biten: 1 })).toBe(false);
  });
});
