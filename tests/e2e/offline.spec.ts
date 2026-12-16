import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('once loaded, games against the computer work offline', async ({ page, context }) => {
  await open(page, '/');
  // The service worker saves the app for offline use.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('/game/tris/cpu');
  const skip = page.getByRole('button', { name: 'Continua senza aspettare' });
  await expect(page.locator('.loading-screen').or(page.locator('.tris-cell').first())).toBeVisible();
  if (await skip.isVisible()) await skip.click();
  await page.getByRole('button', { name: 'Casella 5', exact: true }).click();
  await expect(page.locator('.tris-cell:not(.mark-none)')).toHaveCount(2);
});
