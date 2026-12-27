import { useCallback, useEffect, useState } from 'react';
import { isWritingTarget, keyKind } from './keys';
import { TYPING_MS } from './mood';

/** The channel on which each Vlo tab tells the buddy that the writer types. It carries no words and no text. */
export const BUDDY_CHANNEL = 'vlo:buddy';

/**
 * The time of the writer's last key: in the given windows (the tab and the buddy window), in other Vlo tabs
 * (by `BUDDY_CHANNEL`) and from the extension (`pulse`).
 */
export function useTypingPulse(windows: readonly (Window | null)[]): {
  lastKeyAt: number;
  pulse: (keys: number) => void;
} {
  // Before the first key, the buddy waits from the time the page opened, so it does not start asleep.
  const [lastKeyAt, setLastKeyAt] = useState(() => Date.now() - TYPING_MS);
  const pulse = useCallback((keys: number) => {
    if (keys > 0) setLastKeyAt(Date.now());
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isWritingTarget(event.target) && keyKind(event) !== null) pulse(1);
    };
    const live = windows.filter((w): w is Window => w !== null);
    for (const w of live) w.addEventListener('keydown', onKey, true);
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(BUDDY_CHANNEL);
    channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
      const keys = (event.data as { keys?: unknown } | null)?.keys;
      if (typeof keys === 'number') pulse(keys);
    });
    return () => {
      for (const w of live) w.removeEventListener('keydown', onKey, true);
      channel?.close();
    };
  }, [windows, pulse]);

  return { lastKeyAt, pulse };
}

/** The time now, again every `ms`, so the buddy's mood and the sprint clock move on. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, ms);
    return () => {
      clearInterval(timer);
    };
  }, [ms]);
  return now;
}
