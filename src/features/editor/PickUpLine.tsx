import type { Editor } from '@tiptap/core';
import { useEffect } from 'react';

/** The line goes away after this time, or at the first key in the text. */
const SHOW_MS = 12_000;

/**
 * The line "You stopped at" over the text (Phase 23, Task B1). The live region stays in the page, so a screen
 * reader reads the line one time when it shows. The line never takes the focus.
 */
export function PickUpLine({
  editor,
  sentence,
  onDone,
}: {
  editor: Editor;
  sentence: string | null;
  onDone: () => void;
}) {
  useEffect(() => {
    if (sentence === null) return;
    const timer = setTimeout(onDone, SHOW_MS);
    const dom = editor.view.dom;
    dom.addEventListener('keydown', onDone);
    return () => {
      clearTimeout(timer);
      dom.removeEventListener('keydown', onDone);
    };
  }, [editor, sentence, onDone]);

  return (
    <p role="status" className="text-sm text-muted empty:hidden" data-vlo-pick-up="">
      {sentence !== null && `You stopped at: ${sentence}`}
    </p>
  );
}
