import { expect, type Browser, type Page } from '@playwright/test';
import { open } from './helpers';

/** Two guests in an online room of `game`, not started yet: Anna is the host. `prepare` runs before she opens the site. */
export async function openRoom(browser: Browser, game: string, prepare?: (anna: Page) => Promise<void>) {
  const anna = await (await browser.newContext()).newPage();
  const bruno = await (await browser.newContext()).newPage();

  await prepare?.(anna);
  await open(anna, `/game/${game}`);
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const code = anna.url().split('/').pop()!;

  await open(bruno, `/game/${game}`);
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(code);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(bruno).toHaveURL(new RegExp(`/room/${code}$`));
  await expect(anna.getByText('Bruno')).toBeVisible();
  return { anna, bruno, code };
}

/** Two guests in a started online Tic-tac-toe room: `first` has the first move. */
export async function startTicTacToe(browser: Browser) {
  const { anna, bruno, code } = await openRoom(browser, 'tictactoe');
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  for (const page of [anna, bruno]) await expect(page.locator('.tictactoe-cell')).toHaveCount(9);
  let first: Page | undefined;
  await expect
    .poll(async () => {
      if (await anna.getByText('Tocca a te').isVisible()) first = anna;
      else if (await bruno.getByText('Tocca a te').isVisible()) first = bruno;
      return !!first;
    })
    .toBe(true);
  const second = first! === anna ? bruno : anna;
  return { anna, bruno, code, first: first!, second };
}

/** Plays a Tic-tac-toe cell (1–9) and waits for the other player to see it. */
export async function play(page: Page, other: Page, cell: number) {
  // Counted on the mover's screen, which already shows the other's last move
  // (the previous `play` waited for it); the other's may still be catching up.
  const marks = await page.locator('.tictactoe-cell:not(.mark-none)').count();
  await page.getByRole('button', { name: `Casella ${cell}`, exact: true }).click();
  await expect(other.locator('.tictactoe-cell:not(.mark-none)')).toHaveCount(marks + 1);
}
