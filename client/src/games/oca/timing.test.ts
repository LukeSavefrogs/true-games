import { oca, ocaRoll, type OcaState } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { OCA_DICE_MS, OCA_JUMP_MS, OCA_MOVE_MS, OCA_STEP_MS } from './timing';

describe('oca animation timing', () => {
  it('lets every winning move finish before the end screen', () => {
    const start = oca.setup(['a', 'b']) as OcaState;
    let longest = 0;
    for (let from = 0; from < 63; from++) {
      for (let a = 1; a <= 6; a++) {
        for (let b = 1; b <= 6; b++) {
          const s = ocaRoll({ ...start, pos: [from, 0] }, [a, b]);
          if (s.winner === null) continue;
          // The first square is shown at once, then one step or jump each.
          const ms = s
            .last!.path.slice(1)
            .reduce(
              (sum, sq, i) => sum + (Math.abs(sq - s.last!.path[i]) > 1 ? OCA_JUMP_MS : OCA_STEP_MS),
              OCA_DICE_MS,
            );
          longest = Math.max(longest, ms);
        }
      }
    }
    expect(longest).toBeLessThanOrEqual(OCA_MOVE_MS);
  });
});
