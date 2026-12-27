import { db } from '@/lib/db';
import { addElsewhere, ELSEWHERE_DAY_CAP } from './elsewhere';
import type { BuddyChoice } from './scene';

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
const whole = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

export function readBatch(event: MessageEvent, origin: string): Batch | null {
  if (event.origin !== origin) return null;
  const data = event.data as Partial<Record<'source' | 'type' | 'id' | 'words' | 'keys', unknown>> | null;
  if (!data || typeof data !== 'object' || data.source !== 'vlo-extension' || data.type !== 'batch')
    return null;
  const { id, words, keys } = data;
  if (typeof id !== 'string' || id === '' || !whole(keys)) return null;
  if (!words || typeof words !== 'object') return null;
  const days = Object.entries(words);
  if (!days.every(([day, n]) => DAY.test(day) && whole(n))) return null;
  // Counts that are too large are cut, not refused: a refused batch would wait in the extension for good.
  return {
    id,
    words: Object.fromEntries(days.map(([day, n]) => [day, Math.min(n as number, ELSEWHERE_DAY_CAP)])),
    keys: Math.min(keys, MAX_KEYS),
  };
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
/** Gives the extension the writer's buddy and its room, so the menu and the writing pages show the same. */
export const postLook = (look: BuddyChoice) => {
  post({ type: 'look', look });
};

const TAKEN_KEY = 'vlo:buddy-batches';
const TAKEN_MAX = 50;

/** The ids of the last batches that a buddy tab wrote. Every tab of Vlo reads the same list. */
function taken(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(TAKEN_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Writes a batch to the home project once, also when a second buddy tab gets it. False when there is no
 * home project, so the page sends no ack and the extension keeps the words for later.
 */
export async function takeBatch(batch: Batch, homeId: string | null): Promise<boolean> {
  if (homeId === null || !(await db.projects.get(homeId))) return false;
  const before = taken();
  if (before.includes(batch.id)) return true;
  // The id goes in first, so a copy of the batch that comes during the write does not write again.
  localStorage.setItem(TAKEN_KEY, JSON.stringify([...before, batch.id].slice(-TAKEN_MAX)));
  try {
    await addElsewhere(homeId, batch.words);
  } catch (problem) {
    localStorage.setItem(TAKEN_KEY, JSON.stringify(taken().filter((id) => id !== batch.id)));
    throw problem;
  }
  return true;
}
