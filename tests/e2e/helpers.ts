import { expect, type Page } from '@playwright/test';
import { localUrl, SERVERS } from './servers';

/** The server with shorter time limits (SHORT_TIMERS in server.mjs): use it as `baseURL`. */
export const SHORT_TIMERS_URL = localUrl(SERVERS.shortTimers.port);

/**
 * Waits for the app to be there, without its loading screen: before that it is `inert`,
 * and what gets the focus or a key ignores it.
 */
export async function ready(page: Page) {
  await expect(page.locator('.app:not([inert])')).toBeVisible({ timeout: 20_000 });
}

/** Opens a page and waits for the app to be ready. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
}
