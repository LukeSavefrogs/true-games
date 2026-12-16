import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('online room: two players play Tris', async ({ browser }) => {
  const anna = await (await browser.newContext()).newPage();
  const bruno = await (await browser.newContext()).newPage();

  // Anna creates the room...
  await open(anna, '/game/tris');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const code = anna.url().split('/').pop()!;

  // ...Bruno joins with its code...
  await open(bruno, '/game/tris');
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(code);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(bruno).toHaveURL(new RegExp(`/room/${code}$`));
  await expect(anna.getByText('Bruno')).toBeVisible();

  // ...and the game starts for both.
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  for (const page of [anna, bruno]) await expect(page.locator('.tris-cell')).toHaveCount(9);

  // A move shows up on the other screen.
  const first = (await anna.getByText('Tocca a te').isVisible()) ? anna : bruno;
  const other = first === anna ? bruno : anna;
  await first.getByRole('button', { name: 'Casella 1', exact: true }).click();
  await expect(other.locator('.tris-cell:not(.mark-none)')).toHaveCount(1);
});
