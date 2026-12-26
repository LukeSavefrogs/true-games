import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

test('the others see who is preparing a trade or a counter-offer', async ({ browser }) => {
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
  const [first, second, name, other] = (await roll(anna).isVisible())
    ? [anna, bruno, 'Anna', 'Bruno']
    : [bruno, anna, 'Bruno', 'Anna'];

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
