import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { localStore, useLocalStore } from '@/app/localStore';
import { dayKey } from '@/features/progress/streaks';
import { db, type Project } from '@/lib/db';
import { BUDDIES, buddyOf, type BuddyId } from './buddies';
import { itemOf, ITEMS, type Item, type ItemId, type OutfitId, type RoomId } from './items';
import { PIECES } from './pieces';
import type { Scene } from './scene';

/*
 * The buddy's own works (plan docs/plans/phase-22-part-2.md, ADR 0023). The words of the writer move the
 * buddy's work. A finished work goes on the shelf, gives coins, and can open a room or an outfit. This
 * device keeps it all in localStorage.
 */

export interface Work {
  buddy: BuddyId;
  /** The place of the work among the works of this buddy, from 0. */
  piece: number;
  words: number;
  /** The local day on which the buddy finished it, as YYYY-MM-DD. */
  on: string;
}

export interface Career {
  /** The words that the buddy counted on each day: the highest count that it saw. */
  counted: Record<string, number>;
  /** The first day that counts. Null before the first count. */
  since: string | null;
  /** The words of the work in progress. */
  words: number;
  works: Work[];
  /** The number of finished works that the writer looked at and put on the shelf. */
  seen: number;
  /**
   * The coins of each reward, by an id such as `work:bunny:3`. Two devices that get the same reward keep it
   * one time (ADR 0027).
   */
  earned: Record<string, number>;
  /** The items that the writer bought, with the price of the day of the buy. */
  paid: Partial<Record<ItemId, number>>;
  room: RoomId;
  outfit: OutfitId | null;
  /** When the writer last changed the room or the outfit, so the newer choice wins on another device. */
  lookAt: number;
}

const NEW: Career = {
  counted: {},
  since: null,
  words: 0,
  works: [],
  seen: 0,
  earned: {},
  paid: {},
  room: 'study',
  outfit: null,
  lookAt: 0,
};

const sum = (values: Readonly<Record<string, number | undefined>>) =>
  Object.values(values).reduce<number>((total, value) => total + (value ?? 0), 0);

/** The coins that the writer can spend. */
export const coinsOf = (career: Career): number => Math.max(0, sum(career.earned) - sum(career.paid));

/** The works in one order on every device: by day, then by buddy, then by number. */
export const sortWorks = (works: readonly Work[]): Work[] =>
  [...works].sort((a, b) => a.on.localeCompare(b.on) || a.buddy.localeCompare(b.buddy) || a.piece - b.piece);

/** The words of a short, a medium and a long work, in the order in which a buddy writes them. */
const SIZES = ['short', 'short', 'medium', 'short', 'medium', 'long'] as const;
const LENGTH = { short: 300, medium: 1_000, long: 3_000 };
const WORDS_PER_COIN = 10;
const GROWTH_MAX = 5;

const sizeOf = (piece: number) => SIZES[piece % SIZES.length] ?? 'short';

/** The words of a buddy's work number `piece`. Each round of six works is longer than the round before. */
export function targetOf(piece: number): number {
  return LENGTH[sizeOf(piece)] * Math.min(GROWTH_MAX, 1 + Math.floor(piece / SIZES.length));
}

/** The form, the title and the first line of a buddy's work number `piece`. */
export function pieceOf(buddy: BuddyId, piece: number): { form: string; title: string; line: string } {
  const pieces = PIECES[buddy];
  const { title, line } = pieces[piece % pieces.length] ?? { title: '', line: '' };
  const volume = 1 + Math.floor(piece / pieces.length);
  return {
    form: buddyOf(buddy).forms[sizeOf(piece)],
    title: volume > 1 ? `${title}, volume ${String(volume)}` : title,
    line,
  };
}

/** The number of works that this buddy finished, which is also the number of its work in progress. */
export const finishedBy = (career: Career, buddy: BuddyId): number =>
  career.works.filter((work) => work.buddy === buddy).length;

/** The words of each day in all projects: in Vlo, and on writing pages. */
export function wordsOfDays(projects: readonly Project[]): Record<string, number> {
  const days: Record<string, number> = {};
  for (const { settings } of projects)
    for (const record of [settings.wordsByDay, settings.elsewhereByDay])
      for (const [day, words] of Object.entries(record ?? {}))
        if (words > 0) days[day] = (days[day] ?? 0) + words;
  return days;
}

/**
 * Gives the writer's new words to the buddy's work. `days` holds the words of each day now. A day counts up
 * to its highest count, so a deleted word takes nothing away and counts one time only.
 */
export function advance(
  career: Career,
  days: Readonly<Record<string, number>>,
  buddy: BuddyId,
  today: string,
): Career {
  const since = career.since ?? today;
  const counted = { ...career.counted };
  let words = career.words;
  for (const [day, now] of Object.entries(days)) {
    const more = now - (counted[day] ?? 0);
    if (day < since || more <= 0) continue;
    counted[day] = now;
    words += more;
  }
  if (words === career.words && since === career.since) return career;
  return finish({ ...career, counted, since, words }, buddy, today);
}

/** Puts each work that the words complete on the shelf, with its coins, on `today`. */
export function finish(career: Career, buddy: BuddyId, today: string): Career {
  const works = [...career.works];
  const earned = { ...career.earned };
  let words = career.words;
  for (let piece = finishedBy(career, buddy); words >= targetOf(piece); piece += 1) {
    const target = targetOf(piece);
    works.push({ buddy, piece, words: target, on: today });
    earned[`work:${buddy}:${String(piece)}`] = target / WORDS_PER_COIN;
    words -= target;
  }
  if (works.length === career.works.length) return career;
  return { ...career, words, works: sortWorks(works), earned };
}

/** True when the writer can use the item: bought, or opened by finished works. */
export function owns(career: Career, id: ItemId): boolean {
  const item = itemOf(id);
  if (!item) return false;
  return 'works' in item ? career.works.length >= item.works : career.paid[id] !== undefined;
}

/** Puts on an outfit or moves to a room at the time `at`. The outfit that the buddy wears comes off. */
export function wear(career: Career, id: ItemId, at: number): Career {
  const item = itemOf(id);
  if (!item || !owns(career, id)) return career;
  if (item.kind === 'room') return { ...career, room: item.id, lookAt: at };
  return { ...career, outfit: career.outfit === item.id ? null : item.id, lookAt: at };
}

/** Buys an item with coins and uses it at once. */
export function buy(career: Career, id: ItemId, at: number): Career {
  const item = itemOf(id);
  if (!item || !('price' in item) || owns(career, id) || coinsOf(career) < item.price) return career;
  return wear({ ...career, paid: { ...career.paid, [id]: item.price } }, id, at);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value: unknown): value is string => typeof value === 'string' && DAY.test(value);
const isWhole = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function isWork(value: unknown): value is Work {
  if (!value || typeof value !== 'object') return false;
  const work = value as Partial<Record<keyof Work, unknown>>;
  return (
    BUDDIES.some((b) => b.id === work.buddy) && isWhole(work.piece) && isWhole(work.words) && isDay(work.on)
  );
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The entries of a stored map whose keys pass `key` and whose values are whole numbers. */
const wholeEntries = (value: unknown, key: (k: string) => boolean): [string, number][] =>
  isObject(value)
    ? Object.entries(value).filter((entry): entry is [string, number] => key(entry[0]) && isWhole(entry[1]))
    : [];

const PRICED: ReadonlySet<string> = new Set(ITEMS.filter((item) => 'price' in item).map((item) => item.id));
const priceOf = (id: string) => {
  const item = itemOf(id as ItemId);
  return item && 'price' in item ? item.price : 0;
};

/** The coins and the buys of a store from before Phase 23, which kept `coins` and `owned`. */
function coinsBefore(value: Partial<Record<string, unknown>>): Pick<Career, 'earned' | 'paid'> {
  const owned = Array.isArray(value.owned) ? value.owned.filter((id) => PRICED.has(String(id))) : [];
  const paid = Object.fromEntries(owned.map((id) => [String(id), priceOf(String(id))]));
  const before = (isWhole(value.coins) ? value.coins : 0) + sum(paid);
  return { earned: before > 0 ? { before } : {}, paid };
}

export function cleanCareer(raw: unknown): Career {
  if (!isObject(raw)) return NEW;
  const value = raw as Partial<Record<keyof Career | 'coins' | 'owned', unknown>>;
  const works = sortWorks(Array.isArray(value.works) ? value.works.filter(isWork) : []);
  const coins =
    value.earned === undefined
      ? coinsBefore(value)
      : {
          earned: Object.fromEntries(wholeEntries(value.earned, (k) => k.length > 0 && k.length <= 80)),
          paid: Object.fromEntries(wholeEntries(value.paid, (k) => PRICED.has(k))),
        };
  const career: Career = {
    counted: Object.fromEntries(wholeEntries(value.counted, isDay)),
    since: isDay(value.since) ? value.since : null,
    words: isWhole(value.words) ? value.words : 0,
    works,
    seen: isWhole(value.seen) ? Math.min(value.seen, works.length) : 0,
    ...coins,
    room: 'study',
    outfit: null,
    lookAt: isWhole(value.lookAt) ? value.lookAt : 0,
  };
  const used = (kind: Item['kind'], id: unknown) =>
    ITEMS.find((item) => item.kind === kind && item.id === id && owns(career, item.id));
  return {
    ...career,
    room: (used('room', value.room)?.id as RoomId | undefined) ?? 'study',
    outfit: (used('outfit', value.outfit)?.id as OutfitId | undefined) ?? null,
  };
}

/** The working copy on this device. The keeper (`keeper.ts`) copies it to the library and back. */
export const careerStore = localStore('vlo:buddy-works', cleanCareer);

/** Changes the works of the buddy. It reads the store again first, because another tab can change it too. */
export function changeCareer(change: (career: Career) => Career): void {
  careerStore.reload();
  const before = careerStore.get();
  const after = change(before);
  if (after !== before) careerStore.set(after);
}

export const useCareer = (): Career => useLocalStore(careerStore);

/** The picture of the buddy with its room, its outfit, its shelf and the pages of its work. */
export function sceneOf(career: Career, buddy: BuddyId): Scene {
  const { room, outfit, seen, words } = career;
  const share = Math.min(1, words / targetOf(finishedBy(career, buddy)));
  return { buddy, room, outfit, books: seen, share };
}

/** Gives the writer's words to the buddy while this page is open, in this tab and on writing pages. */
export function useWorksCount(buddy: BuddyId | null): void {
  const days = useLiveQuery(async () => wordsOfDays(await db.projects.toArray()), []);
  useEffect(() => {
    if (buddy === null || !days) return;
    changeCareer((career) => advance(career, days, buddy, dayKey(Date.now())));
  }, [buddy, days]);
}
