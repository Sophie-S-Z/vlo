import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepBuddy, startKeeper } from '@/features/buddy/keeper';
import { buddyStore } from '@/features/buddy/settings';
import { cleanShared } from '@/features/buddy/shared';
import { advance, careerStore, cleanCareer, coinsOf } from '@/features/buddy/works';
import { db } from '@/lib/db';

/* Phase 23, Task A3 (ADR 0027): the keeper copies the buddy between localStorage and the library. */

const day = '2026-12-27';
const reload = () => {
  careerStore.reload();
  buddyStore.reload();
};

beforeEach(async () => {
  localStorage.clear();
  reload();
  await db.open();
  await db.buddy.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the keeper', () => {
  it('copies a new work to the library', async () => {
    buddyStore.set({ ...buddyStore.get(), buddy: 'bunny', name: 'Clover', namedAt: 5 });
    careerStore.set(advance(cleanCareer(null), { [day]: 310 }, 'bunny', day));
    await keepBuddy(db);
    const row = await db.buddy.get('buddy');
    expect(row).toMatchObject({ buddy: 'bunny', name: 'Clover', namedAt: 5 });
    expect(row?.career.works).toHaveLength(1);
  });

  it('brings a synced row into the stores', async () => {
    const synced = cleanShared({
      buddy: 'kitten',
      name: 'Miso',
      namedAt: 9,
      career: advance(cleanCareer(null), { [day]: 700 }, 'kitten', day),
    });
    await db.buddy.put({ id: 'buddy', ...synced });
    await keepBuddy(db);
    expect(buddyStore.get()).toMatchObject({ buddy: 'kitten', name: 'Miso', namedAt: 9 });
    expect(careerStore.get().works).toHaveLength(2);
    expect(coinsOf(careerStore.get())).toBe(60);
    // The stores keep it after a reload, as after a new visit.
    reload();
    expect(careerStore.get().works).toHaveLength(2);
  });

  it('writes no row when nothing changed', async () => {
    buddyStore.set({ ...buddyStore.get(), buddy: 'bunny', name: 'Clover', namedAt: 5 });
    await keepBuddy(db);
    const put = vi.spyOn(db.buddy, 'put');
    await keepBuddy(db);
    await keepBuddy(db);
    expect(put).not.toHaveBeenCalled();
  });

  it('makes no row for a writer who never met a buddy', async () => {
    await keepBuddy(db);
    expect(await db.buddy.count()).toBe(0);
  });

  it('keeps the coins of a store from before Phase 23', async () => {
    localStorage.setItem('vlo:buddy', JSON.stringify({ buddy: 'bear', name: 'Honey' }));
    localStorage.setItem('vlo:buddy-works', JSON.stringify({ coins: 75, owned: ['glasses'], works: [] }));
    reload();
    await keepBuddy(db);
    const row = await db.buddy.get('buddy');
    expect(row && coinsOf(row.career)).toBe(75);
    expect(row?.career.paid).toEqual({ glasses: 60 });
  });

  it('copies a change of the stores after a short wait', async () => {
    vi.useFakeTimers();
    const stop = startKeeper(db);
    buddyStore.set({ ...buddyStore.get(), buddy: 'ghost', name: 'Boo', namedAt: 3 });
    await vi.advanceTimersByTimeAsync(2_500);
    vi.useRealTimers();
    await vi.waitFor(async () => {
      expect((await db.buddy.get('buddy'))?.name).toBe('Boo');
    });
    stop();
  });

  it('goes on when the browser refuses storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    await db.buddy.put({
      id: 'buddy',
      ...cleanShared({ buddy: 'penguin', name: 'Pebble', namedAt: 2, career: null }),
    });
    await expect(keepBuddy(db)).resolves.toBeUndefined();
    expect(buddyStore.get().name).toBe('Pebble');
  });
});
