import type { Editor as TiptapEditor } from '@tiptap/core';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import * as Y from 'yjs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { EditorCommand } from '@/features/editor/commands/registry';
import { Editor } from '@/features/editor/Editor';

beforeEach(() => {
  // The selection menu asks whether the screen is a phone. jsdom has no matchMedia.
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('a rename changes the accessible name of the open editor', async () => {
  const doc = new Y.Doc();
  const { rerender } = render(<Editor doc={doc} kind="prose" label="Chapter one" />);
  const box = await screen.findByRole('textbox', { name: 'Chapter one' });

  rerender(<Editor doc={doc} kind="prose" label="The harbour" />);
  await waitFor(() => {
    expect(screen.getByRole('textbox', { name: 'The harbour' })).toBe(box);
  });
  expect(box.getAttribute('aria-describedby')).not.toBeNull();
  expect(box.classList.contains('vlo-prose')).toBe(true);
});

test('a new template of the project shows its tools in the / menu of the open editor', async () => {
  const doc = new Y.Doc();
  let editor: TiptapEditor | null = null;
  const onEditor = (e: TiptapEditor | null) => {
    editor = e;
  };
  const slash = () => {
    const menu = editor?.extensionManager.extensions.find((e) => e.name === 'slashMenu');
    const items = menu?.options as { items: (query: string) => EditorCommand[] } | undefined;
    return (items?.items('') ?? []).map((c) => c.id);
  };
  const { rerender } = render(
    <Editor doc={doc} kind="prose" label="Salt" templates={['novel']} onEditor={onEditor} />,
  );
  await screen.findByRole('textbox', { name: 'Salt' });
  expect(slash()).not.toContain('record-memory');
  rerender(
    <Editor doc={doc} kind="prose" label="Salt" templates={['novel', 'memoir']} onEditor={onEditor} />,
  );
  await waitFor(() => {
    expect(slash()).toContain('record-memory');
  });
});
