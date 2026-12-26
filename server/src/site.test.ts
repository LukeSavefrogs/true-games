import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { siteRouter } from './site';

const dist = mkdtempSync(path.join(tmpdir(), 'veroplay-site-'));
let server: ReturnType<express.Express['listen']>;
let url: string;

beforeAll(async () => {
  mkdirSync(path.join(dist, 'assets'));
  writeFileSync(path.join(dist, 'index.html'), '<meta property="og:image" content="/og-image.jpg" />');
  writeFileSync(path.join(dist, 'assets/index-new.js'), 'export {};');
  server = express().use(siteRouter(dist)).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  rmSync(dist, { recursive: true });
});

describe('site', () => {
  it('sends the page on every address of the app', async () => {
    for (const address of ['/', '/game/tictactoe', '/room/ABCD']) {
      const res = await fetch(url + address);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain(`content="${url}/og-image.jpg"`);
    }
  });

  it('sends the build files', async () => {
    const res = await fetch(`${url}/assets/index-new.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
  });

  it('never sends the page in place of a missing build file', async () => {
    const res = await fetch(`${url}/assets/index-old.js`);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('content-type')).not.toContain('html');
  });
});
