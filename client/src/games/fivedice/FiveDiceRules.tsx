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
          <p>{t`Score more than your opponents by filling all ${ph({ rounds: FIVEDICE_ROUNDS })} boxes of the sheet with the best combinations of 5 dice.`}</p>
        }
        play={
          <>
            <p>{t`2 to 4 players, online or against the computer. On each turn you have up to 3 rolls:`}</p>
            <ul>
              <li>{t`tap the dice for the first roll;`}</li>
              <li>
                <Trans>
                  tap a die to <b>lock</b> it (or unlock it): it stays put in the next rolls;
                </Trans>
              </li>
              <li>{t`tap the tray around the dice to roll only the free ones again.`}</li>
            </ul>
            <p>
              {t`Your turn ends when you tap a free box in your column: the sheet shows in brackets how many points each box is worth with the dice you have now. If no combination fits you must still choose a box, which scores 0 points.`}
            </p>
            <h4>{t`The boxes`}</h4>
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
              {t`Bonus: if the boxes from Aces to Sixes add up to at least ${ph({ upperTarget })} points, you earn ${ph({ upperBonus })} more points.`}
            </p>
            <p>
              {t`Every further 5 Dice, after scoring one for ${ph({ five: P.five })} points, is worth ${ph({ extraFive })} extra points, whatever box you put it in.`}
            </p>
          </>
        }
        win={
          <p>
            {t`After ${ph({ rounds: FIVEDICE_ROUNDS })} turns each, when the sheet is full, the highest total wins. Equal points make a draw.`}
          </p>
        }
      />
    </div>
  );
}
