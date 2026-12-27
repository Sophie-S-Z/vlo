import { expect, type Page } from '@playwright/test';

/** A writer who met the buddy already, so no introduction opens. onboarding.spec.ts tests it. */
export async function knowsBuddy(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem('vlo:buddy') === null)
      localStorage.setItem('vlo:buddy', JSON.stringify({ introduced: true }));
  });
}

/**
 * Each test starts in a fresh profile, so `/` sends it to the welcome screen. This skips it once.
 * `dailyCount` lets the daily count go, which is always on for a real writer.
 */
export async function skipOnboarding(page: Page, { dailyCount = false } = {}) {
  // The welcome starts a new writer at the Simple tool level, with no AI modes. These tests use every tool
  // and mode, so they start at Full with AI modes on; tool-level.spec.ts and ai-mode.spec.ts test the start.
  await page.addInitScript(() => {
    if (localStorage.getItem('vlo:writing') === null)
      localStorage.setItem('vlo:writing', JSON.stringify({ toolLevel: 'full', aiModes: true }));
    // The getting-started guide stays closed here; guide.spec.ts tests it.
    if (localStorage.getItem('vlo:guide') === null)
      localStorage.setItem('vlo:guide', JSON.stringify({ closed: true, index: 0 }));
  });
  await knowsBuddy(page);
  // The daily count (Phase 18) is always on for a real writer. Here it stays quiet, so the network tests
  // see only what they test; accounts.spec.ts tests the count.
  if (!dailyCount)
    await page.addInitScript(() => {
      (globalThis as { vloNoDailyCount?: boolean }).vloNoDailyCount = true;
    });
  await page.goto('/welcome');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
}
