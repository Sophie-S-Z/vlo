import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  frameOf,
  makeMovable,
  pull,
  readFrame,
  rectOf,
  SMALL,
  SMALL_START,
  type Frame,
  type Limits,
} from '@/features/buddy/movable';

/* ADR 0026: the writer moves and resizes the buddy, and it never leaves the screen. */

const view = { w: 1000, h: 800 };
const FREE: Limits = { min: { w: 300, h: 300 }, max: { w: 900, h: 900 }, step: 1 };

describe('the place of the box', () => {
  it('starts in the bottom right corner and stays there in a smaller window', () => {
    expect(rectOf(SMALL_START, SMALL, view)).toEqual({ left: 864, top: 664, w: 120, h: 120 });
    expect(rectOf(SMALL_START, SMALL, { w: 500, h: 400 })).toEqual({ left: 364, top: 264, w: 120, h: 120 });
  });

  it('keeps a place through the share of the free room', () => {
    const rect = { left: 200, top: 90, w: 160, h: 160 };
    expect(rectOf(frameOf(rect, view), SMALL, view)).toEqual(rect);
  });

  it('puts a box that goes past the edge back inside', () => {
    expect(frameOf({ left: -80, top: 2000, w: 120, h: 120 }, view)).toMatchObject({ x: 0, y: 1 });
  });

  it('shrinks a box that is larger than the window', () => {
    expect(rectOf({ x: 1, y: 1, w: 400, h: 640 }, FREE, { w: 390, h: 500 })).toEqual({
      left: 16,
      top: 16,
      w: 358,
      h: 468,
    });
    expect(rectOf({ x: 0, y: 0, w: 400, h: 640 }, FREE, { w: 200, h: 200 })).toMatchObject({
      w: 168,
      h: 168,
    });
  });

  it('reads a stored place, and refuses a damaged one', () => {
    const start = SMALL_START;
    expect(readFrame({ x: 0.5, y: 7, w: 160, h: 160 }, start)).toEqual({ x: 0.5, y: 1, w: 160, h: 160 });
    for (const bad of [null, 'x', { x: 0, y: 0 }, { x: NaN, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: -5, h: 5 }])
      expect(readFrame(bad, start)).toBe(start);
  });
});

describe('a pull on a grip', () => {
  const corner = rectOf(SMALL_START, SMALL, view);

  it('keeps the other corner in its place, and keeps the picture square and crisp', () => {
    expect(pull(corner, [-1, -1], -50, -10, SMALL, view)).toEqual({ left: 824, top: 624, w: 160, h: 160 });
    expect(pull(corner, [-1, -1], -5000, -5000, SMALL, view)).toMatchObject({ w: 320, h: 320 });
    expect(pull(corner, [-1, -1], 5000, 5000, SMALL, view)).toEqual({ left: 904, top: 704, w: 80, h: 80 });
  });

  it('moves one side only from an edge, and stops at the screen', () => {
    const rect = { left: 100, top: 100, w: 400, h: 500 };
    expect(pull(rect, [1, 0], 60, 999, FREE, view)).toEqual({ left: 100, top: 100, w: 460, h: 500 });
    expect(pull(rect, [0, 1], 0, 999, FREE, view)).toEqual({ left: 100, top: 100, w: 400, h: 684 });
    expect(pull(rect, [-1, 0], 250, 0, FREE, view)).toEqual({ left: 200, top: 100, w: 300, h: 500 });
  });
});

describe('makeMovable', () => {
  let stop: () => void = () => undefined;
  afterEach(() => {
    stop();
    document.body.replaceChildren();
  });

  function setUp(start: Frame = SMALL_START) {
    const box = document.createElement('div');
    const mover = document.createElement('button');
    mover.dataset.move = '';
    const grip = document.createElement('span');
    grip.dataset.grip = 'in';
    box.append(mover, grip);
    document.body.append(box);
    for (const part of [mover, grip]) part.setPointerCapture = () => undefined;
    const onChange = vi.fn<(frame: Frame) => void>();
    const click = vi.fn();
    mover.addEventListener('click', click);
    const made = makeMovable(box, box, start, SMALL, onChange);
    ({ stop } = made);
    return { box, mover, grip, onChange, click, made };
  }
  const point = (part: HTMLElement, type: string, clientX: number, clientY: number) => {
    part.dispatchEvent(
      Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }), {
        pointerId: 1,
        isPrimary: true,
      }),
    );
  };
  const left = (box: HTMLElement) => parseInt(box.style.left);

  it('moves with the pointer, and the end of the move is no click', () => {
    const { box, mover, onChange, click } = setUp();
    const before = left(box);
    point(mover, 'pointerdown', 900, 600);
    point(mover, 'pointermove', 700, 500);
    expect(left(box)).toBe(before - 200);
    expect(onChange).not.toHaveBeenCalled();
    point(mover, 'pointerup', 700, 500);
    mover.click();
    expect(click).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('takes a press with no move as a click', () => {
    const { mover, onChange, click } = setUp();
    point(mover, 'pointerdown', 900, 600);
    point(mover, 'pointermove', 902, 601);
    point(mover, 'pointerup', 902, 601);
    mover.click();
    expect(click).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves with the arrow keys, and resizes with Shift', () => {
    const { box, mover, onChange } = setUp();
    const before = left(box);
    const press = (key: string, shiftKey = false) =>
      mover.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true }));
    press('ArrowLeft');
    expect(left(box)).toBe(before - 16);
    press('ArrowUp', true);
    expect(box.style.width).toBe('80px');
    press('ArrowRight', true);
    expect(box.style.width).toBe('120px');
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('pulls the grip, and goes back when the browser takes the pointer', () => {
    const { box, grip, onChange } = setUp();
    point(grip, 'pointerdown', 900, 600);
    point(grip, 'pointermove', 860, 600);
    expect(box.style.width).toBe('160px');
    point(grip, 'pointercancel', 860, 600);
    expect(box.style.width).toBe('120px');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows a new window size and a new place, and stops', () => {
    const { box, made } = setUp();
    made.set({ x: 0, y: 0, w: 160, h: 160 });
    expect(box.style.cssText).toContain('left: 16px; top: 16px; width: 160px');
    made.stop();
    window.dispatchEvent(new Event('resize'));
    expect(left(box)).toBe(16);
  });
});
