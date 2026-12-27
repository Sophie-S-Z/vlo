import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test as base, type BrowserContext, type Worker } from '@playwright/test';
import { skipOnboarding } from './support/onboarding';

/*
 * Phase 22 (design 8.5): the Vlo extension, loaded unpacked in Chromium. A routed page stands in for a
 * writing site, with the about:blank typing frame that Google Docs uses. The test never opens Google Docs.
 */

const dist = fileURLToPath(new URL('../../dist-extension', import.meta.url));
const ESSAY = 'https://writing.example/essay';
const OTHER = 'https://other.example/chat';

// A text area, a password field and an editable about:blank frame, as on a writing site.
const PAGE = `<!doctype html><html lang="en"><head><title>Essay</title></head><body>
<label>Essay <textarea id="essay"></textarea></label>
<label>Password <input id="secret" type="password"></label>
<iframe id="frame" title="Typing frame"></iframe>
<script>document.getElementById('frame').contentDocument.designMode = 'on';</script>
</body></html>`;

const test = base.extend<{ context: BrowserContext; worker: Worker }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the object pattern here.
  context: async ({}, use) => {
    execFileSync('node', ['scripts/build-extension.mjs', '--dev'], { stdio: 'ignore' });
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
    });
    await use(context);
    await context.close();
  },
  worker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')));
  },
});

test.skip(
  ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
  'Chromium loads the extension.',
);

test('words on a marked page reach the buddy, and other pages and passwords count nothing', async ({
  context,
  worker,
}) => {
  await context.route(/https:\/\/(writing|other)\.example\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: PAGE }),
  );
  // The popup marks the page in a real run. Here the test puts the same mark in the extension's storage.
  await worker.evaluate((key) => {
    const { storage } = (
      globalThis as unknown as { chrome: { storage: { local: { set: (v: object) => Promise<void> } } } }
    ).chrome;
    return storage.local.set({ marks: { [key]: 'essay' } });
  }, ESSAY);

  const vlo = context.pages()[0] ?? (await context.newPage());
  await skipOnboarding(vlo);
  await vlo.getByRole('button', { name: 'New project' }).click();
  await vlo
    .getByRole('dialog', { name: 'New project' })
    .getByRole('button', { name: 'Create project' })
    .click();
  await expect(vlo.getByRole('heading', { level: 2, name: 'Scene 1' })).toBeVisible();
  await vlo.goto('/buddy');
  await vlo.getByRole('radio', { name: /^The kitten/ }).click();
  await vlo.getByRole('button', { name: 'Next' }).click();
  await vlo.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Bolt');
  await vlo.getByRole('button', { name: 'Done' }).click();
  const fromPages = vlo.getByRole('definition').nth(1);
  await expect(fromPages).toHaveText('0');

  const essay = await context.newPage();
  await essay.goto(ESSAY);
  await essay.getByRole('textbox', { name: 'Essay' }).pressSequentially('One two three. ');
  await essay.getByLabel('Password').pressSequentially('not these words ');
  await essay.frameLocator('#frame').locator('body').pressSequentially('four five ');
  await expect(fromPages).toHaveText('5', { timeout: 15_000 });
  // The buddy sits in a corner of the marked page.
  await expect(essay.locator('vlo-buddy')).toHaveCount(1);

  const other = await context.newPage();
  await other.goto(OTHER);
  await other.getByRole('textbox', { name: 'Essay' }).pressSequentially('six seven eight ');
  await other.waitForTimeout(4_000);
  await expect(fromPages).toHaveText('5');
  await expect(other.locator('vlo-buddy')).toHaveCount(0);

  const id = new URL(worker.url()).host;
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await expect(popup.locator('#today')).toHaveText('5');
  // The buddy of the Vlo page also shows in the menu, with its name.
  await expect(popup.getByRole('img', { name: 'Bolt, your writing buddy' })).toBeVisible();
  await expect(popup.getByRole('listitem')).toContainText('writing.example/essay');
  await popup.getByRole('button', { name: 'Remove writing.example/essay' }).click();
  await expect(popup.getByText('No page is marked yet.')).toBeVisible();
});
