import { expect, test, type WebSocketRoute } from '@playwright/test';
import { open } from './helpers';
import { play, startTicTacToe } from './room';

test('winning a game shows the missions it completed, one at a time', async ({ browser }) => {
  const { first, second } = await startTicTacToe(browser);
  await play(first, second, 1);
  await play(second, first, 4);
  await play(first, second, 2);
  await play(second, first, 5);
  await first.getByRole('button', { name: 'Casella 3', exact: true }).click();

  // At least the timed challenge: the game took less than a minute.
  const toast = first.locator('.mission-toast');
  await expect(toast).toHaveCount(1);
  await expect(toast).toContainText('Missione completata!');
  // Guests have no profile to see it in.
  await expect(toast.getByRole('button', { name: 'Vai alla missione' })).toHaveCount(0);
});

test('a completed mission opens in the profile, and the next one takes its place', async ({ page }) => {
  let socket!: WebSocketRoute;
  await page.routeWebSocket(/socket\.io/, (ws) => {
    socket = ws;
    ws.connectToServer();
  });
  const name = `mia${Math.random().toString(36).slice(2, 7)}`;
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.9.${Math.floor(Math.random() * 250)}.7` });
  await open(page, '/account');
  await page.getByRole('tab', { name: 'Registrati' }).click();
  await page.locator('#username').fill(name);
  await page.locator('#email').fill(`${name}@example.com`);
  await page.locator('#new-password').fill('password-mia');
  await page.getByRole('button', { name: 'Crea account' }).click();
  await expect(page).toHaveURL(/\/games$/);

  const completed = ['master-chess', 'wins-20', 'solo-snake-best-20', 'fast-ludo'];
  socket.send(`42${JSON.stringify(['missions:changed', { completed }])}`);
  const toast = page.locator('.mission-toast');
  await expect(toast).toHaveCount(1);
  await expect(toast).toContainText('Scacchi');
  await toast.getByRole('button', { name: 'Chiudi' }).click();
  await expect(toast).toContainText('20 partite');
  await expect(toast).toHaveCount(1);

  // A swipe closes it too.
  const box = (await toast.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(toast).toContainText('Snake');
  await expect(toast).toHaveCount(1);

  await toast.getByRole('button', { name: 'Vai alla missione' }).click();
  await expect(page).toHaveURL(/\/account$/);
  const found = page.locator('.mission.found');
  await expect(found).toBeInViewport();
  await expect(found).toContainText('20 frutti');
  await expect(toast).toContainText('Ludo');

  // From the profile too.
  await toast.getByRole('button', { name: 'Vai alla missione' }).click();
  await expect(found).toContainText('Ludo');
  await expect(found).toBeInViewport();
  await expect(toast).toHaveCount(0);
  // A new language changes the messages on the screen too.
  const from = { name: 'Vera', avatar: null };
  socket.send(`42${JSON.stringify(['friends:invited', { code: 'ABCD', gameId: 'tictactoe', from }])}`);
  const invite = page.locator('.toast');
  await expect(invite.getByRole('button', { name: 'Accetta' })).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(invite.getByRole('button', { name: 'Accept' })).toBeVisible();
});
