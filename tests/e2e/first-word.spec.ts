import { devices, expect, test } from '@playwright/test';

/*
 * Phase 21 goal: a new visitor on a phone types the first word in three actions (tap Novel, tap Not now at
 * the buddy, type) and in under 30 seconds, from a cold load with no account.
 */

const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent } = devices['Pixel 7'];
// A cold load: no service worker answers from its cache.
test.use({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, serviceWorkers: 'block' });

test('a new visitor types the first word in three actions and under 30 s on a phone', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium has the CDP throttling.');
  // The Lighthouse mobile profile, as in performance.spec.ts.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const started = Date.now();
  await page.goto('/');
  await page.getByRole('button', { name: 'Novel' }).tap({ timeout: 30_000 }); // action 1
  await page.getByRole('button', { name: 'Not now' }).tap({ timeout: 30_000 }); // action 2
  const scene = page.getByRole('textbox', { name: 'Scene 1' });
  await expect(scene).toBeFocused({ timeout: 30_000 });
  await page.keyboard.type('Salt'); // action 3
  await expect(scene).toHaveText('Salt');
  const seconds = (Date.now() - started) / 1000;
  console.log(`[${browserName}] first word on a phone: ${seconds.toFixed(1)} s`);
  expect(seconds).toBeLessThan(30);
});
