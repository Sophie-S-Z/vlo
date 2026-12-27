import { useId, useState } from 'react';
import { Button } from '@/ui/button';
import { cn } from '@/ui/cn';
import type { BuddyId } from './buddies';
import { BuddySprite } from './BuddySprite';
import { ITEMS, type Item } from './items';
import type { Grid } from './pixels';
import { FILL, INK, PINK } from './rooms';
import { buy, changeCareer, coinsOf, owns, pieceOf, sceneOf, wear, type Career, type Work } from './works';

const number = new Intl.NumberFormat('en');
const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' });
/** The shelf shows this many covers before the writer asks for all. */
const SHELF_START = 6;

/** The cover of each buddy: its color, and a small drawing of what it likes to write about. */
const COVERS: Record<BuddyId, { paper: string; spine: string; mark: Grid; fill: string }> = {
  bunny: {
    paper: '#cfdcc4',
    spine: '#a9bd9b',
    fill: '#e08a4f',
    mark: ['....#.#', '...#p#.', '..#o##.', '.#oo#..', '#oo#...', '#o#....', '.#.....'],
  },
  kitten: {
    paper: '#f1d5b3',
    spine: '#dcae7c',
    fill: '#d9736a',
    mark: ['..###..', '.#o#o#.', '#o#o#o#', '#oo#oo#', '#o#o#o#', '.#o#o#.', '..####.'],
  },
  bear: {
    paper: '#ddc49d',
    spine: '#bf9d6c',
    fill: '#eab54a',
    mark: ['.#####.', '#ooooo#', '.#####.', '#ooooo#', '#o#o#o#', '#ooooo#', '.#####.'],
  },
  ghost: {
    paper: '#d6d2e6',
    spine: '#b0aac9',
    fill: '#f3df9b',
    mark: ['..###..', '.#o#...', '#oo#...', '#oo#...', '#ooo#.#', '.#ooo#.', '..###..'],
  },
  penguin: {
    paper: '#bfd6e0',
    spine: '#93b4c3',
    fill: '#7fb0bd',
    mark: ['.......', '..###.#', '.#ooo##', '#o#ooo#', '.#ooo##', '..###.#', '.......'],
  },
};

function PixelMark({ grid, fill }: { grid: Grid; fill: string }) {
  const colors: Record<string, string> = { '#': INK, o: fill, p: PINK };
  return (
    <svg
      viewBox={`0 0 ${String(grid[0]?.length ?? 0)} ${String(grid.length)}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="w-7"
    >
      {grid.flatMap((row, y) =>
        Array.from(row, (key, x) =>
          colors[key] ? (
            <rect key={`${String(x)}-${String(y)}`} x={x} y={y} width="1" height="1" fill={colors[key]} />
          ) : null,
        ),
      )}
    </svg>
  );
}

/** A finished work: its small cover, its first line and its words (owner's choice 3A). */
export function WorkCard({ work, author }: { work: Work; author: string }) {
  const { title, line } = pieceOf(work.buddy, work.piece);
  const { paper, spine, mark, fill } = COVERS[work.buddy];
  return (
    <article aria-label={title} className="grid grid-cols-[6.5rem_1fr] items-center gap-4 text-left">
      <div
        className="grid aspect-[3/4] content-between justify-items-start gap-2 overflow-hidden rounded-r-md rounded-l-[2px] border-2 border-l-[7px] p-2 [overflow-wrap:anywhere]"
        style={{ background: paper, borderColor: INK, borderLeftColor: spine, color: INK }}
      >
        <h3 className="font-display text-sm leading-tight font-semibold">{title}</h3>
        <PixelMark grid={mark} fill={fill} />
        <p className="max-w-full truncate text-xs">{author}</p>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <p className="font-display text-base leading-snug text-text">{line}</p>
        <p className="text-sm text-muted tabular-nums">
          {number.format(work.words)} words, {date.format(new Date(`${work.on}T12:00`))}
        </p>
      </div>
    </article>
  );
}

/** One room or outfit. The writer sees each picture before the item opens. */
function ItemTile({ item, career, buddy }: { item: Item; career: Career; buddy: BuddyId }) {
  const id = useId();
  const has = owns(career, item.id);
  const used = item.kind === 'room' ? career.room === item.id : career.outfit === item.id;
  const enough = 'price' in item && coinsOf(career) >= item.price;
  const state = used
    ? 'In use'
    : has
      ? 'Use'
      : 'price' in item
        ? `${enough ? 'Buy for ' : ''}${String(item.price)} coins`
        : `${String(career.works.length)} of ${String(item.works)} works`;
  const scene = sceneOf(career, buddy);
  return (
    <button
      type="button"
      aria-labelledby={`${id}-name ${id}-state`}
      {...(has && { 'aria-pressed': used })}
      disabled={!has && !enough}
      onClick={() => {
        const at = Date.now();
        changeCareer((now) => (has ? wear(now, item.id, at) : buy(now, item.id, at)));
      }}
      className={cn(
        'grid content-start justify-items-center gap-1 rounded-[var(--radius-card)] border border-rule p-2 text-center text-sm transition-colors duration-(--dur-micro) enabled:hover:border-muted',
        used && 'border-text bg-surface',
      )}
    >
      <BuddySprite
        scene={item.kind === 'room' ? { ...scene, room: item.id } : { ...scene, outfit: item.id }}
        name={item.label}
        mood="idle"
        view={item.kind === 'room' ? 'room' : 'desk'}
        scale={2}
        still
        decorative
        className={cn(!has && !enough && 'opacity-55 saturate-50')}
      />
      <span id={`${id}-name`} className="font-medium">
        {item.label}
      </span>
      <span id={`${id}-state`} className="text-xs text-muted tabular-nums">
        {state}
      </span>
    </button>
  );
}

/** Works: the shelf with the finished works, and the shop with the rooms and the outfits. */
export function WorksPanel({ career, buddy, name }: { career: Career; buddy: BuddyId; name: string }) {
  const id = useId();
  const [all, setAll] = useState(false);
  const works = career.works.slice(0, career.seen).toReversed();
  const shown = all ? works : works.slice(0, SHELF_START);
  return (
    <div className="grid gap-6">
      <section aria-labelledby={`${id}-shelf`} className="grid gap-3">
        <h2 id={`${id}-shelf`} className="font-display text-lg font-semibold">
          The shelf
        </h2>
        {works.length === 0 ? (
          <p className="text-sm text-muted">
            Your words move the work of {name}. When it is finished, you can read its first line here.
          </p>
        ) : (
          <ul className="grid gap-4">
            {shown.map((work) => (
              <li key={`${work.buddy}-${String(work.piece)}`}>
                <WorkCard work={work} author={name} />
              </li>
            ))}
          </ul>
        )}
        {shown.length < works.length && (
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              setAll(true);
            }}
          >
            Show all {number.format(works.length)} works
          </Button>
        )}
      </section>

      <section aria-labelledby={`${id}-shop`} className="grid gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={`${id}-shop`} className="font-display text-lg font-semibold">
            The shop
          </h2>
          <p className="flex items-center gap-1.5 text-sm tabular-nums">
            <span
              aria-hidden="true"
              className="size-3 rounded-full border-2"
              style={{ background: '#f2c14e', borderColor: INK, boxShadow: `inset 1px 1px ${FILL}` }}
            />
            {number.format(coinsOf(career))} {coinsOf(career) === 1 ? 'coin' : 'coins'}
          </p>
        </div>
        <p className="text-sm text-muted">
          A finished work gives one coin for each 10 words. Some items open with the number of finished works.
        </p>
        {(['room', 'outfit'] as const).map((kind) => (
          <div
            key={kind}
            role="group"
            aria-label={kind === 'room' ? 'Rooms' : 'Outfits'}
            className={cn('grid gap-2', kind === 'room' ? 'grid-cols-2' : 'grid-cols-3')}
          >
            {ITEMS.filter((item) => item.kind === kind).map((item) => (
              <ItemTile key={item.id} item={item} career={career} buddy={buddy} />
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}
