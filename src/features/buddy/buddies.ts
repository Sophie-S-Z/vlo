/*
 * The six writing buddies (design 8.1): original pixel art, 32 by 32. A base picture has open eyes and no
 * hands. `buddyFrames` adds the eyes, the hands, the Z of sleep and the sparkles of a cheer for each mood.
 * In a picture, "." is clear and each other character is a key of the buddy's palette.
 */

export type BuddyId = 'poet' | 'student' | 'diarist' | 'cat' | 'robot' | 'author';
export type Mood = 'idle' | 'typing' | 'sleeping' | 'cheer';
type Frame = readonly string[];

export interface Buddy {
  id: BuddyId;
  /** The short name in the picker, such as "The poet". */
  label: string;
  /** What the buddy looks like, for a screen reader. */
  looks: string;
  /** 4 for a person (skin tones), 1 for the cat and the robot. */
  tones: 1 | 4;
  palette: (tone: number) => Readonly<Record<string, string>>;
}

export const SIZE = 32;

/* Light to deep: the skin and its shade. */
const TONES = [
  ['#f3cfb0', '#dba57e'],
  ['#d9a074', '#b77a50'],
  ['#a8693f', '#87512d'],
  ['#6b4127', '#52301b'],
] as const;

/* The outline, the desk and the paper are the same for each buddy. */
const SHARED = { '0': '#2b2235', b: '#c99a66', c: '#9c6f45', d: '#7a5434', e: '#f7f3ea' };

function person(colors: Record<string, string>) {
  return (tone: number) => {
    const [skin, shade] = TONES[tone] ?? TONES[0];
    return { ...SHARED, ...colors, '1': skin, '2': shade };
  };
}
const creature = (colors: Record<string, string>) => () => ({ ...SHARED, ...colors });

export const BUDDIES: readonly Buddy[] = [
  {
    id: 'poet',
    label: 'The poet',
    looks: 'Round glasses, a rust beret and scarf, at a typewriter',
    tones: 4,
    palette: person({
      '3': '#5a3b2a',
      '5': '#3d4f7a',
      '6': '#2c3a5c',
      '7': '#b4532a',
      '8': '#86391b',
      '9': '#b9b9c4',
      a: '#4b4b5c',
      f: '#d9d2c3',
    }),
  },
  {
    id: 'student',
    label: 'The student',
    looks: 'Long hair, headphones and a green sweater, at a laptop',
    tones: 4,
    palette: person({
      '3': '#2e2018',
      '4': '#4a3426',
      '5': '#3f7a4f',
      '6': '#2c5a39',
      '7': '#e2705f',
      '8': '#a84b3f',
      '9': '#9fa6b4',
      a: '#5b6272',
      f: '#6f8fd1',
    }),
  },
  {
    id: 'diarist',
    label: 'The diarist',
    looks: 'Curly hair and a yellow raincoat, with a notebook and a pen',
    tones: 4,
    palette: person({
      '3': '#1f1712',
      '4': '#4a3426',
      '5': '#e9b949',
      '6': '#c18f22',
      '7': '#f3d27a',
      '8': '#c18f22',
      '9': '#b9b9c4',
      a: '#3a5a8c',
    }),
  },
  {
    id: 'cat',
    label: 'The cat',
    looks: 'A grey cat in a red sweater, at a typewriter',
    tones: 1,
    palette: creature({
      '1': '#a3a3ad',
      '2': '#76767f',
      '5': '#d4574a',
      '6': '#a8463b',
      '7': '#f2c14e',
      '9': '#b9b9c4',
      a: '#4b4b5c',
      f: '#e98fa0',
    }),
  },
  {
    id: 'robot',
    label: 'The robot',
    looks: 'A small teal robot with one antenna, at a keyboard',
    tones: 1,
    palette: creature({
      '1': '#5fb3ad',
      '2': '#3e8580',
      '5': '#7d8796',
      '6': '#5d6675',
      '7': '#f2c14e',
      '9': '#c7ccd6',
      a: '#4b4b5c',
      f: '#d9d2c3',
    }),
  },
  {
    id: 'author',
    label: 'The author',
    looks: 'Grey hair in a bun and a plum cardigan, with a fountain pen and a stack of pages',
    tones: 4,
    palette: person({
      '3': '#c9c6cf',
      '4': '#a19dab',
      '5': '#7a3e6b',
      '6': '#5a2b4f',
      '7': '#2f4f6f',
      '9': '#b9b9c4',
      a: '#4b4b5c',
    }),
  },
];

const BASES: Record<BuddyId, Frame> = {
  poet: [
    '................................',
    '................................',
    '...............00...............',
    '............00007000............',
    '...........07777777700..........',
    '..........0777777777770.........',
    '...........33333333330..........',
    '...........3111111113...........',
    '..........031111111130..........',
    '..........010001100010..........',
    '.........01010e0010e010.........',
    '.........01010100101010.........',
    '..........010001100010..........',
    '..........012110011210..........',
    '...........0111111110...........',
    '...........0777777770...........',
    '.........00777777777700.........',
    '........0558000000005550....9...',
    '.......06550e99999ee05560..9....',
    '.......060000000000000060.000...',
    '.......00a999999999999a000fff0..',
    '.......00aaaaaaaaaaaaaa000fff00.',
    '.......00aeaeaeaeaeaeaa000fff00.',
    '.......00aaaaaaaaaaaaaa000fff0..',
    '00000000000000000000000000000000',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'dddddddddddddddddddddddddddddddd',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
  student: [
    '................................',
    '................................',
    '................................',
    '............00000000............',
    '...........0333333330...........',
    '..........033333333330..........',
    '...........3333333333...........',
    '.........33311333333333.........',
    '........0004111111114000........',
    '........0771111111111770........',
    '........0871101111011780........',
    '........0771101111011770........',
    '........0001111111111000........',
    '........0331211001121330........',
    '........0330111111110330........',
    '........0340011111100430........',
    '........0335500000055330........',
    '.....9..0335555555555330........',
    '....9..003000000000000300.......',
    '...000.060999999999999060.......',
    '..0fff006099999ee99999060.......',
    '..0fff0060999999999999060.......',
    '..0fff00aaaaaaaaaaaaaaaa0.......',
    '..0fff0000000000000000000.......',
    '00000000000000000000000000000000',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'dddddddddddddddddddddddddddddddd',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
  diarist: [
    '................................',
    '................................',
    '..............0000..............',
    '............00333300............',
    '...........03343333300..........',
    '..........0333333433330.........',
    '..........0343333333330.........',
    '.........03331111113333.........',
    '.........03311111111133.........',
    '.........03311111111133.........',
    '.........03310111101133.........',
    '.........01110111101110.........',
    '..........011111111110..........',
    '..........012110011210..........',
    '...........0111111110...........',
    '...........0011111100...........',
    '.........00577000077500.........',
    '........0555585555855550........',
    '.......065555555555555560.......',
    '.......0655555555555555a0.......',
    '.......060000000000000060.......',
    '.......00eeeeee99eeeeee00.......',
    '.......00eaaaae99eaaaae00.......',
    '.......00eeeeee99eeeeee00.......',
    '00000000000000000000000000000000',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'dddddddddddddddddddddddddddddddd',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
  cat: [
    '................................',
    '................................',
    '................................',
    '..........000......000..........',
    '..........0110....0110..........',
    '...........2000000002...........',
    '...........0111111110...........',
    '..........011112211110..........',
    '.........01111122111110.........',
    '.........01111111111110.........',
    '.........01210111101210.........',
    '.........01110111101110.........',
    '........0011111ff1111100........',
    '........0011111001111100........',
    '..........011101101110..........',
    '...........0111111110...........',
    '.........00500000000500.........',
    '........0555000000005550........',
    '.......06550e99999ee05560.......',
    '.......060000000000000060.......',
    '.......00a999999999999a00.......',
    '.......00aaaaaaaaaaaaaa00.......',
    '.......00aeaeaeaeaeaeaa00.......',
    '.......00aaaaaaaaaaaaaa00.......',
    '00000000000000000000000000000000',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'dddddddddddddddddddddddddddddddd',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
  robot: [
    '..............000...............',
    '.............07770..............',
    '.............07770..............',
    '...............0................',
    '...............0................',
    '..........000000000000..........',
    '.........01111111111110.........',
    '.........01111111111110.........',
    '.........0e1111111111e0.........',
    '.........01122222222110.........',
    '.........01120222202110.........',
    '.........01120222202110.........',
    '.........01122222222110.........',
    '.........01111000011110.........',
    '.........01111111111110.........',
    '..........000000000000..........',
    '.........00555222255500.........',
    '........0555555555555550....9...',
    '.......065555557755555560..9....',
    '.......065555555555555560.000...',
    '.......0655555555555555600fff0..',
    '.......0600000000000000600fff00.',
    '.......00a9a9a9a9a9a9aa000fff00.',
    '.......00aaaaaaaaaaaaaa000fff0..',
    '00000000000000000000000000000000',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'dddddddddddddddddddddddddddddddd',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
  author: [
    '..............0000..............',
    '.............034330.............',
    '............03333330............',
    '.............000000.............',
    '............00000000............',
    '...........0343333330...........',
    '..........033333334330..........',
    '...........3000000003...........',
    '..........031111111130..........',
    '..........011111111110..........',
    '.........01110111101110.........',
    '.........01110111101110.........',
    '..........011111111110..........',
    '..........012110011210..........',
    '...........0111111110...........',
    '...........0011111100...........',
    '.........0055e0000e5500.........',
    '........0555555e55555550........',
    '.......065555555555555567.......',
    '..0000006555555e555555570.......',
    '.0eeeee060000000000000060.......',
    '.09999900eeeeee99eeeeee00.......',
    '.0eeeee00eaaaae99eaaaae00.......',
    '.09999900eeeeee99eeeeee00.......',
    '00000000000000000000000000000000',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'dddddddddddddddddddddddddddddddd',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
    'cccccccccccccccccccccccccccccccc',
  ],
};

/* The color under the eyes: the face plate of the robot, the skin or fur of the others. */
const FACE: Record<BuddyId, string> = {
  poet: '1',
  student: '1',
  diarist: '1',
  cat: '1',
  robot: '2',
  author: '1',
};

type Grid = string[][];
type Eyes = 'open' | 'closed' | 'happy';

const put = (g: Grid, x: number, y: number, c: string) => {
  const row = g[y];
  if (row && x >= 0 && x < SIZE) row[x] = c;
};

function eyes(g: Grid, look: Eyes, face: string) {
  for (const x of [13, 18]) {
    if (look === 'open') continue;
    put(g, x, 10, look === 'happy' ? '0' : face);
    put(g, x, 11, look === 'happy' ? face : '0');
    put(g, x - 1, 11, '0');
    put(g, x + 1, 11, '0');
  }
}

/* The two hands on the desk tool. A raised hand sits `lift` pixels higher. */
function hands(g: Grid, left: number, right: number) {
  for (const [x0, lift] of [
    [10, left],
    [19, right],
  ] as const) {
    const y = 21 - lift;
    for (let x = x0; x <= x0 + 2; x++) {
      put(g, x, y - 1, '0');
      put(g, x, y, '1');
      put(g, x, y + 1, '1');
    }
    put(g, x0 === 10 ? x0 : x0 + 2, y + 1, '2');
  }
}

const Z = ['000', '..0', '.0.', '0..', '000'];
function sleepZ(g: Grid, x: number, y: number) {
  Z.forEach((line, dy) => {
    line.split('').forEach((c, dx) => {
      if (c !== '.') put(g, x + dx, y + dy, c);
    });
  });
}

function sparkle(g: Grid, x: number, y: number) {
  for (const [dx, dy] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)
    put(g, x + dx, y + dy, '7');
}

function frame(id: BuddyId, look: Eyes, left: number, right: number, extra?: (g: Grid) => void): Frame {
  const g = BASES[id].map((row) => row.split(''));
  eyes(g, look, FACE[id]);
  hands(g, left, right);
  extra?.(g);
  return g.map((row) => row.join(''));
}

const made = new Map<BuddyId, Record<Mood, readonly Frame[]>>();

/** The frames of each mood: idle 2 (a blink), typing 4, sleeping 2 and cheer 2. */
export function buddyFrames(id: BuddyId): Record<Mood, readonly Frame[]> {
  let frames = made.get(id);
  if (!frames) {
    frames = {
      idle: [frame(id, 'open', 0, 0), frame(id, 'closed', 0, 0)],
      typing: [
        frame(id, 'open', 1, 0),
        frame(id, 'open', 0, 0),
        frame(id, 'open', 0, 1),
        frame(id, 'open', 0, 0),
      ],
      sleeping: [
        frame(id, 'closed', 0, 0, (g) => {
          sleepZ(g, 24, 6);
        }),
        frame(id, 'closed', 0, 0, (g) => {
          sleepZ(g, 26, 2);
        }),
      ],
      cheer: [
        frame(id, 'happy', 2, 2, (g) => {
          sparkle(g, 5, 7);
          sparkle(g, 26, 4);
        }),
        frame(id, 'happy', 2, 2, (g) => {
          sparkle(g, 6, 4);
          sparkle(g, 25, 8);
        }),
      ],
    };
    made.set(id, frames);
  }
  return frames;
}

const BY_ID = Object.fromEntries(BUDDIES.map((b) => [b.id, b])) as Record<BuddyId, Buddy>;

export const buddyOf = (id: BuddyId): Buddy => BY_ID[id];
