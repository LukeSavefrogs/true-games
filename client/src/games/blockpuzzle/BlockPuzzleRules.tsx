import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  BLOCK_PUZZLE_MAX_STREAK,
  BLOCK_PUZZLE_PLACE_POINTS,
  BLOCK_PUZZLE_STREAK_POINTS,
  blockPuzzlePoints,
} from '@veroplay/shared';
import type { CSSProperties } from 'react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { Block, PieceView } from './BlockPuzzleBoard';
import './blockpuzzle.css';

/** A tiny board from rows of text: '#' a block, '+' a block just placed, '.' empty. */
function MiniBoard({ rows }: { rows: string[] }) {
  const size = rows.length;
  return (
    <div className="bp-rules-board" aria-hidden>
      <div className="bp-frame">
        <div className="bp-board" style={{ '--bp-size': size } as CSSProperties}>
          {rows
            .join('')
            .split('')
            .map((c, i) => (
              <div key={i} className="bp-cell">
                {c !== '.' && <Block seed={i} className={c === '+' ? 'bp-will-clear' : ''} />}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

/** Some of the pieces, as they look in the tray (indexes in BLOCK_PUZZLE_PIECES). */
const SAMPLE_PIECES = [0, 1, 5, 9, 13, 14, 17, 25, 29, 33];

export function BlockPuzzleRules() {
  const [one, two, three] = [1, 2, 3].map((n) => blockPuzzlePoints(0, n, 1));
  return (
    <RulesSections
      goal={
        <p>{t`Place the wooden blocks on the board to fill rows and columns, which then clear and give points. Score as many points as you can before you run out of room.`}</p>
      }
      play={
        <>
          <p>
            <Trans>
              Below the board there are <b>three pieces</b>. You can put them wherever you like and in any order, but{' '}
              <b>they can't be turned</b>. Once all three are placed, three more come.
            </Trans>
          </p>
          <p className="bp-rules-pieces">
            {SAMPLE_PIECES.map((p) => (
              <PieceView key={p} piece={p} />
            ))}
          </p>
          <ul>
            <li>
              <Trans>
                <b>Drag</b> a piece onto the board and let go where you want it.
              </Trans>
            </li>
            <li>
              <Trans>
                Or <b>tap</b> a piece (it lights up) and then tap the square where you want its middle.
              </Trans>
            </li>
            <li>
              <Trans>
                On a computer you can also use the keyboard: <b>1</b>, <b>2</b> or <b>3</b> to pick a piece, the{' '}
                <b>arrows</b> to move it on the board and <b>Enter</b> or the <b>space bar</b> to place it.
              </Trans>
            </li>
          </ul>
          <p>{t`While you pick the spot, the board shows where the piece will go and makes the rows and columns that will clear glow.`}</p>
          <RulesExample caption={t`A full row is cleared.`}>
            <MiniBoard rows={['.....', '.#...', '##.##', '.#..#', '.....']} />
            <RulesArrow />
            <MiniBoard rows={['.....', '.#...', '##+##', '.#..#', '.....']} />
            <RulesArrow />
            <MiniBoard rows={['.....', '.#...', '.....', '.#..#', '.....']} />
          </RulesExample>
          <p>
            <Trans>
              Before starting, choose the board: <b>8×8</b>, <b>9×9</b> or <b>10×10</b>. On the 9×9 one, full{' '}
              <b>3×3 boxes</b>, marked by darker lines, are cleared too.
            </Trans>
          </p>
          <p>{t`You can leave the game and pick it up later where you left off.`}</p>
        </>
      }
      win={
        <>
          <p>{t`The game ends when none of the pieces left fits on the board: pieces that don't fit turn paler.`}</p>
          <ul>
            <li>{t`Each block you place: ${BLOCK_PUZZLE_PLACE_POINTS} point.`}</li>
            <li>{t`Rows, columns and boxes cleared with one move: 1 is worth ${one}, 2 together ${two}, 3 together ${three}, and so on.`}</li>
            <li>
              {t`Streak: if you clear something on several moves in a row, each line is worth ${BLOCK_PUZZLE_STREAK_POINTS} more points for each move of the streak after the first (up to ${BLOCK_PUZZLE_MAX_STREAK} moves). A move that clears nothing ends the streak.`}
            </li>
          </ul>
          <p>
            <Trans>
              The highest score is saved as your <b>record</b>, one for each board. On the Leaderboard page, under
              Record, you can compare it with the other players'. Games give no leaderboard points, but they move
              forward the single-player missions on your profile, which give extra points.
            </Trans>
          </p>
        </>
      }
    />
  );
}
