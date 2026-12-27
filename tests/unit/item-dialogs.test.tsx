import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ItemDialogs } from '@/features/binder/ItemDialogs';
import { createProject } from '@/features/library/projects';
import { addRecording } from '@/features/research/research';
import { db } from '@/lib/db';

/* The delete dialog of a memory offers to delete its recordings too. By default they stay in Research. */

beforeEach(async () => {
  await db.open();
});
afterEach(async () => {
  cleanup();
  await db.delete();
});

test('the delete dialog of a memory with a recording can delete the recording too', async () => {
  const { project, firstItemId } = await createProject({ title: 'Kin', templates: ['memoir'] });
  await addRecording(project.id, firstItemId, new Blob(['x'], { type: 'audio/webm' }), 'Who was there?');
  const item = await db.items.get(firstItemId);
  if (!item) throw new Error('No memory');
  let deleted = false;
  render(
    <ItemDialogs
      action={{ type: 'delete', item, hasChildren: false }}
      onClose={() => undefined}
      onDeleted={() => {
        deleted = true;
      }}
    />,
  );

  const box = await screen.findByRole('checkbox', { name: 'Delete its recording too' });
  expect((box as HTMLInputElement).checked).toBe(false);
  fireEvent.click(box);
  fireEvent.click(screen.getByRole('button', { name: 'Delete item' }));

  await waitFor(() => {
    expect(deleted).toBe(true);
  });
  expect(await db.research.count()).toBe(0);
});

test('the delete dialog of an item with no recording shows no recording choice', async () => {
  const { firstItemId } = await createProject({ title: 'Debt', templates: ['novel'] });
  const item = await db.items.get(firstItemId);
  if (!item) throw new Error('No scene');
  render(
    <ItemDialogs
      action={{ type: 'delete', item, hasChildren: false }}
      onClose={() => undefined}
      onDeleted={() => undefined}
    />,
  );
  await screen.findByRole('button', { name: 'Delete item' });
  expect(screen.queryByRole('checkbox')).toBeNull();
});
