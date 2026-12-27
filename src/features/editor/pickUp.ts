import type { Place } from './places';

/*
 * The line "You stopped at" (Phase 23, Task B1, decision K4). A writer who comes back to an item after
 * 8 hours sees the last sentence before the caret, so the thread of the text comes back at once.
 */

/** A writer away this long gets the line. */
export const GREET_AFTER_MS = 8 * 60 * 60 * 1000;
/** The longest line, in characters. A longer sentence keeps its end, after an ellipsis. */
const MAX_LENGTH = 160;

const sentences = new Intl.Segmenter(undefined, { granularity: 'sentence' });

/** True when the item has a place on this device that is more than 8 hours old. */
export function shouldGreet(place: Place | undefined, now: number): boolean {
  return place !== undefined && Number.isFinite(place.at) && now - place.at > GREET_AFTER_MS;
}

/**
 * The sentence where the writer stopped, from the text before the caret, finished or not. A line break ends
 * a sentence, so a poem gives its last line. Null when the text before the caret has no words.
 */
export function lastSentence(before: string): string | null {
  const line = before
    .split('\n')
    .map((part) => part.trim())
    .filter(Boolean)
    .at(-1);
  if (line === undefined) return null;
  const last =
    [...sentences.segment(line)]
      .map((part) => part.segment.trim())
      .filter(Boolean)
      .at(-1) ?? line;
  return last.length > MAX_LENGTH ? `…${last.slice(-(MAX_LENGTH - 1)).trimStart()}` : last;
}
