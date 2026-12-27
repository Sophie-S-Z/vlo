import { expect, test, type Page } from '@playwright/test';
import { seriousIssues } from './support/axe';
import { skipOnboarding, writeWithoutAccount } from './support/onboarding';

// A signed-out visit opens on the sign-in screen; these tests write with no account.
test.beforeEach(async ({ page }) => {
  await writeWithoutAccount(page);
});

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

/** Meets the author and names it Quill. */
async function meet(page: Page) {
  await page.goto('/buddy');
  await expect(page.getByRole('heading', { name: 'Meet your writing buddy' })).toBeVisible();
  await page.getByRole('radio', { name: /^The author/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
}

const panel = (page: Page) => page.getByRole('region', { name: 'Quill, your writing buddy' });

test('the first meeting asks for a name and suggests none, and the name stays after a reload', async ({
  page,
}) => {
  await newProject(page);
  await page.goto('/buddy');
  await expect(page.getByRole('radiogroup', { name: 'Buddy' }).getByRole('radio')).toHaveCount(6);
  expect(await seriousIssues(page)).toEqual([]);
  await page.getByRole('radio', { name: /^The author/ }).click();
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
  await expect(panel(page)).toContainText('0 words today');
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
  await expect(page.getByRole('img', { name: 'Quill is typing' })).toBeVisible();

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
  await expect(panel(page)).toContainText('0 words today');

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
    const batch = { source: 'vlo-extension', type: 'batch', id: 'b1', words: { [day]: 42 }, keys: 12 };
    window.postMessage(batch, window.location.origin);
    window.postMessage(batch, window.location.origin);
    // A message in the wrong shape gets no answer.
    window.postMessage({ ...batch, id: 'b2', words: { [day]: -5 } }, window.location.origin);
    await new Promise((done) => setTimeout(done, 1000));
    return seen;
  });
  expect(acks).toEqual(['b1', 'b1']);
  await expect(panel(page)).toContainText('42 words today');
  await expect(panel(page).getByRole('definition').nth(1)).toHaveText('42');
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
  // A stand-in for Document Picture-in-Picture: a same-origin window, as the real API gives.
  await context.addInitScript(() => {
    (window as unknown as { documentPictureInPicture: unknown }).documentPictureInPicture = {
      requestWindow: ({ width, height }: { width: number; height: number }) =>
        Promise.resolve(window.open('', '_blank', `popup,width=${String(width)},height=${String(height)}`)),
    };
  });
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
  await expect(floating.getByRole('img', { name: 'Quill is typing' })).toBeVisible();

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
});

test('the editor shows the buddy in a corner, the Focus menu hides it, and typing reaches the buddy page', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(isMobile, 'A phone has no room for the buddy beside the text.');
  await newProject(page);
  const editorUrl = page.url();
  await expect(page.getByRole('link', { name: 'Meet your buddy' })).toBeVisible();
  await meet(page);
  await page.getByRole('textbox', { name: "What is your buddy's name?" }).fill('Quill');
  await page.getByRole('button', { name: 'Done' }).click();

  const editor = await context.newPage();
  await editor.goto(editorUrl);
  const corner = editor.getByRole('link', { name: 'Quill, your writing buddy. Open the buddy page.' });
  await expect(corner).toBeVisible();
  expect(await seriousIssues(editor)).toEqual([]);

  // The editor tab tells the buddy tab that the writer types, with no words and no text.
  await editor.getByRole('main').getByRole('textbox').first().pressSequentially('The tide came in twice.');
  await expect(page.getByRole('img', { name: 'Quill is typing' })).toBeVisible();

  await editor.getByRole('button', { name: 'Focus' }).click();
  await editor.getByRole('menuitemcheckbox', { name: 'Show the buddy' }).click();
  await expect(corner).toHaveCount(0);
});
