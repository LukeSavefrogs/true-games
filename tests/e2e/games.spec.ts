import { expect, test } from '@playwright/test';
import { open } from './helpers';

// Every game of the catalog opens, with each of its modes on the device:
// catches a game whose code doesn't load or crashes on its first screen.
// Split into parts that can run at the same time, also on different CI jobs.
const PARTS = 4;
test.describe.configure({ mode: 'parallel' });

for (let part = 1; part <= PARTS; part++) {
  test(`every game and device mode opens (${part}/${PARTS})`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));

    await open(page, '/games/all');
    // Reading the links doesn't wait for them to show.
    await expect(page.locator('a[href^="/game/"]').first()).toBeVisible();
    const games = await page
      .locator('a[href^="/game/"]')
      .evaluateAll((links) => [
        ...new Set(links.map((a) => a.getAttribute('href')!).filter((h) => /^\/game\/[\w-]+$/.test(h))),
      ]);
    expect(games.length).toBeGreaterThan(20);

    // In an order that is the same for every part, so that no game is left out.
    const own = games.sort().filter((_, i) => i % PARTS === part - 1);
    let opened = 0;
    for (const game of own) {
      await page.goto(game);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const modes = await page
        .locator(`a[href^="${game}/"]`)
        .evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
      for (const mode of [...new Set(modes)]) {
        await page.goto(mode);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('.game-loading')).toHaveCount(0, { timeout: 15_000 });
        await expect(page.getByText('Qualcosa è andato storto'), mode).toHaveCount(0);
        opened++;
      }
    }
    // Most games have more than one mode: fewer means that some links are missing.
    expect(opened).toBeGreaterThanOrEqual(own.length);
    expect(errors).toEqual([]);
  });
}
