import { box, dot, paintOver, sprite, type Colors, type Grid, type Pen } from './pixels';
import { FILL, INK, PINK, SHADE } from './rooms';
import type { OutfitId } from './items';

/*
 * The five buddies (owner's choice, 2026-12-27). Each has one dark line, a pale fill, small eyes that sit low
 * and pink cheeks. In a grid, '#' is the line, 'o' the fill and 'p' the pink.
 */

export type Pose =
  'type' | 'rest' | 'hop' | 'stretch' | 'sip' | 'read' | 'dream' | 'hum' | 'gaze' | 'cheer' | 'sleep';

/** How a buddy looks: a head with ears on a small body, or one whole shape. */
export interface Look {
  colors?: Colors;
  /** The ears, over the shared face. */
  ears?: Grid;
  /** A shape that is the head and the body in one. */
  whole?: Grid;
  headPaint?: Grid;
  bodyPaint?: Grid;
  tailPaint?: Grid;
  floats?: boolean;
  bow?: boolean;
  bigEyes?: boolean;
  snout?: boolean;
  beak?: boolean;
  scarf?: { color: string; stripe: string };
  /** The color key of the arms, where they differ from the body. */
  arms?: string;
}

export const LOOKS = {
  bunny: {
    ears: [
      '....##..........',
      '...#oo#.........',
      '...#pp#..####...',
      '...#pp#.#pppo#..',
      '...#pp#.#oo##...',
      '...#oo###oo#....',
    ],
  },
  kitten: {
    colors: { q: '#eba763', k: '#5b4a44' },
    ears: ['..#..........#..', '..##........##..', '..#p#......#p#..', '..#oo######oo#..'],
    headPaint: ['', '', '', '...qq......kk...', '...qqq.....kkk..', '..qqq......kkk..', '..qq........kk..'],
    bodyPaint: ['', '.........qqq....', '........qqqq....', '....kk..........'],
    tailPaint: ['', '...k.', '..k..', '.q...', 'q....'],
  },
  bear: {
    colors: { o: '#e6be8f', m: '#f7e9d5' },
    ears: ['..###......###..', '.#ooo#....#ooo#.', '.#opo######opo#.'],
    snout: true,
    scarf: { color: '#4f6272', stripe: '#dfe4df' },
  },
  ghost: {
    whole: [
      '......####......',
      '....##oooo##....',
      '...#oooooooo#...',
      '..#oooooooooo#..',
      '..#oooooooooo#..',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#oooooooooooo#.',
      '.#ooo#oooo#ooo#.',
      '..###.####.###..',
    ],
    floats: true,
    bow: true,
    bigEyes: true,
  },
  penguin: {
    colors: { d: '#4b5162', b: '#eda24a' },
    whole: [
      '.....######.....',
      '...##dddddd##...',
      '..#dddddddddd#..',
      '.#dddddddddddd#.',
      '.#ddoooddooodd#.',
      '#dooooooooooood#',
      '#dooooooooooood#',
      '#dooooooooooood#',
      '#ddoooooooooodd#',
      '#dddooooooooddd#',
      '#ddoooooooooodd#',
      '#dooooooooooood#',
      '#dooooooooooood#',
      '#dooooooooooood#',
      '.#dooooooooood#.',
      '..##oooooooo##..',
      '....########....',
    ],
    beak: true,
    arms: 'd',
  },
} satisfies Record<string, Look>;

const FACE: Grid = [
  '..#oooooooooo#..',
  '.#oooooooooooo#.',
  '.#oooooooooooo#.',
  '.#oooooooooooo#.',
  '.#oooooooooooo#.',
  '.#oooooooooooo#.',
  '.#oooooooooooo#.',
  '..#oooooooooo#..',
  '...##########...',
];
const TORSO: Grid = [
  '...#oooooooo#...',
  '...#oooooooo#...',
  '...#oooooooo#...',
  '...#oooooooo#...',
  '....#oooooo#....',
  '.....######.....',
];
const TAIL: Grid = ['...##', '..#o#', '..#o#', '.#o#.', '#o#..'];

const HEADPHONES = '#c9744c';

/** The left edge of the figure, which is 16 pixels wide. */
const X = 44;

/** An outfit over the head. `top` is the top row of the head under the ears, and `eyes` the row of the eyes. */
const OUTFITS: Record<
  OutfitId,
  (ctx: Pen, top: number, eyes: number, side: number, whole: Grid | undefined) => void
> = {
  flower: (ctx, top) => {
    sprite(ctx, ['.#o#.', '#oco#', '.#o#.'], X + 1, top - 1, { '#': INK, o: '#f2c14e', c: '#c9744c' });
  },
  glasses: (ctx, _top, eyes, side) => {
    const rim = { '#': '#4f6272', w: FILL };
    sprite(ctx, ['.##...##.', '#w.#.#w.#', '#w.###w.#', '.##...##.'], X + 3 + side, eyes - 1, rim);
  },
  beret: (ctx, top) => {
    sprite(ctx, ['.....#....', '..######..', '.#oooooo#.', '#oooooooo#', '.########.'], X + 3, top - 4, {
      '#': INK,
      o: '#c2645a',
    });
  },
  nightcap: (ctx, top) => {
    sprite(
      ctx,
      [
        '....#####.....',
        '..##ooooo##...',
        '.#oosoooooo#..',
        '#oooooosoooo#.',
        '#wwwwwwwww#oo#',
        '.#########.#w#',
        '............#.',
      ],
      X + 2,
      top - 5,
      { '#': INK, o: '#7d93b8', s: '#f3df9b', w: FILL },
    );
  },
  headphones: (ctx, top, eyes, _look, whole) => {
    // On a round head the band follows the line of the head.
    if (whole) sprite(ctx, whole.slice(0, eyes - top), X, top, { '#': HEADPHONES });
    else {
      box(ctx, X + 3, top - 1, 10, 1, HEADPHONES);
      box(ctx, X + 2, top, 1, 1, HEADPHONES);
      box(ctx, X + 13, top, 1, 1, HEADPHONES);
      for (const x of [X + 1, X + 14]) box(ctx, x, top + 1, 1, eyes - top - 1, HEADPHONES);
    }
    const cup = { '#': INK, o: '#e2936b' };
    sprite(ctx, ['##.', 'oo#', 'oo#', '##.'], X, eyes - 1, cup);
    sprite(ctx, ['.##', '#oo', '#oo', '.##'], X + 13, eyes - 1, cup);
  },
  ribbon: (ctx, top) => {
    sprite(ctx, ['.##...##.', '#oo#.#oo#', '#ooo#ooo#', '#oo#.#oo#', '.##...##.'], X, top - 2, {
      '#': INK,
      o: '#d9645f',
    });
  },
  party: (ctx, top) => {
    sprite(
      ctx,
      ['...y...', '..yyy..', '...#...', '..#p#..', '..#w#..', '.#ppp#.', '.#www#.', '#ppppp#', '#######'],
      X + 5,
      top - 7,
      { '#': INK, p: '#8fb7d1', w: FILL, y: '#f2c14e' },
    );
  },
  straw: (ctx, top) => {
    sprite(
      ctx,
      [
        '....########....',
        '...#oooooooo#...',
        '...#oooooooo#...',
        '...#rrrrrrrr#...',
        '.###rrrrrrrr###.',
        '#oowoowoowoowoo#',
        '.##############.',
      ],
      X,
      top - 5,
      { '#': INK, o: '#ecc97b', w: '#d8ae5a', r: '#c2645a' },
    );
  },
  wizard: (ctx, top) => {
    sprite(
      ctx,
      [
        '.........###....',
        '.......##ooo#...',
        '......#oos##....',
        '.....#ooooo#....',
        '.....#osooo#....',
        '....#oooooso#...',
        '...#yyyyyyyyy#..',
        '.##ooooooooooo#.',
        '#oooooooooooooo#',
        '.##############.',
      ],
      X,
      top - 8,
      { '#': INK, o: '#7f77b5', s: '#f3df9b', y: '#f2c14e' },
    );
  },
  frog: (ctx, top) => {
    sprite(
      ctx,
      [
        '..###......###..',
        '.#www#....#www#.',
        '.#wkw######wkw#.',
        '.#gggggggggggg#.',
        '#gggggggggggggg#',
        '#gpgg#gggg#ggpg#',
        '#ggggg####ggggg#',
      ],
      X,
      top - 4,
      { '#': INK, g: '#93c47d', w: FILL, k: INK, p: PINK },
    );
  },
  strawberry: (ctx, top) => {
    sprite(
      ctx,
      [
        '.......##.......',
        '......#gg#......',
        '....##gggg##....',
        '...#ggrggrgg#...',
        '..#rgrrggrrgr#..',
        '.#rrrrsrrsrrrr#.',
        '.#rsrrrrrrrrsr#.',
        '#rrrrrsrrsrrrrr#',
        '.##############.',
      ],
      X,
      top - 6,
      { '#': INK, r: '#dd6a63', g: '#86b36f', s: '#f7e3a5' },
    );
  },
  crown: (ctx, top) => {
    sprite(ctx, ['#..#..#', '##o#o##', '#ooroo#', '#######'], X + 5, top - 3, {
      '#': INK,
      o: '#f2c14e',
      r: '#c2645a',
    });
  },
};

/** The hats that cover the ears. */
const HOODS: readonly (OutfitId | null)[] = ['frog', 'strawberry'];
/** The hats sit lower on a round head, which is narrow at the top. */
const HATS: readonly (OutfitId | null)[] = [...HOODS, 'party', 'straw', 'wizard'];

/** Draws the buddy on its stool. `t` counts the ticks. */
export function drawBuddy(ctx: Pen, look: Look, pose: Pose, t: number, outfit: OutfitId | null): void {
  const colors: Colors = { '#': INK, o: FILL, p: PINK, m: FILL, ...look.colors };
  const armColors = look.arms ? { ...colors, o: colors[look.arms] ?? FILL } : colors;
  const typing = pose === 'type';
  const key = Math.floor(t / 2);
  const nod = typing && key % 4 === 1 ? 1 : 0;
  const slump = pose === 'sleep' && !look.floats ? 1 : 0;
  const hop = pose === 'hop' ? ([0, 1, 2, 1][Math.floor(t / 2) % 4] ?? 0) : 0;
  const float = look.floats ? Math.round(Math.sin(t / 6)) : 0;
  /** How far the whole figure sits from its place. */
  const dy = slump + float - hop;

  let headBottom: number;
  let eyes: number;
  let headTop: number;
  if (look.whole) {
    const top = (look.floats ? 42 : 44) - look.whole.length + dy;
    if (look.floats) box(ctx, X + 4, 43, 8, 1, SHADE);
    if (look.beak) sprite(ctx, ['.###..###.', '#bbb##bbb#', '.###..###.'], X + 3, 43 - hop, colors);
    sprite(ctx, look.whole, X, top, colors);
    headTop = top;
    headBottom = top + 10;
    eyes = top + (look.floats ? 8 : 6) + nod;
    if (look.bow && outfit !== 'headphones' && outfit !== 'ribbon' && !HATS.includes(outfit))
      sprite(ctx, ['##.##', '#p#p#', '##.##'], X + 9, top + 1, colors);
  } else {
    const body = 38 + dy;
    if (look.tailPaint) {
      sprite(ctx, TAIL, X + 12, body - 1, colors);
      paintOver(ctx, TAIL, look.tailPaint, X + 12, body - 1, colors);
    }
    sprite(ctx, TORSO, X, body, colors);
    paintOver(ctx, TORSO, look.bodyPaint ?? [], X, body, colors);
    sprite(ctx, ['.#o#..#o#.', '.###..###.'], X + 3, 44 - hop, colors);
    const ears = look.ears ?? [];
    const bare = HOODS.includes(outfit) ? ears.length : 0;
    const head = [...ears.slice(bare), ...FACE];
    headBottom = 37 + nod + dy;
    const top = headBottom - head.length + 1;
    sprite(ctx, head, X, top, colors);
    paintOver(ctx, head, look.headPaint?.slice(bare) ?? [], X, top, colors);
    if (look.scarf) {
      const scarf = { c: look.scarf.color, s: look.scarf.stripe };
      sprite(ctx, ['cccccccc', 'cccccccc', '....cc..', '....ss..'], X + 4, body, scarf);
    }
    headTop = headBottom - FACE.length + 1;
    eyes = headBottom - 3;
  }

  drawFace(ctx, look, colors, pose, t, eyes);
  if (outfit)
    OUTFITS[outfit](
      ctx,
      headTop + (look.whole && HATS.includes(outfit) ? 2 : 0),
      eyes,
      typing ? -1 : 0,
      look.whole,
    );
  drawArms(ctx, look, armColors, pose, key, {
    eyes,
    headBottom,
    arms: look.whole ? headBottom + 1 : 39 + dy,
  });

  if (pose === 'dream') {
    dot(ctx, X + 1, headBottom - 11, INK);
    dot(ctx, X - 1, headBottom - 13, INK);
    const cloud = ['.#####.', '#ooooo#', '#opopo#', '#opppo#', '#oopoo#', '.#####.'];
    sprite(ctx, cloud, X - 8, headBottom - 20, { '#': INK, o: FILL, p: PINK });
  }
  if (pose === 'hum')
    sprite(ctx, ['.##', '.#.', '.#.', '##.'], X + 16, headBottom - 10 - (Math.floor(t / 3) % 6), colors);
  if (pose === 'sleep')
    sprite(ctx, ['###', '..#', '.#.', '###'], X + 15, headBottom - 12 - (Math.floor(t / 8) % 4), colors);
}

function drawFace(ctx: Pen, look: Look, colors: Colors, pose: Pose, t: number, eyes: number): void {
  const side = pose === 'type' ? -1 : 0;
  const left = X + 5 + side;
  const right = X + 10 + side;
  const up = pose === 'gaze' ? 1 : 0;
  if (pose === 'cheer' || pose === 'hop') {
    for (const x of [left, right]) sprite(ctx, ['.#.', '#.#'], x - 1, eyes, colors);
  } else if (pose === 'sleep' || t % 40 < 2) {
    box(ctx, left - 1, eyes + 1, 2, 1, INK);
    box(ctx, right, eyes + 1, 2, 1, INK);
  } else if (look.bigEyes) {
    for (const x of [left - 1, right]) {
      box(ctx, x, eyes - up, 2, 2, INK);
      dot(ctx, x, eyes - up, FILL);
    }
  } else {
    box(ctx, left + up, eyes - up, 1, 2, INK);
    box(ctx, right + up, eyes - up, 1, 2, INK);
  }
  box(ctx, X + 3, eyes + 2, 2, 1, PINK);
  box(ctx, X + 11, eyes + 2, 2, 1, PINK);
  if (look.snout) {
    box(ctx, X + 6 + side, eyes + 2, 4, 2, colors.m ?? FILL);
    box(ctx, X + 7 + side, eyes + 2, 2, 1, INK);
  }
  if (look.beak) box(ctx, X + 7 + side, eyes + 2, 2, 1, colors.b ?? INK);
}

function drawArms(
  ctx: Pen,
  look: Look,
  colors: Colors,
  pose: Pose,
  key: number,
  { eyes, headBottom, arms }: { eyes: number; headBottom: number; arms: number },
): void {
  const paper = { '#': INK, o: FILL };
  switch (pose) {
    case 'type': {
      // One paw goes down while the other comes up.
      const down = key % 2;
      const paw = ['.###.', '#ooo#', '.###.'];
      sprite(ctx, paw, X - 6, arms - 1 + down, colors);
      sprite(ctx, paw, X - 2, arms - down, colors);
      return;
    }
    case 'stretch': {
      const arm = ['.##...', '#oo#..', '.#o#..', '..#o#.', '...#o#'];
      sprite(ctx, arm, X - 3, headBottom - 11, colors);
      sprite(ctx, arm, X + 13, headBottom - 11, colors, true);
      return;
    }
    case 'cheer':
    case 'hop':
      sprite(ctx, ['##..', '#o#.', '.#o#'], X - 2, arms - 5, colors);
      sprite(ctx, ['..##', '.#o#', '#o#.'], X + 14, arms - 5, colors);
      return;
    case 'sip':
      sprite(ctx, ['.#.#.', '#....'], X + 5, eyes - 2, { '#': SHADE });
      sprite(ctx, ['######.', '#oooo##', '#oooo#.', '#oooo#.', '.####..'], X + 5, eyes + 1, paper);
      return;
    case 'read':
      sprite(ctx, ['.###.###.', '#ooo#ooo#', '#o#o#o#o#', '#ooo#ooo#', '.#######.'], X + 3, eyes + 3, paper);
      return;
    default:
      if (look.whole) {
        sprite(ctx, ['.#', '#o', '#o', '.#'], X - 1, arms - 1, colors);
        sprite(ctx, ['#.', 'o#', 'o#', '#.'], X + 15, arms - 1, colors);
      } else {
        sprite(ctx, ['.#', '#.'], X + 2, arms + 1, colors);
        sprite(ctx, ['#.', '.#'], X + 13, arms + 1, colors);
      }
  }
}
