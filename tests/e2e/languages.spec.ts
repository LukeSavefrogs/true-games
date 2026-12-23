import { expect, test } from '@playwright/test';
import { open } from './helpers';

for (const [lang, title] of [
  ['en', 'What do you want to play?'],
  ['es', '¿A qué quieres jugar?'],
] as const) {
  test(`the site speaks the chosen language (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('veroplay:lang', l), lang);
    await open(page, '/');
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page).toHaveURL(/\/games$/);
  });
}
