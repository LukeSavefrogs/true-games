import { expect, type Page, test } from '@playwright/test';
import type { BlocksLevel, BlocksState } from '@veroplay/shared';
import { open, ready } from './helpers';

/** Starts a game with a stopped clock, so pieces fall only when the test wants. */
async function start(page: Page, controls: 'Swipe' | 'Tasti' = 'Swipe') {
  await page.clock.install();
  await open(page, '/game/blocks/solo');
  await page.getByRole('button', { name: controls }).click();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.blocks-well')).toBeVisible();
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
});

test('Block Rain: a held arrow takes the piece to the wall and stops when released', async ({ page }) => {
  await start(page);
  // A row down first: just entered, only the bottom row of the piece shows.
  await page.keyboard.press('ArrowDown');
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

test('Block Rain: leaving halfway keeps a new record and sends it once', async ({ page }) => {
  const sent = new Set<string>();
  const read = (data: string) => {
    if (data.includes('"solo:finished"')) for (const [, id] of data.matchAll(/"id":"([^"]+)"/g)) sent.add(id);
  };
  page.on('websocket', (ws) => ws.on('framesent', ({ payload }) => read(String(payload))));
  page.on('request', (r) => {
    if (r.url().includes('/socket.io/')) read(r.postData() ?? '');
  });
  await start(page);
  await page.keyboard.press(' ');
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.evaluate(() => {
    history.pushState(null, '', '/game/chess/cpu');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.locator('.blocks-well')).toHaveCount(0);
  // Sending waits for the connection, which has its own timers.
  await expect
    .poll(async () => {
      await page.clock.runFor(500);
      return sent.size;
    })
    .toBe(1);
  const best = await page.evaluate(() => {
    const saved: Partial<Record<BlocksLevel, number>> = JSON.parse(localStorage.getItem('veroplay:blocks-best')!);
    return saved.easy;
  });
  expect(best).toBeGreaterThan(0);
});

for (const controls of ['Swipe', 'Tasti'] as const) {
  test(`Block Rain: a piece is kept aside once per piece (${controls})`, async ({ page }) => {
    await start(page, controls);
    const hold = page.locator('.blocks-hold');
    await expect(hold).toHaveText('Tieni');
    await expect(hold.locator('.blk')).toHaveCount(0);
    await hold.click();
    await expect(hold.locator('.blk')).toHaveCount(4);
    await expect(hold).toHaveText('Scambia');
    await expect(hold).toBeDisabled();
    await page.keyboard.press(' ');
    await expect(hold).toBeEnabled();
    await page.keyboard.press('c');
    await expect(hold).toBeDisabled();
  });
}

/** One hard drop away from completing the bottom row, with 9 lines done. */
async function almostLine(page: Page, more: Partial<BlocksState> = {}) {
  await start(page);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.evaluate((more) => {
    const key = Object.keys(sessionStorage).find((k) => k.endsWith('game/state'))!;
    const s: BlocksState = JSON.parse(sessionStorage.getItem(key)!);
    s.board[s.board.length - 1] = [1, 1, 1, 0, 0, 0, 0, 1, 1, 1];
    s.piece = { kind: 'I', rot: 0, x: 3, y: 1 };
    s.queue = ['T', ...s.queue];
    s.lines = 9;
    s.pieces = 5;
    sessionStorage.setItem(key, JSON.stringify({ ...s, ...more }));
  }, more);
  await page.reload();
  await ready(page);
  // The stopped clock also stops the timers that bring the game on screen: it goes on until then (the game is paused).
  const resume = page.getByRole('button', { name: 'Riprendi' });
  await expect(async () => {
    await page.clock.runFor(500);
    await expect(resume).toBeVisible({ timeout: 500 });
  }).toPass();
  await resume.click();
}

test('Block Rain: a tap on Hold while a line disappears swaps the next piece, even after a swap', async ({ page }) => {
  await almostLine(page, { hold: 'Z', swapped: true });
  await page.keyboard.press(' ');
  await expect(page.locator('.clearing').first()).toBeVisible();
  const hold = page.locator('.blocks-hold');
  await hold.dispatchEvent('pointerdown');
  await page.clock.runFor(300);
  await expect(page.locator('.clearing')).toHaveCount(0);
  await expect(hold.locator('.blk-T')).toHaveCount(4);
});

test('Block Rain: Shift holds the piece but Shift+Tab does not, and the box keeps the focus', async ({ page }) => {
  await start(page);
  const hold = page.locator('.blocks-hold');
  await page.keyboard.down('Shift');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Shift');
  await expect(hold).toHaveText('Tieni');
  await hold.focus();
  await page.keyboard.press('Shift');
  await expect(hold).toHaveText('Scambia');
  await expect(hold).toBeDisabled();
  await expect(hold).toBeFocused();
});

test('Block Rain: with swipes, a button drops the piece at once', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Fai cadere' }).click();
  await expect(page.locator('.blocks-well .blk:not(.live, .blk-ghost)')).toHaveCount(4);
});

test('Block Rain: a completed line shows its points', async ({ page }) => {
  await almostLine(page);
  await page.keyboard.press(' ');
  await expect(page.locator('.blocks-gain')).toContainText('+100');
  await expect(page.locator('.blocks-gain')).toContainText('Livello 2!');
});

test('Block Rain: while a line disappears, presses are kept for the next piece but repeats are not', async ({
  page,
}) => {
  await almostLine(page);
  await page.keyboard.press(' ');
  await expect(page.locator('.clearing').first()).toBeVisible();
  // Held for most of the flash, then released: one column, not one for every repeat.
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(240);
  await page.keyboard.up('ArrowLeft');
  await page.clock.runFor(60);
  await expect(page.locator('.clearing')).toHaveCount(0);
  await expect.poll(() => column(page)).toBe(2);
});

for (const [width, height] of [
  [360, 640],
  [740, 360],
  [568, 320],
]) {
  test(`Block Rain: the well and the buttons fit in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, 'Tasti');
    for (const part of ['.blocks-frame', '.blocks-pad', '.blocks-stop', '.blocks-hold', '.blocks-bar'])
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
  });
  test(`Block Rain: the well and the buttons for swipes fit in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page);
    for (const part of ['.blocks-frame', '.blocks-fast', '.blocks-drop', '.blocks-stop', '.blocks-hold', '.blocks-bar'])
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
  });
}
