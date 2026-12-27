import { liveQuery } from 'dexie';
import { db, type VloDb } from '@/lib/db';
import { buddyStore } from './settings';
import { cleanShared, mergeShared, type SharedBuddy } from './shared';
import { careerStore } from './works';

/*
 * The keeper (Phase 23, Task A3, ADR 0025). The buddy screens read and write two localStorage stores. The
 * keeper copies them into the `buddy` row of the library, which sync and the backup carry, and copies a row
 * from another device or a backup back into the stores. Each copy is a merge, so nothing goes away.
 */

/** The wait after a change of the stores, so a run of changes makes one write. */
const QUIET = 2_000;

function onDevice(): SharedBuddy {
  careerStore.reload();
  buddyStore.reload();
  const { buddy, name, namedAt } = buddyStore.get();
  return cleanShared({ buddy, name, namedAt, career: careerStore.get() });
}

const same = (a: SharedBuddy, b: SharedBuddy) => JSON.stringify(a) === JSON.stringify(b);
const isEmpty = ({ buddy, career }: SharedBuddy) =>
  buddy === null && career.works.length === 0 && Object.keys(career.earned).length === 0;

/** One copy both ways. It writes only what the merge changed. */
export async function keepBuddy(database: VloDb = db): Promise<void> {
  const row = await database.buddy.get('buddy');
  const here = onDevice();
  const there = row ? cleanShared(row) : null;
  const joined = there ? mergeShared(here, there) : here;
  if (!(there ? same(joined, there) : isEmpty(joined))) await database.buddy.put({ id: 'buddy', ...joined });
  if (same(joined, here)) return;
  careerStore.set(joined.career);
  buddyStore.set({ ...buddyStore.get(), buddy: joined.buddy, name: joined.name, namedAt: joined.namedAt });
}

/** Keeps the stores and the library row together until the returned stop runs. */
export function startKeeper(database: VloDb = db): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = Promise.resolve();
  const run = () => {
    running = running.then(() => keepBuddy(database)).catch(() => undefined);
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(run, QUIET);
  };
  const stops = [careerStore.subscribe(later), buddyStore.subscribe(later)];
  const rows = liveQuery(() => database.buddy.get('buddy')).subscribe({ next: run, error: () => undefined });
  return () => {
    clearTimeout(timer);
    for (const stop of stops) stop();
    rows.unsubscribe();
  };
}
