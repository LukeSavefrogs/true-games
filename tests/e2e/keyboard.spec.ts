import { expect, type Locator, test, type WebSocketRoute } from '@playwright/test';
import { open } from './helpers';

/** The element is, or holds, the one with the focus. */
const hasFocus = (l: Locator) => expect.poll(() => l.evaluate((el) => el.contains(document.activeElement))).toBe(true);

test('a window keeps the focus inside and gives it back when closed', async ({ page }) => {
  await open(page, '/game/tictactoe');
  const rules = page.getByRole('button', { name: /Regole/ }).first();
  await rules.focus();
  await page.keyboard.press('Enter');
  const window = page.getByRole('dialog');
  await expect(window).toBeVisible();
  await hasFocus(window);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    await hasFocus(window);
  }
  await page.keyboard.press('Escape');
  await expect(window).toHaveCount(0);
  await expect(rules).toBeFocused();
});

test('with the rules open the arrows do not move the game under them', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page, '/game/2048/solo');
  const tiles = page.locator('.g2048-board .g2048-tile');
  await expect(tiles.first()).toBeVisible();
  const places = () => tiles.evaluateAll((els) => els.map((e) => (e as HTMLElement).style.cssText).join('|'));
  const before = await places();
  const press = async () => {
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  };
  await page.getByRole('button', { name: /Regole/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await press();
  await page.waitForTimeout(400);
  expect(await places()).toBe(before);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await press();
  await expect.poll(places).not.toBe(before);
});

test('the order of the games is chosen with the keyboard', async ({ page }) => {
  await open(page, '/games/all');
  await page.getByRole('button', { name: 'Ordina: Più recenti' }).focus();
  await page.keyboard.press('Enter');
  const item = page.getByRole('menuitemradio', { name: 'Ordine alfabetico' });
  await expect(item).toBeVisible();
  for (let i = 0; i < 5 && (await item.getAttribute('data-highlighted')) === null; i++)
    await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(item).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ordina: Ordine alfabetico' })).toBeFocused();
});

test('the rules of a game are set with the keyboard', async ({ page }) => {
  await open(page, '/game/chess/cpu');
  const list = page.getByRole('combobox').first();
  const before = await list.textContent();
  await list.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press(before === (await page.getByRole('option').first().textContent()) ? 'ArrowDown' : 'Home');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(list).not.toHaveText(before!);

  const setting = page.getByRole('switch').first();
  const on = await setting.getAttribute('aria-checked');
  await setting.focus();
  await page.keyboard.press('Space');
  await expect(setting).not.toHaveAttribute('aria-checked', on!);
  // Its text is a target too, once per tap.
  await page.locator('.game-option', { has: setting }).locator('span').last().click();
  await expect(setting).toHaveAttribute('aria-checked', on!);
});

for (const how of ['the button', 'Enter'])
  test(`forms are sent with ${how}`, async ({ page }) => {
    const send = async (field: Locator, button: string) => {
      if (how === 'Enter') await field.press('Enter');
      else await page.getByRole('button', { name: button, exact: true }).click();
    };
    await open(page, '/account');
    await page.locator('#login').fill('nessuno');
    await page.locator('#password').fill('sbagliata');
    await send(page.locator('#password'), 'Accedi');
    await expect(page.locator('.error')).toBeVisible();

    await open(page, '/game/tictactoe');
    await page.getByLabel('Il tuo nome').fill('Anna');
    const code = page.getByPlaceholder('CODICE');
    await code.fill('zzzz');
    await send(code, 'Entra');
    await expect(page).toHaveURL(/\/room\/ZZZZ$/);

    // A room that isn't there: another code can be tried.
    await open(page, '/watch/YYYY');
    await code.fill('zzzz');
    await send(code, 'Guarda');
    await expect(page).toHaveURL(/\/watch\/ZZZZ$/);
  });

test.describe('without connection', () => {
  // A service worker would hide the requests from `page.route`.
  test.use({ serviceWorkers: 'block' });

  test('a window of the game open when the connection is lost sends no moves', async ({ page: anna, browser }) => {
    let down = false;
    const sockets: WebSocketRoute[] = [];
    await anna.routeWebSocket(/socket\.io/, (ws) => {
      if (down) return void ws.close();
      ws.connectToServer();
      sockets.push(ws);
    });
    await anna.route(/socket\.io/, (route) => (down ? route.abort() : route.continue()));

    await open(anna, '/game/chess');
    await anna.getByLabel('Il tuo nome').fill('Anna');
    await anna.getByRole('button', { name: 'Crea una stanza' }).click();
    await expect(anna).toHaveURL(/\/room\/\w{4}$/);
    const bruno = await (await browser.newContext()).newPage();
    await open(bruno, new URL(anna.url()).pathname);
    await bruno.getByRole('textbox').first().fill('Bruno');
    await bruno.getByRole('textbox').first().press('Enter');
    await expect(anna.getByText('Bruno')).toBeVisible();
    await anna.getByRole('button', { name: 'Inizia la partita' }).click();

    await anna.getByRole('button', { name: /Abbandona/ }).click();
    const window = anna.getByRole('alertdialog');
    await expect(window).toBeVisible();
    await expect(window.locator('[inert]')).toHaveCount(0);
    down = true;
    for (const ws of sockets) await ws.close();
    await expect(window.locator('[inert]')).toHaveCount(1);
    await anna.keyboard.press('Escape');
    await expect(window).toHaveCount(0);
    await bruno.context().close();
  });
});
