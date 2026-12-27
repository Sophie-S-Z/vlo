/*
 * The counts of the extension, in extension storage (design 8.5). A Manifest V3 worker stops after a short
 * time with no events, so nothing lives only in memory. A batch stays "in flight" until the Vlo page acks
 * it: the worker sends it again with the same id, and the page writes each id once.
 */

/** The part of `chrome.storage.local` that the ledger uses. */
export interface Store {
  get: (key: string) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
}

interface Tally {
  words: number;
  keys: number;
}

export interface Batch {
  id: string;
  words: Record<string, number>;
  keys: number;
}

type Days = Record<string, Tally>;

const PENDING = 'pending';
const IN_FLIGHT = 'inFlight';
const TOTALS = 'totals';
/** The popup shows today, so the totals keep a week. */
const TOTAL_DAYS = 7;

async function read<T>(store: Store, key: string, empty: T): Promise<T> {
  const value = (await store.get(key))[key];
  return value === undefined ? empty : (value as T);
}

export async function addWords(store: Store, day: string, words: number, keys: number): Promise<void> {
  const pending = await read<Days>(store, PENDING, {});
  const now = pending[day] ?? { words: 0, keys: 0 };
  pending[day] = { words: now.words + words, keys: now.keys + keys };
  const totals = await read<Record<string, number>>(store, TOTALS, {});
  totals[day] = (totals[day] ?? 0) + words;
  const kept = Object.fromEntries(
    Object.entries(totals)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, TOTAL_DAYS),
  );
  await store.set({ [PENDING]: pending, [TOTALS]: kept });
}

/** The batch in flight, or a new one from the words that wait. Null when nothing waits. */
export async function nextBatch(store: Store, newId: () => string): Promise<Batch | null> {
  const flying = await read<Batch | null>(store, IN_FLIGHT, null);
  if (flying) return flying;
  const pending = await read<Days>(store, PENDING, {});
  const days = Object.entries(pending);
  if (days.length === 0) return null;
  const batch: Batch = {
    id: newId(),
    words: Object.fromEntries(days.map(([day, tally]) => [day, tally.words])),
    keys: days.reduce((sum, [, tally]) => sum + tally.keys, 0),
  };
  await store.set({ [IN_FLIGHT]: batch, [PENDING]: {} });
  return batch;
}

/** The page wrote the batch: it leaves the ledger. */
export async function ack(store: Store, id: string): Promise<void> {
  const flying = await read<Batch | null>(store, IN_FLIGHT, null);
  if (flying?.id === id) await store.set({ [IN_FLIGHT]: null });
}

export async function todayWords(store: Store, day: string): Promise<number> {
  return (await read<Record<string, number>>(store, TOTALS, {}))[day] ?? 0;
}

/** The words that no buddy page has taken yet. */
export async function waitingWords(store: Store): Promise<number> {
  const flying = await read<Batch | null>(store, IN_FLIGHT, null);
  const pending = await read<Days>(store, PENDING, {});
  const words = [...Object.values(flying?.words ?? {}), ...Object.values(pending).map((day) => day.words)];
  return words.reduce((sum, n) => sum + n, 0);
}
