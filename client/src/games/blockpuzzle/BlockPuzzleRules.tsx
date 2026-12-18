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
        <p>{t`Sistemare i blocchi di legno sulla griglia per completare righe e colonne, che così si liberano e danno punti. Fai più punti che puoi prima che finisca lo spazio.`}</p>
      }
      play={
        <>
          <p>
            <Trans>
              Sotto la griglia ci sono <b>tre pezzi</b>. Puoi metterli dove vuoi e nell'ordine che vuoi, ma{' '}
              <b>non si possono ruotare</b>. Quando li hai sistemati tutti e tre ne arrivano altri tre.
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
                <b>Trascina</b> un pezzo sulla griglia e lascialo dove vuoi metterlo.
              </Trans>
            </li>
            <li>
              <Trans>
                Oppure <b>tocca</b> un pezzo (si illumina) e poi tocca la casella dove vuoi il suo centro.
              </Trans>
            </li>
            <li>
              <Trans>
                Sul computer puoi usare anche la tastiera: <b>1</b>, <b>2</b> o <b>3</b> per scegliere un pezzo, le{' '}
                <b>frecce</b> per spostarlo sulla griglia e <b>Invio</b> o la <b>barra spaziatrice</b> per metterlo.
              </Trans>
            </li>
          </ul>
          <p>{t`Mentre scegli il posto, la griglia mostra dove andrà il pezzo e fa brillare le righe e le colonne che si libereranno.`}</p>
          <RulesExample caption={t`Una riga piena si libera.`}>
            <MiniBoard rows={['.....', '.#...', '##.##', '.#..#', '.....']} />
            <RulesArrow />
            <MiniBoard rows={['.....', '.#...', '##+##', '.#..#', '.....']} />
            <RulesArrow />
            <MiniBoard rows={['.....', '.#...', '.....', '.#..#', '.....']} />
          </RulesExample>
          <p>
            <Trans>
              Prima di iniziare scegli la griglia: <b>8×8</b>, <b>9×9</b> o <b>10×10</b>. Sulla 9×9 si liberano anche i{' '}
              <b>riquadri 3×3</b> pieni, segnati da linee più scure.
            </Trans>
          </p>
          <p>{t`Puoi lasciare la partita e riprenderla più tardi da dove eri rimasto.`}</p>
        </>
      }
      win={
        <>
          <p>{t`La partita finisce quando nessuno dei pezzi rimasti entra più nella griglia: i pezzi che non entrano diventano più chiari.`}</p>
          <ul>
            <li>{t`Ogni blocco che metti: ${BLOCK_PUZZLE_PLACE_POINTS} punto.`}</li>
            <li>{t`Righe, colonne e riquadri liberati con una sola mossa: 1 vale ${one}, 2 insieme ${two}, 3 insieme ${three}, e così via.`}</li>
            <li>
              {t`Serie: se liberi qualcosa per più mosse di fila, ogni riga vale ${BLOCK_PUZZLE_STREAK_POINTS} punti in più per ogni mossa della serie dopo la prima (fino a ${BLOCK_PUZZLE_MAX_STREAK} mosse). Una mossa che non libera niente ferma la serie.`}
            </li>
          </ul>
          <p>
            <Trans>
              Il punteggio più alto resta salvato come <b>record</b>, uno per ogni griglia. Nella pagina Classifica,
              sotto Record, puoi confrontarlo con quello degli altri giocatori. Le partite non danno punti in
              classifica, ma fanno avanzare le missioni in singolo del profilo, che danno punti extra.
            </Trans>
          </p>
        </>
      }
    />
  );
}
