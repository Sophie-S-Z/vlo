import { penOf } from '@/features/buddy/pixels';
import { drawScene, TICK_MS, VIEWS, type BuddyChoice, type Mood, type View } from '@/features/buddy/scene';

/**
 * Draws the writer's buddy into a canvas on each tick, as `lookNow` gives it, in the mood that `moodNow`
 * gives. With less motion, it draws one still frame for each mood. `onWord` gets the status word, such as
 * "Humming", when it changes.
 */
export function animateBuddy(
  canvas: HTMLCanvasElement,
  lookNow: () => BuddyChoice,
  view: View,
  moodNow: () => Mood,
  onWord?: (word: string) => void,
): () => void {
  const pen = penOf(canvas);
  if (!pen) return () => undefined;
  canvas.width = VIEWS[view].w;
  canvas.height = VIEWS[view].h;
  const less = matchMedia('(prefers-reduced-motion: reduce)');
  let t = 3;
  let word = '';
  let drawn: unknown[] = [];
  const draw = () => {
    const look = lookNow();
    const mood = moodNow();
    drawn = [look, mood];
    const next = drawScene(pen, look, view, mood, t);
    if (next === word) return;
    word = next;
    onWord?.(next);
  };
  draw();
  canvas.addEventListener('contextrestored', draw);
  const timer = setInterval(() => {
    if (!less.matches) t += 1;
    else if (drawn[0] === lookNow() && drawn[1] === moodNow()) return;
    draw();
  }, TICK_MS);
  return () => {
    clearInterval(timer);
  };
}
