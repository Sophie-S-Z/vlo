import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './support/onboarding';

/*
 * Phase 23, Task A4 (ADR 0025): a backup holds the buddy, so a fresh browser gets the same buddy, works and
 * coins back. buddy-shared.test.ts and buddy-keeper.test.ts hold the rules.
 */

const panel = (page: Page) => page.getByRole('region', { name: 'Quill, your writing buddy' });

/** The buddy row of the library, read with the plain IndexedDB API. */
const buddyRow = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const open = indexedDB.open('vlo');
        open.onsuccess = () => {
          const database = open.result;
          if (!database.objectStoreNames.contains('buddy')) {
            resolve(null);
            return;
          }
          const get = database.transaction('buddy').objectStore('buddy').get('buddy');
          get.onsuccess = () => {
            resolve(get.result ?? null);
          };
        };
      }),
  );

test('a backup brings the same buddy, works and coins to a fresh browser', async ({ page, browser }) => {
  await skipOnboarding(page);
  await page.getByRole('button', { name: 'New project' }).click();
  const create = page.getByRole('dialog', { name: 'New project' });
  await create.getByLabel('Title').fill('Salt Year');
  await create.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Scene 1' })).toBeVisible();

  await page.goto('/buddy');
  await page.getByRole('radio', { name: /^The bear cub/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();
  // 640 words from a writing page: two works of 300 words, so 60 coins.
  await page.evaluate(() => {
    const date = new Date();
    const day = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const batch = { source: 'vlo-extension', type: 'batch', id: 'w1', words: { [day]: 640 }, keys: 9 };
    window.postMessage(batch, window.location.origin);
  });
  await expect(panel(page).getByRole('heading', { name: 'Quill finished 2 works.' })).toBeVisible();
  await page.getByRole('button', { name: 'Put it on the shelf' }).click();
  // The keeper copies the buddy into the library 2 seconds after the last change.
  await expect.poll(async () => JSON.stringify(await buddyRow(page))).toContain('"seen":2');

  await page.goto('/');
  const card = page
    .getByRole('list', { name: 'Projects' })
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Salt Year', exact: true }) });
  await card.getByRole('button', { name: 'Options for Salt Year' }).click();
  await page.getByRole('menuitem', { name: 'Back up' }).click();
  const download = page.waitForEvent('download');
  await page
    .getByRole('dialog', { name: 'Back up Salt Year' })
    .getByRole('button', { name: 'Download backup' })
    .click();
  const path = await (await download).path();

  const fresh = await browser.newContext();
  try {
    const other = await fresh.newPage();
    await skipOnboarding(other);
    await other.locator('input[type="file"]').setInputFiles(path);
    await expect(other.getByRole('heading', { level: 1, name: 'Salt Year' })).toBeVisible();
    await other.goto('/buddy');
    await expect(panel(other).getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
    await other.getByRole('button', { name: 'Works', exact: true }).click();
    await expect(panel(other).getByRole('article')).toHaveCount(2);
    await expect(panel(other)).toContainText('60 coins');
  } finally {
    await fresh.close();
  }
});
