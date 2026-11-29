import { safeStorage } from '@/app/preferences';

/*
 * The stored last places of the items on this device (Phase 19, Task A2), with no editor code, so the
 * Library can read them without loading the editor. `lastPlace.ts` reads and writes the caret itself.
 */

const KEY = 'vlo:places';
/** The places of the most recent items. Older places go first. */
export const MAX_PLACES = 300;

export interface Place {
  /** The anchor and the head as Yjs relative positions (JSON). */
  anchor: unknown;
  head: unknown;
  /** The anchor and the head as numbers, for a document that the Yjs positions cannot read. */
  from: number;
  to: number;
  at: number;
}

type Places = Record<string, Place>;

export function loadPlaces(): Places {
  try {
    const raw: unknown = JSON.parse(safeStorage()?.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Places;
  } catch {
    // A damaged value starts again with no places.
  }
  return {};
}

export function storePlaces(places: Places): void {
  const kept = Object.entries(places)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, MAX_PLACES);
  try {
    safeStorage()?.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Full or blocked storage: the item opens at the end next time, as before.
  }
}

/** The items that have a place, the most recent first. */
export function recentItemIds(): string[] {
  return Object.entries(loadPlaces())
    .sort(([, a], [, b]) => (b.at || 0) - (a.at || 0))
    .map(([id]) => id);
}
