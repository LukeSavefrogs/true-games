import { expect, type Page, test } from '@playwright/test';
import type { LudoState } from '@veroplay/shared';
import { open } from './helpers';

test('Tris against the computer: the computer answers your move', async ({ page }) => {
  await open(page, '/game/tictactoe/cpu');
  const cells = page.locator('.tictactoe-cell');
  await expect(cells).toHaveCount(9);
  await page.getByRole('button', { name: 'Casella 5', exact: true }).click();
  // Your mark, then the computer's.
  await expect(page.locator('.tictactoe-cell:not(.mark-none)')).toHaveCount(2);
});

test('2048 alone: a move slides the tiles', async ({ page }) => {
  await open(page, '/game/2048/solo');
  const tiles = page.locator('.g2048-board .g2048-tile');
  await expect(tiles.first()).toBeVisible();
  const before = await tiles.evaluateAll((els) => els.map((e) => (e as HTMLElement).style.cssText).join('|'));
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  await expect
    .poll(() => tiles.evaluateAll((els) => els.map((e) => (e as HTMLElement).style.cssText).join('|')))
    .not.toBe(before);
});

test('a local game picks up where it was after a reload', async ({ page }) => {
  await open(page, '/game/tictactoe/cpu');
  await page.getByRole('button', { name: 'Casella 5', exact: true }).click();
  const marks = page.locator('.tictactoe-cell:not(.mark-none)');
  await expect(marks).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.tictactoe-cell')).toHaveCount(9);
  await expect(marks).toHaveCount(2);
});

test('starting another game asks first about a game left halfway', async ({ page }) => {
  await open(page, '/game/2048/solo');
  await expect(page.locator('.g2048-board .g2048-tile').first()).toBeVisible();
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  await open(page, '/game/tictactoe/cpu');
  await expect(page.getByRole('alertdialog', { name: 'Partita in sospeso' })).toBeVisible();
  await expect(page.locator('.tictactoe-cell')).toHaveCount(0);
  await page.getByRole('button', { name: 'Gioca comunque' }).click();
  await expect(page.locator('.tictactoe-cell')).toHaveCount(9);
});

/**
 * Counts the finished games the page tells the server about, by id: one sent
 * again (e.g. a fake clock ran past the wait for the reply) is saved once.
 */
function countReports(page: Page) {
  const ids = new Set<string>();
  const read = (sent: string) => {
    if (!sent.includes('"local:finished"')) return;
    for (const [, id] of sent.matchAll(/"id":"([0-9a-f]{24})"/g)) ids.add(id);
  };
  page.on('websocket', (ws) => ws.on('framesent', ({ payload }) => read(String(payload))));
  page.on('request', (r) => {
    if (r.url().includes('/socket.io/')) read(r.postData() ?? '');
  });
  return () => ids.size;
}

test('each game finished on the device is reported once, even after a reload', async ({ page }) => {
  const reports = countReports(page);
  const play = async () => {
    // Sent straight to the cells: a real click would wait for each turn's banner to go away.
    for (const n of [1, 4, 2, 5, 3])
      await page.getByRole('button', { name: `Casella ${n}`, exact: true }).dispatchEvent('click');
  };
  const rematch = page.getByRole('button', { name: 'Rivincita' });
  await open(page, '/game/tictactoe/local');
  await play();
  await expect.poll(reports).toBe(1);

  await page.reload();
  await expect(rematch).toBeVisible();
  await rematch.click();
  await play();
  // Not 3: the finished game wasn't reported again after the reload.
  await expect.poll(reports).toBe(2);
  // Going straight to another game's page, with the end screen still up, reports nothing.
  await page.evaluate(() => {
    history.pushState(null, '', '/game/chess/cpu');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(reports()).toBe(2);
});

test('a game whose end screen waits for an animation is reported once', async ({ page }) => {
  const reports = countReports(page);
  await page.clock.install();
  await open(page, '/game/rps/cpu');
  await page.getByRole('button', { name: 'Inizia' }).click();
  const rematch = page.getByRole('button', { name: 'Rivincita' });
  for (let i = 0; i < 60 && !(await rematch.isVisible()); i++) {
    const sign = page.locator('.rps-pick:enabled').first();
    if (await sign.isVisible()) await sign.click();
    await page.clock.runFor(2000);
  }
  await expect(rematch).toBeVisible();
  await page.waitForTimeout(500);
  expect(reports()).toBe(1);
});

test('a game that a reload throws away does not hide the next one', async ({ page }) => {
  const reports = countReports(page);
  await page.clock.install();
  for (const n of [1, 2]) {
    await open(page, '/game/mole/local');
    await page.getByRole('button', { name: 'Inizia' }).click();
    await page.clock.runFor(80_000);
    await expect(page.getByRole('button', { name: 'Rivincita' })).toBeVisible();
    await expect.poll(reports).toBe(n);
  }
});

test('on a phone, a game alone has the bar with its name, which opens the rules', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/game/sudoku/solo');
  const bar = page.getByRole('complementary', { name: 'Sudoku' });
  await expect(bar.locator('.bar-title')).toHaveText('Sudoku');
  await expect(page.getByRole('button', { name: "Disattiva l'audio" })).toHaveCount(1);
  await bar.locator('.bar-avatars').click();
  await bar.getByRole('button', { name: /Regole/ }).click();
  await expect(page.getByRole('dialog', { name: /Regole/ })).toBeVisible();
});

test('against the computer, the bar shows who plays', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/game/tictactoe/cpu');
  await expect(page.locator('.game-bar .bar-chips .seat')).toHaveText([/Tu/, /CPU/]);
});

test('on a phone, four players fit in the bar and a tap shows their names', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, '/game/goose/local');
  await page.getByRole('button', { name: '4', exact: true }).click();
  const bar = page.locator('.game-bar');
  await expect(bar.locator('.bar-chips .seat')).toHaveCount(4);
  await expect(page.locator('.seats')).toHaveCount(0);
  await expect(page.locator('.goose-dice')).toBeInViewport({ ratio: 1 });
  await bar.locator('.bar-avatars').click();
  await expect(bar.locator('.bar-list .seat-name').last()).toBeInViewport();
});

test('the result of Ludo waits for the last pawn to reach home', async ({ page }) => {
  await open(page, '/game/ludo/local');
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.locator('.ludo-roll:enabled').click();
  // Straight to the end: a 6 brings the last pawn home.
  await page.evaluate(() => {
    const key = Object.keys(sessionStorage).find((k) => sessionStorage.getItem(k)?.includes('"tokens"'))!;
    const state: LudoState = JSON.parse(sessionStorage.getItem(key)!);
    const end: LudoState = {
      ...state,
      turn: 0,
      dice: 6,
      sixes: 1,
      tokens: [
        [56, 56, 56, 50],
        [-1, -1, -1, -1],
      ],
    };
    sessionStorage.setItem(key, JSON.stringify(end));
  });
  await page.clock.install();
  await page.reload();
  const pawn = page.locator('.ludo-token.movable');
  await expect(pawn).toBeVisible();
  await page.clock.pauseAt(Date.now() + 60_000);
  await pawn.dispatchEvent('click');
  await expect(pawn).toHaveCount(0);
  const end = page.locator('.end-screen');
  await expect(end).toBeHidden();
  // One step at a time: each is drawn before the next.
  for (let i = 0; i < 10 && !(await end.isVisible()); i++) await page.clock.runFor(150);
  await expect(end).toBeVisible();
});

test('Solitaire alone: auto-complete sends the cards one by one, then shows the result', async ({ page }) => {
  await page.addInitScript(() => {
    // Suits: 0 hearts, 1 diamonds, 2 spades, 3 clubs. Down to the 9s, which are still in the stock.
    const card = (rank: number, suit: number) => suit * 13 + rank - 1;
    const run = (a: number, b: number) => ({
      down: [],
      up: [card(13, a), card(12, b), card(11, a), card(10, b)],
    });
    const empty = () => ({ down: [], up: [] });
    const board = {
      draw: 1,
      stock: [0, 1, 2, 3].map((suit) => card(9, suit)),
      waste: [],
      foundations: [8, 8, 8, 8],
      tableau: [run(0, 2), run(2, 0), run(1, 3), run(3, 1), empty(), empty(), empty()],
      score: 300,
      moves: 90,
      idleDraws: 0,
    };
    localStorage.setItem('veroplay:solitaire-game', JSON.stringify({ board, seconds: 60 }));
  });
  await open(page, '/game/solitaire/solo');
  await page.getByRole('button', { name: /Continua la partita/ }).click();
  const inColumns = page.locator('.sol-column .sol-face');
  await expect(inColumns).toHaveCount(16);
  await page.getByRole('button', { name: 'Completamento automatico' }).click();
  // Halfway: some cards are gone, the others still wait, and no result yet.
  await expect.poll(() => inColumns.count(), { intervals: [50] }).toBeLessThan(12);
  expect(await inColumns.count()).toBeGreaterThan(0);
  await expect(page.locator('.end-screen')).toHaveCount(0);
  await expect(page.locator('.end-screen')).toBeVisible();
  await expect(inColumns).toHaveCount(0);
});
