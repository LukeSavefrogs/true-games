// Starts the built server for the end-to-end tests, on an empty database,
// with a small mailbox that keeps the emails it would send (see mail.ts).
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = process.env.PORT ?? '3101';
const MAIL_PORT = process.env.MAIL_PORT ?? '3102';

const dir = new URL('./.data/', import.meta.url);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

// Mailbox: the server POSTs each email as JSON (MAIL_PROVIDER=http);
// GET /mails lists them for the tests.
const mails = [];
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
  MAIL_PROVIDER: 'http',
  MAIL_URL: `http://localhost:${MAIL_PORT}/send`,
  MAIL_FROM: 'e2e@example.com',
  MAIL_APP_URL: `http://localhost:${PORT}`,
});
await import('../../server/dist/index.js');
