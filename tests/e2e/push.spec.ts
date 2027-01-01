import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

/** The browser's push service, faked (a test browser has none): the subscription stays after a reload. */
async function fakePush(page: Page) {
  await page.addInitScript(() => {
    const KEY = 'test:push';
    const read = (): PushSubscription | null => {
      const saved = localStorage.getItem(KEY);
      if (!saved) return null;
      const { endpoint, key }: { endpoint: string; key: number[] } = JSON.parse(saved);
      return {
        endpoint,
        options: { applicationServerKey: new Uint8Array(key).buffer, userVisibleOnly: true },
        toJSON: () => ({ endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }),
        unsubscribe: async () => {
          localStorage.removeItem(KEY);
          return true;
        },
      } as unknown as PushSubscription;
    };
    PushManager.prototype.getSubscription = async () => read();
    PushManager.prototype.subscribe = async (options) => {
      const key = [...((options as PushSubscriptionOptionsInit).applicationServerKey as Uint8Array)];
      const endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;
      localStorage.setItem(KEY, JSON.stringify({ endpoint, key }));
      return read() as PushSubscription;
    };
    Notification.requestPermission = async () => 'granted';
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
  });
}

test('the notifications banner stays hidden when they are on, even if the server is slow to answer', async ({
  page,
  context,
}) => {
  test.slow(); // it waits for requests to time out
  await fakePush(page);
  const name = `piero${Math.random().toString(36).slice(2, 7)}`;
  // Sign-ups are limited per IP: each run comes from its own address.
  const ip = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join('.');
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': ip });
  await open(page, '/account');
  await page.getByRole('tab', { name: 'Registrati' }).click();
  await page.locator('#username').fill(name);
  await page.locator('#email').fill(`${name}@example.com`);
  await page.locator('#new-password').fill('password-piero');
  await page.getByRole('button', { name: 'Crea account' }).click();
  await expect(page).toHaveURL(/\/games$/);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await open(page, '/friends');
  const banner = page.getByText('Attiva le notifiche:');
  await expect(banner).toBeVisible();
  await page.locator('.banner').getByRole('button', { name: 'Attiva', exact: true }).click();
  await expect(banner).toHaveCount(0);

  // The account loads, but the socket doesn't connect in time (e.g. the server is waking up).
  await context.route('**/socket.io/**', (route) => route.abort());
  await page.goto('/friends');
  await page.getByRole('button', { name: 'Continua senza aspettare' }).click({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Amici', exact: true })).toBeVisible();
  // Longer than a request waits for the server (TIMEOUT in socket.ts).
  await page.waitForTimeout(7000);
  await expect(banner).toHaveCount(0);

  // Once the server answers, the profile knows they are on, without a reload.
  await page.goto('/account');
  const toggle = page.getByRole('switch', { name: /Notifiche su questo dispositivo/ });
  await page.waitForTimeout(7000);
  await expect(toggle).not.toBeChecked();
  await context.unroute('**/socket.io/**');
  await expect(toggle).toBeChecked({ timeout: 15_000 });
});
