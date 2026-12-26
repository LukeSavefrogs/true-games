import { goose, gooseRoll, type GooseState } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { GOOSE_DICE_MS, GOOSE_JUMP_MS, GOOSE_MOVE_MS, GOOSE_STEP_MS } from './timing';

describe('goose animation timing', () => {
  it('lets every winning move finish before the end screen', () => {
    const start = goose.setup(['a', 'b']) as GooseState;
    let longest = 0;
    for (let from = 0; from < 63; from++) {
      for (let a = 1; a <= 6; a++) {
        for (let b = 1; b <= 6; b++) {
          const s = gooseRoll({ ...start, pos: [from, 0] }, [a, b]);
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
    expect(longest).toBeLessThanOrEqual(GOOSE_MOVE_MS);
  });
});
