import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('the site opens on the sections of the catalog', async ({ page }) => {
  await open(page, '/');
  await expect(page).toHaveURL(/\/games$/);
  await expect(page.locator('.section-card strong')).toHaveText([
    'Tutti i giochi',
    'Tavolo',
    'Carte e Dadi',
    'Arcade',
    'Casual',
    'Logica',
    'Maratona',
    'Torneo',
  ]);
});

test('a section shows only its games, and all the games are listed once', async ({ page }) => {
  await open(page, '/games');
  const names = page.locator('.game-card strong');
  await page.getByRole('link', { name: 'Carte e Dadi' }).click();
  await expect(page).toHaveURL(/\/games\/cards-dice$/);
  await expect(page.getByRole('link', { name: 'Briscola' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Scacchi' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Categorie' }).click();
  await page.getByRole('link', { name: 'Tutti i giochi' }).click();
  await expect(page.getByRole('link', { name: 'Briscola' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Scacchi' })).toBeVisible();
  const all = await names.allTextContents();
  expect(new Set(all).size).toBe(all.length);
});

test('filters are cleared in another section', async ({ page }) => {
  await open(page, '/games/logic');
  const search = page.getByRole('searchbox', { name: 'Cerca un gioco' });
  await search.fill('sudoku');
  await expect(page.locator('.game-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'Categorie' }).click();
  await page.getByRole('link', { name: 'Arcade' }).click();
  await expect(search).toHaveValue('');
});

test('the search and the filters stay in sight, and a new search shows its first game', async ({ page }) => {
  await open(page, '/games/all');
  await page.locator('.game-card').last().scrollIntoViewIfNeeded();
  const search = page.getByRole('searchbox', { name: 'Cerca un gioco' });
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Filtri' })).toBeInViewport({ ratio: 1 });
  // The games blur behind it only while it floats over them.
  await expect(page.locator('.catalog-filters')).toHaveClass(/stuck/);
  // Enough games to scroll: without going back up, the first would stay out of sight.
  await search.fill('a');
  await expect(page.locator('.game-card strong').first()).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.catalog-filters')).not.toHaveClass(/stuck/);
});

test('with the phone on its side, the whole filter panel can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 360 });
  await open(page, '/games/all');
  await page.locator('.game-card').last().scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Filtri' }).click();
  const show = page.getByRole('button', { name: /^Mostra \d+ giochi$/ });
  await show.scrollIntoViewIfNeeded();
  // Not exactly 1: scrolling stops at whole pixels.
  await expect(show).toBeInViewport({ ratio: 0.95 });
});

test('a section opens at the top, even from a card further down', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await open(page, '/games');
  const card = page.getByRole('link', { name: 'Logica' });
  await card.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await card.click();
  await expect(page).toHaveURL(/\/games\/logic$/);
  await expect(page.getByRole('heading', { name: 'Logica' })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// Chrome's "Touch to Search" panel is not in the test browser: check what keeps it closed.
test('a tap on plain text is handled, but the text can still be selected', async ({ page }) => {
  await open(page, '/');
  await page.evaluate(() => {
    window.addEventListener('click', (e) => {
      document.body.dataset.tapHandled = String(e.defaultPrevented);
    });
  });
  const text = page.getByText('A cosa vuoi giocare?');
  await text.tap();
  await expect(page.locator('body')).toHaveAttribute('data-tap-handled', 'true');
  await expect(text).not.toHaveCSS('user-select', 'none');
  await expect(page.getByRole('link', { name: 'Tutti i giochi' })).toHaveCSS('user-select', 'none');
});

test('the chosen order shows on the button and is kept after a reload', async ({ page }) => {
  await open(page, '/games/all');
  await page.getByRole('button', { name: 'Ordina: Più recenti' }).click();
  await page.getByRole('menuitemradio', { name: 'Ordine alfabetico' }).click();
  const button = page.getByRole('button', { name: 'Ordina: Ordine alfabetico' });
  await expect(button).toHaveText('Ordine alfabetico');
  await expect(page.locator('.game-card strong').first()).toHaveText('2048');
  await page.reload();
  await expect(button).toBeVisible();
  await expect(page.locator('.game-card strong').first()).toHaveText('2048');
});

test('favorites go first, except in the orders by games played', async ({ page }) => {
  await open(page, '/games/all');
  const first = page.locator('.game-card strong').first();
  await page.getByRole('button', { name: 'Aggiungi Tris ai preferiti' }).click();
  await expect(first).toHaveText('Tris');
  await page.getByRole('button', { name: 'Ordina: Più recenti' }).click();
  await page.getByRole('menuitemradio', { name: 'Più giocati da tutti' }).click();
  await expect(first).not.toHaveText('Tris');
  await page.getByRole('button', { name: 'Ordina: Più giocati da tutti' }).click();
  await page.getByRole('menuitemradio', { name: 'Più giocati da te' }).click();
  await expect(first).not.toHaveText('Tris');
  await page.getByRole('button', { name: 'Ordina: Più giocati da te' }).click();
  await page.getByRole('menuitemradio', { name: 'Ordine alfabetico' }).click();
  await expect(first).toHaveText('Tris');
});

test.describe('counts not ready', () => {
  // A service worker would hide the requests from `page.route`.
  test.use({ serviceWorkers: 'block' });

  test("the order by everyone's games is off until they are counted", async ({ page }) => {
    let ready = false;
    const hide = (m: string) => (ready ? m : m.replace(/"allPlays":\{[^}]*\}/g, '"allPlays":null'));
    await page.routeWebSocket(/socket\.io/, (ws) => {
      const server = ws.connectToServer();
      server.onMessage((m) => ws.send(typeof m === 'string' ? hide(m) : m));
    });
    // The first messages come over HTTP, until the WebSocket is open.
    await page.route(/socket\.io.*transport=polling/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: hide(await response.text()) });
    });
    await page.addInitScript(() => localStorage.setItem('veroplay:catalog-sort', 'popular'));
    await open(page, '/games/all');
    // The saved choice waits; meanwhile the newest come first.
    await page.getByRole('button', { name: 'Ordina: Più recenti' }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Più giocati da tutti' })).toBeDisabled();
    ready = true;
    await expect(page.getByRole('button', { name: 'Ordina: Più giocati da tutti' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('menuitemradio', { name: 'Più giocati da tutti', exact: true })).toBeEnabled();
    // A request may still be waiting for the server.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
});

test('a game page shows its rules', async ({ page }) => {
  await open(page, '/game/tictactoe');
  await expect(page.getByRole('heading', { name: 'Tris' })).toBeVisible();
  await page
    .getByRole('button', { name: /Regole/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('links with the old id of a game still open it', async ({ page }) => {
  for (const [old, current] of [
    ['/game/tris', '/game/tictactoe'],
    ['/game/forza4/cpu', '/game/line4/cpu'],
    ['/gioco/dama/locale', '/game/checkers/local'],
  ]) {
    await open(page, old);
    await expect(page).toHaveURL(current);
  }
  await expect(page.getByRole('heading', { name: 'Gioco non trovato' })).toHaveCount(0);
});
