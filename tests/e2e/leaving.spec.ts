import { expect, type Page, test } from '@playwright/test';
import { open } from './helpers';

const leave = (page: Page) => page.getByRole('button', { name: 'Esci', exact: true }).first().click();
const question = (page: Page) => page.getByRole('heading', { name: 'Abbandonare la partita?' });

for (const path of ['brickbreaker/solo', 'blocks/solo', 'mole/solo', 'airhockey/cpu']) {
  test(`asks before leaving a game halfway: ${path}`, async ({ page }) => {
    await open(page, `/game/${path}`);
    await page.getByRole('button', { name: 'Inizia' }).click();
    await leave(page);
    await expect(question(page)).toBeVisible();
  });
}

test('asks before leaving Snake only once it moves', async ({ page }) => {
  await open(page, '/game/snake/solo');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.snake-arena')).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await leave(page);
  await expect(question(page)).toBeVisible();
});
