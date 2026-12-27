import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  chromium,
  expect,
  test as base,
  type BrowserContext,
  type Page,
  type Worker,
} from '@playwright/test';
import { seriousIssues } from './support/axe';
import { skipOnboarding } from './support/onboarding';

/*
 * Phase 22 (design 8.5): the Vlo extension, loaded unpacked in Chromium. A routed page stands in for a
 * writing site, with the about:blank typing frame that Google Docs uses. The test never opens Google Docs.
 * No test can answer the browser's own question about a site, so this build may run on one site from the start.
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
    const file = `${dist}/manifest.json`;
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as object;
    writeFileSync(file, JSON.stringify({ ...manifest, host_permissions: ['https://writing.example/*'] }));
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

// Each test builds the extension into the same folder.
test.describe.configure({ mode: 'default' });

test.skip(
  ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
  'Chromium loads the extension.',
);

/** Opens the menu as if the writer chose the toolbar button on the page at `url`. */
async function openMenu(context: BrowserContext, worker: Worker, url: string): Promise<Page> {
  const menu = await context.newPage();
  await menu.setViewportSize({ width: 320, height: 600 });
  await menu.addInitScript((href) => {
    const { tabs } = (
      globalThis as unknown as { chrome: { tabs: { query: (f: object) => Promise<{ url?: string }[]> } } }
    ).chrome;
    const query = tabs.query.bind(tabs);
    tabs.query = async () => [
      // The click on the toolbar button shows the address to the menu, also on a site with no access yet.
      { ...(await query({})).find((tab) => tab.url === href), url: href },
    ];
  }, url);
  await menu.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
  return menu;
}

/** The welcome page that the install opens. */
const welcomePage = async (context: BrowserContext) => {
  const isWelcome = (page: Page) => page.url().endsWith('/welcome.html');
  await expect.poll(() => context.pages().some(isWelcome)).toBe(true);
  return context.pages().find(isWelcome) ?? context.newPage();
};

test('nothing counts before the writer agrees, and then only marked pages count', async ({
  context,
  worker,
}) => {
  // It builds the extension and goes through the whole first run.
  test.slow();
  await context.route(/https:\/\/(writing|other)\.example\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: PAGE }),
  );
  const essay = await context.newPage();
  await essay.goto(ESSAY);
  const typeEssay = (text: string) => essay.getByRole('textbox', { name: 'Essay' }).pressSequentially(text);

  const welcome = await welcomePage(context);
  expect(await seriousIssues(welcome)).toEqual([]);
  let menu = await openMenu(context, worker, ESSAY);
  await expect(menu.getByRole('button', { name: 'Read and start' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Essay', exact: true })).toBeHidden();
  await menu.close();
  await welcome.getByRole('button', { name: 'Agree and start' }).click();
  await expect(welcome.getByRole('heading', { name: 'Start in three steps' })).toBeFocused();
  expect(await seriousIssues(welcome)).toEqual([]);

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

  // The mark works in the page that is open already.
  await typeEssay('not marked yet ');
  menu = await openMenu(context, worker, ESSAY);
  await menu.getByRole('button', { name: 'Essay', exact: true }).click();
  await expect(menu.getByRole('button', { name: 'Essay', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(menu.getByRole('button', { name: 'Allow this site' })).toBeHidden();
  await expect(essay.locator('vlo-buddy')).toHaveCount(1);
  await typeEssay('One two three. ');
  await essay.getByLabel('Password').pressSequentially('not these words ');
  await essay.frameLocator('#frame').locator('body').pressSequentially('four five ');
  await expect(fromPages).toHaveText('5', { timeout: 15_000 });

  // It works after a new load of the page too, and it stops when the site moves to another address.
  await essay.reload();
  await expect(essay.locator('vlo-buddy')).toHaveCount(1);
  await typeEssay('six ');
  await expect(fromPages).toHaveText('6', { timeout: 15_000 });
  await essay.evaluate(() => {
    history.pushState(null, '', '/chat');
  });
  await typeEssay('seven eight ');
  await expect(essay.locator('vlo-buddy')).toHaveCount(0);

  const other = await context.newPage();
  await other.goto(OTHER);
  await other.getByRole('textbox', { name: 'Essay' }).pressSequentially('six seven eight ');
  await other.waitForTimeout(4_000);
  await expect(fromPages).toHaveText('6');
  await expect(other.locator('vlo-buddy')).toHaveCount(0);

  await menu.reload();
  await expect(menu.locator('#today')).toHaveText('6');
  // The buddy of the Vlo page also shows in the menu, with its name.
  await expect(menu.getByRole('img', { name: 'Bolt, your writing buddy' })).toBeVisible();
  expect(await seriousIssues(menu)).toEqual([]);
  await expect(menu.getByRole('link', { name: 'writing.example/essay' })).toHaveAttribute('href', ESSAY);
  await menu.getByRole('button', { name: 'Remove writing.example/essay' }).click();
  await expect(menu.getByRole('heading', { name: 'Writing pages', exact: true })).toBeHidden();
});

test('the menu asks for the site again, moves the buddy and shows the words that wait', async ({
  context,
  worker,
}) => {
  await context.route(/https:\/\/(writing|other)\.example\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: PAGE }),
  );
  await (await welcomePage(context)).getByRole('button', { name: 'Agree and start' }).click();
  // The writer said no to the browser's question, or took the access back in the browser.
  await worker.evaluate(
    (marks) =>
      (
        globalThis as unknown as { chrome: { storage: { local: { set: (v: object) => Promise<void> } } } }
      ).chrome.storage.local.set({
        marks,
        look: { name: 'Bolt', buddy: 'kitten', room: 'study', outfit: null, books: 0 },
      }),
    { [OTHER]: 'creative' },
  );
  const other = await context.newPage();
  await other.goto(OTHER);
  const blocked = await openMenu(context, worker, OTHER);
  await expect(blocked.getByRole('button', { name: 'Allow this site' })).toBeVisible();
  expect(await seriousIssues(blocked)).toEqual([]);
  await expect(other.locator('vlo-buddy')).toHaveCount(0);

  const essay = await context.newPage();
  await essay.goto(ESSAY);
  const menu = await openMenu(context, worker, ESSAY);
  await menu.getByRole('button', { name: 'Creative writing' }).click();
  const buddy = essay.locator('vlo-buddy');
  await expect(buddy).toHaveCSS('right', '16px');
  await menu.getByRole('button', { name: 'Left corner' }).click();
  await expect(buddy).toHaveCSS('left', '16px');
  await essay.getByRole('textbox', { name: 'Essay' }).pressSequentially('one two ');
  await expect(async () => {
    await menu.reload();
    await expect(menu.getByText('2 words wait for your goal in Vlo.')).toBeVisible({
      timeout: 500,
    });
  }).toPass();
  await menu.getByRole('button', { name: 'Hidden' }).click();
  await expect(buddy).toHaveCount(0);
});
