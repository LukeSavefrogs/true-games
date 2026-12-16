// Starts the built server for the end-to-end tests, on an empty database.
import { mkdirSync, rmSync } from 'node:fs';

const dir = new URL('./.data/', import.meta.url);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
process.env.DB_FILE = new URL('e2e.db', dir).pathname;
process.env.PORT ??= '3101';
await import('../../server/dist/index.js');
