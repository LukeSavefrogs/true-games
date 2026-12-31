import { expect, test } from '@playwright/test';
import { play, startTicTacToe } from './room';

test('winning a game shows the missions it completed', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  await play(first, second, 1);
  await play(second, first, 4);
  await play(first, second, 2);
  await play(second, first, 5);
  await first.getByRole('button', { name: 'Casella 3', exact: true }).click();

  // At least the timed challenge: the game took less than a minute.
  const toast = first.locator('.mission-toast');
  await expect(toast).toContainText(/Missione completata!|\d+ missioni completate!/);
  await expect(toast).toContainText('punti');
  if (process.env.SHOT) await first.screenshot({ path: process.env.SHOT });
  await toast.getByRole('button', { name: 'Chiudi' }).click();
  await expect(toast).toHaveCount(0);
});
