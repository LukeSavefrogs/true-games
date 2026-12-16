import { ph, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { FIVEDICE_POINTS, FIVEDICE_ROUNDS, type FiveDiceBox } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { BOX_NAMES } from './boxes';
import { DieFace } from './FiveDiceDie';
import './fivedice.css';

const Dice = ({ values }: { values: number[] }) => (
  <span className="fd-rules-dice">
    {values.map((v, i) => (
      <DieFace key={i} value={v} color={i} />
    ))}
  </span>
);

const P = FIVEDICE_POINTS;

/** Each box: an example and what it is worth. */
const BOXES: { box: FiveDiceBox; example: number[]; points: () => string }[] = [
  { box: 'ones', example: [1, 1, 4, 1, 6], points: () => t`Somma dei dadi con 1 (qui 3)` },
  { box: 'fours', example: [4, 4, 2, 5, 4], points: () => t`Somma dei dadi con 4 (qui 12), e così per 2, 3, 5 e 6` },
  { box: 'three-kind', example: [3, 3, 3, 5, 6], points: () => t`3 dadi uguali: somma di tutti i dadi (qui 20)` },
  { box: 'four-kind', example: [2, 2, 2, 2, 6], points: () => t`4 dadi uguali: somma di tutti i dadi (qui 14)` },
  { box: 'full', example: [5, 5, 5, 2, 2], points: () => t`3 dadi uguali più altri 2 uguali: ${ph({ full: P.full })} punti` },
  { box: 'small', example: [1, 2, 3, 4, 6], points: () => t`4 numeri in fila: ${ph({ small: P.small })} punti` },
  { box: 'large', example: [2, 3, 4, 5, 6], points: () => t`5 numeri in fila: ${ph({ large: P.large })} punti` },
  { box: 'five', example: [6, 6, 6, 6, 6], points: () => t`5 dadi uguali: ${ph({ five: P.five })} punti` },
  { box: 'chance', example: [1, 3, 4, 6, 6], points: () => t`Qualsiasi lancio: somma di tutti i dadi (qui 20)` },
];

export function FiveDiceRules() {
  const { upperTarget, upperBonus, extraFive } = P;
  return (
    <div className="fd-rules-body">
      <RulesSections
        goal={<p>{t`Fare più punti degli avversari riempiendo tutte le ${ph({ rounds: FIVEDICE_ROUNDS })} caselle della tabella con le migliori combinazioni di 5 dadi.`}</p>}
        play={
          <>
            <p>{t`Si gioca da 2 a 4, online o contro il computer. A ogni turno hai fino a 3 lanci:`}</p>
            <ul>
              <li>{t`tocca i dadi per il primo lancio;`}</li>
              <li>
                <Trans>
                  tocca un dado per <b>bloccarlo</b> (o sbloccarlo): resta fermo nei lanci successivi;
                </Trans>
              </li>
              <li>{t`tocca il vassoio intorno ai dadi per rilanciare solo quelli liberi.`}</li>
            </ul>
            <p>
              {t`Il turno finisce quando tocchi una casella libera della tua colonna: la tabella mostra tra parentesi quanti punti vale ogni casella con i dadi di ora. Se nessuna combinazione va bene devi comunque scegliere una casella, che vale 0 punti.`}
            </p>
            <h4>{t`Le caselle`}</h4>
            {BOXES.map(({ box, example, points }) => (
              <RulesExample key={box} caption={<><b>{tr(BOX_NAMES[box])}</b>: {points()}</>}>
                <Dice values={example} />
              </RulesExample>
            ))}
            <p>
              {t`Bonus: se le caselle da Assi a Sei arrivano insieme ad almeno ${ph({ upperTarget })} punti, guadagni altri ${ph({ upperBonus })} punti.`}
            </p>
            <p>
              {t`Ogni altro 5 Dice, dopo averne già segnato uno da ${ph({ five: P.five })} punti, vale ${ph({ extraFive })} punti in più, in qualunque casella lo segni.`}
            </p>
          </>
        }
        win={
          <p>
            {t`Dopo ${ph({ rounds: FIVEDICE_ROUNDS })} turni a testa, quando la tabella è piena, vince chi ha il totale più alto. A pari punti è parità.`}
          </p>
        }
      />
    </div>
  );
}
