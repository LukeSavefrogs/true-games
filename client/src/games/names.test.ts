import { readFileSync } from 'node:fs';
import { GAME_NAMES } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';

describe('game names', () => {
  // The server translates GAME_NAMES (push notifications) with the client's
  // catalogs: they must be the texts of `name` in ./index.ts.
  it('match the names shown by the client', () => {
    const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    const names = Object.fromEntries(
      [...source.matchAll(/id: '([^']+)',\s*(?:solo: true,\s*)?name: msg`([^`]+)`/g)].map((m) => [m[1], m[2]]),
    );
    for (const [id, name] of Object.entries(GAME_NAMES)) expect(names[id], id).toBe(name);
  });
});
