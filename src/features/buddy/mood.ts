import type { Mood } from './buddies';

/** The buddy types for this long after a key. */
export const TYPING_MS = 1_500;
/** The buddy falls asleep after a minute with no key. */
export const SLEEP_MS = 60_000;
/** After ten minutes of sleep, the buddy asks once for a line. */
export const NUDGE_MS = 600_000;

export function moodAt({
  lastKeyAt,
  now,
  cheerUntil,
}: {
  lastKeyAt: number | null;
  now: number;
  cheerUntil: number;
}): Mood {
  if (now < cheerUntil) return 'cheer';
  if (lastKeyAt === null) return 'sleeping';
  const quiet = now - lastKeyAt;
  if (quiet < TYPING_MS) return 'typing';
  return quiet < SLEEP_MS ? 'idle' : 'sleeping';
}

/** True when the buddy has slept for ten minutes and has not asked yet in this sleep. */
export function showNudge(lastKeyAt: number | null, now: number, shown: boolean): boolean {
  return !shown && lastKeyAt !== null && now - lastKeyAt >= SLEEP_MS + NUDGE_MS;
}
