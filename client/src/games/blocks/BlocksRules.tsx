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
        <p>{t`Incastrare i blocchi che cadono dall'alto per riempire righe intere: ogni riga piena sparisce e dà punti. Fai più punti che puoi prima che la pila arrivi in cima.`}</p>
      }
      play={
        <>
          <p>
            <Trans>
              Il pozzo è largo {BLOCKS_COLS} caselle e alto {BLOCKS_ROWS}. Dall'alto cade un pezzo alla volta, scelto
              tra sette forme di quattro quadretti; ogni sette pezzi escono tutte e sette, in ordine casuale. Nel
              riquadro <b>Prossimo</b> vedi il pezzo che arriva dopo.
            </Trans>
          </p>
          <p className="rules-blocks-pieces">
            {BLOCKS_KINDS.map((k) => (
              <BlocksPieceView key={k} kind={k} />
            ))}
          </p>
          <p>{t`Mentre scende puoi spostare il pezzo a destra e a sinistra, ruotarlo, farlo scendere più in fretta o farlo cadere di colpo. Il contorno tratteggiato in basso mostra dove si fermerà. Quando tocca il fondo o un altro blocco hai ancora un attimo per spostarlo, poi resta fermo lì.`}</p>
          <ul>
            <li>
              <Trans>
                <b>Swipe</b>: tocca il pozzo per ruotare, trascina il dito a destra o a sinistra per spostare il pezzo,
                trascinalo piano in giù (o tieni premuto il pulsante con la freccia a destra) per farlo scendere, scorri
                in giù di colpo per farlo cadere.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Tasti</b>: sotto il pozzo compaiono i pulsanti per spostare, ruotare, scendere e far cadere; tenendo
                premute le frecce il pezzo continua a muoversi.
              </Trans>
            </li>
            <li>
              <Trans>
                Sul computer: frecce destra e sinistra per spostare, freccia su (o X) per ruotare, Z per ruotare
                all'indietro, freccia giù per scendere, barra spaziatrice per far cadere, P per la pausa.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Una riga piena sparisce e i blocchi sopra scendono.`}>
            <MiniWell rows={['......', '...I..', '...I..', 'JJ.I.L', 'JOOILL']} />
            <RulesArrow />
            <MiniWell rows={['......', '......', '...I..', '...I..', 'JJ.I.L']} />
          </RulesExample>
          <p>
            <Trans>
              Prima di iniziare scegli la difficoltà: <b>Facile</b> parte dal livello {BLOCKS_START_LEVEL.easy},{' '}
              <b>Medio</b> dal {BLOCKS_START_LEVEL.medium}, <b>Difficile</b> dal {BLOCKS_START_LEVEL.hard}. Ogni{' '}
              {BLOCKS_LINES_PER_LEVEL} righe eliminate sali di un livello e i pezzi cadono più veloci.
            </Trans>
          </p>
          <p>{t`Aprendo le regole, cambiando scheda o premendo P sul computer il gioco va in pausa; dalla pausa puoi anche ricominciare da capo.`}</p>
        </>
      }
      win={
        <>
          <p>{t`La partita finisce quando un nuovo pezzo non ha più spazio per entrare nel pozzo.`}</p>
          <p>{t`Punti per le righe eliminate con un solo pezzo, moltiplicati per il livello:`}</p>
          <ul>
            <li>{t`1 riga: ${single}`}</li>
            <li>{t`2 righe insieme: ${double}`}</li>
            <li>{t`3 righe insieme: ${triple}`}</li>
            <li>{t`4 righe insieme: ${four}`}</li>
          </ul>
          <p>{t`Far scendere il pezzo a mano dà 1 punto per riga, farlo cadere di colpo 2 punti per riga.`}</p>
          <p>
            <Trans>
              Il punteggio più alto resta salvato come <b>record</b>, uno per ogni difficoltà. Nella pagina Classifica,
              sotto Record, puoi confrontarlo con quello degli altri giocatori. Le partite non danno punti in
              classifica, ma fanno avanzare le missioni in singolo del profilo, che danno punti extra.
            </Trans>
          </p>
        </>
      }
    />
  );
}
