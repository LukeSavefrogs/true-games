import { afterEach, expect, it, vi } from 'vitest';

type Reply =
  | { ok: true; prefs: { favorites: string[]; plays: Record<string, number>; allPlays: Record<string, number> | null } }
  | { ok: false; error: string };

const fake = vi.hoisted(() => ({ replies: [] as Reply[], calls: 0, connected: true }));

vi.mock('./socket', () => ({
  socket: {
    get connected() {
      return fake.connected;
    },
    on: () => undefined,
  },
  request: async () => {
    fake.calls++;
    return fake.replies.shift() ?? { ok: false, error: 'Server non raggiungibile' };
  },
}));
vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
vi.mock('../i18n', () => ({ tError: (r: { error: string }) => r.error }));

const { loadCatalogPrefs, catalogPrefsNow } = await import('./catalog');

afterEach(() => vi.useRealTimers());

it('tries again until the first load succeeds', async () => {
  vi.useFakeTimers();
  fake.replies.push({ ok: false, error: 'Preferiti non disponibili' });
  fake.replies.push({ ok: false, error: 'Server non raggiungibile' });
  fake.replies.push({ ok: true, prefs: { favorites: ['briscola'], plays: {}, allPlays: {} } });

  await loadCatalogPrefs();
  expect(catalogPrefsNow()).toBeNull();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(fake.calls).toBe(2);
  expect(catalogPrefsNow()).toBeNull();
  await vi.advanceTimersByTimeAsync(5_000);
  expect(fake.calls).toBe(3);
  expect(catalogPrefsNow()?.favorites).toEqual(['briscola']);

  // Loaded: a failed refresh keeps the favorites and isn't retried.
  await loadCatalogPrefs();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fake.calls).toBe(4);
  expect(catalogPrefsNow()?.favorites).toEqual(['briscola']);
});

it("asks again until everyone's play counts are ready", async () => {
  vi.useFakeTimers();
  const before = fake.calls;
  const prefs = { favorites: ['briscola'], plays: {} };
  fake.replies.push({ ok: true, prefs: { ...prefs, allPlays: null } });
  fake.replies.push({ ok: true, prefs: { ...prefs, allPlays: { scopa: 3 } } });
  await loadCatalogPrefs();
  expect(catalogPrefsNow()).toEqual({ ...prefs, allPlays: null });
  await vi.advanceTimersByTimeAsync(2_000);
  expect(catalogPrefsNow()?.allPlays).toEqual({ scopa: 3 });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fake.calls).toBe(before + 2);
});

it('reloads when the app comes back to the foreground', async () => {
  const before = fake.calls;
  fake.replies.push({ ok: true, prefs: { favorites: ['scopa'], plays: {}, allPlays: {} } });
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.waitFor(() => expect(catalogPrefsNow()?.favorites).toEqual(['scopa']));
  expect(fake.calls).toBe(before + 1);
});
