import { useLiveQuery } from 'dexie-react-hooks';
import { recentItemIds } from '@/features/editor/places';
import { useMatch } from 'react-router';
import { goalDays, todayGoal } from '@/features/progress/progress';
import { goalRecord, streakOf } from '@/features/progress/streaks';
import { db, type Project } from '@/lib/db';
import { countGraphemes } from '@/lib/wordcount';

/**
 * The buddy's home project: the one that the writer chose while it exists, else the last project that the
 * writer wrote in, else the first. Null with no projects.
 */
export function homeProjectId(
  chosen: string | null,
  projectIds: readonly string[],
  lastPlaceProjectId: string | null,
): string | null {
  if (chosen !== null && projectIds.includes(chosen)) return chosen;
  if (lastPlaceProjectId !== null && projectIds.includes(lastPlaceProjectId)) return lastPlaceProjectId;
  return projectIds[0] ?? null;
}

const QUARTERS = [100, 75, 50, 25] as const;

/** The highest quarter of the goal that the words passed from `before` to `after`, for the live region. */
export function milestone(before: number, after: number, goal: number): (typeof QUARTERS)[number] | null {
  if (goal <= 0) return null;
  return QUARTERS.find((q) => before < (goal * q) / 100 && after >= (goal * q) / 100) ?? null;
}

const sum = (days: Readonly<Record<string, number>>) => Object.values(days).reduce((a, b) => a + b, 0);

/** The words that a day record gained since `start`, never under 0. A sprint counts its own time with it. */
export function wordsSince(
  start: Readonly<Record<string, number>>,
  now: Readonly<Record<string, number>>,
): number {
  return Math.max(0, sum(now) - sum(start));
}

/** The Library's projects, newest first, and the buddy's home project. Undefined while loading. */
export function useHome(chosen: string | null): { projects: Project[]; home: Project | null } | undefined {
  return useLiveQuery(async () => {
    const projects = (await db.projects.toArray()).sort((a, b) => b.updatedAt - a.updatedAt);
    const recent = recentItemIds()[0];
    const last = recent ? ((await db.items.get(recent))?.projectId ?? null) : null;
    const id = homeProjectId(
      chosen,
      projects.map((p) => p.id),
      last,
    );
    return { projects, home: projects.find((p) => p.id === id) ?? null };
  }, [chosen]);
}

/** The project that this tab shows. The buddy counts it, also when its notes go to another project. */
export const useOpenProjectId = (): string | undefined => useMatch('/p/:projectId/*')?.params.projectId;

export interface Written {
  words: number;
  chars: number;
}

/** What the writer wrote in the project on a day, in Vlo and on writing pages. */
export function writtenOn({ settings }: Project, day: string): Written {
  return {
    words: Math.max(0, settings.wordsByDay?.[day] ?? 0) + (settings.elsewhereByDay?.[day] ?? 0),
    chars: Math.max(0, settings.charsByDay?.[day] ?? 0),
  };
}

/** The words and the characters of the whole project. The count of a text stays until the text changes. */
const counted = new Map<string, { updatedAt: number; chars: number }>();
export async function writtenIn(projectId: string): Promise<Written> {
  const items = await db.items.where('projectId').equals(projectId).toArray();
  const texts = await db.itemTexts.bulkGet(items.map((item) => item.id));
  let chars = 0;
  for (const text of texts) {
    if (!text) continue;
    const { itemId, updatedAt } = text;
    let count = counted.get(itemId);
    if (count?.updatedAt !== updatedAt) {
      count = { updatedAt, chars: countGraphemes(text.text) };
      counted.set(itemId, count);
    }
    chars += count.chars;
  }
  return { words: items.reduce((sum, item) => sum + item.wordCount, 0), chars };
}

export interface Today {
  /** The words of today that the goal counts: in Vlo, and on writing pages unless a deadline runs. */
  words: number;
  vlo: number;
  elsewhere: number;
  /** Null when the project has goals off. */
  goal: number | null;
  streak: number | null;
}

/** Today's words, goal and streak of the home project. `total` is the project's word count now. */
export function todayOf(project: Project, total: number, day: string): Today {
  const { settings } = project;
  const vlo = Math.max(0, settings.wordsByDay?.[day] ?? 0);
  const elsewhere = settings.elsewhereByDay?.[day] ?? 0;
  const goal = todayGoal(settings, total, day);
  if (!goal) return { words: vlo + elsewhere, vlo, elsewhere, goal: null, streak: null };
  const record = goalRecord(settings.deadline, total, goalDays(settings), day);
  const streak = streakOf(record, { goal: goal.goal, restDays: settings.restDays, cut: goal.cut }, day);
  return { words: goal.done, vlo, elsewhere, goal: goal.goal, streak: streak.current };
}
