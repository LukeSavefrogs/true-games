import { describe, expect, it } from 'vitest';
import { g2048CanMove, g2048Check, g2048MaxTile, g2048Move, g2048Start, type G2048State } from './2048';

/** A state from rows like '2 2 0 4'. */
const grid = (...rows: string[]): G2048State => ({
  cells: rows.flatMap((r) => r.split(' ').map(Number)),
  score: 0,
  moves: 0,
  won: false,
  over: false,
  seed: 1,
});

const rows = (cells: number[]) => [0, 1, 2, 3].map((r) => cells.slice(r * 4, r * 4 + 4).join(' '));

describe('2048', () => {
  it('starts with two tiles of 2 or 4', () => {
    for (let seed = 0; seed < 50; seed++) {
      const tiles = g2048Start(seed).cells.filter(Boolean);
      expect(tiles).toHaveLength(2);
      for (const t of tiles) expect([2, 4]).toContain(t);
    }
  });

  it('slides and merges each pair once, from the side it moves to', () => {
    const r = g2048Move(grid('2 2 2 2', '4 0 4 8', '2 2 4 0', '0 0 0 2'), 'left')!;
    const without = r.state.cells.slice();
    without[r.step.spawned!] = 0;
    expect(rows(without)).toEqual(['4 4 0 0', '8 8 0 0', '4 4 0 0', '2 0 0 0']);
    expect(r.state.score).toBe(4 + 4 + 8 + 4);
    expect(r.step.merged.sort((a, b) => a - b)).toEqual([0, 1, 4, 8]);
    expect(r.state.moves).toBe(1);
  });

  it('merges towards the direction of the move', () => {
    const r = g2048Move(grid('0 2 2 2', '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'right')!;
    expect(r.state.cells.slice(0, 4)).toEqual([0, 0, 2, 4]);
    const down = g2048Move(grid('2 0 0 0', '2 0 0 0', '4 0 0 0', '0 0 0 0'), 'down')!;
    expect([down.state.cells[8], down.state.cells[12]]).toEqual([4, 4]);
  });

  it("doesn't merge a merged tile again in the same move", () => {
    const r = g2048Move(grid('4 4 8 0', '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'left')!;
    expect(r.state.cells.slice(0, 2)).toEqual([8, 8]);
  });

  it('refuses a move that moves nothing', () => {
    expect(g2048Move(grid('2 4 8 16', '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'left')).toBeNull();
    expect(g2048Move(grid('2 4 8 16', '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'up')).toBeNull();
  });

  it('adds a tile after every move, the same one when played again', () => {
    const s = grid('2 0 0 0', '0 0 0 0', '0 0 0 0', '0 0 0 0');
    const a = g2048Move(s, 'right')!;
    const b = g2048Move(s, 'right')!;
    expect(a.state.cells.filter(Boolean)).toHaveLength(2);
    expect(a.state).toEqual(b.state);
    expect(a.step.spawned).not.toBe(3);
  });

  it('tells every tile where it goes', () => {
    const r = g2048Move(grid('2 0 2 0', '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'left')!;
    expect(r.step.slides).toEqual([
      { from: 0, to: 0 },
      { from: 2, to: 0 },
    ]);
  });

  it('wins at 2048 and goes on', () => {
    const r = g2048Move(grid('1024 1024 0 0', '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'left')!;
    expect(r.state.won).toBe(true);
    expect(r.state.over).toBe(false);
    expect(g2048MaxTile(r.state.cells)).toBe(2048);
  });

  it('ends when no move is left', () => {
    const full = grid('2 4 2 4', '4 2 4 2', '2 4 2 4', '4 2 4 2');
    expect(g2048CanMove(full.cells)).toBe(false);
    // One merge left: after it the grid gets stuck or not, but the flag says so.
    const r = g2048Move(grid('2 4 2 4', '4 2 4 2', '2 4 2 4', '4 2 4 4'), 'left')!;
    expect(r.state.over).toBe(!g2048CanMove(r.state.cells));
    expect(g2048Move({ ...full, over: true }, 'left')).toBeNull();
  });

  it('plays whole random games to the end', () => {
    const dirs = ['up', 'left', 'right', 'down'] as const;
    for (let seed = 1; seed <= 5; seed++) {
      let s = g2048Start(seed);
      let i = 0;
      while (!s.over && i < 5000) {
        const r = g2048Move(s, dirs[i++ % 4]) ?? dirs.map((d) => g2048Move(s, d)).find(Boolean)!;
        const before = s.cells.reduce((a, b) => a + b, 0);
        // Tiles are only merged or added: the sum grows by the new tile.
        expect(r.state.cells.reduce((a, b) => a + b, 0) - before).toBeOneOf([2, 4]);
        s = r.state;
      }
      expect(s.over).toBe(true);
      expect(g2048Check(JSON.parse(JSON.stringify(s)))).toEqual(s);
    }
  });

  it('checks a state read back from the device', () => {
    const s = g2048Start(3);
    expect(g2048Check(s)).toEqual(s);
    expect(g2048Check(null)).toBeNull();
    expect(g2048Check({ ...s, cells: s.cells.slice(1) })).toBeNull();
    expect(g2048Check({ ...s, cells: [3, ...s.cells.slice(1)] })).toBeNull();
    expect(g2048Check({ ...s, score: -4 })).toBeNull();
    expect(g2048Check({ ...s, won: 'yes' })).toBeNull();
  });
});
