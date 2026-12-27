import { describe, expect, it } from 'vitest';
import type { BuddyId } from '@/features/buddy/buddies';
import { ITEMS } from '@/features/buddy/items';
import { PIECES } from '@/features/buddy/pieces';
import {
  advance,
  buy,
  cleanCareer,
  owns,
  pieceOf,
  targetOf,
  wear,
  wordsOfDays,
  type Career,
} from '@/features/buddy/works';
import type { Project } from '@/lib/db';

const fresh = cleanCareer(null);
const go = (career: Career, words: number, buddy: BuddyId = 'bunny', day = '2026-12-27') =>
  advance(career, { [day]: words }, buddy, day);

describe('the words of the buddy', () => {
  it('adds the words of each project, in Vlo and on writing pages, and never counts under 0', () => {
    const project = (wordsByDay: Record<string, number>, elsewhereByDay?: Record<string, number>) =>
      ({ settings: { wordsByDay, ...(elsewhereByDay && { elsewhereByDay }) } }) as Project;
    expect(wordsOfDays([project({ a: 100, b: -40 }, { a: 5 }), project({ a: 10, b: 7 })])).toEqual({
      a: 115,
      b: 7,
    });
  });

  it('starts on the day that the buddy arrives, so older words do not count', () => {
    const career = advance(fresh, { '2026-12-01': 9_000, '2026-12-27': 40 }, 'bunny', '2026-12-27');
    expect(career).toMatchObject({ words: 40, since: '2026-12-27', works: [] });
  });

  it('counts each word one time, also after the writer deletes and types again', () => {
    let career = go(fresh, 100);
    career = go(career, 60);
    expect(career.words).toBe(100);
    career = go(career, 100);
    expect(career.words).toBe(100);
    career = go(career, 130);
    expect(career.words).toBe(130);
  });

  it('gives the same career back when nothing changed, so no tab writes for nothing', () => {
    const career = go(fresh, 100);
    expect(go(career, 100)).toBe(career);
  });

  it('counts words that come late for a day before today', () => {
    const career = go(fresh, 100);
    const late = advance(career, { '2026-12-27': 120, '2026-12-28': 10 }, 'bunny', '2026-12-28');
    expect(late.words).toBe(130);
  });
});

describe('a finished work', () => {
  it('goes on the shelf, gives coins and carries the words that are left', () => {
    const career = go(fresh, 310);
    expect(career.works).toEqual([{ buddy: 'bunny', piece: 0, words: 300, on: '2026-12-27' }]);
    expect(career).toMatchObject({ words: 10, coins: 30, seen: 0 });
  });

  it('finishes more than one work when many words come at once', () => {
    expect(go(fresh, 1_700).works.map((w) => w.words)).toEqual([300, 300, 1_000]);
  });

  it('gets longer as a buddy finishes more, up to five times', () => {
    expect([0, 1, 2, 3, 4, 5].map(targetOf)).toEqual([300, 300, 1_000, 300, 1_000, 3_000]);
    expect(targetOf(6)).toBe(600);
    expect(targetOf(5 + 6 * 40)).toBe(15_000);
  });

  it('keeps a list for each buddy, so a new buddy starts with its own first work', () => {
    const career = go(go(fresh, 300, 'bunny'), 600, 'ghost');
    expect(career.works.map((w) => [w.buddy, w.piece])).toEqual([
      ['bunny', 0],
      ['ghost', 0],
    ]);
  });

  it('has 18 different works for each buddy, then a volume 2', () => {
    for (const [buddy, pieces] of Object.entries(PIECES)) {
      expect(pieces, buddy).toHaveLength(18);
      expect(new Set(pieces.map((p) => p.title)).size, buddy).toBe(18);
      for (const { title, line } of pieces) {
        expect(title.length, title).toBeLessThanOrEqual(34);
        expect(line, title).toMatch(/^\S.{8,88}[.?!]$/);
        expect(title + line, title).not.toMatch(/[—–]/);
      }
    }
    expect(pieceOf('bunny', 0).form).toBe('a garden poem');
    expect(pieceOf('bunny', 18).title).toBe(`${pieceOf('bunny', 0).title}, volume 2`);
  });
});

describe('the shop', () => {
  const rich: Career = { ...fresh, coins: 100 };

  it('sells an item one time and puts it on', () => {
    const bought = buy(rich, 'glasses');
    expect(bought).toMatchObject({ coins: 85, outfit: 'glasses', owned: ['glasses'] });
    expect(buy(bought, 'glasses')).toBe(bought);
  });

  it('gives each writer something to buy, and something for free, after the first short work', () => {
    const first = go(fresh, 300);
    const has = (test: (item: (typeof ITEMS)[number]) => boolean) => ITEMS.filter(test).length;
    expect(has((item) => 'price' in item && item.price <= first.coins)).toBeGreaterThanOrEqual(3);
    expect(has((item) => 'works' in item && item.works === 1)).toBe(1);
    // No price is higher than what the first few works give.
    for (const item of ITEMS) if ('price' in item) expect(item.price, item.id).toBeLessThanOrEqual(100);
  });

  it('refuses an item that costs too much, or that only finished works open', () => {
    expect(buy({ ...rich, coins: 10 }, 'glasses').owned).toEqual([]);
    expect(buy(rich, 'flower')).toBe(rich);
  });

  it('opens some items with finished works', () => {
    expect(owns(fresh, 'flower')).toBe(false);
    expect(owns(go(fresh, 300), 'flower')).toBe(true);
  });

  it('puts on only what the writer has, and takes an outfit off', () => {
    expect(wear(fresh, 'seaside')).toBe(fresh);
    const worn = wear(go(fresh, 300), 'flower');
    expect(worn.outfit).toBe('flower');
    expect(wear(worn, 'flower').outfit).toBeNull();
    expect(wear({ ...worn, owned: ['seaside'], room: 'seaside' }, 'seaside').room).toBe('seaside');
  });

  it('gives each item one way to get it', () => {
    for (const item of ITEMS)
      expect(item.id === 'study' || 'price' in item !== 'works' in item, item.id).toBe(true);
  });
});

describe('the stored works', () => {
  it('keeps a good career and repairs a damaged one', () => {
    const career = go(fresh, 310);
    expect(cleanCareer(JSON.parse(JSON.stringify(career)))).toEqual(career);
    expect(
      cleanCareer({
        counted: { '2026-12-27': 5, bad: 'x' },
        since: 4,
        words: -3,
        works: [{ buddy: 'dragon', piece: 0, words: 1, on: 'x' }, null],
        seen: 9,
        coins: 'many',
        owned: ['glasses', 'boat'],
        room: 'moon',
        outfit: 'glasses',
      }),
    ).toEqual({ ...fresh, counted: { '2026-12-27': 5 }, owned: ['glasses'], outfit: 'glasses' });
    // An outfit or a room that the writer does not have comes off.
    expect(cleanCareer({ room: 'seaside', outfit: 'beret' })).toMatchObject({ room: 'study', outfit: null });
  });
});
