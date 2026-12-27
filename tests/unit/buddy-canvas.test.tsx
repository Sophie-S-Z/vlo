import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { animateBuddy } from '../../extension/buddyView';
import { BuddySprite } from '@/features/buddy/BuddySprite';

/*
 * When the browser's graphics process restarts, a canvas on the graphics card loses its picture, and Chrome
 * shows a sad face in it. A still picture then stayed blank. A canvas in memory keeps its picture.
 */

const fillRect = vi.fn();
const getContext = vi.fn(() => ({ fillRect, setTransform: () => undefined }));

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(getContext as never);
  // Less motion: one still frame, with no timer that draws it again.
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fillRect.mockClear();
  getContext.mockClear();
});

const LOOK = { name: 'Quill', buddy: 'bunny', room: 'study', outfit: null, books: 0, share: 0.5 } as const;

function inVlo(): HTMLCanvasElement {
  const { container } = render(<BuddySprite scene={LOOK} name={LOOK.name} mood="idle" view="desk" still />);
  const canvas = container.querySelector('canvas');
  if (!canvas) throw new Error('No canvas');
  return canvas;
}

function inExtension(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  animateBuddy(
    canvas,
    () => LOOK,
    'desk',
    () => 'idle',
  );
  return canvas;
}

test.each([
  ['Vlo', inVlo],
  ['the extension', inExtension],
])('the buddy in %s stays off the graphics card, and draws again after a lost picture', (_, draw) => {
  const canvas = draw();
  expect(getContext).toHaveBeenCalledWith('2d', { willReadFrequently: true });
  expect(fillRect).toHaveBeenCalled();
  fillRect.mockClear();
  canvas.dispatchEvent(new Event('contextrestored'));
  expect(fillRect).toHaveBeenCalled();
});

test('with less motion, the buddy of the extension still wakes up when the writer types', () => {
  vi.useFakeTimers();
  let mood: 'sleeping' | 'typing' = 'sleeping';
  const words: string[] = [];
  const stop = animateBuddy(
    document.createElement('canvas'),
    () => LOOK,
    'desk',
    () => mood,
    (word) => words.push(word),
  );
  fillRect.mockClear();
  vi.advanceTimersByTime(1_000);
  expect(fillRect).not.toHaveBeenCalled();
  mood = 'typing';
  vi.advanceTimersByTime(1_000);
  expect(words).toEqual(['Dozing', 'Locked in']);
  stop();
  vi.useRealTimers();
});
