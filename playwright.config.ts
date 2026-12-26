import { defineConfig, devices } from '@playwright/test';

// End-to-end tests (tests/e2e/): the built app and server, in a real browser.
// Build first: npm run build -w client && npm run build -w server
const PORT = 3101;
// The same server with shorter time limits, for the tests that wait for them (tests/e2e/helpers.ts).
const SHORT_TIMERS_PORT = 3103;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'it-IT',
    trace: 'retain-on-failure',
    // A Chromium already on the machine (e.g. a different Playwright version).
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: [
    { PORT: String(PORT), MAIL_PORT: '3102' },
    { PORT: String(SHORT_TIMERS_PORT), MAIL_PORT: '3104', SHORT_TIMERS: '1' },
  ].map((env) => ({
    command: 'node tests/e2e/server.mjs',
    url: `http://localhost:${env.PORT}/health`,
    env,
    reuseExistingServer: !process.env.CI,
  })),
});
