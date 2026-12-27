import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import AssistantPanel from '@/features/ai/AssistantPanel';
import { db, type Project } from '@/lib/db';
import { item, project } from './export-fixtures';

/* A request that the drawer shows goes only to the engine that the drawer names. */

vi.mock('@/features/ai/request', async (original) => ({
  ...(await original<typeof import('@/features/ai/request')>()),
  buildAiRequest: () =>
    Promise.resolve({
      ok: true,
      request: {
        action: 'feedback',
        label: 'Feedback',
        system: 'Read.',
        messages: [],
        maxTokens: 10,
        result: 'note',
      },
      aliased: false,
      people: [],
    }),
}));

/** The engine settings, cut down to one button that picks a hosted engine. */
vi.mock('@/features/ai/EngineSettings', () => ({
  engineName: (choice: { kind: string }) => choice.kind,
  EngineSettings: ({ onSaved }: { onSaved: (next: unknown) => void }) => (
    <button
      type="button"
      onClick={() => {
        onSaved({ kind: 'provider', preset: 'openrouter', model: 'big' });
      }}
    >
      Use hosted
    </button>
  ),
}));

afterEach(async () => {
  cleanup();
  await db.delete();
});

const reader: Project = { ...project('novel'), id: 'p1', aiMode: 'reader', createdAt: 0, updatedAt: 0 };

test('a change of engine drops the request that waits in the drawer', async () => {
  const scene = item('s1', 'scene', 'Harbour');
  render(<AssistantPanel project={reader} items={[scene]} item={scene} kind="prose" />);
  const prepare = await screen.findByRole('button', { name: 'Prepare the request' });
  await waitFor(() => {
    expect(prepare.hasAttribute('disabled')).toBe(false);
  });
  fireEvent.click(prepare);
  expect(await screen.findByText(/This request stays in this browser/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Change engine' }));
  fireEvent.click(screen.getByRole('button', { name: 'Use hosted' }));
  expect(screen.queryByTestId('send-drawer')).toBeNull();
});
