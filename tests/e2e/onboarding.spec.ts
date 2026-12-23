import { expect, type Page, test } from '@playwright/test';
import { open } from './helpers';

/** Signs up a new user, from an address of its own (sign-ups are limited per IP). */
async function register(page: Page) {
  const name = `nuovo${Math.random().toString(36).slice(2, 7)}`;
  const ip = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join('.');
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip });
  await open(page, '/account');
  await page.getByRole('tab', { name: 'Registrati' }).click();
  await page.locator('#username').fill(name);
  await page.locator('#email').fill(`${name}@example.com`);
  await page.locator('#new-password').fill('password-nuovo');
  await page.getByRole('button', { name: 'Crea account' }).click();
  await expect(page).toHaveURL(/\/games$/);
}

const invite = (page: Page) => page.getByText('Ti diamo il benvenuto su TRUESAVE!');
const tour = (page: Page, title: string) => page.getByRole('dialog', { name: title });

/** The element the tour lights up is on the screen, with the window of the tour. */
async function lit(page: Page, title: string, selector: string) {
  await expect(tour(page, title)).toBeInViewport({ ratio: 1 });
  await expect(page.locator(selector)).toHaveClass(/driver-active-element/);
  await expect(page.locator(selector)).toBeInViewport();
}

test('a new account sets itself up and takes the tour', async ({ page }) => {
  await register(page);
  await expect(invite(page)).toBeVisible();
  await page.getByRole('button', { name: 'Iniziamo' }).click();

  const setup = page.getByRole('dialog');
  await expect(setup.getByRole('heading', { name: 'Scegli il tuo avatar' })).toBeFocused();
  await setup.getByRole('button', { name: 'Gatto' }).click();
  await expect(setup.getByRole('button', { name: 'Gatto' })).toHaveAttribute('aria-pressed', 'true');

  // Closed halfway: the invite is still there.
  await page.keyboard.press('Escape');
  await expect(setup).toHaveCount(0);
  await page.getByRole('button', { name: 'Iniziamo' }).click();

  await setup.getByRole('button', { name: 'Avanti' }).click();
  await expect(setup.getByRole('heading', { name: 'Chi può trovarti?' })).toBeFocused();
  await setup.getByRole('button', { name: 'Privato' }).click();
  await expect(setup.getByRole('button', { name: 'Privato' })).toHaveAttribute('aria-pressed', 'true');

  // Installing and notifications depend on the browser.
  const start = setup.getByRole('button', { name: 'Inizia il giro' });
  for (let i = 0; i < 3 && !(await start.isVisible()); i++) await setup.getByRole('button', { name: 'Avanti' }).click();
  await start.click();

  const next = () => page.getByRole('button', { name: 'Avanti' }).click();
  await lit(page, 'I giochi', '.section-card.all');
  await expect(invite(page)).toHaveCount(0);
  await next();
  await lit(page, 'Maratona e Torneo', '.section-modes');
  await next();
  await expect(page).toHaveURL(/\/games\/all$/);
  await lit(page, 'Trova un gioco', '.catalog-filters');
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(page).toHaveURL(/\/games$/);
  await lit(page, 'Maratona e Torneo', '.section-modes');
  await next();
  await lit(page, 'Trova un gioco', '.catalog-filters');
  await next();
  await expect(page).toHaveURL(/\/game\/tris$/);
  await lit(page, 'Gioca con gli amici', '.game-play > :last-child');
  await next();
  await lit(page, 'La classifica', '.topbar a[href="/leaderboard"]');
  await next();
  await lit(page, 'Il tuo menu', '.account-toggle');
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.locator('.driver-popover')).toHaveCount(0);
  await expect(page).toHaveURL(/\/games$/);

  // Neither the invite nor the tour come back.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A cosa vuoi giocare?' })).toBeVisible();
  await expect(page.locator('.loading-screen')).toHaveCount(0);
  await expect(invite(page)).toHaveCount(0);
  await expect(page.locator('.driver-popover')).toHaveCount(0);
  await open(page, '/account');
  await expect(page.getByRole('button', { name: 'Privato' })).toHaveAttribute('aria-pressed', 'true');
});

test('the invite can be turned down for good', async ({ page }) => {
  await register(page);
  await page.getByRole('button', { name: 'No, grazie' }).click();
  await expect(invite(page)).toHaveCount(0);
  await open(page, '/games');
  await expect(page.getByRole('heading', { name: 'A cosa vuoi giocare?' })).toBeVisible();
  await expect(invite(page)).toHaveCount(0);
});

test('installing and notifications are offered where the browser has them', async ({ page }) => {
  // A headless browser always says they are blocked.
  await page.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => 'default' }));
  await register(page);
  // The browser says the app can be installed.
  await page.evaluate(() => {
    const choice = { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'accepted' }) };
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), choice));
  });
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.getByRole('button', { name: 'Iniziamo' }).click();
  const setup = page.getByRole('dialog');
  const next = setup.getByRole('button', { name: 'Avanti' });
  await next.click();
  await next.click();
  await expect(setup.getByRole('heading', { name: "Installa l'app" })).toBeVisible();
  await setup.getByRole('button', { name: 'Installa', exact: true }).click(); // accepted: on to the next step
  await expect(setup.getByRole('heading', { name: 'Attiva le notifiche' })).toBeVisible();
  await expect(setup.getByRole('switch', { name: /Notifiche su questo dispositivo/ })).toBeEnabled();
  await next.click();
  await setup.getByRole('button', { name: 'Salta' }).click();
  await expect(setup).toHaveCount(0);

  // Left off here: the home doesn't ask for them again right away.
  await open(page, '/games');
  await expect(page.getByRole('heading', { name: 'A cosa vuoi giocare?' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.locator('.banner')).toHaveCount(0);
});

test('a guest opens the tour from the menu, with the keyboard', async ({ page }) => {
  // The arrows do nothing while the light moves to the next element.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/leaderboard');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Tutorial' }).click();
  await lit(page, 'I giochi', '.section-card.all');
  await expect(page.getByRole('button', { name: 'Avanti' })).toBeFocused();
  await page.keyboard.press('Enter');
  await lit(page, 'Maratona e Torneo', '.section-modes');
  await page.keyboard.press('ArrowRight');
  await lit(page, 'Trova un gioco', '.catalog-filters');
  await page.keyboard.press('Escape');
  await expect(page.locator('.driver-popover')).toHaveCount(0);
  await expect(page).toHaveURL(/\/games\/all$/);

  // Going back in the browser ends it too.
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Tutorial' }).click();
  await lit(page, 'I giochi', '.section-card.all');
  await page.goBack();
  await expect(page.locator('.driver-popover')).toHaveCount(0);
});
