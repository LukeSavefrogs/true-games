import { expect, type Page, test } from '@playwright/test';
import type { BoardRentState } from '@veroplay/shared';
import { open, ready } from './helpers';

test('from the forgotten password, the login tab goes back to the login', async ({ page }) => {
  await open(page, '/account');
  await page.getByRole('button', { name: 'Password dimenticata?' }).click();
  await expect(page.locator('#forgot-login')).toBeVisible();
  await page.getByRole('tab', { name: 'Accedi' }).click();
  await expect(page.locator('#forgot-login')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Password dimenticata?' })).toBeVisible();
});

/** A game of Board Rent against a CPU, taken to the state wanted. */
async function boardRent(page: Page, state: Partial<BoardRentState>) {
  await open(page, '/game/boardrent/cpu');
  await page.getByRole('button', { name: '1 contro 1' }).click();
  await expect(page.getByRole('button', { name: 'Conferma' })).toBeVisible();
  await page.evaluate((changes) => {
    const key = Object.keys(sessionStorage).find((k) => k.endsWith('/state'))!;
    const now: BoardRentState = JSON.parse(sessionStorage.getItem(key)!);
    // The order of the players is drawn: here the player always comes first.
    const start: Partial<BoardRentState> = { players: ['you', 'cpu1'], ready: [true, true], turn: 0, deadline: null };
    sessionStorage.setItem(key, JSON.stringify({ ...now, ...start, ...changes }));
  }, state);
  await page.reload();
  await ready(page);
}

test('Board Rent: a tap chooses the pawn and the colour', async ({ page }) => {
  await boardRent(page, { phase: 'pick', ready: [false, true] });
  for (const group of ['Pedina', 'Colore']) {
    const choice = page.getByRole('radiogroup', { name: group }).getByRole('radio').nth(4);
    await expect(choice).not.toBeChecked();
    await choice.click();
    await expect(choice).toBeChecked();
  }
});

test('Board Rent: a trade with too much money is stopped, not lowered', async ({ page }) => {
  await boardRent(page, { phase: 'roll' });
  await page.getByRole('button', { name: 'Scambi' }).click();
  const money = page.getByRole('textbox', { name: /soldi/ });
  const error = page.getByText('Non ci sono abbastanza soldi per lo scambio');
  await money.nth(1).fill('10');
  await money.first().fill('5000');
  await expect(error).toBeVisible();
  await expect(page.getByRole('button', { name: 'Proponi' })).toBeDisabled();
  await money.first().blur();
  await expect(money.first()).toHaveValue('5000');
  await expect(error).toBeVisible();
  await money.first().fill('100');
  await expect(error).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Proponi' })).toBeEnabled();
});

test('Board Rent: a raise is written and then changed with the buttons', async ({ page }) => {
  await boardRent(page, { phase: 'auction', auction: { at: 1, bid: 0, bidder: null, active: [true, false] } });
  await page.getByRole('button', { name: 'Rilancia…' }).click();
  const amount = page.getByRole('textbox', { name: 'La tua offerta' });
  await amount.fill('125');
  await page.getByRole('button', { name: 'Più' }).click();
  await expect(amount).toHaveValue('135');
  await expect(page.getByRole('button', { name: 'Offri $135' })).toBeEnabled();
  await page.getByRole('button', { name: 'Meno' }).click();
  await page.getByRole('button', { name: 'Meno' }).click();
  await expect(amount).toHaveValue('115');
  await amount.fill('5000');
  await expect(page.getByRole('button', { name: 'Offri $5000' })).toBeDisabled();
});

test('5 Dice: the window about a player has their colour', async ({ page }) => {
  await open(page, '/game/fivedice/cpu');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.getByRole('button', { name: 'Informazioni su' }).first().click();
  const face = page.locator('.player-dialog-head .avatar');
  await expect(face).toBeVisible();
  expect(await face.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
});
