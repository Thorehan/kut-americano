import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/ui/notice', () => ({ showNotice: () => {} }));
vi.mock('../src/ui/text', () => ({ txt: () => ({}) }));
const { ciftOkeyDays, ciftOkeyLabel } = await import('../src/ui/ciftOkeyRozet');

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 21, 12);

describe('haftalık çift okey rozeti', () => {
  it('7 gün sürer: kalan gün yukarı yuvarlanır, son gün 1', () => {
    const until = now + 7 * DAY;
    expect(ciftOkeyDays(until, now)).toBe(7);
    expect(ciftOkeyLabel(until, false, now)).toBe('ÇİFT OKEY · 7 gün kaldı');
    expect(ciftOkeyLabel(until, true, now + 2 * DAY + 1)).toBe('ÇİFT OKEY · 5 gün');
    expect(ciftOkeyDays(until, until - 1)).toBe(1);
  });

  it('7 gün sonra kalkar; alan yoksa ya da bozuksa rozet yok', () => {
    const until = now + 7 * DAY;
    expect(ciftOkeyDays(until, until)).toBe(0);
    expect(ciftOkeyLabel(until, false, until + DAY)).toBe('');
    expect(ciftOkeyDays(undefined, now)).toBe(0);
    expect(ciftOkeyDays('yarın', now)).toBe(0);
  });
});
