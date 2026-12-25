import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  BLOCKS_COLS,
  BLOCKS_KINDS,
  BLOCKS_LINE_POINTS,
  BLOCKS_LINES_PER_LEVEL,
  BLOCKS_ROWS,
  BLOCKS_START_LEVEL,
  type BlocksKind,
} from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { BlocksPieceView } from './BlocksBoard';
import './blocks.css';

/** A tiny well from rows of text: a piece letter = its color, '.' = empty. */
function MiniWell({ rows }: { rows: string[] }) {
  return (
    <div className="rules-blocks" style={{ ['--cols' as string]: rows[0].length }} aria-hidden>
      {rows
        .join('')
        .split('')
        .map((c, i) => (
          <span key={i} className={BLOCKS_KINDS.includes(c as BlocksKind) ? `blk blk-${c}` : ''} />
        ))}
    </div>
  );
}

export function BlocksRules() {
  const [single, double, triple, four] = BLOCKS_LINE_POINTS.slice(1);
  return (
    <RulesSections
      goal={
        <p>{t`Fit the falling blocks together to fill whole lines: every full line disappears and scores points. Score as many points as you can before the stack reaches the top.`}</p>
      }
      play={
        <>
          <p>
            <Trans>
              The well is {BLOCKS_COLS} squares wide and {BLOCKS_ROWS} tall. One piece at a time falls from the top, out
              of seven shapes made of four squares; every seven pieces all seven come out, in random order. The{' '}
              <b>Next</b> box shows the piece that comes after.
            </Trans>
          </p>
          <p className="rules-blocks-pieces">
            {BLOCKS_KINDS.map((k) => (
              <BlocksPieceView key={k} kind={k} />
            ))}
          </p>
          <p>{t`While it falls you can move the piece left and right, rotate it, make it fall faster or drop it at once. The dashed outline below shows where it will stop. When it touches the bottom or another block you still have a moment to move it, then it stays there.`}</p>
          <p>
            <Trans>
              <b>Hold</b> keeps the falling piece aside for later: tap the box under the well, or press C or Shift on a
              computer. The next piece comes in its place, or the one you kept before. You can do it once per piece.
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                <b>Swipe</b>: tap the well to rotate, drag your finger left or right to move the piece, drag it slowly
                down (or hold the arrow button) to make it fall, swipe down quickly (or tap the double arrow) to drop
                it.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Buttons</b>: buttons to move, rotate, go down and drop appear under the well; holding an arrow keeps
                the piece moving.
              </Trans>
            </li>
            <li>
              <Trans>
                On a computer: left and right arrows to move, up arrow (or X) to rotate, Z to rotate back, down arrow to
                go down, space bar to drop, P to pause.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`A full line disappears and the blocks above it move down.`}>
            <MiniWell rows={['......', '...I..', '...I..', 'JJ.I.L', 'JOOILL']} />
            <RulesArrow />
            <MiniWell rows={['......', '......', '...I..', '...I..', 'JJ.I.L']} />
          </RulesExample>
          <p>
            <Trans>
              Before starting, choose the difficulty: <b>Easy</b> starts from level {BLOCKS_START_LEVEL.easy},{' '}
              <b>Medium</b> from {BLOCKS_START_LEVEL.medium}, <b>Hard</b> from {BLOCKS_START_LEVEL.hard}. Every{' '}
              {BLOCKS_LINES_PER_LEVEL} lines cleared you go up a level and pieces fall faster.
            </Trans>
          </p>
          <p>{t`The pause button, or P on a computer, pauses the game; opening the rules or switching tab does it too. From the pause you can also change the controls.`}</p>
        </>
      }
      win={
        <>
          <p>{t`The game ends when a new piece has no room left to enter the well.`}</p>
          <p>{t`Points for the lines cleared by a single piece, times the level:`}</p>
          <ul>
            <li>{t`1 line: ${single}`}</li>
            <li>{t`2 lines at once: ${double}`}</li>
            <li>{t`3 lines at once: ${triple}`}</li>
            <li>{t`4 lines at once: ${four}`}</li>
          </ul>
          <p>{t`Moving the piece down by hand gives 1 point per row, dropping it at once 2 points per row.`}</p>
          <p>
            <Trans>
              Your highest score is saved as your <b>record</b>, one for each difficulty. On the Leaderboard page, under
              Record, you can compare it with other players'. Games give no leaderboard points, but they advance the
              single-player missions of your profile, which give bonus points.
            </Trans>
          </p>
        </>
      }
    />
  );
}
