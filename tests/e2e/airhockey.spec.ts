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
  // It throws the match away: asks first.
  await page.getByRole('button', { name: 'Abbandona', exact: true }).click();
  await expect(canvas).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Air Hockey: a rematch right after the last goal starts from 0', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '/game/airhockey/cpu');
  await page.getByRole('button', { name: 'Difficile' }).click();
  await page.getByRole('combobox', { name: 'Obiettivo di gol' }).click();
  await page.getByRole('option', { name: '5 gol' }).click();
  await page.getByRole('combobox', { name: 'Stile del tavolo' }).click();
  await page.getByRole('option', { name: 'Campo da calcio' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  const canvas = page.locator('.ah-field canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.6);
  // Faster than any player: the last goal is still showing.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const observer = new MutationObserver(() => {
          const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Rivincita'));
          if (!button || !document.querySelector('.ah-flash')) return;
          observer.disconnect();
          button.click();
          resolve();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }),
  );
  await expect(page.locator('.ah-flash')).toHaveCount(0, { timeout: 1000 });
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('Air Hockey: the menu of the bar pauses the match', async ({ page }) => {
  await open(page, '/game/airhockey/cpu');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.locator('.game-bar .bar-avatars').click();
  await expect(page.locator('.bar-list.open')).toBeVisible();
  const frame = () => page.locator('.ah-field canvas').screenshot();
  // The puck, about to be served, stays where it is.
  await page.waitForTimeout(500);
  const before = await frame();
  await page.waitForTimeout(4000);
  expect((await frame()).equals(before)).toBe(true);
});
