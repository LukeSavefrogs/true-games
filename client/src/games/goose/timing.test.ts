import { GOOSE_BOARDS, goose, gooseRoll, type GooseNextKind, type GooseState } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { GOOSE_DICE_MS, GOOSE_JUMP_MS, GOOSE_MOVE_MS, GOOSE_STEP_MS } from './timing';

describe('goose animation timing', () => {
  it('lets every winning move finish before the end screen', () => {
    let longest = 0;
    const faces = [1, 2, 3, 4, 5, 6];
    const rolls = faces.flatMap((a) => faces.map((b) => [a, b]));
    // With each change of the next roll that makes it longer, and with the map.
    const changes: [GooseNextKind | null, number[][]][] = [
      [null, rolls],
      ['potion', rolls],
      ['booster', rolls.flatMap((r) => faces.map((c) => [...r, c]))],
    ];
    for (const board of Object.keys(GOOSE_BOARDS)) {
      const start = goose.setup(['a', 'b'], { board }) as GooseState;
      const kinds = new Set(Object.values(GOOSE_BOARDS[start.board!].squares).map((sq) => sq.kind));
      for (const [next, dice] of changes) {
        if (next && !kinds.has(next)) continue;
        const status = start.status?.map((x) => ({ ...x, next, map: kinds.has('map') }));
        for (let from = 0; from < 63; from++) {
          for (const roll of dice) {
            const s = gooseRoll({ ...start, status, pos: [from, 0] }, roll);
            if (s.winner === null) continue;
            // The first square is shown at once, then one step or jump each.
            const ms = s
              .last!.path.slice(1)
              .reduce(
                (sum, sq, i) => sum + (Math.abs(sq - s.last!.path[i]) > 1 ? GOOSE_JUMP_MS : GOOSE_STEP_MS),
                GOOSE_DICE_MS,
              );
            longest = Math.max(longest, ms);
          }
        }
      }
    }
    expect(longest).toBeLessThanOrEqual(GOOSE_MOVE_MS);
  });
});
