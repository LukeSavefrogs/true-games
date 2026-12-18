import { domino, dominoCpuMove, dominoView, type DominoState } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { ghostAt, layLine, overlap } from './layout';

/** Lines of whole hands played by the CPUs. */
function lines(count: number) {
  const out: DominoState[] = [];
  for (let k = 0; k < count; k++) {
    let s = domino.setup(k % 2 ? ['a', 'b', 'c', 'd'] : ['a', 'b'], { length: 'single' });
    while (!s.winners) {
      const p = domino.currentPlayer(s)!;
      const check = domino.checkMove(s, dominoCpuMove(dominoView(s, p)), p);
      if (!check.ok) throw new Error(check.error);
      s = domino.applyMove(s, check.move, p);
    }
    out.push(s);
  }
  return out;
}

describe('domino layout', () => {
  it('lays a straight row while there is room', () => {
    const tiles = layLine(
      {
        center: [6, 6],
        left: [[6, 2]],
        right: [
          [6, 3],
          [3, 1],
        ],
      },
      8,
    );
    expect(tiles.map((t) => t.values)).toEqual([
      [2, 6],
      [6, 6],
      [6, 3],
      [3, 1],
    ]);
    expect(tiles[1]).toMatchObject({ vertical: true, x: -0.5 });
    expect(tiles[2]).toMatchObject({ vertical: false, x: 0.5, y: -0.5 });
    expect(tiles[0]).toMatchObject({ x: -2.5 });
  });

  it('turns the corner at the edge', () => {
    const right: [number, number][] = [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ];
    const tiles = layLine({ center: [0, 1], left: [], right }, 5);
    // 0-1 ends at 1, 1-2 at 3, 2-3 at 5: the 3-4 turns down.
    expect(tiles[3]).toMatchObject({ vertical: true, x: 4, y: 0.5, values: [3, 4] });
    expect(tiles[4]).toMatchObject({ vertical: false, x: 2, y: 1.5, values: [5, 4] });
  });

  it('never overlaps tiles, whatever the room', () => {
    for (const s of lines(60)) {
      for (const half of [3, 4, 6, 8]) {
        const tiles = layLine(s, half);
        expect(tiles).toHaveLength(1 + s.left.length + s.right.length);
        for (let i = 0; i < tiles.length; i++) {
          for (let j = i + 1; j < tiles.length; j++)
            expect(overlap(tiles[i], tiles[j]), `${half}: ${i}/${j}`).toBe(false);
        }
      }
    }
  });

  it('shows the free spot where the next tile goes', () => {
    const line = { center: [6, 6] as [number, number], left: [], right: [[6, 3] as [number, number]] };
    expect(ghostAt(line, 8, [3, 5], 'right', [6, 3])).toMatchObject({ x: 2.5, values: [3, 5] });
    expect(ghostAt(line, 8, [6, 1], 'left', [6, 3])).toMatchObject({ x: -2.5, values: [1, 6] });
  });
});
