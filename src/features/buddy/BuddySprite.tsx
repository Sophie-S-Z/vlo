import { useEffect, useRef, useState } from 'react';
import { cn } from '@/ui/cn';
import { buddyFrames, buddyOf, SIZE, type BuddyId, type Mood } from './buddies';

/** The wall behind the desk, the same in every theme. */
const SCENE_WALL = '#d8dce8';

const STATE_TEXT: Record<Mood, string> = {
  idle: 'is waiting',
  typing: 'is typing',
  sleeping: 'is asleep',
  cheer: 'is happy',
};
/** Typing steps fast, so quick typing makes a quick buddy. The other moods breathe slowly. */
const STEP_MS: Record<Mood, number> = { idle: 1_800, typing: 160, sleeping: 900, cheer: 300 };

/** True when the writer asked for less motion: Calm mode or the system setting. */
function stillIn(view: Window | null): boolean {
  if (!view) return true;
  return (
    view.document.documentElement.dataset.calm === 'true' ||
    view.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * The buddy's picture: a 32 by 32 canvas on its own scene card, scaled with crisp pixels. The card keeps
 * the same colors in every theme, so the art always has its contrast.
 */
export function BuddySprite({
  buddy,
  tone,
  name,
  mood,
  size,
  decorative = false,
  className,
}: {
  buddy: BuddyId;
  tone: number;
  name: string;
  mood: Mood;
  /** The width and height in CSS pixels. */
  size: number;
  /** A picture inside a control that has its own label: screen readers skip it. */
  decorative?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState(0);
  const frames = buddyFrames(buddy)[mood];

  useEffect(() => {
    const view = canvas.current?.ownerDocument.defaultView ?? null;
    if (stillIn(view) || frames.length < 2) return;
    const timer = setInterval(() => {
      setStep((n) => n + 1);
    }, STEP_MS[mood]);
    return () => {
      clearInterval(timer);
    };
  }, [frames, mood]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    const view = canvas.current?.ownerDocument.defaultView ?? null;
    const frame = frames[stillIn(view) ? 0 : step % frames.length];
    if (!context || !frame) return;
    const palette = buddyOf(buddy).palette(tone);
    context.clearRect(0, 0, SIZE, SIZE);
    frame.forEach((row, y) => {
      for (let x = 0; x < SIZE; x++) {
        const color = palette[row.charAt(x)];
        if (!color) continue;
        context.fillStyle = color;
        context.fillRect(x, y, 1, 1);
      }
    });
  }, [buddy, tone, frames, step]);

  return (
    <canvas
      ref={canvas}
      width={SIZE}
      height={SIZE}
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': `${name} ${STATE_TEXT[mood]}` })}
      className={cn('rounded-[6px] shadow-[inset_0_0_0_1px_rgb(43_34_53/0.18)]', className)}
      style={{ width: size, height: size, imageRendering: 'pixelated', background: SCENE_WALL }}
    />
  );
}
