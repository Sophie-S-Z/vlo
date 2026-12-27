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

/** The words and the characters of a day. */
export interface DayCount {
  words: number;
  chars: number;
}

export interface Batch {
  id: string;
  words: Record<string, number>;
  chars: Record<string, number>;
  keys: number;
}

/** The counts that wait, by day. The first version of the extension kept no characters. */
type Days = Record<string, { words: number; chars?: number; keys: number }>;

const PENDING = 'pending';
const IN_FLIGHT = 'inFlight';
const TOTALS = 'dayCounts';
/** The popup shows today, so the totals keep a week. */
const TOTAL_DAYS = 7;

async function read<T>(store: Store, key: string, empty: T): Promise<T> {
  const value = (await store.get(key))[key];
  return value === undefined ? empty : (value as T);
}

export async function addCounts(
  store: Store,
  day: string,
  { words, chars, keys }: DayCount & { keys: number },
): Promise<void> {
  const pending = await read<Days>(store, PENDING, {});
  const now = pending[day];
  pending[day] = {
    words: (now?.words ?? 0) + words,
    chars: (now?.chars ?? 0) + chars,
    keys: (now?.keys ?? 0) + keys,
  };
  const totals = await read<Record<string, DayCount>>(store, TOTALS, {});
  const total = totals[day];
  totals[day] = { words: (total?.words ?? 0) + words, chars: (total?.chars ?? 0) + chars };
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
    chars: Object.fromEntries(days.map(([day, tally]) => [day, tally.chars ?? 0])),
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

export async function countOf(store: Store, day: string): Promise<DayCount> {
  return (await read<Record<string, DayCount>>(store, TOTALS, {}))[day] ?? { words: 0, chars: 0 };
}

/** The words that no buddy page has taken yet. */
export async function waitingWords(store: Store): Promise<number> {
  const flying = await read<Batch | null>(store, IN_FLIGHT, null);
  const pending = await read<Days>(store, PENDING, {});
  const words = [...Object.values(flying?.words ?? {}), ...Object.values(pending).map((day) => day.words)];
  return words.reduce((sum, n) => sum + n, 0);
}
