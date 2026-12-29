import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-rooms-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

beforeAll(() => db.initDb());
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it('deletes the rooms restored and those it can not read, and tries again those refused for now', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  await db.saveRooms([{ code: 'GOOD' }, { code: 'BAD1' }, { code: 'BUSY' }]);
  const restore = vi.fn((room: unknown) => {
    const { code } = room as { code: string };
    if (code === 'BAD1') throw new Error('unreadable');
    return code === 'GOOD';
  });
  expect(await db.takeRooms(restore)).toEqual({ restored: 1, saved: 3 });
  expect(logged).toHaveBeenCalledOnce();
  restore.mockClear();
  expect(await db.takeRooms(restore)).toEqual({ restored: 0, saved: 1 });
  expect(restore.mock.calls).toEqual([[{ code: 'BUSY' }]]);
});
