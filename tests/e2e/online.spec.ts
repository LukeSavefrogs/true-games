import { expect, test } from '@playwright/test';
import { open } from './helpers';
import { play, startTris } from './room';

test('online room: two players play Tris', async ({ browser }) => {
  const { first, second } = await startTris(browser);
  await play(first, second, 1);
  await play(second, first, 5);
});

test('online room: a player who reloads the page is back in the game', async ({ browser }) => {
  const { first, second, code } = await startTris(browser);
  await play(first, second, 1);
  await second.reload();
  await expect(second).toHaveURL(new RegExp(`/room/${code}$`));
  await expect(second.locator('.tris-cell:not(.mark-none)')).toHaveCount(1);
  await play(second, first, 5);
});

test('online room: rematch when both players ask for it', async ({ browser }) => {
  const { anna, first, second } = await startTris(browser);
  // First player wins on the top row.
  await play(first, second, 1);
  await play(second, first, 4);
  await play(first, second, 2);
  await play(second, first, 5);
  await play(first, second, 3);
  for (const page of [first, second]) await page.getByRole('button', { name: 'Rivincita' }).click();
  // Back to the lobby: the host picks the rules and starts again.
  await expect(anna.getByRole('button', { name: 'Inizia la partita' })).toBeVisible();
});

test('online room: a spectator sees the moves', async ({ browser }) => {
  const { code, first, second } = await startTris(browser);
  const carlo = await (await browser.newContext()).newPage();
  await open(carlo, '/game/tris');
  await carlo.getByPlaceholder('CODICE').fill(code);
  await carlo.getByRole('button', { name: 'Guarda', exact: true }).click();
  await expect(carlo).toHaveURL(new RegExp(`/watch/${code}$`));
  await expect(carlo.locator('.tris-cell')).toHaveCount(9);
  await play(first, second, 1);
  await expect(carlo.locator('.tris-cell:not(.mark-none)')).toHaveCount(1);
  await expect(carlo.getByRole('button', { name: 'Casella 2', exact: true })).toBeDisabled();
});

test('online room: going back mid-game asks first', async ({ browser }) => {
  const { first, second } = await startTris(browser);
  await play(first, second, 1);
  await first.evaluate(() => history.back()); // the browser's back button
  await expect(first.getByRole('dialog', { name: 'Abbandonare la partita?' })).toBeVisible();
  await first.getByRole('button', { name: 'Continua a giocare' }).click();
  await play(second, first, 5);
});
