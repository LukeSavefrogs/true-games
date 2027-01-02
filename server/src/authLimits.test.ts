import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// As slow as a database over the network: the local file answers before parallel requests can overlap.
vi.mock('./db', async (importOriginal) => {
  const real = await importOriginal<typeof import('./db')>();
  const accountTaken: typeof real.accountTaken = async (...args) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return real.accountTaken(...args);
  };
  return { ...real, accountTaken };
});

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-limits-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');
const { authRouter } = await import('./auth');

let server: ReturnType<express.Express['listen']>;
let url: string;

beforeAll(async () => {
  await db.initDb();
  const app = express().set('trust proxy', 1).use('/api/auth', authRouter);
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}/api/auth`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(dir, { recursive: true, force: true });
});

let tokens = 0;
/** Status of a request from address `ip`, each from a new browser. */
async function post(path: string, ip: string, body: object) {
  const token = String(++tokens).padStart(64, '0');
  const res = await fetch(`${url}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return res.status;
}
const register = (ip: string, username: string) =>
  post('register', ip, { username, email: `${username}@example.com`, password: 'correct-horse', lang: 'en' });
const login = (ip: string, username: string, password: string) => post('login', ip, { login: username, password });

const times = <T>(n: number, run: (i: number) => Promise<T>) =>
  Promise.all(Array.from({ length: n }, (_, i) => run(i)));
const count = (statuses: number[], status: number) => statuses.filter((s) => s === status).length;

describe('auth limits', () => {
  it('counts parallel logins before checking the password', async () => {
    const statuses = await times(30, () => login('203.0.113.1', 'nobody', 'wrong-password'));
    expect(count(statuses, 401)).toBe(10);
    expect(count(statuses, 429)).toBe(20);
  });

  it('counts parallel sign-ups', async () => {
    const statuses = await times(10, (i) => register('203.0.113.2', `Burst${i}`));
    expect(count(statuses, 200)).toBe(5);
    expect(count(statuses, 429)).toBe(5);
  });

  it("doesn't count sign-ups refused because the name is taken", async () => {
    expect(await register('203.0.113.3', 'Carla')).toBe(200);
    for (let i = 0; i < 6; i++) expect(await register('203.0.113.4', 'Carla')).toBe(409);
    expect(await register('203.0.113.4', 'Dario')).toBe(200);
  });

  it("doesn't count successful logins", async () => {
    expect(await register('203.0.113.5', 'Elena')).toBe(200);
    // More than the 50 failures allowed to an address.
    for (let i = 0; i < 11; i++) {
      const statuses = await times(5, () => login('203.0.113.6', 'Elena', 'correct-horse'));
      expect(count(statuses, 200)).toBe(5);
    }
  });

  it('counts the IPv6 addresses of a network together', async () => {
    const statuses = await times(11, (i) => login(`2001:db8:1:2::${i + 1}`, 'nobody', 'wrong-password'));
    expect(count(statuses, 401)).toBe(10);
    expect(count(statuses, 429)).toBe(1);
    expect(await login('2001:db8:1:3::1', 'nobody', 'wrong-password')).toBe(401);
  });

  it('caps the logins of an address, but not its other requests', async () => {
    const ip = '203.0.113.7';
    // Refused before any of the other limits.
    const statuses = await times(101, () => post('login', ip, {}));
    expect(count(statuses, 400)).toBe(100);
    expect(count(statuses, 429)).toBe(1);
    // Or the session would outlive a logout the player believes done.
    expect(await post('logout', ip, {})).toBe(200);
  });
});
