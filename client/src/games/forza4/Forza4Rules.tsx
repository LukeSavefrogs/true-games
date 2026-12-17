import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { forza4MoveLimit, FORZA4_CLASSIC_SIZE } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './forza4.css';

/**
 * Small static grid from rows written top to bottom:
 * x = pink, o = yellow, X/O = part of the winning line, - = row being removed.
 */
function MiniBoard({ rows }: { rows: string[] }) {
  return (
    <div className="rules-f4" style={{ ['--cols' as string]: rows[0].length }} aria-hidden>
      {rows
        .join('')
        .split('')
        .map((c, i) => {
          const cls = c.toLowerCase() === 'x' ? 'f4-p0' : c.toLowerCase() === 'o' ? 'f4-p1' : c === '-' ? 'gone' : '';
          return <span key={i} className={`${cls} ${c === 'X' || c === 'O' ? 'win' : ''}`} />;
        })}
    </div>
  );
}

export function Forza4Rules() {
  const [cols, rows] = FORZA4_CLASSIC_SIZE;
  const limit = forza4MoveLimit({ cols, rows });
  return (
    <RulesSections
      goal={<p>{t`Mettere in fila quattro dischi del tuo colore prima dell'avversario.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca in due su una griglia verticale: uno ha i dischi <b>rosa</b>, l'altro quelli <b>gialli</b>.
              Comincia il rosa, poi a turno ognuno sceglie una colonna e il disco cade fino al posto libero più in
              basso.
            </Trans>
          </p>
          <RulesExample caption={t`Il disco scende sempre fino in fondo alla colonna, sopra quelli già caduti.`}>
            <MiniBoard rows={['.......', '.......', '.......', '...o...', '..xx...']} />
            <RulesArrow />
            <MiniBoard rows={['.......', '.......', '...x...', '...o...', '..xx...']} />
          </RulesExample>
          <p>{t`Prima della partita si sceglie la modalità:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Classica</b>: la griglia di sempre, 7 colonne per 6 righe.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Griglia grande</b>: 8 o 9 colonne per 7 righe, per partite più lunghe e strategiche.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Rimozione riga</b>: quando la riga più in basso si riempie del tutto, di qualsiasi colore, sparisce e
                tutti i dischi sopra scendono di un posto.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Rimozione riga: la riga piena sparisce e i dischi sopra scendono.`}>
            <MiniBoard rows={['.......', '.......', '...o...', 'x..x...', 'xoxoox.']} />
            <RulesArrow />
            <MiniBoard rows={['.......', '.......', '...o...', 'x..x...', '-------']} />
            <RulesArrow />
            <MiniBoard rows={['.......', '.......', '.......', '...o...', 'x..x...']} />
          </RulesExample>
          <p>{t`Si sceglie anche il tempo:`}</p>
          <ul>
            <li>{t`senza limiti;`}</li>
            <li>{t`un tempo per ogni mossa: se finisce, il disco va in una colonna a caso;`}</li>
            <li>{t`alcuni minuti a testa, come negli scacchi: il tuo orologio scorre solo nel tuo turno e chi resta senza tempo perde.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Vince chi mette in fila per primo quattro dischi del suo colore: in orizzontale, in verticale o in diagonale.`}</p>
          <RulesExample caption={t`Quattro in fila in orizzontale, in verticale e in diagonale.`}>
            <MiniBoard rows={['.....', '.....', '.....', 'oo.o.', 'XXXXo']} />
            <MiniBoard rows={['.....', '..O..', '.xO..', '.xO..', 'xxO..']} />
            <MiniBoard rows={['.....', '...X.', '..Xo.', '.Xxo.', 'Xoox.']} />
          </RulesExample>
          <p>{t`Se la griglia si riempie senza nessuna fila di quattro, la partita finisce in pareggio.`}</p>
          <p>{t`Con la rimozione della riga la griglia non si riempie mai: dopo ${limit} mosse senza un vincitore (il doppio delle caselle) è pareggio.`}</p>
        </>
      }
    />
  );
}
