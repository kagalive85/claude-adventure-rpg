import { describe, expect, it } from 'vitest';
import { HOUR, crossedDailyReset, gameDayKey } from '../src/core/clock';

const local = (y: number, m: number, d: number, h: number, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();

describe('daily reset at 04:00 local', () => {
  it('treats 03:59 as the previous game day', () => {
    expect(gameDayKey(local(2026, 12, 11, 3, 59))).toBe('2026-12-10');
    expect(gameDayKey(local(2026, 12, 11, 4, 0))).toBe('2026-12-11');
  });

  it('detects crossing the boundary', () => {
    const before = local(2026, 12, 11, 3, 30);
    expect(crossedDailyReset(before, before + HOUR)).toBe(true);
    expect(crossedDailyReset(before, before + 10 * 60_000)).toBe(false);
  });

  it('ignores backwards time', () => {
    const t = local(2026, 12, 11, 12);
    expect(crossedDailyReset(t, t - 2 * 24 * HOUR)).toBe(false);
  });
});
