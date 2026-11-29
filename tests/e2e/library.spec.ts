import { expect, test, type Page } from '@playwright/test';
import { seriousIssues } from './support/axe';
import { skipOnboarding, writeWithoutAccount } from './support/onboarding';

// A signed-out visit opens on the sign-in screen; these tests write with no account.
test.beforeEach(async ({ page }) => {
  await writeWithoutAccount(page);
});

/** The books, apart from the Continue writing button, which names its project too. */
const shelf = (page: Page) => page.getByRole('list', { name: 'Projects' });

async function createPoetry(page: Page) {
  await page.getByRole('button', { name: 'New project' }).click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await dialog.getByRole('checkbox', { name: /Poetry collection/ }).click();
  await dialog.getByRole('button', { name: 'Create project' }).click();
}

test('create a Poetry project, land on its first poem, and find its card in the Library', async ({
  page,
}) => {
  await skipOnboarding(page);
  await createPoetry(page);
  await expect(page).toHaveURL(/\/p\/[0-9a-f-]{36}\?item=[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Untitled collection' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Poem 1' })).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Library' }).click();
  const card = page.getByRole('list', { name: 'Projects' }).getByRole('listitem');
  await expect(card).toHaveCount(1);
  await expect(card.getByRole('link', { name: /Untitled collection/ })).toBeVisible();
  await expect(card.getByText('Poetry collection')).toBeVisible();
  await expect(card.getByText('0 words')).toBeVisible();
});

test('a project stays after reload', async ({ page }) => {
  await skipOnboarding(page);
  await createPoetry(page);
  await expect(page.getByRole('heading', { level: 2, name: 'Poem 1' })).toBeVisible();
  await page.goto('/');
  await expect(shelf(page).getByRole('link', { name: /Untitled collection/ })).toBeVisible();
});

test('the Library opens in the layout the writer last picked, and the shelf comes first', async ({
  page,
}) => {
  await skipOnboarding(page);
  await createPoetry(page);
  await expect(page.getByRole('heading', { level: 2, name: 'Poem 1' })).toBeVisible();
  const layout = (name: string) =>
    page.getByRole('radiogroup', { name: 'Layout' }).getByRole('radio', { name });

  await page.goto('/');
  await expect(layout('Shelf')).toHaveAttribute('aria-checked', 'true');
  await layout('Stack').click();
  await page.reload();
  await expect(layout('Stack')).toHaveAttribute('aria-checked', 'true');
  // The thumb of the switch sits under the chosen side.
  const thumb = () =>
    page
      .getByRole('radiogroup', { name: 'Layout' })
      .evaluate((group) => getComputedStyle(group, '::before').translate);
  await expect.poll(thumb).toBe('100%');
  await layout('Shelf').click();
  await expect.poll(thumb).toBe('none');
  await page.reload();
  await expect(layout('Shelf')).toHaveAttribute('aria-checked', 'true');
});

test('keyboard only: create a Memoir project with a typed title', async ({ page }) => {
  await skipOnboarding(page);
  const newButton = page.getByRole('button', { name: 'New project' });
  await expect(newButton).toBeVisible();
  await newButton.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await expect(dialog.getByRole('checkbox', { name: /Novel/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  // The first pick replaces the Novel suggestion.
  await expect(dialog.getByRole('checkbox', { name: /Memoir/ })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /Novel/ })).not.toBeChecked();
  // Past Poetry collection, Script, Comedy, Essay, Article, Research paper and Open writing to the title.
  for (let i = 0; i < 8; i += 1) await page.keyboard.press('Tab');
  await expect(dialog.getByLabel('Title')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Tide Tables');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Tide Tables' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Memory 1' })).toBeVisible();
});

test('rename and delete from the card menu', async ({ page }) => {
  await skipOnboarding(page);
  await createPoetry(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Library' }).click();

  await page.getByRole('button', { name: 'Options for Untitled collection' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  const rename = page.getByRole('dialog', { name: 'Rename project' });
  await rename.getByLabel('Title').fill('Salt Hours');
  await rename.getByRole('button', { name: 'Save' }).click();
  await expect(shelf(page).getByRole('link', { name: /Salt Hours/ })).toBeVisible();

  await page.getByRole('button', { name: 'Options for Salt Hours' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete Salt Hours?' });
  await confirm.getByRole('button', { name: 'Delete project' }).click();
  await expect(page.getByText('Your projects will live here, on this device.')).toBeVisible();
  const leftovers = await page.evaluate(
    async () => (await indexedDB.databases()).filter((d) => d.name?.startsWith('vlo-item-')).length,
  );
  expect(leftovers).toBe(0);
});

test('an unknown project shows a way back to the Library', async ({ page }) => {
  await page.goto('/p/does-not-exist');
  await expect(page.getByRole('heading', { level: 1, name: 'Project not found' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to the Library' })).toBeVisible();
});

test('the Library with projects and the New project dialog have no serious axe issues', async ({ page }) => {
  await skipOnboarding(page);
  await createPoetry(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Library' }).click();
  await expect(shelf(page).getByRole('link', { name: /Untitled collection/ })).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);

  await page.getByRole('button', { name: 'New project' }).click();
  await expect(page.getByRole('dialog', { name: 'New project' })).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);
});

test('the Library has no horizontal scroll at 360 px with a project', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await skipOnboarding(page);
  await createPoetry(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Library' }).click();
  await expect(shelf(page).getByRole('link', { name: /Untitled collection/ })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('Continue writing in the Library opens the last item with the caret where the writer left it', async ({
  page,
}) => {
  await skipOnboarding(page);
  await expect(page.getByRole('link', { name: /Continue writing/ })).toHaveCount(0);
  await createPoetry(page);
  const poem = page.getByRole('textbox', { name: 'Poem 1' });
  await poem.click();
  await page.keyboard.type('Salt on the window');
  await page.keyboard.press('Home');

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Library' }).click();
  const resume = page.getByRole('link', { name: 'Continue writing Poem 1 · Untitled collection' });
  await expect(resume).toBeVisible();
  // Continue writing leads, so New project steps back to a second button.
  await expect(page.getByRole('button', { name: 'New project' })).toHaveClass(/border-rule/);

  await resume.click();
  await expect(poem).toBeFocused();
  await page.keyboard.type('Rain. ');
  await expect(poem).toHaveText('Rain. Salt on the window');
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
])
  test(`Create project is in view in the New project dialog at ${String(viewport.width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await skipOnboarding(page);
    await page.getByRole('button', { name: 'New project' }).click();
    const dialog = page.getByRole('dialog', { name: 'New project' });
    await expect(dialog.getByRole('button', { name: 'Create project' })).toBeInViewport({ ratio: 1 });
  });
