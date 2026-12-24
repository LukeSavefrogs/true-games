import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { CHECKERS_QUIET_MOVES, CHECKERS_REPETITIONS, checkersStartBoard } from '@veroplay/shared';
import { Crown } from 'lucide-react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './checkers.css';

/**
 * Small static board from rows written top to bottom, with a dark cell in
 * the bottom right corner: w/b = white/red man, W/B = kings,
 * * = where the piece goes, x/X = red man/king just captured.
 */
function MiniBoard({ rows }: { rows: string[] }) {
  const cols = rows[0].length;
  return (
    <div className="rules-checkers" style={{ ['--cols' as string]: cols }} aria-hidden>
      {rows.flatMap((row, r) =>
        row.split('').map((c, col) => {
          const dark = (rows.length - 1 - r + (cols - 1 - col)) % 2 === 0;
          const side = 'wW'.includes(c) ? 0 : 'bBxX'.includes(c) ? 1 : null;
          const king = 'WBX'.includes(c);
          return (
            <span key={`${r}-${col}`} className={`${dark ? 'dark' : ''} ${c === '*' ? 'to' : ''}`}>
              {side !== null && (
                <i
                  className={`checkers-piece checkers-p${side} ${king ? 'king' : ''} ${'xX'.includes(c) ? 'gone' : ''}`}
                >
                  {king && <Crown />}
                </i>
              )}
            </span>
          );
        }),
      )}
    </div>
  );
}

const START = Array.from({ length: 8 }, (_, i) =>
  checkersStartBoard()
    .slice((7 - i) * 8, (8 - i) * 8)
    .map((c) => c ?? '.')
    .join(''),
);

export function CheckersRules() {
  return (
    <RulesSections
      goal={<p>{t`Capture all the opponent's pieces, or leave them with no possible moves.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Two players on an 8×8 board, with the dark square in the bottom right corner. Each has <b>12 men</b> on
              the dark squares of the three nearest rows: one the <b>white</b> ones, the other the <b>red</b> ones.
              White moves first, then the players take turns.
            </Trans>
          </p>
          <RulesExample caption={t`The starting position: only the dark squares are used.`}>
            <MiniBoard rows={START} />
          </RulesExample>
          <p>
            <Trans>
              <b>Men</b> move one square diagonally, <b>forward only</b>. You capture the opponent's pieces by jumping
              over them: the piece must be diagonally next to yours, with the square behind it free. If after the jump
              you can capture again, you go on in the same move (multiple capture).
            </Trans>
          </p>
          <RulesExample caption={t`The man moves forward diagonally; then it jumps the red one and captures it.`}>
            <MiniBoard rows={['.....', '.....', '..*.*', '...w.', '.....']} />
            <MiniBoard rows={['.....', '.*...', '..b..', '...w.', '.....']} />
            <RulesArrow />
            <MiniBoard rows={['.....', '.w...', '..x..', '.....', '.....']} />
          </RulesExample>
          <p>
            <Trans>
              A man reaching the last row becomes a <b>king</b> (with the crown). The king moves and captures one square
              diagonally <b>in every direction</b>, backwards too. Men <b>can't capture kings</b>, unless the option
              below allows it.
            </Trans>
          </p>
          <RulesExample caption={t`The king goes forward and back; the man can't capture the red king.`}>
            <MiniBoard rows={['.....', '.*.*.', '..W..', '.*.*.', '.....']} />
            <MiniBoard rows={['.....', '.....', '..B..', '...w.', '.....']} />
          </RulesExample>
          <p>{t`Before the game you choose the capture rule:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Forced captures</b> (classic): if you can capture, you must, and with the best capture: the one
                taking the most pieces; if equal, the one made with a king; then the one taking the most kings; then the
                one meeting a king first.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Optional captures</b>: you can capture or move another piece. If you capture, the capture goes on as
                long as it can.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Forced captures: you must take two pieces, not just one.`}>
            <MiniBoard rows={['......', '......', '....b.', '.b....', 'w...b.', '.....w']} />
            <RulesArrow />
            <MiniBoard rows={['......', '.....w', '....x.', '.b....', 'w...x.', '......']} />
          </RulesExample>
          <p>
            <Trans>
              With the option <b>Men can capture kings</b> (usually off) men can capture the opponent's kings too, as in
              other kinds of checkers.
            </Trans>
          </p>
          <p>{t`You also choose the time:`}</p>
          <ul>
            <li>{t`no limit;`}</li>
            <li>{t`a time for each move: if it runs out, a random move is played;`}</li>
            <li>{t`a few minutes each, as in chess: your clock only runs on your turn and whoever runs out of time loses.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Whoever captures all the opponent's pieces wins, or leaves the opponent with no moves: who can't move loses.`}</p>
          <p>
            {t`The game ends in a draw if the players agree: on your turn you can offer it with “Offer a draw” and the other accepts or declines it (moving counts as declining).`}
          </p>
          <p>
            {t`It's also a draw when the same position comes up ${CHECKERS_REPETITIONS} times, or after ${CHECKERS_QUIET_MOVES} moves each with no captures and no man moved.`}
          </p>
          <p>{t`Against the computer the game is practice: it gives no points or progress.`}</p>
        </>
      }
    />
  );
}
