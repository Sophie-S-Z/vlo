import { box, dot, sprite, type Grid, type Pen } from './pixels';
import type { RoomId } from './items';

/*
 * The rooms of the buddy: a wall, a round window, a shelf, one thing on the floor, and the desk with its
 * typewriter. Each room is one quiet color, and the window has a view that moves slowly.
 */

export const INK = '#3b3431';
export const FILL = '#f4f4ec';
export const PINK = '#e8a0a6';
export const SHADE = '#a9a49c';
const WOOD = '#c9a27a';

interface Room {
  wall: string;
  floor: string;
  sky: string;
  nightSky: string;
  /** The colors 'o' and 'q' of the thing on the floor. */
  things: readonly [string, string];
  thing: Grid;
  /** Draws the view. `put` keeps each pixel inside the window. */
  view: (put: (x: number, y: number, color: string) => void, t: number, night: boolean) => void;
}

/** A number that wraps, also under 0. */
const wrap = (n: number, size: number) => ((n % size) + size) % size;
type Put = Parameters<Room['view']>[0];

const moon = (put: Put) => {
  for (const [x, y] of [
    [-5, -6],
    [-4, -6],
    [-6, -5],
    [-6, -4],
    [-5, -3],
    [-4, -3],
  ] as const)
    put(x, y, FILL);
  put(4, -5, FILL);
  put(5, 3, FILL);
  put(-4, 4, FILL);
};

/** Small things that fall: petals, rain or snow. */
const falling = (put: Put, t: number, color: string, speed: number, drift: number, length: number) => {
  for (let i = 0; i < 7; i += 1) {
    const step = Math.floor(t / speed);
    const x = wrap(i * 5 + (drift ? Math.floor((step + i) / drift) : 0), 15) - 7;
    const y = wrap(step + i * 4, 15) - 7;
    for (let n = 0; n < length; n += 1) put(x, y + n, color);
  }
};

const ROOMS: Record<RoomId, Room> = {
  study: {
    wall: '#c3cdbf',
    floor: '#b3bdae',
    sky: '#d3e3ec',
    nightSky: '#8d9bb0',
    things: ['#9fbf8f', FILL],
    thing: [
      '.##..##.',
      '#oo##oo#',
      '#ooo#oo#',
      '.##o#o#.',
      '...##...',
      '.######.',
      '.#qqqq#.',
      '..#qq#..',
      '..####..',
    ],
    view: (put, t, night) => {
      if (night) {
        moon(put);
        return;
      }
      const x = -8 + (Math.floor(t / 24) % 14);
      for (const at of [1, 2]) put(x + at, -4, FILL);
      for (let at = 0; at < 5; at += 1) put(x + at, -3, FILL);
    },
  },
  blossom: {
    wall: '#ecd3d2',
    floor: '#ddc0bf',
    sky: '#e6eef2',
    nightSky: '#a79fb8',
    things: ['#e58f9b', '#cfe0dc'],
    thing: [
      '..#oo#..',
      '.#o##o#.',
      '.#oo#oo#',
      '..##o##.',
      '...##...',
      '..#qq#..',
      '.#qqqq#.',
      '.#qqqq#.',
      '..####..',
    ],
    view: (put, t) => {
      for (let x = -8; x < 3; x += 1) put(x, -5 + Math.floor((x + 8) / 4), '#8a6a5c');
      for (const [x, y] of [
        [-6, -6],
        [-3, -3],
        [-1, -5],
        [1, -2],
        [3, -4],
      ] as const)
        put(x, y, '#e58f9b');
      falling(put, t, '#e9a5ae', 5, 2, 1);
    },
  },
  cafe: {
    wall: '#d9c6ae',
    floor: '#c6b094',
    sky: '#b9c7cd',
    nightSky: '#7f8ea0',
    things: ['#6f9a94', '#a9c7c1'],
    // A closed umbrella that leans on the wall.
    thing: [
      '.##.....',
      '#..#....',
      '...#....',
      '..#o#...',
      '..#o#...',
      '.#oqo#..',
      '.#oqo#..',
      '..#o#...',
      '...#....',
    ],
    view: (put, t) => {
      falling(put, t, '#eef4f5', 1, 0, 2);
    },
  },
  seaside: {
    wall: '#bcd3da',
    floor: '#e3d6b8',
    sky: '#e2eef0',
    nightSky: '#8fa0ba',
    things: ['#e2936b', '#7fb0bd'],
    // A bucket and a spade.
    thing: [
      '......#.',
      '......#.',
      '.####.#.',
      '#....##.',
      '########',
      '#oooooo#',
      '.#oooo#.',
      '.#qqqq#.',
      '..####..',
    ],
    view: (put, t, night) => {
      const wave = Math.floor(t / 10);
      for (let y = 1; y < 8; y += 1)
        for (let x = -7; x < 8; x += 1)
          put(x, y, wrap(x + wave * (y % 2 ? 1 : -1), 6) === 0 && y > 1 ? '#a9cfd8' : '#7fb0bd');
      const x = -9 + (Math.floor(t / 32) % 18);
      put(x, -2, FILL);
      put(x, -1, FILL);
      put(x + 1, -1, FILL);
      for (const at of [-1, 0, 1, 2]) put(x + at, 0, INK);
      if (night) moon(put);
    },
  },
  cabin: {
    wall: '#cdb59a',
    floor: '#b59b7e',
    sky: '#d5e0ea',
    nightSky: '#8494ad',
    things: ['#7f9f83', '#b06b56'],
    // A small fir tree in a pot.
    thing: [
      '...##...',
      '..#oo#..',
      '.#oooo#.',
      '..#oo#..',
      '.#oooo#.',
      '#oooooo#',
      '.######.',
      '..#qq#..',
      '..####..',
    ],
    view: (put, t) => {
      for (let x = -7; x < 8; x += 1) for (let y = 5; y < 8; y += 1) put(x, y - (x > 1 ? 1 : 0), FILL);
      falling(put, t, FILL, 4, 3, 1);
    },
  },
  attic: {
    wall: '#8f97b8',
    floor: '#7c84a6',
    sky: '#4b5478',
    nightSky: '#3f4767',
    things: ['#d9b86a', '#c9cde0'],
    // A telescope.
    thing: [
      '.....##.',
      '...##oo#',
      '.##oo##.',
      '#qq##...',
      '.##.#...',
      '...###..',
      '..#.#.#.',
      '.#..#..#',
      '.#..#..#',
    ],
    view: (put, t) => {
      moon(put);
      [
        [2, -6],
        [6, -2],
        [-2, 2],
        [3, 5],
        [-6, 1],
        [2, 2],
      ].forEach(([x = 0, y = 0], i) => {
        if (Math.floor(t / 12 + i) % 4 !== 0) put(x, y, '#f3df9b');
      });
    },
  },
};

export const wallOf = (room: RoomId): string => ROOMS[room].wall;

const WINDOW = { x: 64, y: 12, r: 8 };
const FLOOR_Y = 55;
const SHELF_BOOKS = 8;
const BOOKS = [FILL, PINK, '#9db4c0', '#e3c07b'] as const;

/** Draws the wall, the window with its view, the shelf with the finished works, and the floor. */
export function drawRoom(
  ctx: Pen,
  id: RoomId,
  width: number,
  height: number,
  t: number,
  night: boolean,
  books: number,
): void {
  const room = ROOMS[id];
  box(ctx, 0, 0, width, height, room.wall);
  box(ctx, 0, FLOOR_Y, width, 1, INK);
  box(ctx, 0, FLOOR_Y + 1, width, height - FLOOR_Y - 1, room.floor);

  const { x: wx, y: wy, r } = WINDOW;
  const inside = (x: number, y: number, edge: number) => x * x + y * y <= (r - edge) * (r - edge);
  for (let y = -r; y <= r; y += 1)
    for (let x = -r; x <= r; x += 1)
      if (inside(x, y, 0))
        dot(ctx, wx + x, wy + y, inside(x, y, 1.2) ? (night ? room.nightSky : room.sky) : INK);
  room.view(
    (x, y, color) => {
      if (inside(x, y, 1.2)) dot(ctx, wx + x, wy + y, color);
    },
    t,
    night,
  );
  box(ctx, wx - r + 1, wy, 2 * r - 1, 1, INK);
  box(ctx, wx, wy - r + 1, 1, 2 * r - 1, INK);

  box(ctx, 8, 20, 27, 1, INK);
  dot(ctx, 10, 21, INK);
  dot(ctx, 32, 21, INK);
  for (let book = 0; book < Math.min(books, SHELF_BOOKS); book += 1) {
    const x = 9 + book * 3;
    const tall = book % 3 === 1 ? 6 : 5;
    box(ctx, x, 20 - tall, 3, tall, INK);
    box(ctx, x + 1, 21 - tall, 1, tall - 1, BOOKS[book % BOOKS.length] ?? FILL);
  }

  sprite(ctx, room.thing, 70, 46, { '#': INK, o: room.things[0], q: room.things[1] });
}

/**
 * Draws the desk: the lamp, the pages of the work, which grow with `share` (0 to 1), and the typewriter with
 * `lines` lines on its paper.
 */
export function drawDesk(ctx: Pen, lines: number, share: number): void {
  box(ctx, 8, 44, 37, 3, INK);
  box(ctx, 9, 45, 35, 1, WOOD);
  box(ctx, 10, 47, 1, 8, INK);
  box(ctx, 42, 47, 1, 8, INK);
  sprite(
    ctx,
    ['..####..', '.#oooo#.', '#oooooo#', '########', '...##...', '...##...', '...##...', '..####..'],
    9,
    36,
    { '#': INK, o: '#f3df9b' },
  );
  const sheets = 1 + Math.round(share * 6);
  for (let sheet = 0; sheet < sheets; sheet += 1) box(ctx, 19, 43 - sheet, 7, 1, sheet % 2 ? SHADE : FILL);
  box(ctx, 18, 44 - sheets, 1, sheets, INK);
  box(ctx, 26, 44 - sheets, 1, sheets, INK);
  box(ctx, 19, 43 - sheets, 7, 1, INK);

  const paper = { '#': INK, o: FILL };
  sprite(ctx, ['######', '#oooo#', '#oooo#', '#oooo#', '#oooo#'], 32, 32, paper);
  for (let line = 0; line < lines; line += 1) box(ctx, 33, 34 + line, 1 + line * 2, 1, SHADE);
  sprite(
    ctx,
    ['.###########.', '#ooooooooooo#', '#o#o#o#o#o#o#', '#############', '.#.........#.'],
    29 + (lines % 2),
    37,
    paper,
  );
  box(ctx, 29, 42, 14, 1, INK);
}

export function drawStool(ctx: Pen): void {
  box(ctx, 46, 44, 13, 3, INK);
  box(ctx, 47, 45, 11, 1, WOOD);
  box(ctx, 47, 47, 1, 8, INK);
  box(ctx, 57, 47, 1, 8, INK);
  box(ctx, 47, 51, 11, 1, INK);
}
