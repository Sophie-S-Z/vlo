import type { Editor } from '@tiptap/core';
import { useEffect } from 'react';

/** The line goes away after this time, or at the first key in the text. */
const SHOW_MS = 12_000;

/**
 * A quiet line over the text, such as "You stopped at" (Phase 23, Task B1) or the note after Copy link to
 * this paragraph (Task E2). The live region stays in the page, so a screen reader reads each line one time.
 * The line never takes the focus.
 */
export function NoteLine({
  editor,
  text,
  onDone,
}: {
  editor: Editor;
  text: string | null;
  onDone: () => void;
}) {
  useEffect(() => {
    if (text === null) return;
    const timer = setTimeout(onDone, SHOW_MS);
    const dom = editor.view.dom;
    dom.addEventListener('keydown', onDone);
    return () => {
      clearTimeout(timer);
      dom.removeEventListener('keydown', onDone);
    };
  }, [editor, text, onDone]);

  return (
    <p role="status" className="text-sm text-muted empty:hidden" data-vlo-note-line="">
      {text}
    </p>
  );
}
