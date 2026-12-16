import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('Tris against the computer: the computer answers your move', async ({ page }) => {
  await open(page, '/game/tris/cpu');
  const cells = page.locator('.tris-cell');
  await expect(cells).toHaveCount(9);
  await page.getByRole('button', { name: 'Casella 5', exact: true }).click();
  // Your mark, then the computer's.
  await expect(page.locator('.tris-cell:not(.mark-none)')).toHaveCount(2);
});

test('2048 alone: a move slides the tiles', async ({ page }) => {
  await open(page, '/game/2048/solo');
  const tiles = page.locator('.g2048-board .g2048-tile');
  await expect(tiles.first()).toBeVisible();
  const before = await tiles.evaluateAll((els) => els.map((e) => (e as HTMLElement).style.cssText).join('|'));
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  await expect
    .poll(() => tiles.evaluateAll((els) => els.map((e) => (e as HTMLElement).style.cssText).join('|')))
    .not.toBe(before);
});

test('a local game picks up where it was after a reload', async ({ page }) => {
  await open(page, '/game/tris/cpu');
  await page.getByRole('button', { name: 'Casella 5', exact: true }).click();
  const marks = page.locator('.tris-cell:not(.mark-none)');
  await expect(marks).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.tris-cell')).toHaveCount(9);
  await expect(marks).toHaveCount(2);
});

test('starting another game asks first about a game left halfway', async ({ page }) => {
  await open(page, '/game/2048/solo');
  await expect(page.locator('.g2048-board .g2048-tile').first()).toBeVisible();
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  await open(page, '/game/tris/cpu');
  await expect(page.getByRole('alertdialog', { name: 'Partita in sospeso' })).toBeVisible();
  await expect(page.locator('.tris-cell')).toHaveCount(0);
  await page.getByRole('button', { name: 'Gioca comunque' }).click();
  await expect(page.locator('.tris-cell')).toHaveCount(9);
});
