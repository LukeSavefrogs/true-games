import { expect, type Locator, type Page, test } from '@playwright/test';
import { open } from './helpers';
import { openRoom, play, startTicTacToe } from './room';

/** The seconds on the clock in the bar. */
const seconds = (page: Page) => secondsIn(page.locator('.game-bar .game-clock'));

const secondsIn = async (clock: Locator) => {
  const [, m, s] = /(\d+):(\d\d)/.exec(await clock.innerText())!;
  return Number(m) * 60 + Number(s);
};

/** As when looking at another tab, or back at this one. */
const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((on) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('on the device, the clock stops while away and comes back after a reload', async ({ page }) => {
  await open(page, '/game/tictactoe/local');
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(2);
  await setHidden(page, true);
  await page.waitForTimeout(400);
  const before = await seconds(page);
  await page.waitForTimeout(2500);
  expect(await seconds(page)).toBe(before);
  await setHidden(page, false);
  await expect.poll(() => seconds(page)).toBeGreaterThan(before);
  await page.reload();
  await expect.poll(() => seconds(page)).toBeGreaterThan(before);
});

test('on the device, the end screen tells the length and a rematch starts from zero', async ({ page }) => {
  await open(page, '/game/tictactoe/local');
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(3);
  for (const cell of [1, 4, 2, 5, 3]) {
    await page.getByRole('button', { name: `Casella ${cell}`, exact: true }).click();
  }
  const end = page.locator('.end-screen');
  await expect(end).toContainText(/Durata della partita: 0:\d\d/);
  const length = await end.locator('.game-clock').innerText();
  await page.waitForTimeout(1500);
  await expect(end.locator('.game-clock')).toHaveText(length);
  await end.getByRole('button', { name: 'Rivincita' }).click();
  await expect.poll(() => seconds(page)).toBeLessThan(3);
});

test('alone, the clock stands still while the rules are open', async ({ page }) => {
  await open(page, '/game/solitaire/solo');
  await page.locator('.game-area .btn.primary').click();
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(1);
  await page.locator('.bar-avatars').click();
  await page.waitForTimeout(300);
  const before = await seconds(page);
  await page.waitForTimeout(2500);
  expect(await seconds(page)).toBe(before);
});

test('alone, the clock goes on while the player thinks', async ({ page }) => {
  await page.clock.install();
  await open(page, '/game/2048/solo');
  const arrows = async () => {
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  };
  await expect(page.locator('.game-bar .game-clock')).toBeVisible();
  await page.clock.runFor(3000);
  expect(await seconds(page)).toBe(0);
  await arrows();
  await page.clock.runFor(60_000);
  expect(await seconds(page)).toBeGreaterThanOrEqual(59);
});

test('on the device, the clock waits for the countdown of a duel', async ({ page }) => {
  await open(page, '/game/mole/local');
  await page.getByRole('button', { name: 'Inizia', exact: true }).click();
  await expect(page.locator('.mole-countdown')).toBeVisible();
  await expect(page.locator('.mole-countdown')).toHaveCount(0);
  expect(await seconds(page)).toBeLessThanOrEqual(1);
  await expect.poll(() => seconds(page)).toBeGreaterThanOrEqual(2);
});

test('online, the clock goes on while a player is away, and the end screen tells the length', async ({ browser }) => {
  const { anna, bruno, code, first, second } = await startTicTacToe(browser);
  await expect(anna.locator('.game-bar .game-clock')).toBeVisible();
  await bruno.goto('about:blank');
  await anna.waitForTimeout(3000);
  await open(bruno, `/room/${code}`);
  await expect.poll(() => seconds(bruno)).toBeGreaterThanOrEqual(3);
  expect(Math.abs((await seconds(anna)) - (await seconds(bruno)))).toBeLessThanOrEqual(1);
  for (const [i, cell] of [1, 4, 2, 5, 3].entries()) {
    await play(i % 2 ? second : first, i % 2 ? first : second, cell);
  }
  const lengths = [anna, bruno].map((p) => p.locator('.end-screen .game-clock'));
  for (const length of lengths) await expect(length).toContainText('Durata della partita');
  expect(await lengths[0].innerText()).toBe(await lengths[1].innerText());
});

test('online Sudoku: the table stops at the length the end screen tells', async ({ browser }) => {
  const { anna, bruno } = await openRoom(browser, 'sudoku');
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  const time = (page: Page) => secondsIn(page.locator('.sudoku-time'));
  await expect.poll(() => time(bruno)).toBeGreaterThanOrEqual(2);
  await expect(anna.locator('.game-bar .game-clock')).toHaveCount(0);

  // Five wrong numbers lose: a cell takes them until the right one.
  const end = anna.locator('.end-screen');
  for (let i = 0; i < 8 && !(await end.isVisible()); i++) {
    await anna.locator('.sudoku-board button:not(:has(.sudoku-value))').first().click();
    for (let digit = 1; digit <= 9; digit++) await anna.keyboard.press(String(digit));
    await anna.waitForTimeout(500);
  }
  for (const page of [anna, bruno]) {
    const length = page.locator('.end-screen .game-clock');
    await expect(length).toContainText('Durata della partita');
    expect(await time(page)).toBe(await secondsIn(length));
  }
});
