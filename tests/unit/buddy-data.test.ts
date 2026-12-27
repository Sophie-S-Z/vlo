import { describe, expect, it } from 'vitest';
import { BUDDIES, cleanName, type BuddyId } from '@/features/buddy/buddies';
import { ITEMS } from '@/features/buddy/items';
import { actionAt, drawScene, readChoice, VIEWS, type Mood, type Scene } from '@/features/buddy/scene';
import { cleanBuddySettings, stepZoom } from '@/features/buddy/settings';

/** A 2D context that keeps the last color of each pixel, so a test can read the picture. */
function recorder() {
  const pixels = new Map<string, string>();
  let shift = [0, 0];
  const context = {
    fillStyle: '',
    setTransform: (_a: number, _b: number, _c: number, _d: number, x: number, y: number) => {
      shift = [x, y];
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      for (let i = 0; i < w; i += 1)
        for (let j = 0; j < h; j += 1)
          pixels.set(
            `${String(x + i + (shift[0] ?? 0))},${String(y + j + (shift[1] ?? 0))}`,
            context.fillStyle,
          );
    },
  };
  return { context: context as unknown as CanvasRenderingContext2D, pixels };
}

const NOON = 12;
const scene: Scene = { buddy: 'bunny', room: 'study', outfit: null, books: 0, share: 0 };
const draw = (change: Partial<Scene>, mood: Mood = 'idle', t = 5) => {
  const { context, pixels } = recorder();
  const word = drawScene(context, { ...scene, ...change }, 'room', mood, t, NOON);
  return { word, pixels, picture: [...pixels].sort().join() };
};
const IDS: BuddyId[] = ['bunny', 'kitten', 'bear', 'ghost', 'penguin'];
const MOODS: Mood[] = ['idle', 'typing', 'sleeping', 'cheer'];

describe('the buddies', () => {
  it('has the five buddies that the owner chose', () => {
    expect(BUDDIES.map((b) => b.id)).toEqual(IDS);
  });

  it('draws each buddy, room and outfit in full with real colors', () => {
    const { w, h } = VIEWS.room;
    const pictures = [
      ...IDS.flatMap((buddy) => MOODS.map((mood) => draw({ buddy }, mood))),
      ...ITEMS.flatMap((item) =>
        IDS.map((buddy) =>
          draw(item.kind === 'room' ? { buddy, room: item.id } : { buddy, outfit: item.id }),
        ),
      ),
    ];
    for (const { pixels } of pictures) {
      // The room fills the canvas, and nothing in it goes over an edge.
      expect(pixels.size).toBe(w * h);
      for (const color of new Set(pixels.values())) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(new Set(pictures.map((p) => p.picture)).size).toBe(
      // The study with no outfit is also the first picture of each buddy.
      pictures.length - IDS.length,
    );
  });

  it('writes in a loop while the writer types', () => {
    const frame = (t: number) => draw({}, 'typing', t).picture;
    expect(new Set([4, 6, 8, 10].map(frame)).size).toBeGreaterThan(1);
    expect(draw({}, 'typing', 0).word).toBe('Locked in');
  });

  it('does its own small habits while the writer rests', () => {
    for (const { id, habits } of BUDDIES) {
      const words = Array.from({ length: habits.length }, (_, i) => actionAt(id, 'idle', 24 + i * 48).word);
      expect(words, id).toEqual(habits.map(([, word]) => word));
      expect(new Set(words).size, id).toBeGreaterThan(4);
    }
  });

  it('shows the finished works on the shelf and the pages on the desk', () => {
    expect(draw({ books: 3 }).picture).not.toBe(draw({ books: 2 }).picture);
    expect(draw({ share: 1 }).picture).not.toBe(draw({ share: 0 }).picture);
  });

  it('gives the bear a slate scarf that stands out from its fur (owner, 2026-12-27)', () => {
    const count = [...draw({ buddy: 'bear' }).pixels.values()].filter((color) => color === '#4f6272').length;
    expect(count).toBeGreaterThan(12);
  });
});

describe('the buddy that the extension gets', () => {
  it('takes a buddy in the right shape and refuses the rest', () => {
    const choice = { name: 'Quill', buddy: 'ghost', room: 'attic', outfit: 'beret', books: 4, share: 0.4 };
    expect(readChoice(choice)).toEqual(choice);
    expect(readChoice({ ...choice, outfit: 'boat', books: 'x', share: NaN })).toEqual({
      ...choice,
      share: 0,
      outfit: null,
      books: 0,
    });
    expect(readChoice({ ...choice, buddy: 'robot' })).toBeNull();
    expect(readChoice({ ...choice, room: 'beret' })).toBeNull();
    expect(readChoice({ ...choice, name: ' ' })).toBeNull();
    expect(readChoice(null)).toBeNull();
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
    expect(cleanBuddySettings({ buddy: 'dragon', zoom: 130 })).toMatchObject({ buddy: null, zoom: 125 });
  });

  it('keeps a valid choice', () => {
    expect(cleanBuddySettings({ buddy: 'bear', name: 'Juniper', panel: 'works' })).toMatchObject({
      buddy: 'bear',
      name: 'Juniper',
      panel: 'works',
    });
  });

  it('gives a writer of one of the first six buddies a new one, with the same name', () => {
    const now = (buddy: string) => cleanBuddySettings({ buddy, tone: 2, name: 'Bolt' });
    expect(['poet', 'student', 'diarist', 'cat', 'robot', 'author'].map((id) => now(id).buddy)).toEqual([
      'ghost',
      'penguin',
      'bunny',
      'kitten',
      'penguin',
      'bear',
    ]);
    expect(now('robot').name).toBe('Bolt');
    expect(now('robot')).not.toHaveProperty('tone');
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
