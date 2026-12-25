import { expect, type Page, test } from '@playwright/test';
import { open, ready } from './helpers';

/** Starts a game with a stopped clock, so pieces fall only when the test wants. */
async function start(page: Page, controls: 'Swipe' | 'Tasti' = 'Swipe') {
  await page.clock.install();
  await open(page, '/game/blocks/solo');
  await page.getByRole('button', { name: controls }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.blocks-well')).toBeVisible();
  await page.clock.pauseAt(Date.now() + 60_000);
  // The jump of the clock may have moved the piece: start again from the pause.
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Nuova partita' }).click();
}

/** Column of the leftmost square of the falling piece. */
const column = (page: Page) =>
  page
    .locator('.blocks-well')
    .evaluate((well) => Math.min(...[...well.children].flatMap((c, i) => (c.matches('.live') ? [i % 10] : []))));

test('Block Rain: the pause button stops the game and its menu changes the controls', async ({ page }) => {
  await start(page);
  const pause = page.getByRole('button', { name: 'Pausa' });
  await pause.click();
  await expect(page.getByRole('heading', { name: 'In pausa' })).toBeVisible();
  await expect(pause).toBeDisabled();
  await page.getByRole('button', { name: 'Tasti' }).click();
  await page.getByRole('button', { name: 'Riprendi' }).click();
  await expect(page.getByRole('group', { name: 'Comandi' })).toBeVisible();
  await expect(pause).toBeEnabled();
  await pause.click();
  await page.getByRole('button', { name: 'Cambia difficoltà' }).click();
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
});

test('Block Rain: a held arrow takes the piece to the wall and stops when released', async ({ page }) => {
  await start(page);
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(500);
  await expect.poll(() => column(page)).toBe(0);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(400);
  await expect.poll(() => column(page)).toBe(1);
});

test('Block Rain: a slow drag can end with a quick swipe down, which drops the piece', async ({ page }) => {
  await start(page);
  const well = (await page.locator('.blocks-well').boundingBox())!;
  const x = well.x + well.width / 2;
  const y = well.y + 40;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 15);
  await page.clock.runFor(600);
  await expect(page.locator('.blocks-well .blk:not(.live, .blk-ghost)')).toHaveCount(0);
  await page.mouse.move(x, y + 20);
  await page.clock.runFor(50);
  await page.mouse.move(x, y + 100);
  await page.mouse.up();
  await expect(page.locator('.blocks-well .blk:not(.live, .blk-ghost)')).toHaveCount(4);
});

test('Block Rain: a completed line shows its points', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Pausa' }).click();
  // The bottom row misses just the squares of a flat I piece, with 9 lines done.
  await page.evaluate(() => {
    const key = Object.keys(sessionStorage).find((k) => k.endsWith('game/state'))!;
    const s = JSON.parse(sessionStorage.getItem(key)!);
    s.board[s.board.length - 1] = [1, 1, 1, 0, 0, 0, 0, 1, 1, 1];
    s.piece = { kind: 'I', rot: 0, x: 3, y: 1 };
    s.lines = 9;
    s.pieces = 5;
    sessionStorage.setItem(key, JSON.stringify(s));
  });
  await page.reload();
  await ready(page);
  await page.getByRole('button', { name: 'Riprendi' }).click();
  await page.keyboard.press(' ');
  await expect(page.locator('.blocks-gain')).toContainText('+100');
  await expect(page.locator('.blocks-gain')).toContainText('Livello 2!');
});

for (const [width, height] of [
  [360, 640],
  [740, 360],
  [568, 320],
]) {
  test(`Block Rain: the well and the buttons fit in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, 'Tasti');
    for (const part of ['.blocks-frame', '.blocks-pad', '.blocks-stop', '.blocks-bar'])
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
  });
  test(`Block Rain: the well and the button to go faster fit in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page);
    for (const part of ['.blocks-frame', '.blocks-fast', '.blocks-stop', '.blocks-bar'])
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
  });
}
