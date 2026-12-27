import { describe, expect, it } from 'vitest';
import { ack, addWords, nextBatch, todayWords, waitingWords, type Store } from '../../extension/ledger';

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
    await addWords(store, '2026-12-26', 3, 20);
    await addWords(store, '2026-12-27', 5, 30);
    await addWords(store, '2026-12-27', 2, 10);
    expect(await nextBatch(store, newId)).toMatchObject({
      words: { '2026-12-26': 3, '2026-12-27': 7 },
      keys: 60,
    });
  });

  it('keeps the words in storage, so a new worker sends them', async () => {
    const store = memoryStore();
    await addWords(store, '2026-12-27', 4, 9);
    const again: Store = { get: store.get, set: store.set };
    expect((await nextBatch(again, newId))?.words).toEqual({ '2026-12-27': 4 });
  });

  it('sends the same batch again until the ack, and keeps the words that come after it', async () => {
    const store = memoryStore();
    await addWords(store, '2026-12-27', 4, 9);
    const first = await nextBatch(store, newId);
    await addWords(store, '2026-12-27', 6, 12);
    expect(await nextBatch(store, newId)).toEqual(first);
    await ack(store, 'not-this-one');
    expect(await nextBatch(store, newId)).toEqual(first);
    await ack(store, first?.id ?? '');
    expect(await nextBatch(store, newId)).toMatchObject({ words: { '2026-12-27': 6 }, keys: 12 });
  });

  it('has no batch when nothing waits', async () => {
    expect(await nextBatch(memoryStore(), newId)).toBeNull();
  });

  it('counts the words of today for the popup', async () => {
    const store = memoryStore();
    await addWords(store, '2026-12-26', 8, 9);
    await addWords(store, '2026-12-27', 4, 9);
    const batch = await nextBatch(store, newId);
    await ack(store, batch?.id ?? '');
    await addWords(store, '2026-12-27', 1, 2);
    expect(await todayWords(store, '2026-12-27')).toBe(5);
  });

  it('counts the words that wait for a buddy page, in a batch or not', async () => {
    const store = memoryStore();
    expect(await waitingWords(store)).toBe(0);
    await addWords(store, '2026-12-27', 5, 30);
    const batch = await nextBatch(store, newId);
    await addWords(store, '2026-12-27', 2, 10);
    expect(await waitingWords(store)).toBe(7);
    await ack(store, batch?.id ?? '');
    expect(await waitingWords(store)).toBe(2);
  });
});
