import { Editor } from '@tiptap/core';
import * as Y from 'yjs';
import { afterEach, describe, expect, test } from 'vitest';
import { paragraphLink } from '@/features/editor/commands/editorBus';
import { proseExtensions } from '@/features/editor/extensions/prose';
import { positionOfToken, tokenOfPosition } from '@/features/editor/lastPlace';

/* Phase 23, Task E2: Copy link to this paragraph. */

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

function editorOn(doc: Y.Doc, content?: string): Editor {
  const element = document.createElement('div');
  document.body.append(element);
  const editor = new Editor({ element, extensions: proseExtensions(doc) });
  if (content !== undefined) editor.commands.setContent(content);
  editors.push(editor);
  return editor;
}

const paragraphAt = (editor: Editor, pos: number) => editor.state.doc.resolve(pos).parent.textContent;

describe('a link to a paragraph', () => {
  test('the address holds the item and the place, and no words of the text', () => {
    const link = new URL(paragraphLink('item-1', 'AbC_-1'));
    expect(link.searchParams.get('item')).toBe('item-1');
    expect(link.searchParams.get('at')).toBe('AbC_-1');
    expect(link.href).not.toContain('Mara');
  });

  test('opens at the same paragraph after an edit above it, in another editor of the same text', () => {
    const doc = new Y.Doc();
    const first = editorOn(doc, '<p>The harbour lights came on.</p><p>Mara counted them.</p>');
    const second = first.state.doc.child(0).nodeSize + 1;
    const token = tokenOfPosition(first, second);
    expect(token).toMatch(/^[\w-]+$/);
    first.commands.insertContentAt(0, '<p>A new first line.</p>');

    const again = editorOn(doc);
    const pos = positionOfToken(again, token ?? '');
    expect(pos).not.toBeNull();
    expect(paragraphAt(again, pos ?? 0)).toBe('Mara counted them.');
  });

  test('a damaged place gives null', () => {
    const editor = editorOn(new Y.Doc(), '<p>Words.</p>');
    expect(positionOfToken(editor, '!!')).toBeNull();
    expect(positionOfToken(editor, 'AAAA')).toBeNull();
  });
});
