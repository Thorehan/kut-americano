import { describe, expect, it } from 'vitest';
import { NoticeStack, STACK_GAP_MS } from '../src/ui/noticeStack';

const MIN = 1100;
const yeni = () => new NoticeStack<null>(MIN, 114);
const gor = (s: NoticeStack<null>) => s.shown.map((e) => e.key).join('');
const gonder = (s: NoticeStack<null>, keys: string, now: number, ms = 3000) => {
  for (const k of keys) if (!s.repeat(k, ms, now)) s.add(k, ms, 34, null);
  return s.step(now);
};

describe('ana menü bildirim yığını', () => {
  it('yenisi eskisini beklemez, altına eklenir', () => {
    const s = yeni();
    gonder(s, 'A', 0);
    gonder(s, 'B', 10);
    expect(gor(s)).toBe('AB');
    expect(s.tops()).toEqual([0, 38]);
  });

  it('üstteki süresi dolunca söner, alttakiler bir basamak yukarı çıkar', () => {
    const s = yeni();
    gonder(s, 'A', 0);
    gonder(s, 'B', 500);
    gonder(s, 'C', 900);
    expect(s.nextAt()).toBe(3000);
    expect(s.step(3000).out.map((e) => e.key)).toEqual(['A']);
    expect(gor(s)).toBe('BC');
    expect(s.tops()).toEqual([0, 38]);
  });

  it('ortadaki kapanınca yalnız altındaki kayar', () => {
    const s = yeni();
    gonder(s, 'ABC', 0);
    s.remove((e) => e.key === 'B');
    expect(gor(s)).toBe('AC');
    expect(s.tops()).toEqual([0, 38]);
  });

  it('en çok üç: dördüncü gelince en eski erken söner', () => {
    const s = yeni();
    gonder(s, 'ABC', 0);
    const r = gonder(s, 'D', 2000);
    expect(r.out.map((e) => e.key)).toEqual(['A']);
    expect(gor(s)).toBe('BCD');
  });

  it('çok kısa sürede gelenler sırada bekler: hiçbiri en az süresini görmeden kaybolmaz', () => {
    const s = yeni();
    gonder(s, 'ABCDE', 0);
    expect(gor(s)).toBe('ABC');
    const omur = new Map<string, number>();
    let now = 0;
    for (let i = 0; i < 20 && s.nextAt() !== null; i++) {
      now = s.nextAt()!;
      for (const e of s.step(now).out) omur.set(e.key, now - e.shownAt);
      expect(s.shown.length).toBeLessThanOrEqual(3);
    }
    expect([...omur.keys()].join('')).toBe('ABCDE');
    expect(Math.min(...omur.values())).toBeGreaterThanOrEqual(MIN);
    expect(omur.get('B')! - omur.get('A')!).toBe(STACK_GAP_MS);
  });

  it('yinelenen bildirim yeni kart açmaz, süresi uzar; sıradaki de çoğalmaz', () => {
    const s = yeni();
    gonder(s, 'AB', 0);
    gonder(s, 'A', 2000);
    expect(gor(s)).toBe('AB');
    expect(s.shown[0].until).toBe(5000);
    s.step(3000);
    expect(gor(s)).toBe('A');
    const q = yeni();
    gonder(q, 'ABCDD', 0);
    expect(q.queue.length).toBe(1);
  });

  it('iki satırlık kart yığını taşıracaksa üç yerine iki kart görünür', () => {
    const s = yeni();
    s.add('uzun', 3000, 60, null);
    gonder(s, 'AB', 0);
    expect(gor(s)).toBe('uzunA');
  });
});
