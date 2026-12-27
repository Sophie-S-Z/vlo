import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PreferencesProvider } from '@/app/PreferencesProvider';
import { BuddyIntroPage } from '@/features/buddy/BuddyIntroPage';
import { setBuddySettings } from '@/features/buddy/settings';
import { needsOnboarding } from '@/features/onboarding/firstVisit';
import { WelcomePage } from '@/features/onboarding/WelcomePage';
import { db } from '@/lib/db';

/* Phase 21 Task 2: one screen, one tap on a kind of writing, and the first page opens. */

beforeEach(async () => {
  await db.open();
  setBuddySettings({ introduced: true });
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setBuddySettings({ buddy: null, name: '', introduced: false });
  await db.delete();
});

function renderWelcome() {
  const router = createMemoryRouter(
    [
      { path: '/welcome', element: <WelcomePage /> },
      { path: '/welcome/buddy', element: <BuddyIntroPage /> },
      { path: '/p/:projectId', element: <p>Editor</p> },
    ],
    { initialEntries: ['/welcome'] },
  );
  render(
    <PreferencesProvider>
      <RouterProvider router={router} />
    </PreferencesProvider>,
  );
  return router;
}

test('one tap on Poems makes an untitled collection and opens its first poem', async () => {
  const router = renderWelcome();
  expect(screen.getByRole('heading', { level: 1, name: 'What are you writing?' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Poems' }));
  await screen.findByText('Editor');
  const [project] = await db.projects.toArray();
  expect(project?.title).toBe('Untitled collection');
  expect(project?.templates).toEqual(['poetry']);
  const poem = await db.items
    .where('projectId')
    .equals(project?.id ?? '')
    .first();
  expect(router.state.location.pathname).toBe(`/p/${project?.id ?? ''}`);
  expect(router.state.location.search).toBe(`?item=${poem?.id ?? ''}`);
  expect(await needsOnboarding()).toBe(false);
});

test('Something else shows the other six kinds of writing', () => {
  renderWelcome();
  const more = screen.getByRole('button', { name: 'Something else' });
  expect(more.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('group', { name: 'Other kinds of writing' })).toBeNull();
  fireEvent.click(more);
  expect(more.getAttribute('aria-expanded')).toBe('true');
  const others = screen.getByRole('group', { name: 'Other kinds of writing' });
  expect(others.querySelectorAll('button')).toHaveLength(6);
  expect(screen.getByRole('button', { name: 'Script' })).toBeTruthy();
});

test('a save that fails says why, and the cards work again', async () => {
  vi.spyOn(db.projects, 'count').mockRejectedValue(new DOMException('Blocked', 'SecurityError'));
  renderWelcome();
  fireEvent.click(screen.getByRole('button', { name: 'Novel' }));
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Vlo could not save the project on this device. Check that the browser allows site data.',
  );
  vi.restoreAllMocks();
  fireEvent.click(screen.getByRole('button', { name: 'Novel' }));
  await screen.findByText('Editor');
});

test('Or look around a sample project opens the sample on its first scene', async () => {
  const router = renderWelcome();
  fireEvent.click(screen.getByRole('button', { name: 'Or look around a sample project' }));
  await waitFor(() => {
    expect(router.state.location.pathname).toMatch(/^\/p\//);
  });
  const [project] = await db.projects.toArray();
  expect(project?.title).toBe('Sample: The Lighthouse');
  expect(screen.getByText('Editor')).toBeTruthy();
});

test('a new writer meets a buddy after the first tap, names it, and goes on to the first page', async () => {
  setBuddySettings({ introduced: false });
  const router = renderWelcome();
  fireEvent.click(screen.getByRole('button', { name: 'Novel' }));
  await screen.findByRole('heading', { level: 1, name: 'Meet your writing buddy' });
  const [project] = await db.projects.toArray();
  fireEvent.click(screen.getByRole('radio', { name: /^The bear cub/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.change(screen.getByRole('textbox', { name: "What is your buddy's name?" }), {
    target: { value: 'Quill' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  await screen.findByText('Editor');
  expect(JSON.parse(localStorage.getItem('vlo:buddy') ?? 'null')).toMatchObject({
    buddy: 'bear',
    name: 'Quill',
  });
  expect(router.state.location.pathname).toBe(`/p/${project?.id ?? ''}`);
  expect(router.state.location.search).toMatch(/^\?item=/);
});
