import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './support/onboarding';

/* Phase 23, Task B1: after 8 hours away, a line over the text shows where the writer stopped. */

const scene = (page: Page) => page.getByRole('textbox', { name: 'Scene 1' });
const line = (page: Page) => page.locator('[data-vlo-note-line]');

/** Each later page load finds the places of this device 9 hours older, as after a night away. */
async function awayAtEachLoad(page: Page) {
  await page.addInitScript(() => {
    const raw = localStorage.getItem('vlo:places');
    if (raw === null) return;
    const places = JSON.parse(raw) as Record<string, { at: number }>;
    for (const place of Object.values(places)) place.at -= 9 * 60 * 60 * 1000;
    localStorage.setItem('vlo:places', JSON.stringify(places));
  });
}

test('a writer back after a night sees the last sentence, and a key or the switch takes the line away', async ({
  page,
}) => {
  await skipOnboarding(page);
  await page.getByRole('button', { name: 'New project' }).click();
  await page
    .getByRole('dialog', { name: 'New project' })
    .getByRole('button', { name: 'Create project' })
    .click();
  await expect(scene(page)).toBeFocused();
  await page.keyboard.type('The harbour lights came on. Mara counted them from the sea wall.');
  await expect(page.getByRole('status').filter({ hasText: /Saved/ })).toHaveText('Saved');
  await page.waitForTimeout(1200);
  const item = page.url();

  // A reload a moment later shows no line.
  await page.reload();
  await expect(scene(page)).toBeFocused();
  await page.waitForTimeout(300);
  await expect(line(page)).toBeEmpty();

  await awayAtEachLoad(page);
  await page.reload();
  await expect(line(page)).toHaveText('You stopped at: Mara counted them from the sea wall.');
  await expect(line(page)).toHaveAttribute('role', 'status');
  await expect(scene(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(line(page)).toBeEmpty();

  // Settings, Writing turns the line off.
  await page.goto('/settings');
  await page.getByRole('switch', { name: 'Show where I stopped' }).click();
  await expect(page.getByRole('switch', { name: 'Show where I stopped' })).not.toBeChecked();
  await page.goto(item);
  await expect(scene(page)).toBeFocused();
  await page.waitForTimeout(300);
  await expect(line(page)).toBeEmpty();
});
