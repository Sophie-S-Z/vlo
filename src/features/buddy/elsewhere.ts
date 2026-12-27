import { addWordsToDay } from '@/features/progress/streaks';
import { clock } from '@/lib/clock';
import { db } from '@/lib/db';

/** A day takes at most this many words from writing pages (design 8.5). */
export const ELSEWHERE_DAY_CAP = 25_000;

/** The most characters that a day takes from writing pages. */
export const ELSEWHERE_DAY_CHARS_CAP = 10 * ELSEWHERE_DAY_CAP;

/**
 * Adds the words from writing pages, by day, to the project. Each day stops at the cap. The characters go to
 * the day record that Vlo's own pages use too, because no goal counts them.
 */
export async function addElsewhere(
  projectId: string,
  words: Readonly<Record<string, number>>,
  chars: Readonly<Record<string, number>>,
): Promise<void> {
  await db.projects
    .where('id')
    .equals(projectId)
    .modify((project) => {
      const days = { ...project.settings.elsewhereByDay };
      for (const [day, added] of Object.entries(words)) {
        if (added > 0) days[day] = Math.min(ELSEWHERE_DAY_CAP, (days[day] ?? 0) + added);
      }
      let charsByDay = project.settings.charsByDay ?? {};
      for (const [day, added] of Object.entries(chars)) charsByDay = addWordsToDay(charsByDay, day, added);
      project.settings = { ...project.settings, elsewhereByDay: days, charsByDay };
      project.updatedAt = clock.now();
    });
}
