import { db } from '@/lib/db';
import { addElsewhere, ELSEWHERE_DAY_CAP, ELSEWHERE_DAY_CHARS_CAP } from './elsewhere';
import type { BuddyChoice } from './scene';

/*
 * The page side of the relay (design 8.5). The extension's content script on Vlo's own page posts the counts
 * to this window. The page takes a message only from its own origin and in the right shape, and it answers
 * with an ack, so the extension keeps a batch until a page has written it.
 */

/** Words and characters by day (YYYY-MM-DD) from writing pages, and the keys that make the buddy type. */
export interface Batch {
  id: string;
  words: Record<string, number>;
  chars: Record<string, number>;
  keys: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_KEYS = 100_000;
const whole = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

/** The counts of each day, cut at `cap`, or null in the wrong shape. A refused batch would wait for good. */
function readDays(raw: unknown, cap: number): Record<string, number> | null {
  if (!raw || typeof raw !== 'object') return null;
  const days: Record<string, number> = {};
  for (const [day, n] of Object.entries(raw)) {
    if (!DAY.test(day) || !whole(n)) return null;
    days[day] = Math.min(n, cap);
  }
  return days;
}

export function readBatch(event: MessageEvent, origin: string): Batch | null {
  if (event.origin !== origin) return null;
  const data = event.data as Partial<Record<'source' | 'type' | keyof Batch, unknown>> | null;
  if (!data || typeof data !== 'object' || data.source !== 'vlo-extension' || data.type !== 'batch')
    return null;
  const { id, keys } = data;
  const words = readDays(data.words, ELSEWHERE_DAY_CAP);
  // The first version of the extension sends no characters.
  const chars = readDays(data.chars ?? {}, ELSEWHERE_DAY_CHARS_CAP);
  if (typeof id !== 'string' || id === '' || !whole(keys) || !words || !chars) return null;
  return { id, words, chars, keys: Math.min(keys, MAX_KEYS) };
}

/** True when the extension asks the page to say again that it shows the buddy. */
export function isHello(event: MessageEvent, origin: string): boolean {
  const data = event.data as Partial<Record<'source' | 'type', unknown>> | null;
  return event.origin === origin && data?.source === 'vlo-extension' && data.type === 'hello';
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
    await addElsewhere(homeId, batch.words, batch.chars);
  } catch (problem) {
    localStorage.setItem(TAKEN_KEY, JSON.stringify(taken().filter((id) => id !== batch.id)));
    throw problem;
  }
  return true;
}
