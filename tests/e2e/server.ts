// Starts the built server for the end-to-end tests, on an empty database,
// with a small mailbox that keeps the emails it would send (see mail.ts).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

// Set by playwright.config.ts, from servers.ts.
const { PORT, MAIL_PORT } = process.env;

const dir = new URL(`./.data/${PORT}/`, import.meta.url);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

// Mailbox: the server POSTs each email as JSON (MAIL_PROVIDER=http);
// GET /mails lists them for the tests.
const mails: unknown[] = [];
createServer((req, res) => {
  if (req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      mails.push(JSON.parse(body));
      res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    });
  } else {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(mails));
  }
}).listen(Number(MAIL_PORT));

Object.assign(process.env, {
  TRUST_PROXY: '1', // the account tests send x-forwarded-for
  PORT,
  DB_FILE: new URL('e2e.db', dir).pathname,
  // Pages are always on screen, unless a test hides them.
  AWAY_AFTER_SECONDS: '2',
  OFFLINE_AFTER_SECONDS: '12',
  MAIL_PROVIDER: 'http',
  MAIL_URL: `http://localhost:${MAIL_PORT}/send`,
  MAIL_FROM: 'e2e@example.com',
  MAIL_APP_URL: `http://localhost:${PORT}`,
});

/** SHORT_TIMERS=1: the time limits that some tests wait for, shorter than in the real games. */
const SHORT_TIMERS = {
  DRAWPASS_WRITE_SECONDS: 8,
  // Over DRAWPASS_WARNING_SECONDS, so that the warning still comes during the turn.
  DRAWPASS_DRAW_SECONDS: 25,
  SKETCH_RECAP_SECONDS: 4,
  PAPERSECRETS_STEP_SECONDS: 20,
};

let entry = new URL('../../server/dist/index.js', import.meta.url);
if (process.env.SHORT_TIMERS) {
  let code = readFileSync(entry, 'utf8');
  for (const [name, seconds] of Object.entries(SHORT_TIMERS)) {
    const constant = new RegExp(`^var ${name} = \\d+;$`, 'm');
    if (!constant.test(code)) throw new Error(`${name} not found in the server build`);
    code = code.replace(constant, `var ${name} = ${seconds};`);
  }
  // Next to the real one, which finds its other files from its own path.
  entry = new URL('index.short-timers.js', entry);
  writeFileSync(entry, code);
}
await import(entry.href);
