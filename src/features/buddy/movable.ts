/*
 * A box that the writer moves and resizes, with the pointer or with the arrow keys (ADR 0026). The small
 * buddy and the buddy window of Vlo use it, and so does the buddy of the browser extension, so this file
 * imports nothing.
 */

/** The size in CSS pixels, and the place: the share of the free room to the left and above, from 0 to 1. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Limits {
  min: { w: number; h: number };
  max: { w: number; h: number };
  /** The size grows in steps of this many pixels. Pixel art stays crisp at whole multiples. */
  step: number;
  square?: boolean;
}

interface Size {
  w: number;
  h: number;
}
interface Rect extends Size {
  left: number;
  top: number;
}
/** The side that a grip pulls: -1 is the left or the top, 1 the right or the bottom, 0 none. */
type Side = -1 | 0 | 1;

/** The small buddy: its desk is 40 pixels wide, so each step adds one screen pixel to each pixel of the art. */
export const SMALL: Limits = { min: { w: 80, h: 80 }, max: { w: 320, h: 320 }, step: 40, square: true };
export const SMALL_START: Frame = { x: 1, y: 1, w: 120, h: 120 };

/** The free pixels between the box and the edge of the screen. */
const EDGE = 16;
/** One arrow key moves the box by this many pixels. */
const KEY_STEP = 16;
/** A pointer that moves less than this is a click. */
const DRAG_START = 4;

const between = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** A size inside the limits and the room. A screen under the least size wins over it. */
function fit(size: number, min: number, max: number, step: number, room: number): number {
  const most = Math.min(max, room);
  return Math.min(
    room,
    Math.max(min, Math.floor(Math.min(most, Math.round(size / step) * step) / step) * step),
  );
}

/** Where the box sits in a window of the size `view`, always whole inside it. */
export function rectOf(frame: Frame, limits: Limits, view: Size): Rect {
  const room = { w: view.w - 2 * EDGE, h: view.h - 2 * EDGE };
  let w = fit(frame.w, limits.min.w, limits.max.w, limits.step, room.w);
  let h = fit(frame.h, limits.min.h, limits.max.h, limits.step, room.h);
  if (limits.square) w = h = Math.min(w, h);
  return {
    left: EDGE + Math.round(frame.x * (room.w - w)),
    top: EDGE + Math.round(frame.y * (room.h - h)),
    w,
    h,
  };
}

/** The place of a box to keep. A box in a corner stays in that corner when the window changes its size. */
export function frameOf(rect: Rect, view: Size): Frame {
  const share = (at: number, free: number) => (free <= 0 ? 1 : between((at - EDGE) / free, 0, 1));
  return {
    x: share(rect.left, view.w - 2 * EDGE - rect.w),
    y: share(rect.top, view.h - 2 * EDGE - rect.h),
    w: rect.w,
    h: rect.h,
  };
}

/** The box after a grip on the side `sx`, `sy` moved by `dx`, `dy`. The other side stays in its place. */
export function pull(
  rect: Rect,
  [sx, sy]: readonly [Side, Side],
  dx: number,
  dy: number,
  limits: Limits,
  view: Size,
): Rect {
  const roomW = sx < 0 ? rect.left + rect.w - EDGE : view.w - EDGE - rect.left;
  const roomH = sy < 0 ? rect.top + rect.h - EDGE : view.h - EDGE - rect.top;
  let w = rect.w + sx * dx;
  let h = rect.h + sy * dy;
  if (limits.square) w = h = Math.max(w, h);
  w = fit(w, limits.min.w, limits.max.w, limits.step, roomW);
  h = fit(h, limits.min.h, limits.max.h, limits.step, roomH);
  if (limits.square) w = h = Math.min(w, h);
  return {
    left: sx < 0 ? rect.left + rect.w - w : rect.left,
    top: sy < 0 ? rect.top + rect.h - h : rect.top,
    w,
    h,
  };
}

/** Reads a stored place, or gives `start` when it has the wrong shape. */
export function readFrame(raw: unknown, start: Frame): Frame {
  const { x, y, w, h } = (raw ?? {}) as Partial<Record<keyof Frame, unknown>>;
  const real = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  if (!real(x) || !real(y) || !real(w) || !real(h) || w <= 0 || h <= 0) return start;
  return { x: between(x, 0, 1), y: between(y, 0, 1), w, h };
}

const CURSORS: Record<string, string> = { '0': 'ns-resize', '1': 'nwse-resize', '-1': 'nesw-resize' };
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * Puts `box`, which has a fixed position, at `frame`, and lets the writer move it. `parts` holds its
 * controls: each `data-move` element moves the box, and each `data-grip="x y"` element pulls that side. The
 * grip `data-grip="in"` goes to the corner that looks at the middle of the screen, where there is room.
 * On a `data-move` element, an arrow key moves the box, and Shift with an arrow key resizes it. `onChange`
 * gets each new place at the end of a move.
 */
export function makeMovable(
  box: HTMLElement,
  parts: ParentNode,
  start: Frame,
  limits: Limits,
  onChange: (frame: Frame) => void,
): { set: (frame: Frame) => void; stop: () => void } {
  const page = box.ownerDocument.documentElement;
  const host = box.ownerDocument.defaultView ?? window;
  const view = (): Size => ({ w: page.clientWidth || host.innerWidth, h: host.innerHeight });
  const gone = new AbortController();
  const { signal } = gone;
  let frame = start;
  /** The drag that runs now. */
  let drag: AbortController | null = null;
  signal.addEventListener('abort', () => drag?.abort());

  const inner = (): [Side, Side] => [frame.x > 0.5 ? -1 : 1, frame.y > 0.5 ? -1 : 1];
  const grips = [...parts.querySelectorAll<HTMLElement>('[data-grip]')];
  const sideOf = (grip: HTMLElement): [Side, Side] =>
    grip.dataset.grip === 'in' ? inner() : (grip.dataset.grip?.split(' ').map(Number) as [Side, Side]);

  const show = ({ left, top, w, h }: Rect) => {
    Object.assign(box.style, {
      left: `${String(left)}px`,
      top: `${String(top)}px`,
      width: `${String(w)}px`,
      height: `${String(h)}px`,
    });
  };
  const place = () => {
    show(rectOf(frame, limits, view()));
    for (const grip of grips) {
      const [sx, sy] = sideOf(grip);
      grip.style.cursor = sy === 0 ? 'ew-resize' : (CURSORS[String(sx * sy)] ?? '');
      if (grip.dataset.grip !== 'in') continue;
      grip.style.inset = `${sy < 0 ? '0' : 'auto'} ${sx > 0 ? '0' : 'auto'} ${sy > 0 ? '0' : 'auto'} ${sx < 0 ? '0' : 'auto'}`;
      // The mark of the grip points at the corner.
      grip.style.transform = `scale(${String(sx)}, ${String(sy)})`;
    }
  };
  const keep = (rect: Rect) => {
    frame = frameOf(rect, view());
    place();
    onChange(frame);
  };

  const follow = (part: HTMLElement, change: (from: Rect, dx: number, dy: number) => Rect) => {
    let dragged = false;
    const listen = <K extends keyof HTMLElementEventMap>(
      type: K,
      run: (event: HTMLElementEventMap[K]) => void,
      options: AddEventListenerOptions = {},
    ) => {
      part.addEventListener(type, run, { signal, ...options });
    };
    part.style.touchAction = 'none';
    // A press on the box takes no focus from the text, so the writer goes on typing after a move.
    listen('mousedown', (event) => {
      event.preventDefault();
    });
    // The end of a move is no click.
    listen(
      'click',
      (event) => {
        if (!dragged) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      { capture: true },
    );
    listen('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      const from = rectOf(frame, limits, view());
      let now = from;
      dragged = false;
      part.setPointerCapture(event.pointerId);
      drag?.abort();
      drag = new AbortController();
      const during = { signal: drag.signal };
      const end = () => {
        drag?.abort();
        drag = null;
      };
      listen(
        'pointermove',
        (move) => {
          const dx = move.clientX - event.clientX;
          const dy = move.clientY - event.clientY;
          if (!dragged && Math.hypot(dx, dy) < DRAG_START) return;
          dragged = true;
          now = change(from, dx, dy);
          show(now);
        },
        during,
      );
      listen(
        'pointerup',
        () => {
          end();
          if (!dragged) return;
          keep(now);
          // The click of this press comes first. A later one is a new click.
          setTimeout(() => {
            dragged = false;
          });
        },
        during,
      );
      listen(
        'pointercancel',
        () => {
          end();
          dragged = false;
          place();
        },
        during,
      );
    });
  };

  const moved = (from: Rect, dx: number, dy: number): Rect =>
    rectOf(frameOf({ ...from, left: from.left + dx, top: from.top + dy }, view()), limits, view());

  for (const part of parts.querySelectorAll<HTMLElement>('[data-move]')) {
    follow(part, moved);
    part.addEventListener(
      'keydown',
      (event) => {
        const arrow = ARROWS[event.key];
        if (!arrow || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        const [dx, dy] = arrow;
        const rect = rectOf(frame, limits, view());
        if (!event.shiftKey) {
          keep(moved(rect, dx * KEY_STEP, dy * KEY_STEP));
          return;
        }
        // Right and down make the box larger, on the side that has room.
        const [sx, sy] = inner();
        const by = Math.max(limits.step, KEY_STEP);
        if (limits.square)
          keep(pull(rect, [sx, sy], sx * (dx + dy) * by, sy * (dx + dy) * by, limits, view()));
        else keep(pull(rect, [sx, sy], sx * dx * by, sy * dy * by, limits, view()));
      },
      { signal },
    );
  }
  for (const grip of grips) follow(grip, (from, dx, dy) => pull(from, sideOf(grip), dx, dy, limits, view()));
  host.addEventListener('resize', place, { signal });
  place();

  return {
    // A place from another tab waits while the writer drags the box here.
    set: (next) => {
      if (drag) return;
      frame = next;
      place();
    },
    stop: () => {
      gone.abort();
    },
  };
}
