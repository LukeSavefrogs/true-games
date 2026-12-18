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
  await db.createAccount(
    { id: 'anna', username: 'Anna', email: 'anna@example.com', passwordHash: 'old', lang: null },
    'phone',
  );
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

describe('ipKey', async () => {
  const { ipKey } = await import('./auth');
  it('groups IPv6 addresses by /64', () => {
    expect(ipKey('203.0.113.7')).toBe('203.0.113.7');
    expect(ipKey('::ffff:203.0.113.7')).toBe('::ffff:203.0.113.7');
    expect(ipKey('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64');
    expect(ipKey('2001:0DB8:0001:0002:ffff:1:2:3')).toBe('2001:db8:1:2::/64');
    expect(ipKey('2001:db8::5')).toBe('2001:db8:0:0::/64');
    expect(ipKey('::1')).toBe('0:0:0:0::/64');
  });
});

describe('email confirmation', () => {
  it('confirms the current address once', async () => {
    await db.createAccount(
      { id: 'bea', username: 'Bea', email: 'bea@example.com', passwordHash: 'x', lang: null },
      'bea-phone',
    );
    expect((await db.accountById('bea'))?.emailVerified).toBe(false);
    await db.addEmailVerification('v1', 'bea', 'bea@example.com', 60_000);
    expect(await db.verifyEmail('v1')).toBe('bea');
    expect((await db.accountById('bea'))?.emailVerified).toBe(true);
    expect(await db.verifyEmail('v1')).toBeNull();
  });

  it('refuses expired tokens and old addresses', async () => {
    await db.createAccount(
      { id: 'cris', username: 'Cris', email: 'cris@example.com', passwordHash: 'x', lang: null },
      'cris-phone',
    );
    await db.addEmailVerification('v2', 'cris', 'cris@example.com', -1000);
    expect(await db.verifyEmail('v2')).toBeNull();
    await db.addEmailVerification('v3', 'cris', 'old@example.com', 60_000);
    expect(await db.verifyEmail('v3')).toBeNull();
    expect((await db.accountById('cris'))?.emailVerified).toBe(false);
  });
});
