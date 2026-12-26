/** The servers that playwright.config.ts starts for the tests, each with its own mailbox (mail.ts). */
export const SERVERS = {
  main: { port: 3101, mailPort: 3102 },
  /** Shorter time limits (SHORT_TIMERS in server.mjs), for the tests that wait for them. */
  shortTimers: { port: 3103, mailPort: 3104 },
};

export const localUrl = (port: number) => `http://localhost:${port}`;
