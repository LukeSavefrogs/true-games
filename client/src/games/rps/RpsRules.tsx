import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { RPS_CLASSIC, RPS_EXTENDED, RPS_TIMER_SECONDS } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { BeatsChart, SignIcon } from './signs';
import './rps.css';

export function RpsRules() {
  const seconds = RPS_TIMER_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Beat your opponent by choosing the right sign, round after round.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Each round both players choose a sign <b>in secret</b>: you only see that your opponent has chosen. Once
              you've both confirmed, to the call of “Rock… Paper… Scissors!” the signs are revealed together.
            </Trans>
          </p>
          <BeatsChart signs={RPS_CLASSIC} />
          <RulesExample caption={t`Rock smashes Scissors: the round is yours.`}>
            <SignIcon sign="rock" className="win" />
            <SignIcon sign="scissors" className="lose" />
          </RulesExample>
          <p>{t`With the same sign the round is a draw and is played again, without counting.`}</p>

          <h4>{t`Lizard & Spock`}</h4>
          <p>
            <Trans>
              <b>Lizard</b> and <b>Spock</b> join in: with 5 signs each one beats two and loses to the other two, so
              draws are rarer.
            </Trans>
          </p>
          <BeatsChart signs={RPS_EXTENDED} />

          <h4>{t`Options before the game`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Length</b>: best of 3 rounds (first to win 2), of 5 (3 wins) or of 7 (4 wins).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Consecutive wins</b>: whoever wins 2 or 3 rounds in a row wins. If you lose a round your streak
                starts again from zero; a draw doesn't break it.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>No repeats</b>: you can't play the same sign two rounds in a row (even after a draw). The sign you
                just used stays disabled for one round.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>No time limit</b>, or <b>timed</b>: {seconds} seconds to choose, then a random sign among the
                available ones is played.
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`The match goes to whoever first reaches the required rounds (or the streak of wins in a row).`}</p>
          <p>{t`Online games award leaderboard points. Those against the computer are just practice.`}</p>
        </>
      }
    />
  );
}
