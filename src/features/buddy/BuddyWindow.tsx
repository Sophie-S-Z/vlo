import { useEffect, useRef } from 'react';
import { BuddyHost } from './BuddyHost';
import type { Frame, Limits } from './movable';
import { setBuddySettings, useBuddySettings } from './settings';
import { useMovable } from './useMovable';

const LIMITS: Limits = { min: { w: 320, h: 320 }, max: { w: 1_200, h: 1_600 }, step: 1 };
/** The edges and the corners that resize the window. The corners lie over the edges. */
const GRIPS = [
  ['0 -1', 'inset-x-0 -top-1 h-2'],
  ['0 1', 'inset-x-0 -bottom-1 h-2'],
  ['-1 0', 'inset-y-0 -left-1 w-2'],
  ['1 0', 'inset-y-0 -right-1 w-2'],
  ['-1 -1', '-top-1.5 -left-1.5 size-5'],
  ['1 -1', '-top-1.5 -right-1.5 size-5'],
  ['-1 1', '-bottom-1.5 -left-1.5 size-5'],
  ['1 1', '-right-1.5 -bottom-1.5 size-5'],
] as const;

const keep = (open: Frame) => {
  setBuddySettings({ open });
};

/** The full buddy over the editor, in a window that the writer moves, resizes and closes (ADR 0026). */
export default function BuddyWindow({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { open } = useBuddySettings();
  useMovable(box, open, LIMITS, keep);
  useEffect(() => {
    const target = box.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.stopPropagation();
      onClose();
    };
    target.addEventListener('keydown', onKey);
    return () => {
      target.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={box}
      role="dialog"
      aria-label="Your writing buddy"
      tabIndex={-1}
      className="fixed z-30 rounded-[var(--radius-card)] border border-rule bg-bg shadow-[var(--shadow-hover)] outline-none has-[[data-floating]]:hidden print:hidden"
    >
      <div className="flex h-full flex-col gap-1 overflow-y-auto overscroll-contain rounded-[inherit] px-1.5 pb-1.5">
        <BuddyHost where="editor" onClose={onClose} />
      </div>
      {GRIPS.map(([side, place]) => (
        <span key={side} data-grip={side} aria-hidden="true" className={`absolute ${place}`} />
      ))}
    </div>
  );
}
