import { expect, test } from '@playwright/test';
import { open } from './helpers';

for (const [lang, browse] of [
  ['en', 'Browse our games'],
  ['es', 'Explora nuestros juegos'],
] as const) {
  test(`the site speaks the chosen language (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('veroplay:lang', l), lang);
    await open(page, '/');
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await page.getByRole('link', { name: browse }).click();
    await expect(page).toHaveURL(/\/games$/);
  });
}
