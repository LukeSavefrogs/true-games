import { expect, test } from '@playwright/test';
import { open, ready } from './helpers';
import { play, startTicTacToe } from './room';

test('online room: two players play Tris', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  await play(first, second, 1);
  await play(second, first, 5);
});

test('the buttons to play online lead to what is missing', async ({ page }) => {
  await open(page, '/game/tictactoe');
  const name = page.getByLabel('Il tuo nome');
  const code = page.getByPlaceholder('CODICE');
  const error = page.getByText('Prima scrivi il tuo nome.');
  await page.getByRole('button', { name: 'Guarda', exact: true }).click();
  await expect(code).toBeFocused();
  await expect(error).toHaveCount(0); // watching needs no name
  for (const button of ['Crea una stanza', 'Entra']) {
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect(name).toBeFocused();
    await expect(error).toBeVisible();
    await name.fill('Anna');
    await expect(error).toHaveCount(0);
    await name.fill('');
    await name.blur();
  }
  await name.fill('Anna');
  await page.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(code).toBeFocused();
  await expect(page).toHaveURL(/\/game\/tictactoe$/);

  // A tournament also needs its game.
  await open(page, '/tournament');
  await page.getByLabel('Il tuo nome').fill('Anna');
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  const ticTacToe = page.getByRole('button', { name: 'Tris', exact: true });
  await expect(ticTacToe).toBeFocused();
  await expect(ticTacToe).toBeInViewport();
  await expect(page.locator('.error', { hasText: 'Prima scegli il gioco.' })).toBeInViewport();
  await ticTacToe.click();
  await expect(page.getByText('Prima scegli il gioco.')).toHaveCount(0);
});

test('online room: the marks are drawn on a small phone too', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  await first.setViewportSize({ width: 360, height: 640 });
  await play(first, second, 1);
  await expect(first.locator('.tictactoe-cell svg')).toBeVisible();
});

test('online room: players and reactions stay at hand during a game', async ({ browser }) => {
  const { anna, bruno, code } = await startTicTacToe(browser);
  // The bar has the players of the game, and whose turn it is: no second list on the table.
  const seats = anna.locator('.seat');
  await expect(seats).toHaveText([/Anna/, /Bruno/]);
  await expect(anna.locator('.game-bar .seat.active')).toHaveCount(1);
  // On a phone the rest is one tap away: what the room needs, and the whole names.
  const list = anna.locator('.bar-list');
  await expect(list).toBeHidden();
  await anna.getByRole('button', { name: 'Giocatori' }).click();
  await expect(list.getByText('Bruno')).toBeVisible();
  await expect(list.getByRole('button', { name: code })).toBeVisible();
  await list.getByRole('button', { name: /Regole/ }).click();
  await expect(anna.getByRole('dialog', { name: /Regole/ })).toBeVisible();
  await anna.getByRole('button', { name: 'Chiudi' }).click();
  await anna.keyboard.press('Escape');
  await expect(list).toBeHidden();
  // The sound is always at hand.
  await anna.getByRole('button', { name: "Disattiva l'audio" }).click();
  await expect(anna.getByRole('button', { name: "Attiva l'audio" })).toBeVisible();
  // A reaction says who sent it, inside the bar.
  await bruno.getByRole('button', { name: 'Reazioni' }).click();
  await bruno.getByRole('button', { name: '🔥' }).click();
  await expect(anna.locator('.bar-said')).toContainText('Bruno');
  // Each shape of the bar shows them once, also when the phone turns.
  await anna.setViewportSize({ width: 740, height: 360 });
  await expect(seats).toHaveCount(2);
  // On a computer the names are always in sight, beside the game.
  await anna.setViewportSize({ width: 1366, height: 768 });
  await expect(list.getByText('Bruno')).toBeVisible();
  const bar = (await anna.locator('.game-bar').boundingBox())!;
  const board = (await anna.locator('.tictactoe-board').boundingBox())!;
  expect(bar.x + bar.width).toBeLessThan(board.x);
  await expect(seats).toHaveCount(2);
  await bruno.close();
});

test('online room: a player who reloads the page is back in the game', async ({ browser }) => {
  const { first, second, code } = await startTicTacToe(browser);
  await play(first, second, 1);
  await second.reload();
  await expect(second).toHaveURL(new RegExp(`/room/${code}$`));
  await expect(second.locator('.tictactoe-cell:not(.mark-none)')).toHaveCount(1);
  await play(second, first, 5);
});

test('online room: another tab of the host does not close it', async ({ browser }) => {
  const anna = await (await browser.newContext()).newPage();
  await open(anna, '/game/tictactoe');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const link = anna.url();
  const other = await anna.context().newPage();
  // Outside the room it asks to leave, over HTTP or already over the WebSocket.
  const isLeave = (data: unknown) => String(data).includes('"room:leave"');
  const left = Promise.any([
    other.waitForRequest((r) => isLeave(r.postData())),
    other.waitForEvent('websocket').then((ws) => ws.waitForEvent('framesent', (f) => isLeave(f.payload))),
  ]);
  await open(other, '/game/tictactoe');
  await left;

  const bruno = await (await browser.newContext()).newPage();
  await open(bruno, link);
  await bruno.getByRole('textbox').fill('Bruno');
  await bruno.getByRole('button', { name: 'Entra nella stanza' }).click();
  await expect(bruno.getByText('Anna')).toBeVisible();
  await expect(anna.getByRole('button', { name: 'Inizia la partita' })).toBeVisible();
});

test('online room: the host hands the role over', async ({ browser }) => {
  const anna = await (await browser.newContext()).newPage();
  await open(anna, '/game/tictactoe');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const bruno = await (await browser.newContext()).newPage();
  await open(bruno, anna.url());
  await bruno.getByRole('textbox').fill('Bruno');
  await bruno.getByRole('button', { name: 'Entra nella stanza' }).click();
  await expect(bruno.getByText("In attesa che l'host avvii la partita…")).toBeVisible();
  // The bar doesn't cover the reactions, upright or on its side.
  for (const size of [
    { width: 360, height: 640 },
    { width: 740, height: 360 },
  ]) {
    await anna.setViewportSize(size);
    await bruno.getByRole('button', { name: 'Reazioni' }).click();
    await bruno.getByRole('button', { name: '🔥' }).click();
    const bubble = anna.locator('.reaction-bubble');
    await expect(bubble).toBeVisible();
    const box = (await bubble.boundingBox())!;
    const bar = (await anna.locator('.game-bar').boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y >= bar.y + bar.height || box.x >= bar.x + bar.width).toBe(true);
    await expect(bubble).toHaveCount(0);
  }
  // Only the host can do it.
  await expect(bruno.getByRole('button', { name: 'Rendi host Anna' })).toHaveCount(0);

  // If the other player drops, the question closes and doesn't come back by itself.
  const question = anna.getByRole('alertdialog');
  const choose = anna.getByRole('button', { name: 'Rendi host Bruno' });
  await choose.click();
  await expect(question).toBeVisible();
  const link = bruno.url();
  await bruno.goto('about:blank');
  await expect(question).toHaveCount(0);
  await open(bruno, link);
  await expect(choose).toBeVisible();
  await expect(question).toHaveCount(0);

  await choose.click();
  await anna.getByRole('alertdialog').getByRole('button', { name: 'Rendi host' }).click();
  await expect(anna.getByText("In attesa che l'host avvii la partita…")).toBeVisible();
  await expect(bruno.getByRole('button', { name: 'Rendi host Anna' })).toBeVisible();
  await bruno.getByRole('button', { name: 'Inizia la partita' }).click();
  for (const page of [anna, bruno]) await expect(page.locator('.tictactoe-cell')).toHaveCount(9);
});

test('online room: the bar is there while waiting for the game', async ({ browser }) => {
  const anna = await (await browser.newContext()).newPage();
  await open(anna, '/game/tictactoe');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const bar = anna.locator('.game-bar');
  const share = bar.getByRole('button', { name: anna.url().split('/').pop()! });
  const players = anna.locator('.players');
  // On a phone the players are in the page, and the code is always at hand.
  await expect(share).toBeVisible();
  await expect(bar.locator('.players')).toHaveCount(0);
  await expect(players).toContainText('Anna');
  await bar.getByRole('button', { name: 'Menu' }).click();
  await bar.getByRole('button', { name: /Regole/ }).click();
  await expect(anna.getByRole('dialog', { name: /Regole/ })).toBeVisible();
  await anna.getByRole('button', { name: 'Chiudi' }).click();
  // The profile is there too, and coming back the seat is still yours.
  await bar.getByRole('button', { name: 'Profilo' }).click();
  await anna.getByRole('button', { name: 'Tema: notte' }).click();
  await expect(bar.getByRole('button', { name: 'Profilo' })).toBeVisible();
  await anna.getByRole('link', { name: /Accedi o registrati/ }).click();
  await expect(anna).toHaveURL(/\/account$/);
  await anna.goBack();
  await expect(players).toContainText('Anna');
  // On a computer they are in the bar, once.
  await anna.setViewportSize({ width: 1366, height: 768 });
  await expect(bar.locator('.players')).toContainText('Anna');
  await expect(players).toHaveCount(1);
  await expect(share).toBeVisible();
  await bar.getByRole('button', { name: 'Esci' }).click();
  await expect(anna).toHaveURL(/\/game\/tictactoe$/);
});

test('online room: a game goes on from another page after a reload', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  await play(first, second, 1);
  await first.getByRole('button', { name: 'Giocatori' }).click();
  await first.getByRole('link', { name: 'Classifica' }).click();
  await first.reload();
  await first.getByRole('link', { name: 'Torna alla partita' }).click();
  await play(second, first, 5);
});

test('online room: after closing its tab, a new one goes back to the game', async ({ browser }) => {
  const { first, second, code } = await startTicTacToe(browser);
  await play(first, second, 1);
  const tab = await first.context().newPage();
  await first.close();
  await open(tab, '/game/tictactoe');
  await tab.getByRole('link', { name: 'Torna alla partita' }).click();
  await expect(tab).toHaveURL(new RegExp(`/room/${code}$`));
  await play(second, tab, 5);
});

test('online room: leaving works from a tab that lost the seat', async ({ browser }) => {
  const { first, second, code } = await startTicTacToe(browser);
  const tab = await first.context().newPage();
  await open(tab, `/room/${code}`);
  await expect(tab.locator('.tictactoe-cell')).toHaveCount(9);
  await first.getByRole('button', { name: 'Esci' }).click();
  await first
    .getByRole('alertdialog')
    .getByRole('button', { name: /Abbandona|Esci/ })
    .click();
  await expect(second.locator('.tictactoe-cell')).toHaveCount(0);
});

test('online room: rematch when both players ask for it', async ({ browser }) => {
  const { anna, first, second } = await startTicTacToe(browser);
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
  const { code, first, second } = await startTicTacToe(browser);
  const carlo = await (await browser.newContext()).newPage();
  await open(carlo, '/game/tictactoe');
  await carlo.getByPlaceholder('CODICE').fill(code);
  await carlo.getByRole('button', { name: 'Guarda', exact: true }).click();
  await expect(carlo).toHaveURL(new RegExp(`/watch/${code}$`));
  await expect(carlo.locator('.tictactoe-cell')).toHaveCount(9);
  await play(first, second, 1);
  await expect(carlo.locator('.tictactoe-cell:not(.mark-none)')).toHaveCount(1);
  await expect(carlo.getByRole('button', { name: 'Casella 2', exact: true })).toBeDisabled();
});

test('online room: going back mid-game asks first', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  await play(first, second, 1);
  await first.evaluate(() => history.back()); // the browser's back button
  await expect(first.getByRole('alertdialog', { name: 'Abbandonare la partita?' })).toBeVisible();
  await first.getByRole('button', { name: 'Continua a giocare' }).click();
  await play(second, first, 5);
});

test('online room: taps made while the server is silent are not played later', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  // Holds what the first player sends, like a stalling connection.
  let held: (() => void)[] | null = null;
  let moves = 0;
  await first.context().routeWebSocket(/\/socket\.io\//, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      if (String(message).includes('"game:move"')) moves++;
      if (held) held.push(() => server.send(message));
      else server.send(message);
    });
  });
  await first.reload(); // reconnects through the route
  await expect(first.locator('.tictactoe-cell')).toHaveCount(9);

  held = [];
  await first.getByRole('button', { name: 'Casella 1', exact: true }).click();
  // Nothing answers: the board fades and takes no more taps.
  await expect(first.getByText('Il server non risponde')).toBeVisible();
  for (const cell of [2, 3])
    await first.getByRole('button', { name: `Casella ${cell}`, exact: true }).click({ force: true });

  // Frames reach the route a moment after the tap: wait before counting.
  await first.waitForTimeout(500);
  // The connection comes back: only the first tap was sent.
  expect(moves).toBe(1);
  for (const send of held as (() => void)[]) send();
  held = null;
  await expect(second.locator('.tictactoe-cell:not(.mark-none)')).toHaveCount(1);
  await expect(first.getByText('Il server non risponde')).toHaveCount(0);
});

for (const { name, path } of [
  { name: 'the profile', path: '/account' },
  { name: 'the leaderboard', path: '/leaderboard' },
  { name: 'the home page', path: '/games' },
  { name: 'a section of the catalog', path: '/games/all' },
  { name: 'the page of a game', path: '/game/tictactoe' },
  { name: 'the marathon', path: '/marathon' },
  { name: 'the tournament', path: '/tournament' },
]) {
  test(`online room: friends can join while the host is on ${name}`, async ({ browser }) => {
    const anna = await (await browser.newContext()).newPage();
    await open(anna, '/game/tictactoe');
    await anna.getByLabel('Il tuo nome').fill('Anna');
    await anna.getByRole('button', { name: 'Crea una stanza' }).click();
    await expect(anna).toHaveURL(/\/room\/\w{4}$/);
    await expect(anna.locator('.players')).toContainText('Anna');
    const link = anna.url();

    // Within the app, then loading that page again: neither takes her out.
    await anna.evaluate((to) => {
      history.pushState(null, '', to);
      dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await expect(anna.locator('.players')).toHaveCount(0);
    await anna.reload();
    await ready(anna);

    const bruno = await (await browser.newContext()).newPage();
    await open(bruno, link);
    await bruno.getByRole('textbox').fill('Bruno');
    await bruno.getByRole('button', { name: 'Entra nella stanza' }).click();
    await expect(bruno.locator('.players')).toContainText('Anna');

    await anna.getByRole('link', { name: 'Torna alla stanza' }).click();
    await expect(anna).toHaveURL(link);
    await expect(anna.locator('.players')).toContainText('Bruno');
    await anna.getByRole('button', { name: 'Inizia la partita' }).click();
    await expect(bruno.locator('.tictactoe-cell')).toHaveCount(9);
  });
}

test('online room: leaving it on purpose still closes it', async ({ browser }) => {
  const anna = await (await browser.newContext()).newPage();
  await open(anna, '/game/tictactoe');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const link = anna.url();
  await anna.locator('.game-bar').getByRole('button', { name: 'Esci' }).click();
  await expect(anna).toHaveURL(/\/game\/tictactoe$/);
  await expect(anna.getByRole('link', { name: 'Torna alla stanza' })).toHaveCount(0);

  const bruno = await (await browser.newContext()).newPage();
  await open(bruno, link);
  await bruno.getByRole('textbox').fill('Bruno');
  await bruno.getByRole('button', { name: 'Entra nella stanza' }).click();
  await expect(bruno.getByText('Stanza non trovata')).toBeVisible();
});

for (const where of ['elsewhere', 'closed', 'on its page']) {
  test(`online room: another room from another tab takes the place of this one (${where})`, async ({ browser }) => {
    const anna = await (await browser.newContext()).newPage();
    await open(anna, '/game/tictactoe');
    await anna.getByLabel('Il tuo nome').fill('Anna');
    await anna.getByRole('button', { name: 'Crea una stanza' }).click();
    await expect(anna.locator('.players')).toContainText('Anna');
    const back = anna.getByRole('link', { name: 'Torna alla stanza' });
    if (where !== 'on its page') {
      await anna.goBack();
      await expect(back).toBeVisible();
    }
    if (where === 'closed') await anna.goto('about:blank');

    const tab = await anna.context().newPage();
    await open(tab, '/game/tictactoe');
    await tab.getByRole('button', { name: 'Crea una stanza' }).click();
    await expect(tab.locator('.players')).toContainText('Anna');
    if (where === 'closed') await open(anna, '/leaderboard');
    if (where === 'on its page') await anna.goBack();
    await expect(anna.locator('.players')).toHaveCount(0);
    await expect(back).toHaveCount(0);
    // The new room is still there.
    await tab.reload();
    await expect(tab.locator('.players')).toContainText('Anna');
  });
}
