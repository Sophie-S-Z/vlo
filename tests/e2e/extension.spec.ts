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
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as { host_permissions: string[] };
    manifest.host_permissions.push('https://writing.example/*');
    writeFileSync(file, JSON.stringify(manifest));
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${dist}`,
        `--load-extension=${dist}`,
        // The extension opens Vlo's own site. A test never reaches it.
        '--host-resolver-rules=MAP *.vercel.app ~NOTFOUND',
      ],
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
  // The characters of the password and of the page that lost its mark do not count.
  await expect(menu.locator('#today')).toHaveText('6 words, 29 characters today');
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
        look: { name: 'Bolt', buddy: 'kitten', room: 'study', outfit: null, books: 0, share: 0.42 },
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
  const { width } = await essay.evaluate(() => ({ width: document.documentElement.clientWidth }));
  await expect(buddy).toHaveCSS('left', `${String(width - 16 - 120)}px`);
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

test('the writer drags, resizes, opens and hides the buddy on a writing page', async ({
  context,
  worker,
}) => {
  await context.route(/https:\/\/writing\.example\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: PAGE }),
  );
  await context.route(/https:\/\/vlo-eight\.vercel\.app\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Vlo buddy</title>' }),
  );
  await (await welcomePage(context)).getByRole('button', { name: 'Agree and start' }).click();
  await worker.evaluate(() =>
    (
      globalThis as unknown as { chrome: { storage: { local: { set: (v: object) => Promise<void> } } } }
    ).chrome.storage.local.set({
      look: { name: 'Bolt', buddy: 'kitten', room: 'reef', outfit: 'frog', books: 2, share: 0.42 },
    }),
  );
  const menu = await openMenu(context, worker, ESSAY);
  await expect(menu.getByRole('progressbar', { name: 'The work of Bolt: 42%' })).toBeVisible();

  const essay = await context.newPage();
  await essay.goto(ESSAY);
  await menu.getByRole('button', { name: 'Essay', exact: true }).click();
  await essay.bringToFront();
  const text = essay.getByRole('textbox', { name: 'Essay' });
  await text.click();
  const buddy = essay.locator('vlo-buddy');
  const box = async () => {
    const at = await buddy.boundingBox();
    if (!at) throw new Error('The buddy is not on the page.');
    return at;
  };
  const drag = async (x: number, y: number, dx: number, dy: number) => {
    await essay.mouse.move(x, y);
    await essay.mouse.down();
    await essay.mouse.move(x + dx, y + dy, { steps: 4 });
    await essay.mouse.up();
  };
  await expect(buddy).toBeVisible();
  const start = await box();
  await drag(start.x + 60, start.y + 60, -400, -300);
  const moved = await box();
  expect(moved).toEqual({ ...start, x: start.x - 400, y: start.y - 300 });
  // The end of a move opens nothing, and the text keeps the focus.
  await expect(text).toBeFocused();
  await expect(buddy).toHaveCSS('left', `${String(moved.x)}px`);

  // The grip is in the corner that looks at the middle of the window.
  const { w, h } = await essay.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const right = moved.x + 60 < w / 2;
  const down = moved.y + 60 < h / 2;
  const grip = { x: moved.x + (right ? 112 : 8), y: moved.y + (down ? 112 : 8) };
  await drag(grip.x, grip.y, right ? 80 : -80, down ? 80 : -80);
  expect(await box()).toMatchObject({ width: 200, height: 200 });

  // The place and the size stay on the next writing page.
  const last = await box();
  await essay.reload();
  await expect.poll(() => box().catch(() => null)).toEqual(last);

  // One click opens the buddy in a window of its own. A second click brings that window back.
  const opened = context.waitForEvent('page');
  await essay.mouse.click(last.x + 100, last.y + 100);
  const full = await opened;
  await expect(full).toHaveURL('https://vlo-eight.vercel.app/buddy?window=1');

  // A click opens a minimized buddy window again. The real page tells the worker that it shows the buddy.
  const stateOf = (change?: 'minimized') =>
    worker.evaluate(async (state) => {
      const { tabs, windows, storage } = (
        globalThis as unknown as {
          chrome: {
            tabs: { query: (filter: object) => Promise<{ id: number; windowId: number }[]> };
            windows: {
              get: (id: number) => Promise<{ state: string }>;
              update: (id: number, change: object) => Promise<unknown>;
            };
            storage: { local: { set: (values: object) => Promise<void> } };
          };
        }
      ).chrome;
      const [tab] = await tabs.query({ url: 'https://vlo-eight.vercel.app/buddy*' });
      if (!tab) return null;
      if (state) {
        await storage.local.set({ hosts: [tab.id] });
        await windows.update(tab.windowId, { state });
      }
      return (await windows.get(tab.windowId)).state;
    }, change);
  await stateOf('minimized');
  await expect.poll(() => stateOf()).toBe('minimized');
  await essay.mouse.click(last.x + 100, last.y + 100);
  await expect.poll(() => stateOf()).toBe('normal');

  // The button in the corner leaves only the face, also after a reload. A click on it brings the buddy back.
  await essay.bringToFront();
  const outer = last.x + 100 > w / 2 ? last.x + 200 - 16 : last.x + 16;
  await essay.mouse.click(outer, last.y + 16);
  const boxNow = () => box().catch(() => null);
  await expect.poll(boxNow).toMatchObject({ width: 48, height: 48 });
  await essay.reload();
  await expect.poll(boxNow).toMatchObject({ width: 48, height: 48 });
  const face = await box();
  await essay.mouse.click(face.x + 24, face.y + 24);
  await expect.poll(boxNow).toEqual(last);

  // Each corner of the menu shows the buddy again too.
  await menu.reload();
  await menu.getByRole('button', { name: 'Hidden' }).click();
  await expect(buddy).toHaveCount(0);
  await menu.getByRole('button', { name: 'Right corner' }).click();
  await expect(buddy).toBeVisible();
  expect(await box()).toMatchObject({ width: 200, x: w - 16 - 200, y: h - 16 - 200 });
});

test('the counts reach a buddy page that opened before the yes, and the last one that stays open', async ({
  context,
  worker,
}) => {
  test.slow();
  await context.route(/https:\/\/writing\.example\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: PAGE }),
  );
  const vlo = context.pages()[0] ?? (await context.newPage());
  await skipOnboarding(vlo);
  await vlo.getByRole('button', { name: 'New project' }).click();
  await vlo
    .getByRole('dialog', { name: 'New project' })
    .getByRole('button', { name: 'Create project' })
    .click();
  await expect(vlo.getByRole('heading', { level: 2, name: 'Scene 1' })).toBeVisible();
  await vlo.evaluate(() => {
    localStorage.setItem('vlo:buddy', JSON.stringify({ buddy: 'kitten', name: 'Bolt' }));
  });
  await vlo.goto('/buddy');
  const today = vlo.getByRole('row', { name: /^Today / });
  await expect(today).toHaveAccessibleName('Today 0 0');

  // The yes comes after the buddy page opened.
  await (await welcomePage(context)).getByRole('button', { name: 'Agree and start' }).click();
  const menu = await openMenu(context, worker, ESSAY);
  await expect(menu.getByRole('heading', { name: 'Bolt' })).toBeVisible();
  const essay = await context.newPage();
  await essay.goto(ESSAY);
  await menu.getByRole('button', { name: 'Essay', exact: true }).click();
  await expect(essay.locator('vlo-buddy')).toHaveCount(1);
  const type = (words: string) => essay.getByRole('textbox', { name: 'Essay' }).pressSequentially(words);
  await type("It's one ");
  await expect(today).toHaveAccessibleName('Today 2 9', { timeout: 15_000 });

  // A second buddy page takes the counts. When it goes to another page of Vlo, the first one gets them again.
  const second = await context.newPage();
  await second.goto(vlo.url());
  await expect(second.getByRole('row', { name: 'Today 2 9' })).toBeVisible();
  await second.getByRole('button', { name: 'Close' }).click();
  await expect(second.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await essay.bringToFront();
  await type('two ');
  await expect(today).toHaveAccessibleName('Today 3 13', { timeout: 15_000 });

  // A page with an open dialog box answers nothing, and the menu still works.
  const stuck = await context.newPage();
  await stuck.goto(ESSAY);
  const dialog = stuck.waitForEvent('dialog');
  void stuck.evaluate(() => {
    alert('Wait');
  });
  const box = await dialog;
  await menu.getByRole('button', { name: 'Left corner' }).click();
  await expect(menu.getByRole('button', { name: 'Left corner' })).toHaveAttribute('aria-pressed', 'true');
  await box.accept();
});
