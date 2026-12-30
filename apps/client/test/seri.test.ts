import { describe, expect, it } from 'vitest';
import type { PlayerState } from '@kut/core';
import { masaSerisi, seriYazi, siraYerleri } from '../src/seri';
import { eslesmeKisileri } from '../src/eslesme';
import { YAN } from '../src/view/koltukYer';

const p = (seat: number, ek: Partial<PlayerState> = {}) => ({ seat, name: `O${seat}`, isBot: false, ...ek }) as PlayerState;

describe('galibiyet serisi görünümü', () => {
  it('simge 3 ve üstünde; 99 üstü "99+"; bilinmiyorsa yok', () => {
    expect([undefined, null, 0, 2, 3, 99, 100, 1e6].map((n) => seriYazi(n))).toEqual([null, null, null, null, '3', '99', '99+', '99+']);
  });

  it('sunucu alan göndermezse hiçbir şey görünmez; bitmiş serinin en yükseği kalır; botta yok', () => {
    expect(masaSerisi(p(1), null)).toBeNull();
    expect(masaSerisi(p(1), { simdi: 9, en: 9 })).toBeNull(); // benim serim başkasına yazılmaz
    expect(masaSerisi(p(1, { enSeri: 6 }), null)).toEqual({ simdi: 0, en: 6 });
    expect(masaSerisi(p(2, { isBot: true, seri: 5, enSeri: 5 }), null)).toBeNull();
  });

  it('kendi koltuğumda hesabımın güncel sayısı önce gelir', () => {
    expect(masaSerisi(p(0, { seri: 4, enSeri: 7 }), { simdi: 0, en: 7 })).toEqual({ simdi: 0, en: 7 });
    expect(masaSerisi(p(0, { seri: 4, enSeri: 7 }), null)).toEqual({ simdi: 4, en: 7 });
    expect(masaSerisi(p(0), { simdi: 0, en: 0 })).toBeNull();
  });

  it('eşleşme kartında herkesin kendi serisi', () => {
    const k = eslesmeKisileri([p(0), p(1, { seri: 12, enSeri: 12 }), p(2), p(3, { enSeri: 8 })], () => 'frame-yok', 5, { simdi: 3, en: 4 });
    expect(k.map((x) => x.seri)).toEqual([3, 12, 0, 0]);
  });
});

describe('yan kartta adın altındaki sıra', () => {
  const CIFT = 22;
  const HAP99 = 46; // "99+" en geniş hap

  it('tek öğe ortada, ikisi birlikte ortalı', () => {
    expect(siraYerleri([CIFT], YAN.sira.ara)).toEqual([-11]);
    const [a, b] = siraYerleri([34, CIFT], YAN.sira.ara);
    expect(a + b + CIFT).toBeCloseTo(0);
    expect(b - a - 34).toBe(YAN.sira.ara);
    expect(siraYerleri([], YAN.sira.ara)).toEqual([]);
  });

  it('küçük hediye, "99+" ve çift okey aynı anda sığar', () => {
    const [a, b] = siraYerleri([HAP99, CIFT], YAN.sira.ara, YAN.sira.sinir);
    expect(a).toBeGreaterThanOrEqual(-YAN.w / 2 + 3); // kartın içinde
    expect(b + CIFT).toBeLessThanOrEqual(YAN.sira.hediyeX - 12 - 3); // hediye simgesinin solunda
    expect(siraYerleri([CIFT], YAN.sira.ara, YAN.sira.sinir)).toEqual([-11]); // yer varken kimse kaymaz
  });
});
