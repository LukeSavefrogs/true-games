import { ph, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { FIVEDICE_BOXES, FIVEDICE_POINTS, FIVEDICE_ROUNDS } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { BOX_NAMES } from './boxes';
import { BOX_HELP, BoxExample } from './BoxHelp';
import './fivedice.css';

const P = FIVEDICE_POINTS;

export function FiveDiceRules() {
  const { upperTarget, upperBonus, extraFive } = P;
  return (
    <div className="fd-rules-body">
      <RulesSections
        goal={
          <p>{t`Fare più punti degli avversari riempiendo tutte le ${ph({ rounds: FIVEDICE_ROUNDS })} caselle della tabella con le migliori combinazioni di 5 dadi.`}</p>
        }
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
            {FIVEDICE_BOXES.map((box) => (
              <RulesExample
                key={box}
                caption={
                  <>
                    <b>{tr(BOX_NAMES[box])}</b>: {BOX_HELP[box].text()}
                  </>
                }
              >
                <BoxExample box={box} />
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
