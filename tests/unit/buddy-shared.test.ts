import { describe, expect, it } from 'vitest';
import { cleanShared, mergeShared, type SharedBuddy } from '@/features/buddy/shared';
import { advance, cleanCareer, coinsOf, type Career } from '@/features/buddy/works';

const fresh = cleanCareer(null);
const day = '2026-12-27';
const shared = (career: Partial<Career>, look: Partial<SharedBuddy> = {}): SharedBuddy => ({
  buddy: 'bunny',
  name: 'Clover',
  namedAt: 1,
  ...look,
  career: cleanCareer({ ...fresh, ...career }),
});

describe('two copies of the buddy', () => {
  it('keeps each reward one time', () => {
    const a = shared({ earned: { 'work:bunny:0': 30 } });
    const b = shared({ earned: { 'work:bunny:0': 30, 'work:bunny:1': 30 } });
    expect(coinsOf(mergeShared(a, b).career)).toBe(60);
  });

  it('keeps each buy and its price', () => {
    const a = shared({ earned: { gift: 200 }, paid: { glasses: 60 } });
    const b = shared({ earned: { gift: 200 }, paid: { beret: 80 } });
    const both = mergeShared(a, b).career;
    expect(both.paid).toEqual({ glasses: 60, beret: 80 });
    expect(coinsOf(both)).toBe(60);
  });

  it('takes the larger count of each day', () => {
    const a = shared({ counted: { '2026-12-26': 100 }, since: '2026-12-26' });
    const b = shared({ counted: { '2026-12-26': 250, [day]: 40 }, since: '2026-12-26' });
    expect(mergeShared(a, b).career.counted).toEqual({ '2026-12-26': 250, [day]: 40 });
  });

  it('joins the works by buddy and number, and finishes a work that the joined words complete', () => {
    const one = advance(fresh, { [day]: 310 }, 'bunny', day);
    const other = advance(fresh, { '2026-12-26': 400 }, 'bunny', '2026-12-26');
    const both = mergeShared(shared(one), shared(other)).career;
    // The same first work on both devices shows one time, on the earlier day.
    expect(both.works.map((w) => [w.buddy, w.piece, w.on])).toEqual([
      ['bunny', 0, '2026-12-26'],
      ['bunny', 1, day],
    ]);
    expect(both.words).toBe(710 - 600);
    expect(coinsOf(both)).toBe(60);
  });

  it('keeps the works of two buddies, and the work in progress never drops below 0 words', () => {
    const bunny = advance(fresh, { [day]: 300 }, 'bunny', day);
    const ghost = advance(fresh, { [day]: 300 }, 'ghost', day);
    const both = mergeShared(shared(bunny), shared(ghost, { buddy: 'ghost', namedAt: 2 })).career;
    expect(both.works.map((w) => w.buddy)).toEqual(['bunny', 'ghost']);
    expect(both.words).toBe(0);
    expect(coinsOf(both)).toBe(60);
  });

  it('takes the newer name, and the newer room and outfit', () => {
    const a = shared({ earned: { gift: 500 }, paid: { seaside: 250 }, room: 'seaside', lookAt: 5 });
    const b = shared(
      { earned: { gift: 500 }, paid: { glasses: 60 }, outfit: 'glasses', lookAt: 9 },
      {
        name: 'Pip',
        namedAt: 3,
      },
    );
    const both = mergeShared(a, b);
    expect(both).toMatchObject({ name: 'Pip', namedAt: 3 });
    expect(both.career).toMatchObject({ room: 'study', outfit: 'glasses', lookAt: 9 });
  });

  it('gives the same result both ways, and changes nothing in a copy merged with itself', () => {
    const a = shared(advance(fresh, { [day]: 1_700 }, 'bunny', day), { namedAt: 4 });
    const b = shared(
      { ...advance(fresh, { [day]: 900 }, 'kitten', day), paid: {} },
      {
        buddy: 'kitten',
        name: 'Miso',
        namedAt: 4,
      },
    );
    expect(mergeShared(a, b)).toEqual(mergeShared(b, a));
    expect(mergeShared(a, a)).toEqual(a);
  });

  it('takes the earlier start', () => {
    expect(mergeShared(shared({ since: day }), shared({ since: '2026-12-01' })).career.since).toBe(
      '2026-12-01',
    );
    expect(mergeShared(shared({ since: null }), shared({ since: day })).career.since).toBe(day);
  });

  it('repairs a damaged copy', () => {
    expect(cleanShared({ buddy: 'dragon', name: 7, namedAt: 'x', career: null })).toEqual({
      buddy: null,
      name: '',
      namedAt: 0,
      career: fresh,
    });
  });
});
