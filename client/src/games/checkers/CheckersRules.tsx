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
      goal={<p>{t`Catturare tutti i pezzi dell'avversario, o lasciarlo senza mosse possibili.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca in due su una damiera 8×8, con la casella scura in basso a destra. Ognuno ha <b>12 pedine</b>{' '}
              sulle caselle scure delle tre righe più vicine: uno le <b>bianche</b>, l'altro le <b>rosse</b>. Muove per
              primo il bianco, poi si gioca a turno.
            </Trans>
          </p>
          <RulesExample caption={t`La posizione di partenza: si gioca solo sulle caselle scure.`}>
            <MiniBoard rows={START} />
          </RulesExample>
          <p>
            <Trans>
              Le <b>pedine</b> si muovono di una casella in diagonale, <b>solo in avanti</b>. Si catturano i pezzi
              avversari saltandoli: il pezzo da prendere deve essere vicino in diagonale, con la casella dopo libera. Se
              dopo il salto si può prendere ancora, si continua nella stessa mossa (presa multipla).
            </Trans>
          </p>
          <RulesExample caption={t`La pedina avanza in diagonale; poi salta quella rossa e la cattura.`}>
            <MiniBoard rows={['.....', '.....', '..*.*', '...w.', '.....']} />
            <MiniBoard rows={['.....', '.*...', '..b..', '...w.', '.....']} />
            <RulesArrow />
            <MiniBoard rows={['.....', '.w...', '..x..', '.....', '.....']} />
          </RulesExample>
          <p>
            <Trans>
              Una pedina che arriva sull'ultima riga diventa <b>dama</b> (con la corona). La dama si muove e prende di
              una casella in diagonale <b>in tutte le direzioni</b>, anche all'indietro. Le pedine{' '}
              <b>non possono prendere le dame</b>, a meno che non lo permetta l'opzione qui sotto.
            </Trans>
          </p>
          <RulesExample caption={t`La dama va avanti e indietro; la pedina non può prendere la dama rossa.`}>
            <MiniBoard rows={['.....', '.*.*.', '..W..', '.*.*.', '.....']} />
            <MiniBoard rows={['.....', '.....', '..B..', '...w.', '.....']} />
          </RulesExample>
          <p>{t`Prima della partita si sceglie la regola della presa:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Con presa obbligatoria</b> (classica): se puoi prendere, devi farlo, scegliendo per forza la presa
                migliore: quella che cattura più pezzi; a parità, quella fatta con la dama; poi quella che prende più
                dame; poi quella che incontra prima una dama.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Senza presa obbligatoria</b> (facoltativa): puoi prendere oppure muovere un altro pezzo. Se prendi,
                la presa continua finché è possibile.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Presa obbligatoria: si deve prendere due pezzi, non uno solo.`}>
            <MiniBoard rows={['......', '......', '....b.', '.b....', 'w...b.', '.....w']} />
            <RulesArrow />
            <MiniBoard rows={['......', '.....w', '....x.', '.b....', 'w...x.', '......']} />
          </RulesExample>
          <p>
            <Trans>
              Con l'opzione <b>Le pedine possono prendere le dame</b> (spenta di solito) anche le pedine possono
              catturare le dame avversarie, come nelle altre varianti della dama.
            </Trans>
          </p>
          <p>{t`Si sceglie anche il tempo:`}</p>
          <ul>
            <li>{t`senza limiti;`}</li>
            <li>{t`un tempo per ogni mossa: se finisce, si gioca una mossa a caso;`}</li>
            <li>{t`alcuni minuti a testa, come negli scacchi: il tuo orologio scorre solo nel tuo turno e chi resta senza tempo perde.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Vince chi cattura tutti i pezzi avversari, o chi lascia l'avversario senza mosse: chi non può muovere perde.`}</p>
          <p>
            {t`La partita finisce in patta (pareggio) se i giocatori sono d'accordo: nel tuo turno puoi proporla con «Proponi la patta» e l'altro la accetta o la rifiuta (muovere vale come rifiuto).`}
          </p>
          <p>
            {t`È patta anche quando la stessa posizione si ripete ${CHECKERS_REPETITIONS} volte, o dopo ${CHECKERS_QUIET_MOVES} mosse a testa senza prese né pedine mosse.`}
          </p>
          <p>{t`Contro il computer la partita è un allenamento: non assegna punti né progressi.`}</p>
        </>
      }
    />
  );
}
