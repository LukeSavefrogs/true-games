import { ph, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { FARKLE_MODES, FARKLE_TURN_SECONDS } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { FarkleCombos, formatPoints } from './FarkleCombos';
import { DieFace } from '../../components/dice';
import './farkle.css';

const Dice = ({ values, dim = [] }: { values: number[]; dim?: number[] }) => (
  <span className="fk-rules-dice">
    {values.map((v, i) => (
      <span key={i} className={dim.includes(i) ? 'dim' : ''}>
        <DieFace value={v} />
      </span>
    ))}
  </span>
);

export function FarkleRules() {
  const quick = formatPoints(FARKLE_MODES.quick.target);
  const classic = formatPoints(FARKLE_MODES.classic.target);
  const entry = formatPoints(FARKLE_MODES.classic.entry);
  const { turn20, turn40 } = FARKLE_TURN_SECONDS;
  return (
    <div className="fk-rules">
      <RulesSections
        goal={
          <p>{t`Be the first to reach the target score by rolling 6 dice and setting aside the combinations that score.`}</p>
        }
        play={
          <>
            <p>
              {t`Play with 2 to 4 players. On your turn you roll the 6 dice, then set aside at least one die (or combination) that scores. Then you choose:`}
            </p>
            <ul>
              <li>
                <Trans>
                  <b>Roll again</b> the remaining dice to add more points, at the risk of losing them;
                </Trans>
              </li>
              <li>
                <Trans>
                  <b>Bank</b> the turn points: they are yours for good and the turn passes.
                </Trans>
              </li>
            </ul>
            <RulesExample caption={t`Set aside the 1 and the 5 (150 points) and roll the other 4 dice.`}>
              <Dice values={[1, 3, 5, 2, 6, 4]} dim={[1, 3, 4, 5]} />
            </RulesExample>
            <p>{t`While you choose the dice, the table lights up the combinations in the roll and shows at once how many points the selected ones are worth.`}</p>
            <FarkleCombos
              available={['one', 'five', 'three']}
              picked={{ points: 300, parts: [{ combo: 'three', dice: [3, 3, 3], points: 300 }] }}
            />
            <p>{t`Every die you set aside must be part of a combination: a 2 or a 3 on its own is worth nothing. Combinations only count if they come up in the same roll.`}</p>
            <h4>{t`Farkle!`}</h4>
            <RulesExample caption={t`No 1, no 5 and no three of a kind: it's a Farkle, the turn points are lost.`}>
              <Dice values={[2, 3, 4, 6, 6, 2]} />
            </RulesExample>
            <h4>{t`Hot Dice`}</h4>
            <RulesExample
              caption={t`If all 6 dice have scored, you roll them all again and keep the points collected.`}
            >
              <Dice values={[1, 1, 1]} />
              <Dice values={[5, 5, 5]} />
              <RulesArrow />
              <Dice values={[4, 2, 6, 1, 3, 5]} />
            </RulesExample>
            <p>{t`Before the game you choose the mode:`}</p>
            <ul>
              <li>
                <Trans>
                  <b>Quick</b>: target of {quick} points, you score from the very first turn.
                </Trans>
              </li>
              <li>
                <Trans>
                  <b>Classic</b>: target of {classic} points; to get on the board you must bank at least {entry} points
                  in a single turn.
                </Trans>
              </li>
            </ul>
            <p>{t`You can also choose the combinations: "All", or "Essential", without the straight, three pairs and two triplets. With the essential ones Hot Dice are rarer, and two triplets are worth the sum of their points.`}</p>
            <p>
              {t`You also choose the time: no limit, or ${ph({ a: turn20 })} or ${ph({ b: turn40 })} seconds per roll. If time runs out, the game sets aside the best dice and banks them for you (if you can't get on the board yet, you lose the turn points).`}
            </p>
          </>
        }
        win={
          <>
            <p>{t`When a player reaches or passes the target, everyone else gets one last turn to try to beat them.`}</p>
            <p>{t`In the end, whoever has the most points banked wins. If several players are tied at the top they win together; if everyone is tied it's a draw.`}</p>
          </>
        }
      />
    </div>
  );
}
