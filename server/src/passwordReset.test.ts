import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-reset-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

beforeAll(async () => {
  await db.initDb();
  await db.createAccount({ id: 'anna', username: 'Anna', email: 'anna@example.com', passwordHash: 'old', lang: null }, 'phone');
  await db.addSession('laptop', 'anna');
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('password reset', () => {
  it('replaces earlier tokens and works once', async () => {
    await db.addPasswordReset('first', 'anna', 60_000);
    await db.addPasswordReset('second', 'anna', 60_000);
    expect(await db.passwordResetUser('first')).toBeNull();
    expect(await db.passwordResetUser('second')).toBe('anna');

    expect(await db.resetPassword('second', 'new', 'tablet')).toBe('anna');
    expect((await db.accountByLogin('anna'))?.passwordHash).toBe('new');
    expect(await db.resetPassword('second', 'again', 'other')).toBeNull();
  });

  it('logs out the other devices', async () => {
    expect(await db.sessionUser('phone')).toBeNull();
    expect(await db.sessionUser('laptop')).toBeNull();
    expect(await db.sessionUser('tablet')).toBe('anna');
  });

  it('refuses expired tokens', async () => {
    await db.addPasswordReset('old', 'anna', -1000);
    expect(await db.passwordResetUser('old')).toBeNull();
    expect(await db.resetPassword('old', 'x', 'y')).toBeNull();
    expect((await db.accountByLogin('anna'))?.passwordHash).toBe('new');
  });
});
