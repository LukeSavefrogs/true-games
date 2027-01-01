import { expect, test, type Browser, type Page } from '@playwright/test';
import { open, ready } from './helpers';
import { mailedLink } from './mail';
import { play, startTicTacToe } from './room';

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

  await page.goto(await mailedLink(`${carla}@example.com`, '/verify-email'));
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

  await lost.goto(await mailedLink(`${elena}@example.com`, '/reset-password'));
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

test('an offline friend is invited with the link to the room', async ({ page, browser }) => {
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

  await open(page, '/game/tictactoe');
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(page).toHaveURL(/\/room\/\w{4}$/);
  const url = page.url();
  await page.getByRole('button', { name: 'Invita amici' }).click();
  const row = page.locator('.person').filter({ hasText: marta });
  await expect(row.getByText('Online')).toBeVisible();
  const invite = row.getByRole('button', { name: `Invita ${marta}` });
  await expect(invite).toBeEnabled();
  const search = page.getByRole('searchbox', { name: 'Cerca un amico' });
  await search.fill('nessuno');
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('listitem').getByText('Nessun amico trovato.')).toBeVisible();
  await search.fill(marta.slice(1).toUpperCase()); // part of the name, in capitals
  await expect(row).toBeVisible();
  await search.fill('');
  await context.close();
  await expect(row.getByText('Offline')).toBeVisible({ timeout: 30_000 });
  await expect(invite).toBeDisabled(); // no notifications: only the link reaches them

  // The device's share menu gets the link, and the button stays as it was.
  await page.evaluate(() => {
    const share = async (data: ShareData) => void Object.assign(window, { shared: data.url });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  });
  const share = page.getByRole('button', { name: 'Condividi tramite link' });
  await share.click();
  await expect.poll(() => page.evaluate(() => (window as { shared?: string }).shared)).toBe(url);
  await expect(share).toBeVisible();

  // Where the browser can't share, the link is copied.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await share.click();
  await expect(page.getByRole('button', { name: 'Link copiato' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
});

test('a player with the site in the background shows as away, then offline', async ({ page, browser }) => {
  const luca = unique('luca');
  const vera = unique('vera');
  const context = await browser.newContext();
  const friend = await context.newPage();
  await register(page, luca, `${luca}@example.com`, 'password-luca');
  await register(friend, vera, `${vera}@example.com`, 'password-vera');
  await open(page, `/user/${vera}`);
  await page.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(page.getByText('Richiesta inviata')).toBeVisible();
  await open(friend, `/user/${luca}`);
  await friend.getByRole('button', { name: 'Accetta richiesta' }).click();
  const status = friend.locator('.profile-actions .presence');
  await expect(status).toHaveText('Online');

  const show = (state: string) =>
    page.evaluate((visibility) => {
      Object.defineProperty(document, 'visibilityState', { value: visibility, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await show('hidden');
  await expect(status).toHaveText('Assente');
  // The connection comes back while still in the background.
  await page.context().setOffline(true);
  await friend.waitForTimeout(1000);
  await page.context().setOffline(false);
  await friend.waitForTimeout(3000);
  await expect(status).toHaveText('Assente');
  await expect(status).toHaveText('Offline', { timeout: 15_000 });
  await show('visible');
  await expect(status).toHaveText('Online');
  await context.close();
});

test('an unavailable player is left alone until they close the site', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const rita = unique('rita');
  const sara = unique('sara');
  const teo = unique('teo');
  const [friendContext, strangerContext] = [await browser.newContext(), await browser.newContext()];
  const friend = await friendContext.newPage();
  const stranger = await strangerContext.newPage();
  await register(page, rita, `${rita}@example.com`, 'password-rita');
  await register(friend, sara, `${sara}@example.com`, 'password-sara');
  await register(stranger, teo, `${teo}@example.com`, 'password-teo');
  await open(page, `/user/${sara}`);
  await page.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(page.getByText('Richiesta inviata')).toBeVisible();
  await open(friend, `/user/${rita}`);
  await friend.getByRole('button', { name: 'Accetta richiesta' }).click();
  const status = friend.locator('.profile-actions .presence');
  await expect(status).toHaveText('Online');

  await open(page, '/account');
  const toggle = page.getByRole('switch', { name: 'Non disponibile' });
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(status).toHaveText('Non disponibile');

  // Another tab shows it too, and a reload keeps it.
  const other = await page.context().newPage();
  await open(other, '/account');
  await expect(other.getByRole('switch', { name: 'Non disponibile' })).toBeChecked();
  await other.close();
  await page.reload();
  await expect(toggle).toBeChecked();

  // Friends can't invite, strangers can't ask for friendship.
  await open(friend, '/friends');
  const row = friend.locator('.person').filter({ hasText: rita });
  await expect(row.getByText('Non disponibile')).toBeVisible();
  await expect(row.getByRole('button', { name: 'Invita / Sfida' })).toBeDisabled();
  await open(stranger, `/user/${rita}`);
  await stranger.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(stranger.getByRole('alert')).toHaveText('Questo giocatore non è disponibile: riprova più tardi');

  // A game on the device works, and doesn't show.
  await open(page, '/game/tictactoe/cpu');
  await expect(row.getByText('Non disponibile')).toBeVisible();
  await expect(row.locator('.presence-game')).toHaveCount(0);

  // Losing the connection doesn't turn it off.
  const context = page.context();
  await context.setOffline(true);
  await friend.waitForTimeout(3000);
  await expect(row.getByText('Non disponibile')).toBeVisible();
  await context.setOffline(false);
  await open(page, '/account');
  await expect(toggle).toBeChecked();

  // Closing the site and coming back turns it off.
  await page.close();
  await expect(row.getByText('Offline')).toBeVisible({ timeout: 30_000 });
  const back = await context.newPage();
  await open(back, '/account');
  await expect(back.getByRole('switch', { name: 'Non disponibile' })).not.toBeChecked();
  await expect(row.getByText('Online')).toBeVisible();
});

test('friends see the name of the game you are playing', async ({ page, browser }) => {
  const nora = unique('nora');
  const ugo = unique('ugo');
  const friend = await (await browser.newContext()).newPage();
  await register(page, nora, `${nora}@example.com`, 'password-nora');
  await register(friend, ugo, `${ugo}@example.com`, 'password-ugo');
  await open(page, `/user/${ugo}`);
  await page.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(page.getByText('Richiesta inviata')).toBeVisible();
  await open(friend, `/user/${nora}`);
  await friend.getByRole('button', { name: 'Accetta richiesta' }).click();
  await expect(friend.locator('.profile-actions').getByText('Amici', { exact: true })).toBeVisible();
  await open(friend, '/friends');
  const row = friend.locator('.person').filter({ hasText: nora });
  const game = row.locator('.presence-game');
  await expect(row.getByText('Online')).toBeVisible();
  await expect(game).toHaveCount(0);

  // On the device, then another game.
  await open(page, '/game/tictactoe/cpu');
  await expect(row.getByText('In partita')).toBeVisible();
  await expect(game).toHaveText('Tris');
  await open(page, '/game/chess/cpu');
  await expect(game).toHaveText('Scacchi');
  // Also for a list loaded during the game.
  await friend.reload();
  await expect(game).toHaveText('Scacchi');
  await open(page, '/games');
  await expect(row.getByText('Online')).toBeVisible();
  await expect(game).toHaveCount(0);

  // In an online room.
  await open(page, '/game/tictactoe');
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(page).toHaveURL(/\/room\/\w{4}$/);
  const other = await (await browser.newContext()).newPage();
  await open(other, page.url());
  await other.getByRole('textbox').fill('Bruno');
  await other.getByRole('button', { name: 'Entra nella stanza' }).click();
  await expect(page.getByText('Bruno')).toBeVisible();
  await expect(game).toHaveCount(0);
  await page.getByRole('button', { name: 'Inizia la partita' }).click();
  await expect(row.getByText('In partita')).toBeVisible();
  await expect(game).toHaveText('Tris');
});

test('a friend accepts the invite while the host is on another page', async ({ page, browser }) => {
  const olga = unique('olga');
  const piero = unique('piero');
  const friend = await (await browser.newContext()).newPage();
  await register(page, olga, `${olga}@example.com`, 'password-olga');
  await register(friend, piero, `${piero}@example.com`, 'password-piero');
  await open(page, `/user/${piero}`);
  await page.getByRole('button', { name: 'Aggiungi agli amici' }).click();
  await expect(page.getByText('Richiesta inviata')).toBeVisible();
  await open(friend, `/user/${olga}`);
  await friend.getByRole('button', { name: 'Accetta richiesta' }).click();
  await expect(friend.locator('.profile-actions').getByText('Amici', { exact: true })).toBeVisible();

  await open(page, '/game/tictactoe');
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(page).toHaveURL(/\/room\/\w{4}$/);
  const url = page.url();
  await page.getByRole('button', { name: 'Invita amici' }).click();
  await page.getByRole('button', { name: `Invita ${piero}` }).click();
  await expect(friend.getByText(`${olga} ti sfida a Tris`)).toBeVisible();
  await page.keyboard.press('Escape');

  // Through the home page, up to the profile: the room is still there.
  await page.goBack();
  await page.locator('.back, .brand').first().click();
  await expect(page).toHaveURL(/\/games$/);
  await open(page, '/account');
  await friend.getByRole('button', { name: 'Accetta', exact: true }).click();
  await expect(friend).toHaveURL(url);
  await expect(friend.locator('.players')).toContainText(olga);
  await expect(friend.locator('.toast')).toHaveCount(0);
  await page.getByRole('link', { name: 'Torna alla stanza' }).click();
  await expect(page.locator('.players')).toContainText(piero);
  await expect(page.getByText('ha rifiutato')).toHaveCount(0);
});

test('signing in leaves the room of the guest', async ({ page, browser }) => {
  const rita = unique('rita');
  await register(page, rita, `${rita}@example.com`, 'password-rita');
  const host = await (await browser.newContext()).newPage();
  await open(host, '/game/tictactoe');
  await host.getByLabel('Il tuo nome').fill('Anna');
  await host.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(host.locator('.players')).toContainText('Anna');

  const guest = await (await browser.newContext()).newPage();
  await open(guest, host.url());
  await guest.getByRole('textbox').fill('Bruno');
  await guest.getByRole('button', { name: 'Entra nella stanza' }).click();
  await expect(host.locator('.players')).toContainText('Bruno');
  await login(guest, rita, 'password-rita');
  await expect(guest.getByRole('link', { name: 'Torna alla stanza' })).toHaveCount(0);
  // The seat is free at once.
  await expect(host.locator('.players')).not.toContainText('Bruno');
});

test('a guest who signs in during a game gives it up', async ({ page, browser }) => {
  const sara = unique('sara');
  await register(page, sara, `${sara}@example.com`, 'password-sara');
  const { anna, bruno } = await startTicTacToe(browser);
  // It asks first: staying keeps the game.
  await open(anna, '/account');
  await anna.locator('#login').fill(sara);
  await anna.locator('#password').fill('password-sara');
  const submit = anna.locator('form').getByRole('button', { name: 'Accedi', exact: true });
  await submit.click();
  const dialog = anna.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Continua a giocare' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(anna.getByRole('link', { name: 'Torna alla partita' })).toBeVisible();
  await expect(bruno.locator('.tictactoe-cell')).toHaveCount(9);
  await submit.click();
  await dialog.getByRole('button', { name: 'Accedi comunque' }).click();
  // The opponent doesn't wait for who can't come back.
  await expect(bruno.locator('.tictactoe-cell')).toHaveCount(0);
  await expect(anna.getByRole('link', { name: 'Torna alla partita' })).toHaveCount(0);
  await anna.reload();
  await ready(anna);
  await expect(anna.getByRole('link', { name: 'Torna alla partita' })).toHaveCount(0);
});

/** The account logged in on `page` (or `guest`) starts a Tic-tac-toe game with a guest, whose page is returned. */
async function startWithBruno(page: Page, browser: Browser, guest?: string) {
  await open(page, '/game/tictactoe');
  if (guest) await page.getByLabel('Il tuo nome').fill(guest);
  await page.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(page).toHaveURL(/\/room\/\w{4}$/);
  const bruno = await (await browser.newContext()).newPage();
  await open(bruno, page.url());
  await bruno.getByRole('textbox').fill('Bruno');
  await bruno.getByRole('button', { name: 'Entra nella stanza' }).click();
  await page.getByRole('button', { name: 'Inizia la partita' }).click();
  await expect(page.locator('.tictactoe-cell')).toHaveCount(9);
  return bruno;
}

test('signing out during a game and in again goes back to it', async ({ page, browser }) => {
  const tina = unique('tina');
  await register(page, tina, `${tina}@example.com`, 'password-tina');
  const bruno = await startWithBruno(page, browser);

  await open(page, '/account');
  await page.getByRole('button', { name: "Esci dall'account" }).click();
  await expect(page.locator('#login')).toBeVisible();
  await login(page, tina, 'password-tina');
  await page.getByRole('link', { name: 'Torna alla partita' }).click();
  await expect(page.locator('.tictactoe-cell')).toHaveCount(9);
  await expect(bruno.locator('.tictactoe-cell')).toHaveCount(9);
});

test('resetting the password in another tab asks before losing the game', async ({ page, browser }) => {
  const ugo = unique('ugo');
  await register(page, ugo, `${ugo}@example.com`, 'password-ugo');
  const { anna, bruno } = await startTicTacToe(browser);
  // Away from the room's page, where the banner stays.
  await open(anna, '/account');
  await anna.getByRole('button', { name: 'Password dimenticata?' }).click();
  await anna.locator('#forgot-login').fill(ugo);
  await anna.getByRole('button', { name: 'Invia il link' }).click();
  await expect(anna.getByText('Controlla la tua email')).toBeVisible();
  const banner = anna.getByRole('link', { name: 'Torna alla partita' });
  await expect(banner).toBeVisible();

  const tab = await anna.context().newPage();
  await tab.goto(await mailedLink(`${ugo}@example.com`, '/reset-password'));
  await tab.locator('#reset-password').fill('nuova-password-ugo');
  await tab.locator('#reset-repeat').fill('nuova-password-ugo');
  await tab.getByRole('button', { name: 'Salva e accedi' }).click();
  await tab.getByRole('alertdialog').getByRole('button', { name: 'Accedi comunque' }).click();
  await expect(tab).not.toHaveURL(/reset-password/);

  await expect(bruno.locator('.tictactoe-cell')).toHaveCount(0);
  // The first tab follows, logged in.
  await expect(banner).toHaveCount(0);
  await expect(anna.getByRole('button', { name: "Esci dall'account" })).toBeVisible();
  await anna.reload();
  await ready(anna);
  await expect(banner).toHaveCount(0);
});

test('the game of an account is forgotten when another one signs in', async ({ page, browser }) => {
  const vera = unique('vera');
  const zeno = unique('zeno');
  await register(await (await browser.newContext()).newPage(), zeno, `${zeno}@example.com`, 'password-zeno');
  await register(page, vera, `${vera}@example.com`, 'password-vera');
  await startWithBruno(page, browser);

  await open(page, '/account');
  await page.getByRole('button', { name: "Esci dall'account" }).click();
  await expect(page.locator('#login')).toBeVisible();
  const banner = page.getByRole('link', { name: 'Torna alla partita' });
  await expect(banner).toBeVisible();
  await login(page, zeno, 'password-zeno');
  await expect(banner).toHaveCount(0);
});

test('signing in from another tab takes the room page out of the game', async ({ page, browser }) => {
  const ivo = unique('ivo');
  await register(page, ivo, `${ivo}@example.com`, 'password-ivo');
  const { anna, bruno } = await startTicTacToe(browser);
  // The room page closes late: React renders the way out through message ports, unlike
  // the new account. Shown as the account meanwhile, it must not join again.
  await anna.evaluate(() => {
    let late = false;
    window.addEventListener('storage', () => (late = true), true);
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (this: MessagePort, message: unknown) {
      if (late) setTimeout(() => post.call(this, message), 300);
      else post.call(this, message);
    } as typeof post;
  });
  const tab = await anna.context().newPage();
  await open(tab, '/account');
  await tab.locator('#login').fill(ivo);
  await tab.locator('#password').fill('password-ivo');
  await tab.locator('form').getByRole('button', { name: 'Accedi', exact: true }).click();
  await tab.getByRole('alertdialog').getByRole('button', { name: 'Accedi comunque' }).click();
  await expect(tab).toHaveURL(/\/games$/);

  await expect(anna).toHaveURL(/\/games$/);
  await expect(bruno.locator('.tictactoe-cell')).toHaveCount(0);
  // Not back in the room as the account.
  await bruno.waitForTimeout(1000);
  await expect(bruno.getByText(ivo)).toHaveCount(0);
});

test('signing out from an old tab keeps the game of the guest', async ({ page, browser }) => {
  const lea = unique('lea');
  await register(page, lea, `${lea}@example.com`, 'password-lea');
  await open(page, '/account');
  const tab = await page.context().newPage();
  await open(tab, '/account');
  const logout = { name: "Esci dall'account" };
  await tab.getByRole('button', logout).click();
  await expect(tab.locator('#login')).toBeVisible();

  await startWithBruno(tab, browser, 'Ospite');
  // The first tab still shows the account.
  await page.getByRole('button', logout).click();
  await expect(page.locator('#login')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tab.locator('.tictactoe-cell')).toHaveCount(9);
  await tab.reload();
  await expect(tab.locator('.tictactoe-cell')).toHaveCount(9);
});

test('signing out from an old tab works after signing in again elsewhere', async ({ page }) => {
  const mia = unique('mia');
  await register(page, mia, `${mia}@example.com`, 'password-mia');
  await open(page, '/account');
  const tab = await page.context().newPage();
  await open(tab, '/account');
  const logout = { name: "Esci dall'account" };
  await tab.getByRole('button', logout).click();
  await login(tab, mia, 'password-mia');

  await page.getByRole('button', logout).click();
  await expect(page.locator('#login')).toBeVisible();
  await page.reload();
  await expect(page.locator('#login')).toBeVisible();
});
