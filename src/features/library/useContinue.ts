import { useLiveQuery } from 'dexie-react-hooks';
import { recentItemIds } from '@/features/editor/places';
import { db, type Item, type Project } from '@/lib/db';

/** Places of other libraries on this device, or of deleted items, are skipped. This many are read at most. */
const LOOK_AT = 20;

export interface ContinueTarget {
  project: Project;
  item: Item;
}

/**
 * The item that the writer last wrote in, in this library, for the Library's Continue writing. Null when
 * there is none, and undefined while it loads.
 */
export function useContinue(): ContinueTarget | null | undefined {
  return useLiveQuery(async () => {
    for (const id of recentItemIds().slice(0, LOOK_AT)) {
      const item = await db.items.get(id);
      const project = item && (await db.projects.get(item.projectId));
      if (item && project) return { project, item };
    }
    return null;
  }, []);
}
