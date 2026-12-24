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
      goal={<p>{t`Mettere tre dei tuoi segni in fila prima dell'avversario.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca in due su una griglia 3×3: uno ha la <b>croce</b>, l'altro il <b>cerchio</b>. Comincia la croce,
              poi a turno ognuno mette il proprio segno in una casella libera.
            </Trans>
          </p>
          <RulesExample caption={t`Un segno per turno, solo nelle caselle libere.`}>
            <MiniBoard board="x...o...." />
            <MiniBoard board="x...o..x." />
            <MiniBoard board="x.o.o..x." />
          </RulesExample>
        </>
      }
      win={
        <>
          <p>{t`Vince chi completa per primo una fila di tre: orizzontale, verticale o diagonale.`}</p>
          <RulesExample caption={t`Tre file vincenti: in orizzontale, in verticale e in diagonale.`}>
            <MiniBoard board="xxxoo...." win={[0, 1, 2]} />
            <MiniBoard board="ox.ox..x." win={[1, 4, 7]} />
            <MiniBoard board="oxx.o.x.o" win={[0, 4, 8]} />
          </RulesExample>
          <p>{t`Se la griglia si riempie senza nessuna fila, la partita finisce in pareggio.`}</p>
        </>
      }
    />
  );
}
