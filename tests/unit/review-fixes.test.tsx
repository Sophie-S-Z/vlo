import { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as Y from 'yjs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ChangesList } from '@/features/editor/ChangesList';
import { closePanel, getPanelRequest, openPanel } from '@/features/editor/commands/editorBus';
import { CursorNote } from '@/features/editor/CursorNote';
import { footnotesOf, selectedFootnote } from '@/features/editor/extensions/footnote';
import { proseExtensions } from '@/features/editor/extensions/prose';
import { parseFill } from '@/features/editor/format/fill';
import { FootnotePanel } from '@/features/editor/toolbar/panels/FootnotePanel';
import { FindBar } from '@/features/editor/toolbar/FindBar';
import { GradientPanel } from '@/features/editor/toolbar/panels/GradientPanel';

/*
 * Fixes from the pull request A1 review: the note panel and other tabs, gradient stops that pass each
 * other, and the tools that change the text in viewing mode.
 */

const editors: Editor[] = [];
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  cleanup();
  closePanel();
  for (const e of editors.splice(0)) e.destroy();
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function mount(doc = new Y.Doc()) {
  const host = document.createElement('div');
  document.body.append(host);
  const editor = new Editor({ element: host, extensions: proseExtensions(doc) });
  editors.push(editor);
  return editor;
}

test('the note panel stays open on its footnote when another tab edits the same paragraph', () => {
  const here = new Y.Doc();
  const there = new Y.Doc();
  there.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== 'here') Y.applyUpdate(here, update, 'there');
  });
  here.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== 'there') Y.applyUpdate(there, update, 'here');
  });
  const a = mount(here);
  const b = mount(there);
  a.commands.setContent('<p>Tide and salt.</p>');
  a.commands.setTextSelection(14);
  a.commands.insertFootnote();
  openPanel({ editor: a, panel: 'footnote', anchor: 'caret' });
  render(<FootnotePanel editor={a} />);
  expect(screen.getByRole('heading', { name: 'Footnote 1' })).toBeTruthy();

  act(() => {
    b.commands.setTextSelection(1);
    b.commands.insertContent('Low ');
  });
  expect(a.state.doc.textContent).toBe('Low Tide and salt.');
  expect(getPanelRequest()).not.toBeNull();
  expect(screen.getByRole('heading', { name: 'Footnote 1' })).toBeTruthy();
  expect(selectedFootnote(a.state)).toBe(footnotesOf(a.state)[0]?.pos);
});

test('a gradient stop moved past its neighbour keeps its color and its focus', () => {
  const e = mount();
  e.commands.setContent('<p>gold leaf</p>');
  e.commands.setTextSelection({ from: 1, to: 5 });
  render(<GradientPanel editor={e} />);
  fireEvent.click(screen.getByRole('button', { name: 'Gold leaf' }));
  const first = screen.getByRole('slider', { name: 'Color stop 1, #8a6316' });
  first.focus();
  // Gold leaf has stops at 0, 25, 50, 75 and 100. Three steps of 10 take the first one past 25.
  for (let i = 0; i < 3; i++) fireEvent.keyDown(first, { key: 'ArrowRight', shiftKey: true });
  expect(document.activeElement).toBe(first);
  expect(first.getAttribute('aria-valuenow')).toBe('30');
  expect(first.getAttribute('aria-label')).toBe('Color stop 2, #8a6316');
  const stored = parseFill(e.getAttributes('textFill').fill);
  expect(stored?.stops.slice(0, 2)).toEqual([
    { color: '#e8c35a', at: 25 },
    { color: '#8a6316', at: 30 },
  ]);
});

/** Viewing mode, as the editor sets it: read only, and an empty transaction so each tool sees it. */
function view(editor: Editor) {
  act(() => {
    editor.setEditable(false, false);
    editor.view.dispatch(editor.state.tr);
  });
}

test('viewing mode shows no Accept or Reject for a waiting change', () => {
  const e = mount();
  const struck = { type: 'suggestion', attrs: { id: 's1', kind: 'delete', pass: 1, at: 1, by: '' } };
  e.commands.setContent({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'cold', marks: [struck] }] }],
  });
  render(<ChangesList editor={e} inMargin={false} />);
  expect(screen.getAllByRole('button', { name: /^(Accept|Reject)/ })).toHaveLength(4);
  view(e);
  expect(screen.queryAllByRole('button', { name: /^(Accept|Reject)/ })).toEqual([]);
});

test('viewing mode shows no Replace in the find bar', () => {
  const e = mount();
  e.commands.setContent('<p>salt and salt</p>');
  e.commands.setTextSelection({ from: 1, to: 5 });
  render(<FindBar editor={e} request={{ editor: e, field: 'find', at: 1 }} itemId={undefined} />);
  expect(screen.getByRole('button', { name: 'Replace all' })).toBeTruthy();
  view(e);
  expect(screen.queryByRole('button', { name: /^Replace/ })).toBeNull();
  expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBeNull();
});

test('viewing mode shows no Remove link at a link to an item', () => {
  const e = mount();
  e.commands.setContent({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'itemLink', attrs: { item: 'i1', label: 'Tides' } }] }],
  });
  e.commands.setTextSelection(2);
  render(<CursorNote editor={e} itemId={undefined} />);
  expect(screen.getByRole('button', { name: 'Remove link' })).toBeTruthy();
  view(e);
  expect(screen.queryByRole('button', { name: 'Remove link' })).toBeNull();
});
