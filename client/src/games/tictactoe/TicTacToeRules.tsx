import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import type { Cell } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { MarkIcon } from './TicTacToeBoard';

/** Small static grid; `win` = highlighted cells. */
function MiniBoard({ board, win = [] }: { board: string; win?: number[] }) {
  const cells: Cell[] = [...board].map((c) => (c === 'x' ? 0 : c === 'o' ? 1 : null));
  return (
    <div className="rules-tictactoe" aria-hidden>
      {cells.map((c, i) => (
        <span key={i} className={win.includes(i) ? 'win' : ''}>
          {c !== null && <MarkIcon mark={c} size={14} />}
        </span>
      ))}
    </div>
  );
}

export function TicTacToeRules() {
  return (
    <RulesSections
      goal={<p>{t`Get three of your marks in a row before your opponent.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Two players on a 3×3 grid: one has the <b>cross</b>, the other the <b>circle</b>. The cross starts, then
              in turn each places their mark in a free square.
            </Trans>
          </p>
          <RulesExample caption={t`One mark per turn, only in free squares.`}>
            <MiniBoard board="x...o...." />
            <MiniBoard board="x...o..x." />
            <MiniBoard board="x.o.o..x." />
          </RulesExample>
        </>
      }
      win={
        <>
          <p>{t`The first to complete a row of three wins: horizontal, vertical or diagonal.`}</p>
          <RulesExample caption={t`Three winning rows: horizontal, vertical and diagonal.`}>
            <MiniBoard board="xxxoo...." win={[0, 1, 2]} />
            <MiniBoard board="ox.ox..x." win={[1, 4, 7]} />
            <MiniBoard board="oxx.o.x.o" win={[0, 4, 8]} />
          </RulesExample>
          <p>{t`If the grid fills up with no row, the game is a draw.`}</p>
        </>
      }
    />
  );
}
