import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('the welcome page leads to the game catalog', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('link', { name: 'Sfoglia i nostri giochi' }).click();
  await expect(page).toHaveURL(/\/games$/);
  await expect(page.getByRole('link', { name: /Tris/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Scacchi/ }).first()).toBeVisible();
});

test('a game page shows its rules', async ({ page }) => {
  await open(page, '/game/tris');
  await expect(page.getByRole('heading', { level: 1, name: 'Tris' })).toBeVisible();
  await page
    .getByRole('button', { name: /Regole/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
