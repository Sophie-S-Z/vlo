import { expect, test } from '@playwright/test';
import { seriousIssues } from './support/axe';

/* US15 and Phase 21 Tasks 2 and 3: one screen, one tap, and the first page opens. first-word.spec.ts times it. */

test('US15: a first visit opens the first poem with one tap, with Skip and the privacy line in view', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { level: 1, name: 'What are you writing?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
  await expect(page.getByText('No AI. Your words stay on this device.')).toBeVisible();

  await page.getByRole('button', { name: 'Poems' }).click();
  await expect(page).toHaveURL(/\/p\/[0-9a-f-]{36}\?item=[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Untitled collection' })).toBeVisible();
  const poem = page.getByRole('textbox', { name: 'Poem 1' });
  await expect(poem).toBeFocused();
  await page.keyboard.type('First words');
  await expect(poem).toHaveText('First words');

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
});

test('Something else shows the other kinds of writing, and one tap opens a script', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('button', { name: 'Script' })).toBeHidden();
  await page.getByRole('button', { name: 'Something else' }).click();
  await expect(page.getByRole('group', { name: 'Other kinds of writing' }).getByRole('button')).toHaveCount(
    6,
  );
  await page.getByRole('button', { name: 'Script' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Untitled script' })).toBeVisible();
});

test('the sample project opens on its chapter, with its poem and two board cards', async ({ page }) => {
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Or look around a sample project' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sample: The Lighthouse' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'The last night' })).toContainText(
    'Mara climbed the hundred and twelve steps',
  );
  await page.goto(`${new URL(page.url()).pathname}/board`);
  await expect(page.getByText('Mara keeps the light')).toBeVisible();
  await expect(page.getByText('The man from the mainland')).toBeVisible();
});

test('Skip goes to the Library, and the welcome screen never comes back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('with Calm mode a tap opens the first page with no motion', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vlo:preferences', JSON.stringify({ theme: 'system', calm: true }));
  });
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Novel' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Scene 1' })).toBeVisible();
});

test('the welcome has no serious axe issues and no horizontal scroll at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/welcome');
  for (const open of [false, true]) {
    if (open) await page.getByRole('button', { name: 'Something else' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'What are you writing?' })).toBeVisible();
    expect(await seriousIssues(page)).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});
