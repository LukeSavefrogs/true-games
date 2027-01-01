import { expect, type Page, test } from '@playwright/test';
import { open } from './helpers';

test('tournament: a way back to the bracket, and leaving it lets you play elsewhere', async ({ browser }) => {
  test.setTimeout(120_000);
  const player = async (name: string, path: string) => {
    const page = await (await browser.newContext()).newPage();
    // A "back" that lands at the worst moment, right after the next page opens: it must not undo it.
    await page.addInitScript(() => {
      const back = history.back.bind(history);
      history.back = () => {
        const { href } = location;
        const start = Date.now();
        const timer = setInterval(() => {
          if (location.href === href && Date.now() - start < 300) return;
          clearInterval(timer);
          back();
        }, 1);
      };
    });
    await open(page, path);
    await page.getByRole('textbox').first().fill(name);
    return page;
  };
  const host = await player('P1', '/tournament');
  await host.getByRole('button', { name: 'Tris', exact: true }).click();
  await host.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(host).toHaveURL(/\/room\/\w{4}$/);
  const hub = new URL(host.url()).pathname;
  const pages: Page[] = [host];
  for (const name of ['P2', 'P3', 'P4', 'P5', 'P6']) {
    const page = await player(name, hub);
    await page.getByRole('button', { name: 'Entra nella stanza' }).click();
    pages.push(page);
  }
  await host.getByRole('button', { name: 'Inizia il torneo' }).click();

  // Two players skip the first round: they stay on the bracket.
  const waiting = 'In attesa della prossima sfida: si apre da sola.';
  let bye: Page | undefined;
  await expect
    .poll(async () => {
      // Everyone waits there for a moment: only once the others are gone.
      const here = pages.filter((p) => p.url().endsWith(hub));
      bye = here[0];
      return here.length === 2 && (await bye.getByText(waiting).isVisible());
    })
    .toBe(true);
  const page = bye!;
  await page.getByRole('link', { name: 'Classifica' }).first().click();
  await page.getByRole('link', { name: 'Vai al tabellone' }).click();
  await expect(page.getByText(waiting)).toBeVisible();

  await page.getByRole('button', { name: 'Esci', exact: true }).first().click();
  await expect(page.getByText('Se esci, perdi la prossima sfida e sei fuori dal torneo.')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Esci' }).click();
  await expect(page).toHaveURL(/\/tournament$/);
  await expect(page.getByRole('link', { name: 'Vai al tabellone' })).toHaveCount(0);

  await open(page, '/game/tictactoe');
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(page).toHaveURL(/\/room\/\w{4}$/);

  // One player of each match gives up: a winner has nobody to play in the semifinals, and waits for the final.
  const matches = new Map(pages.filter((p) => p !== page && !p.url().endsWith(hub)).map((p) => [p.url(), p]));
  expect(matches.size).toBe(2);
  for (const quitter of matches.values()) {
    await quitter.getByRole('button', { name: 'Esci', exact: true }).first().click();
    await quitter.getByRole('alertdialog').getByRole('button', { name: 'Esci' }).click();
  }
  const quitters = [...matches.values()];
  const others = pages.filter((p) => p !== page && !quitters.includes(p));
  let winner: Page | undefined;
  await expect
    // The next match opens a few seconds after the last one.
    .poll(
      () => {
        const alone = others.filter((p) => others.every((o) => o === p || o.url() !== p.url()));
        if (alone.length === 1) winner = alone[0];
        return alone.length;
      },
      { timeout: 20_000 },
    )
    .toBe(1);
  await expect(winner!.getByText("Il tuo avversario non c'è")).toBeVisible();
  // Closing the tab loses what it remembers: the server still knows of the bracket.
  const reopened = await winner!.context().newPage();
  await winner!.close();
  await open(reopened, '/friends');
  await reopened.getByRole('link', { name: 'Vai al tabellone' }).click();
  await expect(reopened.getByText(waiting)).toBeVisible();

  // The other two are still in their semifinal: nothing took them back to the last match.
  for (const p of others.filter((o) => o !== winner)) await expect(p.getByText(/^Tocca a /)).toBeVisible();
});
