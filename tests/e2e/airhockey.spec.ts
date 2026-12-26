import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('Air Hockey: the table is drawn and the computer scores', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '/game/airhockey/cpu');
  await page.getByRole('button', { name: 'Inizia' }).click();
  const canvas = page.locator('.ah-field canvas');
  await expect(canvas).toHaveCount(1);
  // The mallet goes to a corner and leaves the goal open.
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.6);
  await expect(page.locator('.ah-flash')).toBeVisible({ timeout: 45_000 });
  await page.getByRole('button', { name: 'Cambia opzioni' }).click();
  await expect(canvas).toHaveCount(0);
  expect(errors).toEqual([]);
});
