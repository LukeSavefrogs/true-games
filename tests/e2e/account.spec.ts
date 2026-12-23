import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';
import { lastMailTo, linkIn } from './mail';

/** A new user name each run, so repeated runs and retries don't clash. */
const unique = (name: string) => name + Math.random().toString(36).slice(2, 7);

async function register(page: Page, username: string, email: string, password: string) {
  // Sign-ups are limited per IP: each test comes from its own address.
  const ip = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join('.');
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip });
  await open(page, '/account');
  await page.getByRole('tab', { name: 'Registrati' }).click();
  await page.locator('#username').fill(username);
  await page.locator('#email').fill(email);
  await page.locator('#new-password').fill(password);
  await page.getByRole('button', { name: 'Crea account' }).click();
  await expect(page).toHaveURL(/\/games$/); // signed in: on to the games
}

async function login(page: Page, user: string, password: string) {
  await open(page, '/account');
  await page.locator('#login').fill(user);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Accedi', exact: true }).click();
  await expect(page).toHaveURL(/\/games$/);
}

test('registration sends a welcome email whose link confirms the address', async ({ page }) => {
  const carla = unique('carla');
  await register(page, carla, `${carla}@example.com`, 'password-carla');
  await open(page, '/account');
  await expect(page.getByText('Email da confermare')).toBeVisible();

  const mail = await lastMailTo(`${carla}@example.com`);
  await page.goto(linkIn(mail, '/verify-email'));
  await expect(page.getByText('Fatto! La tua email è confermata')).toBeVisible();
  await open(page, '/account');
  await expect(page.getByText('Email da confermare')).toHaveCount(0);
});

test('favorites of an account follow it to another device', async ({ page, browser }) => {
  const dario = unique('dario');
  await register(page, dario, `${dario}@example.com`, 'password-dario');
  await open(page, '/games/all');
  await page.getByRole('button', { name: 'Aggiungi Tris ai preferiti' }).click();
  await expect(page.getByRole('button', { name: 'Togli Tris dai preferiti' })).toBeVisible();

  // Still there after a reload, and on another device after logging in.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Togli Tris dai preferiti' })).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await login(other, dario, 'password-dario');
  await open(other, '/games/all');
  await expect(other.getByRole('button', { name: 'Togli Tris dai preferiti' })).toBeVisible();
});

test('a forgotten password is reset through the emailed link', async ({ page, browser }) => {
  const elena = unique('elena');
  await register(page, elena, `${elena}@example.com`, 'password-elena');

  const lost = await (await browser.newContext()).newPage();
  await open(lost, '/account');
  await lost.getByRole('button', { name: 'Password dimenticata?' }).click();
  await lost.locator('#forgot-login').fill(`${elena}@example.com`);
  await lost.getByRole('button', { name: 'Invia il link' }).click();
  await expect(lost.getByText('Controlla la tua email')).toBeVisible();

  const mail = await lastMailTo(`${elena}@example.com`);
  await lost.goto(linkIn(mail, '/reset-password'));
  await lost.locator('#reset-password').fill('nuova-password-elena');
  await lost.locator('#reset-repeat').fill('nuova-password-elena');
  await lost.getByRole('button', { name: 'Salva e accedi' }).click();
  await expect(lost).not.toHaveURL(/reset-password/);

  // The new password works, the old one doesn't.
  const again = await (await browser.newContext()).newPage();
  await login(again, elena, 'nuova-password-elena');
  const old = await (await browser.newContext()).newPage();
  await open(old, '/account');
  await old.locator('#login').fill(elena);
  await old.locator('#password').fill('password-elena');
  await old.getByRole('button', { name: 'Accedi', exact: true }).click();
  await expect(old.locator('.error')).toBeVisible();
});

test('a profile link shows the stats to a guest, and lets an account ask for friendship', async ({ page, browser }) => {
  const fabio = unique('fabio');
  const giada = unique('giada');
  await register(page, fabio, `${fabio}@example.com`, 'password-fabio');

  const guest = await (await browser.newContext()).newPage();
  await open(guest, `/user/${fabio.toUpperCase()}`); // any case
  await expect(guest.getByRole('heading', { name: fabio })).toBeVisible();
  await expect(guest.getByText('Non ancora in classifica')).toBeVisible();
  await expect(guest.getByText(`${fabio}@example.com`)).toHaveCount(0);

  // Where the browser can't share, the link is copied.
  await guest.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await guest.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await guest.getByRole('button', { name: 'Condividi profilo' }).click();
  await expect(guest.getByRole('button', { name: 'Link copiato' })).toBeVisible();
  await expect(guest.getByRole('status').filter({ hasText: 'Link copiato' })).toHaveCount(1); // announced
  expect(await guest.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/user/${fabio}$`));

  // With an account, from the same page.
  await register(guest, giada, `${giada}@example.com`, 'password-giada');
  await open(guest, `/user/${fabio}`);
  await guest.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(guest.getByText('Richiesta inviata')).toBeVisible();

  // The other player accepts from the profile, and both see it at once.
  await open(page, `/user/${giada}`);
  await page.getByRole('button', { name: 'Accetta richiesta' }).click();
  await expect(page.locator('.profile-actions').getByText('Amici', { exact: true })).toBeVisible();
  await expect(guest.locator('.profile-actions').getByText('Amici', { exact: true })).toBeVisible();
});

test('signing in from a profile goes back to it', async ({ page, browser }) => {
  const ivo = unique('ivo');
  await register(page, ivo, `${ivo}@example.com`, 'password-ivo');

  const guest = await (await browser.newContext()).newPage();
  await open(guest, `/user/${ivo}`);
  await guest.getByRole('link', { name: 'Accedi per aggiungere agli amici' }).click();
  await guest.locator('#login').fill(ivo);
  await guest.locator('#password').fill('password-ivo');
  await guest.getByRole('button', { name: 'Accedi', exact: true }).click();
  await expect(guest).toHaveURL(new RegExp(`/user/${ivo}$`));
  await expect(guest.getByRole('link', { name: 'Modifica profilo' })).toBeVisible();
});

test('a profile link to nobody says so', async ({ page }) => {
  await open(page, '/user/nessuno_qui');
  await expect(page.getByText('Giocatore non trovato')).toBeVisible();
});

test('inviting an offline friend shares the link to the room', async ({ page, browser }) => {
  const luca = unique('luca');
  const marta = unique('marta');
  const context = await browser.newContext();
  const friend = await context.newPage();
  await register(page, luca, `${luca}@example.com`, 'password-luca');
  await register(friend, marta, `${marta}@example.com`, 'password-marta');
  await open(page, `/user/${marta}`);
  await page.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(page.getByText('Richiesta inviata')).toBeVisible();
  await open(friend, `/user/${luca}`);
  await friend.getByRole('button', { name: 'Accetta richiesta' }).click();
  await expect(friend.locator('.profile-actions').getByText('Amici', { exact: true })).toBeVisible();

  await open(page, '/game/tris');
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(page).toHaveURL(/\/room\/\w{4}$/);
  const url = page.url();
  await page.getByRole('button', { name: 'Invita amici' }).click();
  const row = page.locator('.person').filter({ hasText: marta });
  const hint = page.getByText('Agli amici offline mandi il link');
  await expect(row.getByText('Online')).toBeVisible();
  await expect(hint).toHaveCount(0);
  await context.close();
  await expect(row.getByText('Offline')).toBeVisible({ timeout: 30_000 });
  await expect(hint).toBeVisible();

  // The device's share menu gets the link, and the button stays as it was.
  await page.evaluate(() => {
    const share = async (data: ShareData) => void Object.assign(window, { shared: data.url });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  });
  const invite = row.getByRole('button', { name: `Invita ${marta}` });
  await expect(invite).toHaveText('Invita');
  await expect(invite.locator('.lucide-share-2')).toBeVisible();
  await invite.click();
  await expect.poll(() => page.evaluate(() => (window as { shared?: string }).shared)).toBe(url);
  await expect(invite).toHaveText('Invita');

  // Where the browser can't share, the link is copied.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await invite.click();
  await expect(row.getByRole('button', { name: 'Link copiato' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
});
