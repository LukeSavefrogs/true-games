import { beforeEach, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  account: undefined as object | null | undefined,
  accountFailed: false,
  prefs: null as object | null,
  accountListeners: [] as (() => void)[],
  prefsListeners: [] as (() => void)[],
  handlers: {} as Record<string, () => void>,
}));

vi.mock('./account', () => ({
  currentAccount: () => fake.account,
  accountFailed: () => fake.accountFailed,
  subscribeAccount: (l: () => void) => fake.accountListeners.push(l),
}));
vi.mock('./catalog', () => ({
  catalogPrefsNow: () => fake.prefs,
  subscribeCatalogPrefs: (l: () => void) => fake.prefsListeners.push(l),
}));
vi.mock('./socket', () => ({ socket: { on: (event: string, h: () => void) => (fake.handlers[event] = h) } }));

let session: typeof import('./session');
const loading = () => session.isSessionLoading();
const setAccount = (a: object | null | undefined) => {
  fake.account = a;
  fake.accountListeners.forEach((l) => l());
};
const setPrefs = (p: object | null) => {
  fake.prefs = p;
  fake.prefsListeners.forEach((l) => l());
};

beforeEach(async () => {
  vi.resetModules();
  Object.assign(fake, {
    account: undefined,
    accountFailed: false,
    prefs: null,
    accountListeners: [],
    prefsListeners: [],
    handlers: {},
  });
  session = await import('./session');
});

it('loads until both the account and the favorites are known', () => {
  expect(loading()).toBe(true);
  setAccount({ username: 'anna' });
  expect(loading()).toBe(true);
  setPrefs({ favorites: [], plays: {}, allPlays: {} });
  expect(loading()).toBe(false);
  // Later reloads don't bring the loading screen back.
  setPrefs(null);
  expect(loading()).toBe(false);
});

it('waits while connected as a fallback guest, until the account is back', () => {
  fake.handlers.connect();
  fake.handlers['session:fallback']();
  setAccount({ username: 'anna' });
  setPrefs({ favorites: [], plays: {}, allPlays: {} });
  expect(loading()).toBe(true);

  // Found the account: covered while reconnecting, until its favorites arrive.
  fake.prefs = null;
  fake.handlers['session:stale']();
  expect(loading()).toBe(true);
  fake.handlers.connect();
  setPrefs({ favorites: ['scopa'], plays: {}, allPlays: {} });
  expect(loading()).toBe(false);
});

it('stops waiting when the guest is confirmed, even without favorites', () => {
  fake.handlers['session:fallback']();
  setAccount(null);
  expect(loading()).toBe(true);
  // Out of checks with the database still down: the favorites never came.
  fake.handlers['session:confirmed']();
  expect(loading()).toBe(false);
});

it('waits again for an account that failed to load', () => {
  fake.accountFailed = true;
  setAccount(null);
  setPrefs({ favorites: ['scopa'], plays: {}, allPlays: {} });
  expect(loading()).toBe(true);
  fake.accountFailed = false;
  setAccount({ username: 'anna' });
  expect(loading()).toBe(false);
});

it("doesn't cover the app again once skipped", () => {
  fake.handlers['session:fallback']();
  session.skipLoading();
  fake.handlers['session:stale']();
  expect(loading()).toBe(false);
});

it('can be skipped', () => {
  session.skipLoading();
  expect(loading()).toBe(false);
});
