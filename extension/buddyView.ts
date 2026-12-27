import { penOf } from '@/features/buddy/pixels';
import { drawScene, TICK_MS, VIEWS, type BuddyChoice, type Mood, type View } from '@/features/buddy/scene';

/**
 * Draws the writer's buddy into a canvas on each tick, in the mood that `moodNow` gives. With less motion,
 * it draws one still frame. `onWord` gets the status word, such as "Humming", when it changes.
 */
export function animateBuddy(
  canvas: HTMLCanvasElement,
  choice: BuddyChoice,
  view: View,
  moodNow: () => Mood,
  onWord?: (word: string) => void,
): () => void {
  const pen = penOf(canvas);
  if (!pen) return () => undefined;
  canvas.width = VIEWS[view].w;
  canvas.height = VIEWS[view].h;
  // The extension does not know the length of the work in progress, so the desk shows half of its pages.
  const scene = { ...choice, share: 0.5 };
  let t = 3;
  let word = '';
  const draw = () => {
    const next = drawScene(pen, scene, view, moodNow(), t);
    if (next === word) return;
    word = next;
    onWord?.(next);
  };
  draw();
  canvas.addEventListener('contextrestored', draw);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => undefined;
  const timer = setInterval(() => {
    t += 1;
    draw();
  }, TICK_MS);
  return () => {
    clearInterval(timer);
  };
}
