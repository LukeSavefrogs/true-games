import { defineConfig, devices } from '@playwright/test';
import { localUrl, SERVERS } from './tests/e2e/servers';

// End-to-end tests (tests/e2e/): the built app and server, in a real browser.
// Build first: npm run build -w client && npm run build -w server
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: localUrl(SERVERS.main.port),
    locale: 'it-IT',
    trace: 'retain-on-failure',
    // A Chromium already on the machine (e.g. a different Playwright version).
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: Object.values(SERVERS).map((server) => ({
    command: 'node tests/e2e/server.mjs',
    url: `${localUrl(server.port)}/health`,
    env: {
      PORT: String(server.port),
      MAIL_PORT: String(server.mailPort),
      ...(server === SERVERS.shortTimers && { SHORT_TIMERS: '1' }),
    },
    reuseExistingServer: !process.env.CI,
  })),
});
