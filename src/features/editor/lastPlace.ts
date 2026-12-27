import type { Editor } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { Selection, TextSelection } from '@tiptap/pm/state';
import {
  absolutePositionToRelativePosition,
  relativePositionToAbsolutePosition,
  ySyncPluginKey,
} from '@tiptap/y-tiptap';
import * as Y from 'yjs';
import { clock } from '@/lib/clock';
import { loadPlaces, storePlaces } from './places';

/*
 * The last place in each item, on this device (Phase 19, Task A2). An item opens with the caret where the
 * writer left it. The place is kept as Yjs relative positions, so an edit in another tab or on another
 * device before the caret keeps the caret on the same words.
 */

/** The Yjs binding of the editor, or null when the editor has no Collaboration extension. */
function bindingOf(editor: Editor) {
  const sync = ySyncPluginKey.getState(editor.state);
  return sync?.binding ?? null;
}

/** Keeps the caret and the selection of the item. */
export function savePlace(itemId: string, editor: Editor): void {
  if (editor.isDestroyed) return;
  const binding = bindingOf(editor);
  const { anchor, head } = editor.state.selection;
  const relative = (pos: number): unknown =>
    binding
      ? (Y.relativePositionToJSON(
          absolutePositionToRelativePosition(pos, binding.type, binding.mapping),
        ) as unknown)
      : null;
  const places = loadPlaces();
  places[itemId] = {
    anchor: relative(anchor),
    head: relative(head),
    from: anchor,
    to: head,
    at: clock.now(),
  };
  storePlaces(places);
}

/** The stored place of the item as document positions, or null when the item has none. */
export function placeOf(itemId: string, editor: Editor): { anchor: number; head: number } | null {
  const place = loadPlaces()[itemId];
  if (!place) return null;
  const size = editor.state.doc.content.size;
  const binding = bindingOf(editor);
  const absolute = (json: unknown, fallback: number): number => {
    if (binding && json && typeof json === 'object') {
      try {
        const pos = relativePositionToAbsolutePosition(
          binding.doc,
          binding.type,
          Y.createRelativePositionFromJSON(json),
          binding.mapping,
        );
        if (pos !== null) return pos;
      } catch {
        // A damaged position falls back to the number.
      }
    }
    return fallback;
  };
  const clamp = (pos: number) => (Number.isFinite(pos) ? Math.min(Math.max(pos, 0), size) : size);
  return {
    anchor: clamp(absolute(place.anchor, place.from)),
    head: clamp(absolute(place.head, place.to)),
  };
}

/**
 * Puts the caret at the item's last place. False when the item has no place, so the caller can put the
 * caret at the end. A place inside a node that cannot hold a caret moves to the nearest text.
 */
export function restorePlace(itemId: string, editor: Editor): boolean {
  const place = placeOf(itemId, editor);
  if (!place) return false;
  const { doc } = editor.state;
  let selection: Selection;
  try {
    // Resolve first: TextSelection warns when an end is outside text, so such a place takes Selection.near.
    const $anchor = doc.resolve(place.anchor);
    const $head = doc.resolve(place.head);
    selection =
      $anchor.parent.inlineContent && $head.parent.inlineContent
        ? new TextSelection($anchor, $head)
        : Selection.near($head);
  } catch {
    return false;
  }
  editor.view.dispatch(editor.state.tr.setSelection(selection).setMeta('addToHistory', false));
  return true;
}

/** The caret line sits this far down the visible area after an open, so the writer sees the words before it. */
const CARET_RATIO = 0.4;

/** Scrolls the window so the caret line is at `ratio` of the visible height, 40 percent by default. */
export function scrollToCaret(view: EditorView, ratio = CARET_RATIO): void {
  const caret = view.coordsAtPos(view.state.selection.head);
  const visible = window.visualViewport?.height ?? window.innerHeight;
  const top = Math.max(0, window.scrollY + caret.top - visible * ratio);
  if (Math.abs(top - window.scrollY) > 1) window.scrollTo({ top, behavior: 'instant' });
}

/** A position as a Yjs relative position in base64url, for an address (Phase 23, Task E2). Null with no Yjs. */
export function tokenOfPosition(editor: Editor, pos: number): string | null {
  const binding = bindingOf(editor);
  if (!binding) return null;
  const bytes = Y.encodeRelativePosition(
    absolutePositionToRelativePosition(pos, binding.type, binding.mapping),
  );
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** The document position of a token from `tokenOfPosition`, or null when the token is damaged. */
export function positionOfToken(editor: Editor, token: string): number | null {
  const binding = bindingOf(editor);
  if (!binding || !/^[\w-]+$/.test(token)) return null;
  try {
    const text = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
    const relative = Y.decodeRelativePosition(Uint8Array.from(text, (c) => c.charCodeAt(0)));
    const pos = relativePositionToAbsolutePosition(binding.doc, binding.type, relative, binding.mapping);
    return pos === null ? null : Math.min(Math.max(pos, 0), editor.state.doc.content.size);
  } catch {
    return null;
  }
}
