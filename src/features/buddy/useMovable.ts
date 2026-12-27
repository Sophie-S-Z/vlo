import { useLayoutEffect, useRef, type RefObject } from 'react';
import { makeMovable, type Frame, type Limits } from './movable';

/** Lets the writer move and resize the box, and keeps it at `frame`. `limits` and `onChange` do not change. */
export function useMovable(
  box: RefObject<HTMLElement | null>,
  frame: Frame,
  limits: Limits,
  onChange: (frame: Frame) => void,
): void {
  const made = useRef<ReturnType<typeof makeMovable>>(null);
  const start = useRef(frame);
  useLayoutEffect(() => {
    if (!box.current) return;
    const movable = makeMovable(box.current, box.current, start.current, limits, onChange);
    made.current = movable;
    return movable.stop;
  }, [box, limits, onChange]);
  useLayoutEffect(() => {
    made.current?.set(frame);
  }, [frame]);
}
