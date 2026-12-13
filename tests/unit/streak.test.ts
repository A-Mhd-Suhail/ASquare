import { describe, expect, it } from 'vitest';
import { bestStreak, currentStreak } from '@/lib/games/streak';

describe('daily streak', () => {
  it('counts days in a row, across a month end, and waits until the day is over', () => {
    const days = ['2026-11-29', '2026-11-30', '2026-12-01'];
    expect(currentStreak(days, '2026-12-01')).toBe(3);
    expect(currentStreak(days, '2026-12-02')).toBe(3);
    expect(currentStreak(days, '2026-12-03')).toBe(0);
  });
  it('remembers the longest run', () => {
    expect(bestStreak(['2026-01-01', '2026-01-02', '2026-01-03', '2026-02-10'])).toBe(3);
    expect(bestStreak([])).toBe(0);
  });
});
