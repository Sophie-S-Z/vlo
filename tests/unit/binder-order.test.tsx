import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { PlotGridView } from '@/features/board/PlotGridView';
import { CommandMenu } from '@/features/project/CommandMenu';
import { openItem } from '@/features/project/ProjectPage';
import { db, type Item, type ItemKind, type Project } from '@/lib/db';
import { sortByOrder } from '@/lib/order';

/* Order keys start again under each parent, so a list of items follows the binder, not the keys. */

beforeAll(() => {
  // The command menu scrolls its chosen row into view, and jsdom draws no layout.
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(async () => {
  cleanup();
  await db.delete();
});

const row = (id: string, kind: ItemKind, title: string, parentId: string | null, order: string): Item => ({
  id,
  projectId: 'p1',
  parentId,
  kind,
  title,
  status: 'draft',
  order,
  wordCount: 0,
  createdAt: 0,
  updatedAt: 0,
});

/** The items as the database gives them: by id, then sorted by order key. */
const fromDb = (rows: Item[]) => sortByOrder(rows.sort((a, b) => (a.id < b.id ? -1 : 1)));

/** Chapter 1 holds Scene 1, and Chapter 2 holds Scene A. Scene A has the lower id. */
const novel = fromDb([
  row('c1', 'chapter', 'Chapter 1', null, 'a0'),
  row('s9', 'scene', 'Scene 1', 'c1', 'a0'),
  row('c2', 'chapter', 'Chapter 2', null, 'a1'),
  row('s0', 'scene', 'Scene A', 'c2', 'a0'),
]);
const project = { id: 'p1', templates: ['novel'] } as unknown as Project;

test('with no item in the address, the project opens to the first scene in the binder', () => {
  expect(openItem(project, novel, null)?.title).toBe('Scene 1');
});

test('Mod-K with no query lists the items in binder order', async () => {
  render(
    <CommandMenu
      project={project}
      items={novel}
      canOpen={(i) => i.kind === 'scene'}
      actions={[]}
      onOpenItem={() => undefined}
      onDone={() => undefined}
    />,
  );
  await screen.findByText('Scene 1');
  const titles = screen.getAllByRole('option').map((o) => o.textContent);
  expect(titles.indexOf('Scene 1')).toBeLessThan(titles.indexOf('Scene A'));
});

test('the chapter list of a scene move follows the binder', async () => {
  // Part 1 holds Chapter 1, and Part 2 holds Chapter A. Chapter A has the lower id.
  const items = fromDb([
    row('p1', 'part', 'Part 1', null, 'a0'),
    row('c9', 'chapter', 'Chapter 1', 'p1', 'a0'),
    row('s1', 'scene', 'Scene 1', 'c9', 'a0'),
    row('p2', 'part', 'Part 2', null, 'a1'),
    row('c0', 'chapter', 'Chapter A', 'p2', 'a0'),
  ]);
  const card = { id: 'k1', projectId: 'p1', itemId: 's1', title: 'Scene 1', x: 0, y: 0, color: 'paper' };
  const noop = () => undefined;
  render(
    <PreferencesProvider>
      <PlotGridView
        items={items}
        cards={[card]}
        threads={[]}
        links={[]}
        actions={{ edit: noop, links: noop, open: noop, remove: noop }}
        announce={noop}
      />
    </PreferencesProvider>,
  );
  fireEvent.keyDown(screen.getByRole('button', { name: 'Options for Scene 1' }), { key: 'Enter' });
  act(() => {
    screen.getByRole('menuitem', { name: /chapter/i }).click();
  });
  const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
  expect(options).toEqual(['Chapter 1 (now)', 'Chapter A']);
});
