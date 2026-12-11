/** Wall-clock abstraction so systems are testable. The battle sim never uses this. */
export interface Clock {
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };

export class ManualClock implements Clock {
  constructor(private t: number) {}
  now(): number {
    return this.t;
  }
  set(t: number): void {
    this.t = t;
  }
  advance(ms: number): void {
    this.t += ms;
  }
}

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
/** Daily reset hour, local time (gacha_economy_spec.md §8). */
export const RESET_HOUR = 4;

/**
 * Identifier for the "game day" containing time t: days roll over at 04:00 local.
 * Returned as YYYY-MM-DD of the local date after shifting back by RESET_HOUR.
 */
export function gameDayKey(t: number): string {
  const d = new Date(t - RESET_HOUR * HOUR);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** True if a daily reset boundary lies between `prev` and `now`. */
export function crossedDailyReset(prev: number, now: number): boolean {
  return now > prev && gameDayKey(prev) !== gameDayKey(now);
}
