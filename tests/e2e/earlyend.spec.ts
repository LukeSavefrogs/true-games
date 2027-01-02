import { expect, test } from '@playwright/test';
import { openRoom } from './room';

for (const game of ['goose', 'scopa', 'burraco', 'ludo']) {
  test(`${game}: a draw offer is refused, then accepted`, async ({ browser }) => {
    const { anna, bruno } = await openRoom(browser, game);
    await anna.getByRole('button', { name: 'Inizia la partita' }).click();
    await anna.getByRole('button', { name: 'Proponi la patta' }).click();
    await expect(anna.getByText('Hai proposto la patta')).toBeVisible();
    await expect(bruno.getByText('Anna propone la patta')).toBeInViewport();
    // Still at hand after scrolling down, below the bar.
    await bruno.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const bar = (await bruno.locator('.game-bar').boundingBox())!;
    const offer = (await bruno.locator('.draw-offer').boundingBox())!;
    expect(offer.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    await expect(bruno.locator('.draw-offer')).toBeInViewport();
    await bruno.getByRole('button', { name: 'Rifiuta', exact: true }).click();
    await expect(anna.locator('.draw-offer')).toHaveCount(0);
    // Not again at once, but the other player can.
    await expect(anna.getByRole('button', { name: 'Proponi la patta' })).toBeDisabled();
    await bruno.getByRole('button', { name: 'Proponi la patta' }).click();
    await anna.getByRole('button', { name: 'Accetta', exact: true }).click();
    for (const page of [anna, bruno]) await expect(page.getByRole('button', { name: /Rivincita/ })).toBeVisible();
    await expect(anna.getByRole('button', { name: 'Arrenditi' })).toHaveCount(0);
  });
}

for (const game of ['goose', 'checkers', 'burraco']) {
  test(`${game}: resigning asks first, then the opponent wins`, async ({ browser }) => {
    const { anna, bruno } = await openRoom(browser, game);
    await anna.getByRole('button', { name: 'Inizia la partita' }).click();
    const resign = bruno.getByRole('button', { name: 'Arrenditi' });
    await resign.click();
    const dialog = bruno.getByRole('alertdialog');
    await dialog.getByRole('button', { name: /Annulla|Continua a giocare/ }).click();
    await expect(dialog).toHaveCount(0);
    await resign.click();
    await dialog.getByRole('button', { name: 'Arrenditi' }).click();
    await expect(anna.locator('.outcome-text')).toHaveText('Hai vinto!');
    await expect(bruno.getByText(/Ha vinto Anna/)).toBeVisible();
  });
}

test('short games have no buttons to end early', async ({ browser }) => {
  const { anna } = await openRoom(browser, 'tictactoe');
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  await expect(anna.locator('.tictactoe-cell')).toHaveCount(9);
  await expect(anna.getByRole('button', { name: /Arrenditi|Proponi la patta/ })).toHaveCount(0);
});
