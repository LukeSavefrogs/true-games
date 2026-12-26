import { expect, test, type Browser, type Page } from '@playwright/test';
import { open } from './helpers';

/** Starts a game online: the pages and names of the two players, first who has to roll. */
async function start(browser: Browser) {
  const anna = await (await browser.newContext()).newPage();
  const bruno = await (await browser.newContext()).newPage();
  await open(anna, '/game/boardrent');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  await open(bruno, '/game/boardrent');
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(anna.url().split('/').pop()!);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(anna.getByText('Bruno')).toBeVisible();
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  for (const page of [anna, bruno]) await page.getByRole('button', { name: 'Conferma', exact: true }).click();

  // The order of play is drawn at random.
  const roll = (page: Page) => page.locator('.br-panel').getByRole('button', { name: 'Lancia i dadi' });
  await expect.poll(async () => (await roll(anna).isVisible()) || (await roll(bruno).isVisible())).toBe(true);
  return (await roll(anna).isVisible())
    ? { first: anna, second: bruno, name: 'Anna', other: 'Bruno' }
    : { first: bruno, second: anna, name: 'Bruno', other: 'Anna' };
}

test('the others see who is preparing a trade or a counter-offer', async ({ browser }) => {
  const { first, second, name, other } = await start(browser);

  const trading = second.getByText(`${name} sta preparando uno scambio…`);
  await first.getByRole('button', { name: 'Scambi', exact: true }).click();
  await expect(trading).toBeVisible();
  await first.keyboard.press('Escape');
  await expect(trading).toBeHidden();

  await first.getByRole('button', { name: 'Scambi', exact: true }).click();
  await first.getByLabel('Dai: soldi').fill('10');
  await first.getByLabel('Ricevi: soldi').fill('20');
  await first.getByRole('button', { name: 'Proponi', exact: true }).click();
  await second.getByRole('button', { name: 'Rilancia', exact: true }).click();
  await expect(first.getByText(`${other} sta preparando un rilancio…`)).toBeVisible();
});

test('offering and accepting a draw ask to confirm', async ({ browser }) => {
  const { first, second, name } = await start(browser);
  const offer = first.locator('.br-tools').getByRole('button', { name: 'Proponi patta' });
  const dialog = first.getByRole('alertdialog');
  const asked = second.getByText(`${name} propone la patta`);

  await offer.click();
  await dialog.getByRole('button', { name: 'Annulla' }).click();
  await expect(dialog).toBeHidden();
  // Still allowed: nothing was offered.
  await expect(offer).toBeEnabled();
  await expect(asked).toBeHidden();

  await offer.click();
  await dialog.getByRole('button', { name: 'Proponi patta' }).click();
  await expect(asked).toBeVisible();
  await expect(dialog).toBeHidden();

  const accept = second.locator('.br-panel').getByRole('button', { name: 'Accetta', exact: true });
  const answer = second.getByRole('alertdialog');
  await accept.click();
  await answer.getByRole('button', { name: 'Annulla' }).click();
  await expect(answer).toBeHidden();
  await expect(accept).toBeVisible();
  await accept.click();
  await answer.getByRole('button', { name: 'Accetta', exact: true }).click();
  // The game is over for both.
  // No roll to show: the result comes at once.
  for (const page of [first, second]) await expect(page.locator('.end-screen')).toBeVisible({ timeout: 2500 });
  await expect(offer).toBeHidden();
  await expect(accept).toBeHidden();
});

test('the question about a draw closes when the game goes on', async ({ browser }) => {
  const { first, second } = await start(browser);
  const offer = second.locator('.br-tools').getByRole('button', { name: 'Proponi patta' });
  const dialog = second.getByRole('alertdialog');

  await offer.click();
  await expect(dialog).toBeVisible();
  await first.locator('.br-panel').getByRole('button', { name: 'Lancia i dadi' }).click();
  await expect(dialog).toBeHidden();
});
