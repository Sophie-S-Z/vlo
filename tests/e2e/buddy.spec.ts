import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { seriousIssues } from './support/axe';
import { skipOnboarding } from './support/onboarding';

/*
 * Phase 22 (design docs/superpowers/specs/2026-12-26-writing-buddy-design.md): the first meeting, the buddy
 * page, the window that stays on top, and the panels. buddy-*.test.ts hold the rules.
 */

async function newProject(page: Page) {
  await skipOnboarding(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page
    .getByRole('dialog', { name: 'New project' })
    .getByRole('button', { name: 'Create project' })
    .click();
  await expect(page.getByRole('heading', { level: 2, name: 'Scene 1' })).toBeVisible();
}

/** Meets the bear cub, up to the step that asks for its name. */
async function meet(page: Page) {
  await page.goto('/buddy');
  await expect(page.getByRole('heading', { name: 'Meet your writing buddy' })).toBeVisible();
  await page.getByRole('radio', { name: /^The bear cub/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
}

/** A stand-in for Document Picture-in-Picture: a same-origin window, as the real API gives. */
const standInWindow = (context: BrowserContext) =>
  context.addInitScript(() => {
    (window as unknown as { documentPictureInPicture: unknown }).documentPictureInPicture = {
      requestWindow: ({ width, height }: { width: number; height: number }) =>
        Promise.resolve(window.open('', '_blank', `popup,width=${String(width)},height=${String(height)}`)),
    };
  });

const panel = (page: Page) => page.getByRole('region', { name: 'Quill, your writing buddy' });

test('the first meeting asks for a name and suggests none, and the name stays after a reload', async ({
  page,
}) => {
  await newProject(page);
  await page.goto('/buddy');
  await expect(page.getByRole('radiogroup', { name: 'Buddy' }).getByRole('radio')).toHaveCount(5);
  expect(await seriousIssues(page)).toEqual([]);
  await page.getByRole('radio', { name: /^The bear cub/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  const name = page.getByRole('textbox', { name: "What is your buddy's name?" });
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Done' })).toBeDisabled();
  await name.fill('   ');
  await expect(page.getByRole('button', { name: 'Done' })).toBeDisabled();
  await name.fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();

  await expect(panel(page).getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Quill is / })).toBeVisible();
  await expect(panel(page).getByRole('row', { name: 'Today 0 0' })).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);
  await page.reload();
  await expect(panel(page).getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
});

test('Not now closes the first meeting, and the buddy page asks again later', async ({ page }) => {
  await newProject(page);
  await page.goto('/buddy');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('heading', { name: 'Meet your writing buddy' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Meet your buddy' }).click();
  await expect(page.getByRole('heading', { name: 'Meet your writing buddy' })).toBeVisible();
});

test('the buddy types while the writer types, and the zoom buttons scale the panel', async ({ page }) => {
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await page.getByRole('textbox', { name: 'Note' }).pressSequentially('A harbour');
  await expect(page.getByRole('img', { name: 'Quill is writing' })).toBeVisible();

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.getByRole('button', { name: /^Zoom 125%/ })).toBeVisible();
  await page.getByRole('button', { name: /^Zoom 125%/ }).click();
  await expect(page.getByRole('button', { name: /^Zoom 100%/ })).toBeVisible();

  await page.getByRole('button', { name: 'Make the buddy small' }).click();
  await expect(page.getByRole('button', { name: 'Note', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show all of the buddy' }).click();
  await expect(page.getByRole('button', { name: 'Note', exact: true })).toBeVisible();
});

test('a note goes to the Inbox, and a sprint ends with its count', async ({ page }) => {
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Note', exact: true }).click();
  await page.getByRole('textbox', { name: 'Note' }).fill('The lighthouse keeper keeps a second log.');
  await page.getByRole('button', { name: 'Save to Inbox' }).click();
  await expect(panel(page).getByText('The note is in the Inbox of Untitled novel.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('');

  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await page.getByRole('button', { name: '10 min' }).click();
  await page.getByRole('button', { name: 'Start a sprint' }).click();
  await expect(page.getByLabel('10 minutes left')).toBeVisible();
  await page.getByRole('button', { name: 'End the sprint' }).click();
  await expect(panel(page)).toContainText('You wrote 0 words in the sprint.');

  await page.goto('/');
  await page
    .getByRole('link', { name: /Untitled novel/ })
    .first()
    .click();
  await expect(
    page.getByRole('navigation', { name: 'Binder' }).locator('[data-binder-title]').first(),
  ).toHaveText('Inbox');
});

test('words from a writing page count toward today, and the page answers each batch once', async ({
  page,
}) => {
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(panel(page).getByRole('row', { name: 'Today 0 0' })).toBeVisible();

  // The extension's bridge script posts on the page's own window. The test posts the same messages.
  const acks = await page.evaluate(async () => {
    const seen: string[] = [];
    window.addEventListener(
      'message',
      (event: MessageEvent<{ source?: string; type?: string; id?: string }>) => {
        if (event.data.source === 'vlo-page' && event.data.type === 'ack' && event.data.id)
          seen.push(event.data.id);
      },
    );
    const date = new Date();
    const day = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const batch = {
      source: 'vlo-extension',
      type: 'batch',
      id: 'b1',
      words: { [day]: 42 },
      chars: { [day]: 210 },
      keys: 12,
    };
    window.postMessage(batch, window.location.origin);
    window.postMessage(batch, window.location.origin);
    // A message in the wrong shape gets no answer.
    window.postMessage({ ...batch, id: 'b2', words: { [day]: -5 } }, window.location.origin);
    await new Promise((done) => setTimeout(done, 1000));
    return seen;
  });
  expect(acks).toEqual(['b1', 'b1']);
  await expect(panel(page).getByRole('row', { name: 'Today 42 210' })).toBeVisible();
  await expect(panel(page).getByRole('definition').nth(1)).toHaveText('42');
});

test('a finished work shows its cover, goes on the shelf and pays for an outfit', async ({ page }) => {
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(panel(page)).toContainText('0 of 300 words');
  await expect(panel(page)).toContainText('Writing a lullaby');

  // 640 words from a writing page: two short works of 300 words, and 40 words of the third.
  await page.evaluate(() => {
    const date = new Date();
    const day = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const batch = { source: 'vlo-extension', type: 'batch', id: 'w1', words: { [day]: 640 }, keys: 9 };
    window.postMessage(batch, window.location.origin);
  });
  await expect(panel(page).getByRole('heading', { name: 'Quill finished 2 works.' })).toBeVisible();
  await expect(panel(page).getByRole('article', { name: 'Good Night, Stairs' })).toBeVisible();
  await expect(panel(page)).toContainText('40 of 1,000 words');
  await expect(panel(page)).toContainText('960 words to go. Then Quill starts the next work.');
  await expect(page.getByRole('progressbar', { name: 'The work of Quill' })).toHaveAttribute(
    'aria-valuenow',
    '4',
  );
  await expect(panel(page)).toContainText('New in the shop, with no coins: Blossom room, Flower.');
  expect(await seriousIssues(page)).toEqual([]);
  await page.getByRole('button', { name: 'Put it on the shelf' }).click();
  await expect(panel(page).getByRole('heading', { name: 'Quill finished 2 works.' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Works', exact: true }).click();
  await expect(panel(page).getByRole('article')).toHaveCount(2);
  await expect(panel(page)).toContainText('60 coins');
  await expect(page.getByRole('button', { name: 'Greenhouse Buy for 60 coins' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Moon base 100 coins' })).toBeDisabled();
  await page.getByRole('button', { name: 'Round glasses Buy for 15 coins' }).click();
  await expect(page.getByRole('button', { name: 'Round glasses In use' })).toBeVisible();
  await expect(panel(page)).toContainText('45 coins');
  await page.getByRole('button', { name: 'Flower Use' }).click();
  await expect(page.getByRole('button', { name: 'Flower In use' })).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Flower In use' })).toBeVisible();
  await expect(panel(page).getByRole('article')).toHaveCount(2);
});

test('Flesh it out stays off in Pen mode and says why', async ({ page }) => {
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Ideas', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Flesh it out' })).toBeDisabled();
  await expect(panel(page)).toContainText(
    'Flesh it out needs Drafting mode, and Untitled novel is in Pen mode.',
  );

  const first = await panel(page).locator('blockquote').textContent();
  await page.getByRole('button', { name: 'Next prompt' }).click();
  await expect(panel(page).locator('blockquote')).not.toHaveText(first ?? '');
  await page.getByRole('button', { name: 'Put it in the note' }).click();
  await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue(/\S/);
  expect(await seriousIssues(page)).toEqual([]);
});

test('Pop out opens the window that stays on top, and the panel comes back when it closes', async ({
  page,
  context,
}) => {
  await standInWindow(context);
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();

  // A sprint that runs moves into the window with the panel.
  await page.getByRole('button', { name: 'Sprint', exact: true }).click();
  await page.getByRole('button', { name: 'Start a sprint' }).click();
  await expect(page.getByRole('button', { name: 'End the sprint' })).toBeVisible();

  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Pop out' }).click();
  const floating = await opened;
  await expect(floating.getByRole('button', { name: 'End the sprint' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your buddy is in its own window.' })).toBeVisible();
  await expect(floating.getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
  await expect(floating).toHaveTitle('Vlo buddy');

  // The zoom keys work in the buddy window.
  await floating.getByRole('button', { name: 'Note', exact: true }).click();
  await floating.keyboard.press('Control+=');
  await expect(floating.getByRole('button', { name: /^Zoom 125%/ })).toBeVisible();
  await floating.keyboard.press('Control+0');
  await expect(floating.getByRole('button', { name: /^Zoom 100%/ })).toBeVisible();

  // Typing in the tab moves the buddy in the window.
  await floating.getByRole('textbox', { name: 'Note' }).pressSequentially('Tide');
  await expect(floating.getByRole('img', { name: 'Quill is writing' })).toBeVisible();

  await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(panel(page).getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
});

test('a browser with no window on top opens a small normal window', async ({ page, context }) => {
  // Safari has no Document Picture-in-Picture.
  await context.addInitScript(() => {
    Object.defineProperty(window, 'documentPictureInPicture', { value: undefined });
  });
  await newProject(page);
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('This browser has no window that stays on top.')).toBeVisible();

  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Pop out' }).click();
  const small = await opened;
  await expect(small).toHaveURL(/\/buddy\?window=1$/);
  await expect(small.getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
  await expect(small.getByRole('link', { name: 'Vlo' })).toHaveCount(0);
  await small.getByRole('button', { name: 'Close' }).click();
  await expect.poll(() => small.isClosed()).toBe(true);
});

test('the editor shows the buddy in a corner, the Focus menu hides it, and typing reaches the buddy page', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has no room for the buddy beside the text.');
  await newProject(page);
  const editorUrl = page.url();
  await expect(page.getByRole('button', { name: 'Meet your buddy' })).toBeVisible();
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();

  const editor = await context.newPage();
  await editor.goto(editorUrl);
  const corner = editor.getByRole('button', { name: /^Quill, your writing buddy\./ });
  await expect(corner).toBeVisible();
  expect(await seriousIssues(editor)).toEqual([]);

  // The editor tab tells the buddy tab that the writer types, with no words and no text.
  await editor.getByRole('main').getByRole('textbox').first().pressSequentially('The tide came in twice.');
  await expect(page.getByRole('img', { name: 'Quill is writing' })).toBeVisible();

  await editor.getByRole('button', { name: 'Focus' }).click();
  await editor.getByRole('menuitemcheckbox', { name: 'Show the buddy' }).click();
  await expect(corner).toHaveCount(0);
  await expect(editor.getByRole('button', { name: 'Bring Quill back' })).toBeVisible();
});

/** A project with a buddy, and the editor in front. */
async function editorWithBuddy(page: Page) {
  await newProject(page);
  await page.evaluate(() => {
    localStorage.setItem('vlo:buddy', JSON.stringify({ buddy: 'kitten', name: 'Quill' }));
  });
  await page.reload();
  const small = page.getByRole('button', { name: /^Quill, your writing buddy\./ });
  await expect(small).toBeVisible();
  return { small, text: page.getByRole('main').getByRole('textbox').first() };
}

const boxOf = async (target: Locator) => {
  const box = await target.boundingBox();
  if (!box) throw new Error('The element is not on the screen.');
  return box;
};

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx / 2, from.y + dy / 2);
  await page.mouse.move(from.x + dx, from.y + dy);
  await page.mouse.up();
}

test('the writer moves and resizes the small buddy, and it stays there after a reload', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has no room for the buddy beside the text.');
  const { small, text } = await editorWithBuddy(page);
  await text.click();
  const before = await boxOf(small);
  await drag(page, { x: before.x + 60, y: before.y + 60 }, -300, -200);
  const moved = await boxOf(small);
  expect([moved.x, moved.y]).toEqual([before.x - 300, before.y - 200]);
  // The end of a move opens nothing, and the text keeps the focus.
  await expect(page.getByRole('dialog', { name: 'Your writing buddy' })).toHaveCount(0);
  await expect(text).toBeFocused();

  // The grip is in the corner that looks at the middle of the screen.
  await drag(page, { x: moved.x + 8, y: moved.y + 8 }, -80, -80);
  expect(await boxOf(small)).toEqual({ x: moved.x - 80, y: moved.y - 80, width: 200, height: 200 });

  // The keys do the same.
  await small.press('ArrowLeft');
  await small.press('Shift+ArrowUp');
  const last = await boxOf(small);
  expect(last.width).toBe(160);
  await page.reload();
  await expect.poll(() => boxOf(small)).toEqual(last);

  // It never leaves a small window.
  await page.setViewportSize({ width: 700, height: 400 });
  const inside = await boxOf(small);
  expect(inside.x + inside.width).toBeLessThanOrEqual(700);
  expect(inside.y + inside.height).toBeLessThanOrEqual(400);
});

test('the small buddy shows the counts and the bar, and its face brings a hidden buddy back', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has no room for the buddy beside the text.');
  const { small, text } = await editorWithBuddy(page);
  await expect(small).toContainText('0 words today');
  await text.pressSequentially('The tide came in twice.');
  await expect(small).toContainText('5 words today');
  await expect(small).toContainText('23 characters');
  await expect(small).toContainText('1%');
  expect(await seriousIssues(page)).toEqual([]);

  await page.getByRole('button', { name: 'Hide Quill' }).click();
  await expect(small).toHaveCount(0);
  await expect(text).toBeFocused();
  await page.reload();
  const face = page.getByRole('button', { name: 'Bring Quill back' });
  await expect(face).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);
  await face.press('Enter');
  await expect(small).toBeFocused();
  await expect(face).toHaveCount(0);
});

test('while the buddy is in its own window, its face in the editor brings it back', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has no room for the buddy beside the text.');
  await standInWindow(context);
  const { small } = await editorWithBuddy(page);
  await small.click();
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Pop out' }).click();
  const floating = await opened;
  await expect(floating.getByRole('heading', { level: 1, name: 'Quill' })).toBeVisible();
  const face = page.getByRole('button', { name: 'Quill is in its own window. Bring it back' });
  await expect(face).toBeVisible();
  await face.click();
  await expect.poll(() => floating.isClosed()).toBe(true);
  await expect(face).toHaveCount(0);
  await expect(small).toBeVisible();
});

test('the header opens the buddy from each screen, and it fits a narrow phone', async ({ page }) => {
  await newProject(page);
  await page.setViewportSize({ width: 360, height: 740 });
  const header = page.getByRole('banner');
  expect(await header.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(360);
  await header.getByRole('link', { name: 'Buddy' }).click();
  await expect(page).toHaveURL(/\/buddy$/);
});

test('one click opens the full buddy over the text, and Close or Escape goes back to the text', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has no room for the buddy beside the text.');
  const { small, text } = await editorWithBuddy(page);
  await text.pressSequentially('The tide came in twice.');
  await small.click();
  const full = page.getByRole('dialog', { name: 'Your writing buddy' });
  await expect(full.getByRole('row', { name: 'Today 5 23' })).toBeVisible();
  await expect(full.getByRole('row', { name: 'Untitled novel 5 23' })).toBeVisible();
  expect(await seriousIssues(page)).toEqual([]);

  const start = await boxOf(full);
  const bar = await boxOf(full.getByRole('button', { name: 'Move the buddy window' }));
  await drag(page, { x: bar.x + 20, y: bar.y + 20 }, -250, 0);
  expect((await boxOf(full)).x).toBe(start.x - 250);
  await drag(page, { x: start.x - 250, y: start.y + 300 }, -90, 0);
  expect(await boxOf(full)).toMatchObject({ x: start.x - 340, width: start.width + 90 });

  // A sprint goes on when the writer closes the buddy.
  await full.getByRole('button', { name: 'Sprint', exact: true }).click();
  await full.getByRole('button', { name: 'Start a sprint' }).click();
  await expect(full.getByRole('button', { name: 'End the sprint' })).toBeVisible();
  await full.getByRole('button', { name: 'Close' }).click();
  await expect(full).toHaveCount(0);
  await expect(text).toBeFocused();
  await page.keyboard.type(' Then it went out.');
  await small.click();
  await expect(full).toContainText('4 words so far');

  await page.keyboard.press('Escape');
  await expect(full).toHaveCount(0);
  await expect(text).toBeFocused();
});

test('Close on the buddy page goes back to the screen before it', async ({ page }) => {
  await newProject(page);
  const editor = page.url();
  await page.goto('/buddy');
  // The first page of a tab has nothing before it, so it goes to the Library.
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await page.goto(editor);
  await page.evaluate(() => {
    history.pushState({ idx: 1, key: 'to-buddy' }, '', '/buddy');
    dispatchEvent(new PopStateEvent('popstate', { state: history.state as unknown }));
  });
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page).toHaveURL(editor);
});
