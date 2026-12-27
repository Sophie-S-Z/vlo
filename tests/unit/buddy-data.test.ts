import { describe, expect, it } from 'vitest';
import { BUDDIES, buddyFrames, type Mood } from '@/features/buddy/buddies';
import { cleanBuddySettings, cleanName, stepZoom } from '@/features/buddy/settings';

const COUNTS: Record<Mood, number> = { idle: 2, typing: 4, sleeping: 2, cheer: 2 };

describe('the buddies', () => {
  it('has six buddies, and the four people take four skin tones', () => {
    expect(BUDDIES.map((b) => b.id)).toEqual(['poet', 'student', 'diarist', 'cat', 'robot', 'author']);
    expect(BUDDIES.map((b) => b.tones)).toEqual([4, 4, 4, 1, 1, 4]);
  });

  it('draws each frame as 32 by 32 pixels in the colors of each tone', () => {
    for (const buddy of BUDDIES) {
      const frames = buddyFrames(buddy.id);
      for (const mood of Object.keys(COUNTS) as Mood[]) {
        expect(frames[mood]).toHaveLength(COUNTS[mood]);
        for (const frame of frames[mood]) {
          expect(frame).toHaveLength(32);
          for (let tone = 0; tone < buddy.tones; tone++) {
            const palette = buddy.palette(tone);
            for (const row of frame) {
              expect(row).toHaveLength(32);
              for (const c of row)
                if (c !== '.') expect(palette[c], `${buddy.id} ${c}`).toMatch(/^#[0-9a-f]{6}$/);
            }
          }
        }
      }
    }
  });

  it('moves between the frames of a mood', () => {
    const frames = buddyFrames('poet');
    expect(frames.idle[1]).not.toEqual(frames.idle[0]);
    expect(new Set(frames.typing.map((f) => f.join())).size).toBe(3);
    expect(frames.sleeping[1]).not.toEqual(frames.sleeping[0]);
  });
});

describe('the buddy settings', () => {
  it('gives the defaults, with no buddy and no name, for damaged settings', () => {
    expect(cleanBuddySettings('x')).toMatchObject({
      buddy: null,
      name: '',
      zoom: 100,
      size: 'expanded',
      panel: 'today',
      homeProjectId: null,
      showInEditor: true,
      hidden: false,
    });
    expect(cleanBuddySettings({ buddy: 'dragon', tone: 9, zoom: 130 })).toMatchObject({
      buddy: null,
      tone: 0,
      zoom: 125,
    });
  });

  it('keeps a valid choice', () => {
    expect(cleanBuddySettings({ buddy: 'author', tone: 2, name: 'Juniper' })).toMatchObject({
      buddy: 'author',
      tone: 2,
      name: 'Juniper',
    });
  });

  it('takes a name of 1 to 24 characters after a trim', () => {
    expect(cleanName('  Juniper ')).toBe('Juniper');
    expect(cleanName('   ')).toBeNull();
    expect(cleanName('x'.repeat(24))).toBe('x'.repeat(24));
    expect(cleanName('x'.repeat(25))).toBeNull();
  });

  it('steps the zoom from 75 to 200 in steps of 25', () => {
    expect(stepZoom(100, 1)).toBe(125);
    expect(stepZoom(75, -1)).toBe(75);
    expect(stepZoom(200, 1)).toBe(200);
    expect(stepZoom(150, 0)).toBe(100);
  });
});
