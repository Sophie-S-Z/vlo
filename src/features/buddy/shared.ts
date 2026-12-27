import { BUDDIES, cleanName, type BuddyId } from './buddies';
import { cleanCareer, finish, sortWorks, type Career, type Work } from './works';

/*
 * The buddy as it goes with the writer to other devices and into each backup (ADR 0025). The zoom, the
 * size, the panel and the home project stay on each device.
 */

export interface SharedBuddy {
  buddy: BuddyId | null;
  name: string;
  /** When the writer chose the buddy and its name, so the newer choice wins on another device. */
  namedAt: number;
  career: Career;
}

/** The one row of the `buddy` table of the library. */
export interface BuddyRow extends SharedBuddy {
  id: 'buddy';
}

const isWhole = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function cleanShared(raw: unknown): SharedBuddy {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof SharedBuddy, unknown>>;
  return {
    buddy: BUDDIES.find((b) => b.id === value.buddy)?.id ?? null,
    name: typeof value.name === 'string' ? (cleanName(value.name) ?? '') : '',
    namedAt: isWhole(value.namedAt) ? value.namedAt : 0,
    career: cleanCareer(value.career),
  };
}

/** True for a writer who never met a buddy and has nothing to keep. */
export const isEmptyBuddy = ({ buddy, career }: SharedBuddy): boolean =>
  buddy === null && career.works.length === 0 && Object.keys(career.earned).length === 0;

/** The larger value of each key of both maps. */
function larger<K extends string>(
  a: Partial<Record<K, number>>,
  b: Partial<Record<K, number>>,
): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = { ...a };
  for (const [key, value] of Object.entries(b) as [K, number][])
    out[key] = Math.max(out[key] ?? value, value);
  return out;
}

/** The newer of two choices. On the same time, the one with the larger key wins, so both ways agree. */
const newer = <T>(a: T, b: T, at: (x: T) => number, key: (x: T) => string): T =>
  at(a) !== at(b) ? (at(a) > at(b) ? a : b) : key(a) >= key(b) ? a : b;

const sum = (values: Record<string, number>) => Object.values(values).reduce((total, n) => total + n, 0);

function mergeCareers(a: Career, b: Career, buddy: BuddyId | null): Career {
  const counted = larger(a.counted, b.counted) as Record<string, number>;
  const works = new Map<string, Work>();
  for (const work of [...a.works, ...b.works]) {
    const key = `${work.buddy}:${String(work.piece)}`;
    const there = works.get(key);
    if (!there || work.on < there.on) works.set(key, work);
  }
  const joined = sortWorks([...works.values()]);
  const starts = [a.since, b.since].filter((day): day is string => day !== null).sort();
  const look = newer(
    a,
    b,
    (c) => c.lookAt,
    (c) => `${c.room}|${c.outfit ?? ''}`,
  );
  const career: Career = {
    counted,
    since: starts[0] ?? null,
    // The words that no work holds yet. Two buddies can hold the same words, so it never goes below 0.
    words: Math.max(0, sum(counted) - joined.reduce((total, work) => total + work.words, 0)),
    works: joined,
    seen: Math.min(Math.max(a.seen, b.seen), joined.length),
    earned: larger(a.earned, b.earned) as Record<string, number>,
    paid: larger(a.paid, b.paid),
    room: look.room,
    outfit: look.outfit,
    lookAt: look.lookAt,
  };
  const lastDay = Object.keys(counted).sort().at(-1);
  const done = buddy && lastDay ? finish(career, buddy, lastDay) : career;
  // The clean step takes off a room or an outfit that the joined copy does not own.
  return cleanCareer(done);
}

/** Joins two copies of the buddy with no lost work, coin or item, and no reward counted twice. */
export function mergeShared(a: SharedBuddy, b: SharedBuddy): SharedBuddy {
  const named = newer(
    a,
    b,
    (x) => x.namedAt,
    (x) => `${x.buddy ?? ''}|${x.name}`,
  );
  return {
    buddy: named.buddy,
    name: named.name,
    namedAt: named.namedAt,
    career: mergeCareers(a.career, b.career, named.buddy),
  };
}
