import { expect, type Locator, type Page, test } from '@playwright/test';
import { open } from './helpers';

// How a card of the hand is played is the same in every game: a tap lifts it,
// a second tap or the table plays it, and it can be dragged onto the table.
const GAMES = [
  { id: 'briscola', start: '1', hand: '.bc-hand', table: '.bc-table' },
  { id: 'scopa', start: '1 avversario', hand: '.sp-hand', table: '.sp-board' },
  { id: 'rubamazzo', start: '1', hand: '.rm-hand', table: '.rm-table' },
  { id: 'scartino', start: '1', hand: '.sc-fan', table: '.sc-table' },
];

/** The first card that can be played now, drawing from the deck until there is one (Scartino). */
async function playableCard(page: Page, hand: string): Promise<Locator> {
  const cards = page.locator(`${hand} .card-grab`);
  const deck = page.locator('.sc-deck:enabled');
  await expect(async () => {
    if ((await cards.count()) === 0 && (await deck.count()) > 0) await deck.click({ timeout: 500 });
    await expect(cards.first()).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 30_000 });
  return page.locator(`${hand} [data-card="${await cards.first().getAttribute('data-card')}"]`);
}

/** Picks a capture or a colour, if the card needs one. */
async function choose(page: Page) {
  await page.waitForTimeout(200);
  const choice = page.locator('.sp-actions .btn.primary, .rm-options .btn, .sc-picker .sc-color').last();
  if (await choice.isVisible()) await choice.click();
}

async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 3, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
}

for (const { id, start, hand, table } of GAMES) {
  test(`${id}: a tap lifts the card, a second tap plays it`, async ({ page }) => {
    await open(page, `/game/${id}/cpu`);
    await page.getByRole('button', { name: start, exact: true }).click();
    const card = await playableCard(page, hand);
    await card.click();
    await expect(card).toHaveClass(/lifted/);
    await page.waitForTimeout(300);
    await expect(card).toBeVisible();
    await card.click();
    await choose(page);
    await expect(card).toHaveCount(0);
  });

  test(`${id}: a double click plays the card, unless there is something to choose`, async ({ page }) => {
    await open(page, `/game/${id}/cpu`);
    await page.getByRole('button', { name: start, exact: true }).click();
    const card = await playableCard(page, hand);
    await page.waitForTimeout(1000);
    const { width, height } = (await card.boundingBox())!;
    // Near the bottom: the first click lifts the card from under the pointer.
    await card.dblclick({ position: { x: width / 3, y: height - (id === 'scartino' ? 20 : 4) }, delay: 60 });
    const choices = page.locator('.sp-options .btn, .rm-options .btn, .sc-picker .sc-color');
    await expect.poll(async () => (await card.count()) === 0 || (await choices.count()) > 1).toBe(true);
  });

  test(`${id}: a card is dragged onto the table, not elsewhere`, async ({ page }) => {
    await open(page, `/game/${id}/cpu`);
    await page.getByRole('button', { name: start, exact: true }).click();
    const card = await playableCard(page, hand);
    await drag(page, card, card);
    await page.mouse.up();
    await expect(card).toBeVisible();
    await expect(page.locator('.card-ghost')).toHaveCount(0);

    await drag(page, card, page.locator(table));
    await expect(page.locator('.card-ghost')).toBeVisible();
    await page.mouse.up();
    await choose(page);
    await expect(card).toHaveCount(0);
  });
}

/** Drags with a finger: the browser may scroll instead, unlike with the mouse. */
async function swipe(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const at = (k: number) => ({
    x: a.x + a.width / 3 + (b.x + b.width / 2 - a.x - a.width / 3) * k,
    y: a.y + a.height / 2 + (b.y + b.height / 2 - a.y - a.height / 2) * k,
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] });
  for (let i = 1; i <= 10; i++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i / 10)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const { id, start, hand, table } of [GAMES[0], GAMES[3]]) {
  test(`${id}: a card is dragged with a finger`, async ({ page }) => {
    await open(page, `/game/${id}/cpu`);
    await page.getByRole('button', { name: start, exact: true }).click();
    const card = await playableCard(page, hand);
    await page.waitForTimeout(1000);
    await swipe(page, card, page.locator(table));
    await choose(page);
    await expect(card).toHaveCount(0);
  });
}

test('briscola: with a card lifted, a tap on the table plays it', async ({ page }) => {
  await open(page, '/game/briscola/cpu');
  await page.getByRole('button', { name: '1', exact: true }).click();
  const card = await playableCard(page, '.bc-hand');
  await card.click();
  await page.locator('.bc-trick').click();
  await expect(card).toHaveCount(0);
});

test('Change!: the card drawn is dragged onto one of yours', async ({ page }) => {
  await open(page, '/game/kaboo/cpu');
  await page.getByRole('button', { name: '1 contro 1', exact: true }).click();
  const mine = page.locator('.kb-player.me button.kb-slot');
  for (let i = 0; i < 2; i++) await mine.nth(i).click({ timeout: 15_000 });
  await page.locator('[data-kb="deck"]:enabled').click({ timeout: 30_000 });
  const held = page.locator('[data-kb="held"].card-grab');
  await expect(held).toBeVisible();
  await page.waitForTimeout(1000);
  await drag(page, held, mine.first());
  await expect(mine.first()).toHaveClass(/picked/);
  await page.mouse.up();
  await expect(held).toHaveCount(0);
  await expect(page.locator('.kb-note')).toContainText(/tieni la carta|prende/i);
});

test('Habanero: a tap opens the card, a tap on the big card plays it', async ({ page }) => {
  await open(page, '/game/habanero/cpu');
  await page.getByRole('button', { name: '1 contro 1', exact: true }).click();
  const card = page.locator('.hb-slot.playable').first();
  const draw = page.locator('.hb-draw');
  const pass = page.locator('.hb-pass:enabled');
  // Your turn, with a card to play: until then let the others' cards pass, and draw.
  await expect(async () => {
    if (await pass.isVisible()) await pass.click({ timeout: 500 });
    await expect(draw).toBeVisible({ timeout: 500 });
    if ((await card.count()) === 0) await draw.click({ timeout: 500 });
    await expect(card).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 40_000 });
  await card.click();
  await page.locator('.hb-open-card').click();
  await expect(page.locator('.hb-detail')).toHaveCount(0);
});
