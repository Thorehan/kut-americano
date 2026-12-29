import { beforeEach, describe, expect, it } from 'vitest';
import { alimPlan, dilim, ilerleme } from '../src/alimPlan';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const P = await import('../src/profile');

describe('alım anı: zaman planı', () => {
  it('sıra: jeton, parça, ışık, damga, kapanış; hiçbiri öncekinin üstüne binmez', () => {
    for (const yeni of [1, 2, 5])
      for (const jetonlu of [true, false]) {
        const p = alimPlan({ yeni, jetonlu, az: false });
        expect(p.gelis).toHaveLength(yeni);
        expect(p.jeton).toBe(jetonlu ? 0 : null);
        expect(p.isik).toBe(p.gelis[yeni - 1] + p.gelisMs);
        expect(p.damga).toBe(p.isik + p.isikMs);
        expect(p.bitis).toBeGreaterThanOrEqual(p.damga + p.damgaMs + 800);
      }
  });

  it('tek parça 2,1 saniye, beş parçalık set 2,7 saniyeyi geçmez', () => {
    expect(alimPlan({ yeni: 1, jetonlu: true, az: false }).bitis).toBe(2100);
    expect(alimPlan({ yeni: 5, jetonlu: true, az: false }).bitis).toBeLessThanOrEqual(2700);
  });

  it('az animasyon: hareket yok, her şey baştan yerinde', () => {
    const p = alimPlan({ yeni: 3, jetonlu: true, az: true });
    expect(p.jeton).toBeNull();
    for (const [bas, sure] of [...p.gelis.map((g) => [g, p.gelisMs]), [p.damga, p.damgaMs]]) expect(ilerleme(0, bas, sure)).toBe(1);
    expect(p.bitis).toBe(1600);
  });

  it('ilerleme 0-1 arasında kalır', () => {
    expect([0, 100, 150, 200, 900].map((t) => ilerleme(t, 100, 100))).toEqual([0, 0, 0.5, 1, 1]);
    expect(dilim(0.5, 0.25, 0.75)).toBe(0.5);
  });
});

describe('alım anı başlamadan kayıt tamdır', () => {
  beforeEach(() => {
    P.resetProfile();
    mem.clear();
  });

  it('tek parça: KP ve parça hemen yazılır, ikinci dokunuş ödetmez', () => {
    mem.set('kut-profile', JSON.stringify({ badgeVersion: 2, kp: 10000 }));
    expect(P.buyTheme('rack-abanoz')).toBe('ok');
    const kayit = JSON.parse(mem.get('kut-profile')!);
    expect(kayit.kp).toBe(10000 - 6500);
    expect(kayit.ownedThemes).toContain('rack-abanoz');
    expect(kayit.rackTheme).toBe('rack-abanoz');
    expect(P.buyTheme('rack-abanoz')).toBe('owned');
    expect(P.profile().kp).toBe(10000 - 6500);
  });
});
