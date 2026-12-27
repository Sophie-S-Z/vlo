import { clock } from '@/lib/clock';
import { db } from '@/lib/db';

/** A day takes at most this many words from writing pages (design 8.5). */
export const ELSEWHERE_DAY_CAP = 25_000;

/** Adds the words from writing pages, by day, to the project. Each day stops at the cap. */
export async function addElsewhere(
  projectId: string,
  words: Readonly<Record<string, number>>,
): Promise<void> {
  await db.projects
    .where('id')
    .equals(projectId)
    .modify((project) => {
      const days = { ...project.settings.elsewhereByDay };
      for (const [day, added] of Object.entries(words)) {
        if (added > 0) days[day] = Math.min(ELSEWHERE_DAY_CAP, (days[day] ?? 0) + added);
      }
      project.settings = { ...project.settings, elsewhereByDay: days };
      project.updatedAt = clock.now();
    });
}
