import { db } from '@/lib/db';
import { addElsewhere, ELSEWHERE_DAY_CAP } from './elsewhere';

/*
 * The page side of the relay (design 8.5). The extension's content script on Vlo's own page posts the counts
 * to this window. The page takes a message only from its own origin and in the right shape, and it answers
 * with an ack, so the extension keeps a batch until a page has written it.
 */

/** Words by day (YYYY-MM-DD) from writing pages, and the keys that make the buddy type. */
export interface Batch {
  id: string;
  words: Record<string, number>;
  keys: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_KEYS = 100_000;
const whole = (n: unknown, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max;

export function readBatch(event: MessageEvent, origin: string): Batch | null {
  if (event.origin !== origin) return null;
  const data = event.data as Partial<Record<'source' | 'type' | 'id' | 'words' | 'keys', unknown>> | null;
  if (!data || typeof data !== 'object' || data.source !== 'vlo-extension' || data.type !== 'batch')
    return null;
  const { id, words, keys } = data;
  if (typeof id !== 'string' || id === '' || !whole(keys, MAX_KEYS)) return null;
  if (!words || typeof words !== 'object') return null;
  const days = Object.entries(words);
  if (!days.every(([day, n]) => DAY.test(day) && whole(n, ELSEWHERE_DAY_CAP))) return null;
  return { id, words: Object.fromEntries(days), keys };
}

const post = (message: Record<string, unknown>) => {
  window.postMessage({ source: 'vlo-page', ...message }, window.location.origin);
};

/** Tells the extension that this page hosts the buddy, or does no more. */
export const postHost = (on: boolean) => {
  post({ type: 'host', on });
};
export const postAck = (id: string) => {
  post({ type: 'ack', id });
};

/**
 * Writes a batch to the home project once. False when there is no home project, so the page sends no ack
 * and the extension keeps the words for later.
 */
export async function takeBatch(batch: Batch, homeId: string | null, seen: Set<string>): Promise<boolean> {
  if (homeId === null || !(await db.projects.get(homeId))) return false;
  if (seen.has(batch.id)) return true;
  // The id goes in first, so a copy of the batch that comes during the write does not write again.
  seen.add(batch.id);
  try {
    await addElsewhere(homeId, batch.words);
  } catch (problem) {
    seen.delete(batch.id);
    throw problem;
  }
  return true;
}
