import { expect, type Page } from '@playwright/test';

/** Opens a page and waits for the app's loading screen to go away. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('.loading-screen')).toHaveCount(0, { timeout: 20_000 });
}
