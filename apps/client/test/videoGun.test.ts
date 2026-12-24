import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VIDEO_DAILY_LIMIT, countVideo, profile, videoDay, videosLeft } from '../src/profile';

describe('video sayacının günü', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('İstanbul gece yarısında değişir, cihaz saatine bakmaz', () => {
    expect(videoDay(Date.UTC(2026, 11, 31, 20, 59, 59))).toBe('2026-12-31');
    expect(videoDay(Date.UTC(2026, 11, 31, 21, 0, 0))).toBe('2027-1-1');
  });

  it('23:59 hakkı biter, 00:00 beş hak yeniden gelir', () => {
    vi.setSystemTime(Date.UTC(2026, 11, 24, 20, 59));
    profile().videos = { day: '', count: 0 };
    for (let i = 0; i < VIDEO_DAILY_LIMIT; i++) countVideo();
    expect(videosLeft()).toBe(0);
    vi.setSystemTime(Date.UTC(2026, 11, 24, 21, 0));
    expect(videosLeft()).toBe(VIDEO_DAILY_LIMIT);
    countVideo();
    expect(profile().videos).toEqual({ day: '2026-12-25', count: 1 });
  });
});
