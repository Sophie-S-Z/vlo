import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addElsewhere, ELSEWHERE_DAY_CAP } from '@/features/buddy/elsewhere';
import { createProject } from '@/features/library/projects';
import { goalDays, todayGoal } from '@/features/progress/progress';
import { db, type Project } from '@/lib/db';

/* Design 8.5: words from writing pages count toward the words-a-day goal, its streak and the challenge. */

beforeEach(async () => {
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const settings = (more: Partial<Project['settings']>) =>
  ({ streaksEnabled: true, restDays: [], ...more }) as Project['settings'];

describe('goalDays', () => {
  it('adds the words from writing pages to the words in Vlo', () => {
    expect(
      goalDays(settings({ wordsByDay: { d1: 100, d2: -20 }, elsewhereByDay: { d2: 50, d3: 7 } })),
    ).toEqual({ d1: 100, d2: 30, d3: 7 });
  });

  it('keeps the words in Vlo alone while a deadline runs', () => {
    const record = { '2026-12-27': 100 };
    expect(
      goalDays(
        settings({
          wordsByDay: record,
          elsewhereByDay: { '2026-12-27': 900 },
          deadline: { date: '2027-01-31', words: 50_000 },
        }),
      ),
    ).toEqual(record);
  });

  it('gives the goal of today the words of both', () => {
    const goal = todayGoal(
      settings({
        goalWordsPerDay: 500,
        wordsByDay: { '2026-12-27': 200 },
        elsewhereByDay: { '2026-12-27': 250 },
      }),
      0,
      '2026-12-27',
    );
    expect(goal).toEqual({ goal: 500, done: 450, cut: false });
  });
});

describe('addElsewhere', () => {
  it('adds the words of each day, and a day takes at most 25,000', async () => {
    const { project } = await createProject({ title: 'Salt', templates: ['novel'] });
    await addElsewhere(project.id, { '2026-12-26': 30, '2026-12-27': 24_990 }, { '2026-12-27': 9 });
    await addElsewhere(project.id, { '2026-12-27': 40 }, { '2026-12-27': 200 });
    const saved = await db.projects.get(project.id);
    expect(saved?.settings.elsewhereByDay).toEqual({ '2026-12-26': 30, '2026-12-27': ELSEWHERE_DAY_CAP });
    expect(saved?.settings.charsByDay).toEqual({ '2026-12-27': 209 });
    expect(saved?.settings.wordsByDay).toBeUndefined();
  });
});
