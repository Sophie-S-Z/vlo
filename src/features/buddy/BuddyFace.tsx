import type { RefObject } from 'react';
import type { BuddyId } from './buddies';
import { BuddySprite } from './BuddySprite';
import type { BuddySettings } from './settings';
import { sceneOf, useCareer } from './works';

/**
 * The face of the buddy, in the place where the buddy was. One click brings the buddy back, after the writer
 * hid it and while it is in its own window.
 */
export function BuddyFace({
  settings: { small, name },
  buddy,
  label,
  opener,
  onClick,
}: {
  settings: BuddySettings;
  buddy: BuddyId;
  label: string;
  opener?: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
}) {
  const scene = sceneOf(useCareer(), buddy);
  const at = (share: number) => `calc(1rem + ${String(share)} * (100% - 2rem - 3rem))`;
  return (
    <button
      ref={opener}
      type="button"
      aria-label={label}
      title={label}
      // A press takes no focus from the text.
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onClick={onClick}
      style={{ left: at(small.x), top: at(small.y) }}
      className="fixed z-20 grid size-12 place-items-center overflow-hidden rounded-[var(--radius-card)] shadow-[var(--shadow-hover)] transition-transform duration-(--dur-micro) hover:scale-110 motion-reduce:transition-none max-sm:hidden print:hidden"
    >
      <BuddySprite scene={scene} name={name} mood="idle" view="face" scale={3} still decorative />
    </button>
  );
}
