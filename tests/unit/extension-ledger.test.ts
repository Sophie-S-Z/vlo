import { describe, expect, it } from 'vitest';
import { ack, addCounts, nextBatch, countOf, waitingWords, type Store } from '../../extension/ledger';

/* Design 8.5 and the plan's review focus 1: the counts live in storage, so a stopped worker loses none. */

function memoryStore(): Store & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    get: (key) => Promise.resolve({ [key]: data[key] }),
    set: (items) => {
      Object.assign(data, structuredClone(items));
      return Promise.resolve();
    },
  };
}

let n = 0;
const newId = () => `b${String(++n)}`;

describe('the ledger', () => {
  it('keeps the words of each day apart, in one batch', async () => {
    const store = memoryStore();
    await addCounts(store, '2026-12-26', { words: 3, chars: 20, keys: 20 });
    await addCounts(store, '2026-12-27', { words: 5, chars: 30, keys: 30 });
    await addCounts(store, '2026-12-27', { words: 2, chars: 10, keys: 10 });
    expect(await nextBatch(store, newId)).toMatchObject({
      words: { '2026-12-26': 3, '2026-12-27': 7 },
      chars: { '2026-12-26': 20, '2026-12-27': 40 },
      keys: 60,
    });
  });

  it('keeps the words in storage, so a new worker sends them', async () => {
    const store = memoryStore();
    await addCounts(store, '2026-12-27', { words: 4, chars: 9, keys: 9 });
    const again: Store = { get: store.get, set: store.set };
    expect((await nextBatch(again, newId))?.words).toEqual({ '2026-12-27': 4 });
  });

  it('sends the same batch again until the ack, and keeps the words that come after it', async () => {
    const store = memoryStore();
    await addCounts(store, '2026-12-27', { words: 4, chars: 9, keys: 9 });
    const first = await nextBatch(store, newId);
    await addCounts(store, '2026-12-27', { words: 6, chars: 12, keys: 12 });
    expect(await nextBatch(store, newId)).toEqual(first);
    await ack(store, 'not-this-one');
    expect(await nextBatch(store, newId)).toEqual(first);
    await ack(store, first?.id ?? '');
    expect(await nextBatch(store, newId)).toMatchObject({ words: { '2026-12-27': 6 }, keys: 12 });
  });

  it('sends the words that the first version of the extension left', async () => {
    const store = memoryStore();
    await store.set({ pending: { '2026-12-27': { words: 4, keys: 9 } } });
    await addCounts(store, '2026-12-27', { words: 1, chars: 6, keys: 6 });
    expect(await nextBatch(store, newId)).toMatchObject({
      words: { '2026-12-27': 5 },
      chars: { '2026-12-27': 6 },
    });
  });

  it('has no batch when nothing waits', async () => {
    expect(await nextBatch(memoryStore(), newId)).toBeNull();
  });

  it('counts the words of today for the popup', async () => {
    const store = memoryStore();
    await addCounts(store, '2026-12-26', { words: 8, chars: 9, keys: 9 });
    await addCounts(store, '2026-12-27', { words: 4, chars: 9, keys: 9 });
    const batch = await nextBatch(store, newId);
    await ack(store, batch?.id ?? '');
    await addCounts(store, '2026-12-27', { words: 1, chars: 2, keys: 2 });
    expect(await countOf(store, '2026-12-27')).toEqual({ words: 5, chars: 11 });
  });

  it('counts the words that wait for a buddy page, in a batch or not', async () => {
    const store = memoryStore();
    expect(await waitingWords(store)).toBe(0);
    await addCounts(store, '2026-12-27', { words: 5, chars: 30, keys: 30 });
    const batch = await nextBatch(store, newId);
    await addCounts(store, '2026-12-27', { words: 2, chars: 10, keys: 10 });
    expect(await waitingWords(store)).toBe(7);
    await ack(store, batch?.id ?? '');
    expect(await waitingWords(store)).toBe(2);
  });
});
