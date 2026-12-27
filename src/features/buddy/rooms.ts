import { box, dot, sprite, type Grid, type Pen } from './pixels';
import type { RoomId } from './items';

/*
 * The rooms of the buddy: a wall, a round window, a shelf, one thing on the floor, and the desk with its
 * typewriter. Some rooms have a decoration at the top of the wall. Each room is one quiet color, and the window has a view that moves slowly.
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
  /** Draws what hangs at the top of the wall. */
  top?: (ctx: Pen, t: number) => void;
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
  bakery: {
    wall: '#f0dcb4',
    floor: '#d9bd90',
    sky: '#f7e9d6',
    nightSky: '#a596a8',
    things: ['#e0a458', '#b98452'],
    // A basket with long loaves.
    thing: [
      '.##..##.',
      '#oo##oo#',
      '#oo#oo#.',
      '#o#oo#..',
      '########',
      '#qoqoqo#',
      '#oqoqoq#',
      '.#qoqo#.',
      '..####..',
    ],
    // A cake cools at the window.
    view: (put, t) => {
      for (let x = -7; x < 8; x += 1) put(x, 6, '#c98f62');
      for (let x = -4; x < 5; x += 1) {
        for (const [y, color] of [
          [2, FILL],
          [3, x % 2 ? '#e2936b' : FILL],
          [4, '#e2936b'],
          [5, '#e2936b'],
        ] as const)
          put(x, y, color);
      }
      put(-2, 1, '#d9645f');
      put(2, 1, '#d9645f');
      const rise = Math.floor(t / 5);
      for (const at of [-3, 3])
        for (let n = 0; n < 3; n += 1) put(at + ((rise + n) % 4 < 2 ? 0 : 1), -2 - n * 2 + (rise % 2), FILL);
    },
    // A line of flags.
    top: (ctx) => {
      const colors = ['#e39a94', FILL, '#9ec3b0'];
      for (let flag = 0; flag < 8; flag += 1) {
        const x = 2 + flag * 6;
        const y = [1, 2, 3, 3, 3, 3, 2, 1][flag] ?? 1;
        const color = colors[flag % 3] ?? FILL;
        box(ctx, x - 1, y, 6, 1, INK);
        box(ctx, x, y + 1, 4, 1, color);
        box(ctx, x, y + 2, 4, 1, color);
        box(ctx, x + 1, y + 3, 2, 1, color);
      }
    },
  },
  greenhouse: {
    wall: '#d8e6c8',
    floor: '#bccba6',
    sky: '#e3f0ea',
    nightSky: '#8ea6a2',
    things: ['#7fae72', '#d98f63'],
    // A cactus with a flower.
    thing: [
      '...##...',
      '..#oo#..',
      '##o#oo##',
      'o#oooo#o',
      '#ooo#oo#',
      '.##oo##.',
      '.######.',
      '.#qqqq#.',
      '..####..',
    ],
    // A butterfly over the garden.
    view: (put, t) => {
      for (let x = -7; x < 8; x += 1)
        for (let y = 4; y < 8; y += 1) put(x, y, wrap(x * 3 + y, 5) === 0 ? '#e8a0a6' : '#9cc48a');
      const x = Math.round(5 * Math.sin(t / 26));
      const y = Math.round(3 * Math.sin(t / 15)) - 2;
      const open = Math.floor(t / 3) % 2 === 0;
      put(x, y, INK);
      put(x, y + 1, INK);
      for (const side of open ? [-2, -1, 1, 2] : [-1, 1]) {
        put(x + side, y - 1, '#e2936b');
        put(x + side, y, '#f3c98b');
      }
    },
    // Vines with leaves.
    top: (ctx) => {
      box(ctx, 0, 0, 80, 1, INK);
      [6, 3, 8, 5, 9, 4, 7, 3, 6, 4, 5].forEach((length, i) => {
        const x = 2 + i * 7;
        for (let y = 1; y <= length; y += 1) {
          dot(ctx, x, y, '#6d9a60');
          dot(ctx, x + (y % 2 ? 1 : -1), y, '#8fbf7f');
        }
        if (i % 3 === 0) box(ctx, x, length, 2, 2, '#f0b7bb');
      });
    },
  },
  mushroom: {
    wall: '#e4c5b2',
    floor: '#c9a68f',
    sky: '#cfe0cf',
    nightSky: '#6f8791',
    things: ['#d9645f', FILL],
    // A red mushroom with white spots.
    thing: [
      '..####..',
      '.#ooqo#.',
      '#oqoooo#',
      '#ooooqo#',
      '#oqoooo#',
      '.######.',
      '..#qq#..',
      '..#qq#..',
      '..####..',
    ],
    // Small lights fly between the trees.
    view: (put, t) => {
      for (const [at, high] of [
        [-6, -3],
        [-2, 0],
        [4, -4],
        [7, -1],
      ] as const)
        for (let y = high; y < 8; y += 1) {
          const wide = Math.min(2, Math.floor((y - high) / 2));
          for (let x = -wide; x <= wide; x += 1) put(at + x, y, '#7da387');
        }
      for (let i = 0; i < 5; i += 1) {
        if (Math.floor(t / 9 + i * 2) % 5 === 0) continue;
        put(Math.round(6 * Math.sin(t / 40 + i * 2)), Math.round(5 * Math.cos(t / 33 + i * 1.7)), '#ffe9a0');
      }
    },
    // Lamps in the shape of a mushroom.
    top: (ctx) => {
      [6, 21, 36, 51].forEach((x, i) => {
        const y = i % 2 ? 2 : 4;
        box(ctx, x + 2, 0, 1, y, INK);
        sprite(ctx, ['..###..', '.#oqo#.', '#oqooo#', '#######', '..#y#..', '..###..'], x - 1, y, {
          '#': INK,
          o: '#d9645f',
          q: FILL,
          y: '#f7dd8a',
        });
      });
    },
  },
  train: {
    wall: '#a88a83',
    floor: '#8f726d',
    sky: '#6d7a9c',
    nightSky: '#4d5a7c',
    things: ['#c98f62', '#f2c14e'],
    // A suitcase.
    thing: [
      '........',
      '..####..',
      '..#..#..',
      '########',
      '#oo##oo#',
      '#oqooqo#',
      '#oooooo#',
      '#oooooo#',
      '########',
    ],
    // Hills and lit houses go by.
    view: (put, t) => {
      moon(put);
      const near = Math.floor(t / 2);
      for (let x = -7; x < 8; x += 1) {
        const far = Math.round(1.5 * Math.sin((x + Math.floor(t / 8)) / 3));
        for (let y = 2 + far; y < 8; y += 1) put(x, y, '#5c7a78');
        for (let y = 5; y < 8; y += 1) put(x, y, '#46605f');
        const along = wrap(x + near, 22);
        if (along < 4) {
          put(x, 4, along === 1 || along === 2 ? INK : '#46605f');
          put(x, 5, INK);
          put(x, 6, along === 1 ? '#f7dd8a' : INK);
        }
      }
    },
    // The rack with the bags.
    top: (ctx) => {
      box(ctx, 2, 9, 50, 1, INK);
      for (const x of [4, 26, 49]) box(ctx, x, 10, 1, 2, INK);
      sprite(ctx, ['...###...', '#########', '#ooo#ooo#', '#ooooooo#', '#########'], 6, 4, {
        '#': INK,
        o: '#7fa3a0',
      });
      sprite(ctx, ['.########.', '#oooooooo#', '#oqqqqqqo#', '.########.'], 18, 5, {
        '#': INK,
        o: '#d9b08c',
        q: '#e8a0a6',
      });
      sprite(ctx, ['..##..', '.#oo#.', '#oooo#', '#oqqo#', '######'], 38, 4, {
        '#': INK,
        o: '#e3c07b',
        q: '#c2645a',
      });
    },
  },
  reef: {
    wall: '#a5d0d3',
    floor: '#e6d6b4',
    sky: '#6fafc0',
    nightSky: '#4f86a0',
    things: ['#ee9a86', '#f6c7b6'],
    // Coral.
    thing: [
      '.#....#.',
      '#o#..#o#',
      '#o#.##o#',
      '#o##oo#.',
      '.#ooo#..',
      '..#oo#.#',
      '..#oo##q',
      '.#qooq#.',
      '..####..',
    ],
    // Two fish swim by.
    view: (put, t) => {
      for (const [row, speed, from, color] of [
        [-3, 7, 0, '#f2a65a'],
        [3, 10, 9, '#f6d76f'],
      ] as const) {
        const x = 9 - wrap(Math.floor(t / speed) + from, 20);
        const tail = Math.floor(t / 4) % 2;
        for (const at of [1, 2, 3]) {
          put(x + at, row - 1, color);
          put(x + at, row + 1, color);
        }
        for (const at of [0, 1, 2, 3, 4]) put(x + at, row, at === 1 ? INK : color);
        put(x + 5, row - 1 + tail, color);
        put(x + 5, row + tail, color);
      }
      falling(put, -t, '#d9f0f3', 6, 0, 1);
    },
    // Bubbles, and light from above.
    top: (ctx, t) => {
      for (const [x, w] of [
        [4, 5],
        [22, 8],
        [44, 4],
      ] as const)
        for (let y = 0; y < 14; y += 1) box(ctx, x + Math.floor(y / 2), y, w, 1, '#b5dadb');
      for (const [x, from] of [
        [6, 0],
        [40, 9],
        [28, 15],
        [52, 5],
      ] as const) {
        const y = 18 - wrap(Math.floor(t / 5) + from, 22);
        sprite(ctx, ['.##.', '#w.#', '#..#', '.##.'], x, y, { '#': '#e9f7f7', w: '#ffffff' });
      }
    },
  },
  moon: {
    wall: '#c3bfd8',
    floor: '#dcdae4',
    sky: '#3f4767',
    nightSky: '#363d5a',
    things: ['#e2936b', '#8fb7d1'],
    // A small rocket.
    thing: [
      '...##...',
      '..#oo#..',
      '.#wwww#.',
      '.#w##w#.',
      '.#wqqw#.',
      '.#wwww#.',
      '#owwwwo#',
      '#o####o#',
      '##.##.##',
    ],
    // The Earth turns above the gray ground.
    view: (put, t) => {
      for (const [x, y] of [
        [-6, -2],
        [-3, -6],
        [1, 3],
        [6, 2],
        [5, -6],
        [-5, 2],
      ] as const)
        if (wrap(x + Math.floor(t / 14), 5) !== 0) put(x, y, '#f3df9b');
      const turn = Math.floor(t / 20);
      for (let y = -3; y < 4; y += 1)
        for (let x = -3; x < 4; x += 1) {
          if (x * x + y * y > 11) continue;
          const land = wrap((x + turn) * 2 + y * y, 7) < 3;
          put(x + 3, y - 2, land ? '#93c47d' : '#7fb8d8');
        }
      for (let x = -7; x < 8; x += 1)
        for (let y = 5; y < 8; y += 1) put(x, y, wrap(x * 2 + y, 9) === 0 ? '#a9a6b8' : '#c9c6d4');
    },
    // Planets on strings.
    top: (ctx, t) => {
      const sway = Math.floor(t / 16) % 2;
      for (const [x, length] of [
        [10, 3],
        [27, 6],
        [43, 2],
      ] as const)
        box(ctx, x, 0, 1, length, INK);
      const planet = ['.###.', '#ooo#', '#oqo#', '#ooo#', '.###.'];
      sprite(ctx, planet, 8 + sway, 3, { '#': INK, o: '#f2c14e', q: '#e0a458' });
      sprite(ctx, ['...###...', '..#ooo#..', 'qqqqqqqqq', '..#ooo#..', '...###...'], 23 - sway, 6, {
        '#': INK,
        o: '#e8a0a6',
        q: '#f7e3a5',
      });
      sprite(ctx, planet, 41 + sway, 2, { '#': INK, o: '#8fc1c7', q: FILL });
    },
  },
};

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

  room.top?.(ctx, t);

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

  sprite(ctx, room.thing, 70, 46, { '#': INK, o: room.things[0], q: room.things[1], w: FILL });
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
