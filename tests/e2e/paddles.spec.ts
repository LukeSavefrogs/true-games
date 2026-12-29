import { type Browser, expect, type Page, test } from '@playwright/test';
import { open, ready } from './helpers';

async function start(page: Page, mode: 'cpu' | 'local') {
  await open(page, `/game/paddles/${mode}`);
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.pd-field canvas')).toHaveCount(1);
}

/** The points of both players, added up. */
const points = async (page: Page) =>
  (await page.locator('.game-bar .seat-value').allTextContents()).reduce((sum, text) => sum + Number(text), 0);

test('Paddles: points come against the CPU, and a reload keeps them', async ({ page }) => {
  await start(page, 'cpu');
  // Kept in a corner, the paddle misses the ball sooner or later.
  await page.keyboard.down('ArrowLeft');
  await expect.poll(() => points(page), { timeout: 40_000 }).toBeGreaterThan(0);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'In pausa' })).toBeVisible();
  const before = await points(page);
  // Longer than a serve takes to get to the end of the field.
  await page.waitForTimeout(3000);
  expect(await points(page)).toBe(before);
  await page.reload();
  await ready(page);
  await expect(page.locator('.pd-field canvas')).toHaveCount(1);
  expect(await points(page)).toBe(before);
});

test('Paddles: two players on the same device play to the end and start again', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '/game/paddles/local');
  await page.getByRole('combobox', { name: 'Punti per vincere' }).click();
  await page.getByRole('option', { name: /5 punti/ }).click();
  await page.getByRole('combobox', { name: 'Stile del campo' }).click();
  await page.getByRole('option', { name: 'Classico' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.pd-frame.pd-classic canvas')).toHaveCount(1);
  // Both in the same corner.
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('a');
  const again = page.getByRole('button', { name: 'Rivincita' });
  await expect(again).toBeVisible({ timeout: 100_000 });
  await again.click();
  await expect(again).toHaveCount(0);
  await expect.poll(() => points(page)).toBe(0);
});

async function room(browser: Browser) {
  const anna = await (await browser.newContext()).newPage();
  const bruno = await (await browser.newContext()).newPage();
  await open(anna, '/game/paddles');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const code = anna.url().split('/').pop()!;
  await open(bruno, '/game/paddles');
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(code);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(anna.getByText('Bruno')).toBeVisible();
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  return { anna, bruno };
}

test('Paddles online: both see the same points', async ({ browser }) => {
  const { anna, bruno } = await room(browser);
  for (const page of [anna, bruno]) {
    await expect(page.locator('.pd-field canvas')).toHaveCount(1);
    await page.keyboard.down('ArrowLeft');
  }
  await expect.poll(() => points(anna), { timeout: 40_000 }).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const [a, b] = await Promise.all([points(anna), points(bruno)]);
      return a === b && a > 0;
    })
    .toBe(true);
});

for (const [width, height] of [
  [360, 640],
  [740, 360],
  [568, 320],
]) {
  test(`Paddles: the field fits in ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, 'cpu');
    for (const part of ['.pd-frame', '.pd-stop']) await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
  });
}
