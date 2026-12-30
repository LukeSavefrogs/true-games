import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Two PRs that each add a migration fork the history: one must be generated
// again on top of the other. The migrator only applies migrations newer than
// the last one the database ran, so an out-of-order `when` would be skipped
// in production without any error. These checks fail CI instead.

interface Entry {
  idx: number;
  when: number;
  tag: string;
}

const folder = (dialect: string) => new URL(`../drizzle/${dialect}/`, import.meta.url);
const json = <T>(url: URL): T => JSON.parse(readFileSync(url, 'utf8'));
const prefix = (e: Entry) => e.tag.slice(0, e.tag.indexOf('_'));

describe.each(['sqlite', 'pg'])('%s migrations', (dialect) => {
  const dir = folder(dialect);
  const { entries } = json<{ entries: Entry[] }>(new URL('meta/_journal.json', dir));

  it('are named by timestamp in order, each with its SQL file and snapshot', () => {
    entries.forEach((e, i) => {
      expect(e.idx, e.tag).toBe(i);
      expect(e.tag, e.tag).toMatch(/^\d{14}_[a-z0-9_]+$/);
      if (i > 0) expect(e.tag > entries[i - 1].tag, e.tag).toBe(true);
      expect(existsSync(new URL(`${e.tag}.sql`, dir)), `${e.tag}.sql`).toBe(true);
      expect(existsSync(new URL(`meta/${prefix(e)}_snapshot.json`, dir)), `${e.tag} snapshot`).toBe(true);
    });
    const sql = readdirSync(dir).filter((f) => f.endsWith('.sql'));
    expect(sql.sort()).toEqual(entries.map((e) => `${e.tag}.sql`).sort());
  });

  it('were generated in order (else the migrator skips one)', () => {
    for (let i = 1; i < entries.length; i++)
      expect(entries[i].when, entries[i].tag).toBeGreaterThan(entries[i - 1].when);
  });

  it('form one chain of snapshots (each generated on top of the previous)', () => {
    let prev = '00000000-0000-0000-0000-000000000000';
    for (const e of entries) {
      const snap = json<{ id: string; prevId: string }>(new URL(`meta/${prefix(e)}_snapshot.json`, dir));
      expect(snap.prevId, e.tag).toBe(prev);
      prev = snap.id;
    }
  });
});
