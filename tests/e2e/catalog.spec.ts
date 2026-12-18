import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('the welcome page leads to the game catalog', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('link', { name: 'Sfoglia i nostri giochi' }).click();
  await expect(page).toHaveURL(/\/games$/);
  await expect(page.getByRole('link', { name: /Tris/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Scacchi/ }).first()).toBeVisible();
});

test('the chosen order shows on the button and is kept after a reload', async ({ page }) => {
  await open(page, '/games');
  await page.getByRole('button', { name: 'Ordina: Più recenti' }).click();
  await page.getByRole('button', { name: 'Ordine alfabetico' }).click();
  const button = page.getByRole('button', { name: 'Ordina: Ordine alfabetico' });
  await expect(button).toHaveText('Ordine alfabetico');
  await expect(page.locator('.game-card strong').first()).toHaveText('2048');
  await page.reload();
  await expect(button).toBeVisible();
  await expect(page.locator('.game-card strong').first()).toHaveText('2048');
});

test('favorites go first, except in the orders by games played', async ({ page }) => {
  await open(page, '/games');
  const first = page.locator('.game-card strong').first();
  await page.getByRole('button', { name: 'Aggiungi Tris ai preferiti' }).click();
  await expect(first).toHaveText('Tris');
  await page.getByRole('button', { name: 'Ordina: Più recenti' }).click();
  await page.getByRole('button', { name: 'Più giocati da tutti' }).click();
  await expect(first).not.toHaveText('Tris');
  await page.getByRole('button', { name: 'Ordina: Più giocati da tutti' }).click();
  await page.getByRole('button', { name: 'Più giocati da te' }).click();
  await expect(first).not.toHaveText('Tris');
  await page.getByRole('button', { name: 'Ordina: Più giocati da te' }).click();
  await page.getByRole('button', { name: 'Ordine alfabetico' }).click();
  await expect(first).toHaveText('Tris');
});

test('a game page shows its rules', async ({ page }) => {
  await open(page, '/game/tris');
  await expect(page.getByRole('heading', { name: 'Tris' })).toBeVisible();
  await page
    .getByRole('button', { name: /Regole/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
