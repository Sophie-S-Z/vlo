import { cleanShared, mergeShared } from '@/features/buddy/shared';
import { clockKey, type SyncTable } from './clock';

/*
 * The merge of synced rows (decision R6, ADR 0008). Pure: no database, no clock. For each row the newer
 * change wins, except that a delete loses to an edit that it never saw. A project row also keeps the larger
 * word count of each day from both devices, and the buddy row joins both copies (ADR 0027).
 */

/** A row as one device has it, with the time of its last change. No `row` means that a delete removed it. */
export interface Version {
  table: SyncTable;
  id: string;
  at: number;
  row?: Record<string, unknown>;
  /** For a delete, the time of the change that it removed. */
  seen?: number;
}

export interface Plan {
  /** The other device's versions that win, to write with their own times. */
  take: Version[];
  /** This device's project rows, which win but take more words for a day. They keep their times. */
  keep: Version[];
  /** This device's rows that changed after the change that a newer delete removed. The delete never saw
   * them, so they stay, and this device stamps them again so that they come back on the other devices. */
  revive: Version[];
}

/**
 * The rows that go in a blob of their own, by table, so a few large ones cannot pass the relay's blob
 * limit: research files, images and the Yjs state of item versions. A rows blob names only their deletes.
 */
export const OWN_BLOB: Partial<Record<SyncTable, string>> = {
  research: 'file',
  itemVersions: 'version',
  images: 'image',
};

type Days = Record<string, number>;

/** The day records of a project: the words in Vlo, the words from writing pages (Phase 22), the characters. */
const DAY_KEYS = ['wordsByDay', 'elsewhereByDay', 'charsByDay'] as const;

const daysOf = (row: Record<string, unknown>, key: (typeof DAY_KEYS)[number]): Days =>
  (row.settings as Partial<Record<typeof key, Days>> | undefined)?.[key] ?? {};

/** `winner` with the larger count of each day of both rows, or `winner` itself when it has them all. */
function withDays(winner: Version, a: Record<string, unknown>, b: Record<string, unknown>): Version {
  const row = winner.row ?? {};
  const changed: Partial<Record<(typeof DAY_KEYS)[number], Days>> = {};
  for (const key of DAY_KEYS) {
    const days: Days = { ...daysOf(a, key) };
    for (const [day, words] of Object.entries(daysOf(b, key)))
      days[day] = Math.max(days[day] ?? words, words);
    const mine = daysOf(row, key);
    if (!Object.keys(days).every((day) => mine[day] === days[day])) changed[key] = days;
  }
  if (Object.keys(changed).length === 0) return winner;
  return { ...winner, row: { ...row, settings: { ...(row.settings as object), ...changed } } };
}

/** `winner` with both copies of the buddy joined, or `winner` itself when it has all of both. */
function withBuddy(winner: Version, a: Record<string, unknown>, b: Record<string, unknown>): Version {
  const joined = { id: 'buddy', ...mergeShared(cleanShared(a), cleanShared(b)) };
  const row = winner.row ?? {};
  if (JSON.stringify({ id: row.id, ...cleanShared(row) }) === JSON.stringify(joined)) return winner;
  return { ...winner, row: joined };
}

export function mergeRows(local: ReadonlyMap<string, Version>, remote: readonly Version[]): Plan {
  const plan: Plan = { take: [], keep: [], revive: [] };
  for (const theirs of remote) {
    const mine = local.get(clockKey(theirs.table, theirs.id));
    // An edit that a delete never saw wins, so a delete on one device loses no words from another.
    if (
      mine?.row &&
      !theirs.row &&
      theirs.at > mine.at &&
      theirs.seen !== undefined &&
      mine.at > theirs.seen
    ) {
      plan.revive.push(mine);
      continue;
    }
    const winner = !mine || theirs.at > mine.at ? theirs : mine;
    const both = mine?.row && theirs.row ? ([mine.row, theirs.row] as const) : null;
    const next =
      both && theirs.table === 'projects'
        ? withDays(winner, ...both)
        : both && theirs.table === 'buddy'
          ? withBuddy(winner, ...both)
          : winner;
    if (winner === theirs) plan.take.push(next);
    else if (next !== mine) plan.keep.push(next);
  }
  // A row that stays keeps its project too, so a delete of the whole project does not take it. The rows
  // blob of the delete names each row of the project that the other device had. A row that it does not
  // name is a change that the delete never saw, so that row stays too.
  const dropped = plan.take.find((v) => v.table === 'projects' && !v.row);
  const project = dropped && local.get(clockKey('projects', dropped.id));
  if (dropped && project?.row) {
    const named = new Set(remote.map((v) => clockKey(v.table, v.id)));
    const unseen = [...local.values()].filter(
      (v) => v.row && OWN_BLOB[v.table] === undefined && !named.has(clockKey(v.table, v.id)),
    );
    if (plan.revive.length > 0 || unseen.length > 0) {
      plan.take = plan.take.filter((v) => v !== dropped);
      plan.revive.push(...unseen, project);
    }
  }
  return plan;
}
