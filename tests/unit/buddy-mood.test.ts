import { describe, expect, it } from 'vitest';
import { moodAt, NUDGE_MS, showNudge, SLEEP_MS } from '@/features/buddy/mood';

describe('moodAt', () => {
  const at = (lastKeyAt: number | null, now: number, cheerUntil = 0) => moodAt({ lastKeyAt, now, cheerUntil });

  it('sleeps before the first key', () => {
    expect(at(null, 5_000)).toBe('sleeping');
  });

  it('types just after a key, waits after that, and sleeps after a minute', () => {
    expect(at(0, 1_000)).toBe('typing');
    expect(at(0, 2_000)).toBe('idle');
    expect(at(0, SLEEP_MS - 1)).toBe('idle');
    expect(at(0, SLEEP_MS)).toBe('sleeping');
  });

  it('cheers until the cheer ends', () => {
    expect(at(0, 1_000, 3_000)).toBe('cheer');
    expect(at(null, 1_000, 3_000)).toBe('cheer');
    expect(at(0, 3_000, 3_000)).toBe('idle');
  });
});

describe('showNudge', () => {
  it('shows one bubble after ten minutes of sleep', () => {
    expect(showNudge(0, SLEEP_MS + NUDGE_MS - 1, false)).toBe(false);
    expect(showNudge(0, SLEEP_MS + NUDGE_MS, false)).toBe(true);
    expect(showNudge(0, SLEEP_MS + NUDGE_MS, true)).toBe(false);
    expect(showNudge(null, SLEEP_MS + NUDGE_MS, false)).toBe(false);
  });
});
