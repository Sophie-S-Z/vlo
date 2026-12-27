import { describe, expect, it } from 'vitest';
import { homeProjectId, milestone, todayOf, wordsSince } from '@/features/buddy/home';
import type { Project } from '@/lib/db';

describe('homeProjectId', () => {
  it('keeps the project that the writer chose while it exists', () => {
    expect(homeProjectId('b', ['a', 'b'], 'a')).toBe('b');
  });

  it('takes the last project that the writer wrote in when the choice is gone', () => {
    expect(homeProjectId('gone', ['a', 'b'], 'b')).toBe('b');
    expect(homeProjectId(null, ['a', 'b'], null)).toBe('a');
  });

  it('gives none with no projects', () => {
    expect(homeProjectId('gone', [], null)).toBeNull();
  });
});

describe('milestone', () => {
  it('gives the highest quarter of the goal that the words passed', () => {
    expect(milestone(240, 260, 1000)).toBe(25);
    expect(milestone(700, 1000, 1000)).toBe(100);
    expect(milestone(100, 800, 1000)).toBe(75);
    expect(milestone(10, 20, 1000)).toBeNull();
    expect(milestone(1000, 1200, 1000)).toBeNull();
  });
});

describe('wordsSince', () => {
  it('counts the words added since the start, never under 0', () => {
    expect(wordsSince({ d1: 5 }, { d1: 9, d2: 3 })).toBe(7);
    expect(wordsSince({ d1: 9 }, { d1: 4 })).toBe(0);
  });
});

describe('todayOf', () => {
  const project = (settings: Record<string, unknown>) =>
    ({
      settings: { streaksEnabled: true, restDays: [], goalWordsPerDay: 500, ...settings },
    }) as unknown as Project;

  it('adds the words in Vlo and on writing pages, with the goal and the streak', () => {
    const today = todayOf(
      project({
        wordsByDay: { '2026-12-26': 600, '2026-12-27': 100 },
        elsewhereByDay: { '2026-12-27': 450 },
      }),
      0,
      '2026-12-27',
    );
    expect(today).toEqual({ words: 550, vlo: 100, elsewhere: 450, goal: 500, streak: 2 });
  });

  it('gives no goal and no streak when the project has goals off', () => {
    const today = todayOf(
      project({ streaksEnabled: false, elsewhereByDay: { '2026-12-27': 40 } }),
      0,
      '2026-12-27',
    );
    expect(today).toEqual({ words: 40, vlo: 0, elsewhere: 40, goal: null, streak: null });
  });
});
