import { expect, type Page, test } from '@playwright/test';
import { open, ready } from './helpers';

async function start(page: Page) {
  await open(page, '/game/brickbreaker/solo');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.bb-field canvas')).toHaveCount(1);
  await expect(page.locator('.bb-launch')).toBeVisible();
}

const points = async (page: Page) => Number(await page.locator('.bb-bar b').first().textContent());

/** Without a graphics card there are few frames per second, and the ball slows down with them. */
const firstPoints = (page: Page) => expect.poll(() => points(page), { timeout: 20_000 }).toBeGreaterThan(0);

test('Brick Breaker: the ball breaks bricks, and a reload keeps the points', async ({ page }) => {
  await start(page);
  await page.keyboard.press('Space');
  await expect(page.locator('.bb-launch')).toHaveCount(0);
  await firstPoints(page);
  await page.getByRole('button', { name: 'Pausa' }).click();
  const before = await points(page);
  await page.reload();
  await ready(page);
  await expect(page.locator('.bb-launch')).toBeVisible();
  expect(await points(page)).toBe(before);
});

test('Brick Breaker: the pause stops the ball until the game goes on', async ({ page }) => {
  await start(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'In pausa' })).toBeVisible();
  // Longer than the ball takes to reach the bricks.
  await page.waitForTimeout(2500);
  expect(await points(page)).toBe(0);
  await page.getByRole('button', { name: 'Riprendi' }).click();
  await firstPoints(page);
});

test('Brick Breaker: the game ends with the last life and starts again', async ({ page }) => {
  test.setTimeout(90_000);
  await start(page);
  // In a corner, the paddle misses the ball sooner or later.
  await page.keyboard.down('ArrowLeft');
  const again = page.getByRole('button', { name: 'Rivincita' });
  await expect(async () => {
    await page.keyboard.press('ArrowUp');
    await expect(again).toBeVisible({ timeout: 300 });
  }).toPass({ timeout: 80_000 });
  await page.keyboard.up('ArrowLeft');
  await again.click();
  await expect(page.getByRole('img', { name: '3 vite' })).toBeVisible();
  expect(await points(page)).toBe(0);
});

test('Brick Breaker: the theme chosen is remembered, and is the one of the field', async ({ page }) => {
  await open(page, '/game/brickbreaker/solo');
  const site = page.getByRole('button', { name: 'Cantiere' });
  await site.click();
  await page.reload();
  await ready(page);
  await expect(site).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.bb-frame')).toHaveAttribute('data-look', 'site');
  await page.keyboard.press('Space');
  await firstPoints(page);
});

for (const [width, height] of [
  [360, 640],
  [740, 360],
  [568, 320],
]) {
  test(`Brick Breaker: the field fits in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page);
    for (const part of ['.bb-frame', '.bb-bar', '.bb-stop'])
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
  });
}

test('Brick Breaker: opening the menu of the bar pauses the game', async ({ page }) => {
  await start(page);
  await page.keyboard.press('Space');
  await page.locator('.game-bar .bar-avatars').click();
  await expect(page.locator('.bar-list.open')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'In pausa' })).toBeVisible();
});
