import { useEffect, useRef, useState } from 'react';
import { cn } from '@/ui/cn';
import { penOf } from './pixels';
import { actionAt, drawScene, TICK_MS, VIEWS, type Mood, type Scene, type View } from './scene';

const STATE_TEXT: Record<Mood, string> = {
  idle: 'is resting',
  typing: 'is writing',
  sleeping: 'is asleep',
  cheer: 'is happy',
};
/** A still frame for Calm mode and for less motion. */
const STILL_TICK = 3;

/** True when the writer asked for less motion: Calm mode or the system setting. */
function stillIn(view: Window | null): boolean {
  if (!view) return true;
  return (
    view.document.documentElement.dataset.calm === 'true' ||
    view.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * The buddy at its desk, scaled with crisp pixels. The room keeps the same colors in every theme, so the art
 * always has its contrast. `showWord` adds what the buddy does, such as "Humming", under the picture.
 */
export function BuddySprite({
  scene,
  name,
  mood,
  view,
  scale = 3,
  still = false,
  decorative = false,
  showWord = false,
  className,
}: {
  scene: Scene;
  name: string;
  mood: Mood;
  view: View;
  /** The CSS pixels of one pixel of the art. */
  scale?: number;
  /** One frame with no motion, for a small preview. */
  still?: boolean;
  /** A picture inside a control that has its own label: screen readers skip it. */
  decorative?: boolean;
  showWord?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [t, setTick] = useState(STILL_TICK);
  const { buddy, room, outfit, books, share } = scene;
  const { w, h } = VIEWS[view];

  useEffect(() => {
    if (still || stillIn(canvas.current?.ownerDocument.defaultView ?? null)) return;
    const timer = setInterval(() => {
      setTick((n) => n + 1);
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [still]);

  useEffect(() => {
    const target = canvas.current;
    const pen = target && penOf(target);
    if (!pen) return;
    const draw = () => {
      drawScene(pen, { buddy, room, outfit, books, share }, view, mood, t);
    };
    draw();
    // The browser can still drop the picture. It gives back an empty canvas, and no tick draws a still one.
    target.addEventListener('contextrestored', draw);
    return () => {
      target.removeEventListener('contextrestored', draw);
    };
  }, [buddy, room, outfit, books, share, view, mood, t]);

  const picture = (
    <canvas
      ref={canvas}
      width={w}
      height={h}
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': `${name} ${STATE_TEXT[mood]}` })}
      className={cn('max-w-full rounded-[6px]', className)}
      style={{ width: w * scale, aspectRatio: `${String(w)} / ${String(h)}`, imageRendering: 'pixelated' }}
    />
  );
  if (!showWord) return picture;
  return (
    <figure className="m-0 grid justify-items-center gap-1.5">
      {picture}
      <figcaption aria-hidden="true" className="text-sm font-medium text-muted">
        {actionAt(buddy, mood, t).word}
      </figcaption>
    </figure>
  );
}
