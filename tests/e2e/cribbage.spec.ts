import { expect, type Page, test } from '@playwright/test';
import { open } from './helpers';
import { openRoom } from './room';

/** Puts the first two cards in the crib. */
async function discard(page: Page) {
  const cards = page.locator('.cb-hand-card');
  await expect(cards).toHaveCount(6);
  const button = page.getByRole('button', { name: 'Metti nel crib' });
  await expect(button).toBeDisabled();
  await cards.nth(0).click();
  await cards.nth(1).click();
  await button.click();
  await expect(cards).toHaveCount(4);
}

/** Plays the first card that can be played, whenever there is one, until the hands are counted. */
async function playHand(...pages: Page[]) {
  await expect(async () => {
    for (const page of pages) {
      const card = page.locator('.cb-hand-card.playable').first();
      if (await card.isVisible()) await card.click({ timeout: 1000 }).catch(() => {});
    }
    await expect(pages[0].locator('.cb-show')).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 90_000, intervals: [200] });
}

test('a hand against the computer, from the crib to the three counts', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '/game/cribbage/cpu');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await discard(page);
  await expect(page.getByText('Conteggio:')).toBeVisible();
  await playHand(page);
  // You didn't deal: your hand first, then the CPU's hand and its crib.
  for (const title of ['La tua mano', 'Mano di CPU', 'Crib di CPU']) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.getByRole('button', { name: /Continua|Prossima mano/ }).click();
  }
  await expect(page.locator('.cb-hand-card')).toHaveCount(6);
  await expect(page.getByText('Scegli 2 carte per il tuo crib')).toBeVisible();
});

test('an online hand between two players', async ({ browser }) => {
  test.setTimeout(150_000);
  const { anna, bruno } = await openRoom(browser, 'cribbage');
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  await discard(anna);
  await expect(anna.getByText('Bruno sta scegliendo le carte…')).toBeVisible();
  await discard(bruno);
  await playHand(anna, bruno);
  await expect(bruno.locator('.cb-show')).toBeVisible();
  await expect(anna.locator('.cb-total')).toHaveText((await bruno.locator('.cb-total').textContent())!);

  // The count goes on when both are ready.
  await anna.getByRole('button', { name: 'Continua' }).click();
  await expect(anna.getByText('Aspettando Bruno…').or(anna.getByText('In attesa di Bruno…'))).toBeVisible();
  const title = await bruno.locator('.cb-show h3').textContent();
  await bruno.getByRole('button', { name: 'Continua' }).click();
  await expect(bruno.locator('.cb-show h3')).not.toHaveText(title!);
});
