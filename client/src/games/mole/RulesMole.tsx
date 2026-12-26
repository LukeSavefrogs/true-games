import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { MOLE_BUNNY_PENALTY, MOLE_COMBO_MAX, MOLE_COMBO_STEP, MOLE_LIVES, MOLE_LIVES_STEP } from '@veroplay/shared';
import { RulesSections } from '../../components/RulesLayout';
import { Legend } from './Legend';
import './mole.css';

export function RulesMole() {
  return (
    <RulesSections
      goal={
        <p>{t`Catch as many moles as you can as they pop out of the holes in the meadow, and beat your record.`}</p>
      }
      play={
        <>
          <p>{t`Moles come out of the 9 holes for a moment and then hide again: tap them before they disappear. On a computer you can also use the keys 1 to 9, laid out as on the number pad.`}</p>
          <div className="rules-mole">
            <Legend />
          </div>
          <ul>
            <li>{t`A mole is worth 1 point.`}</li>
            <li>{t`The golden mole is worth 3 points, but stays out less than the others.`}</li>
            <li>{t`The mole with a helmet takes two hits: the first knocks the helmet off, the second is worth 2 points.`}</li>
            <li>
              <Trans>
                Don't hit the bunny: in a timed game it costs {MOLE_BUNNY_PENALTY} points, in Three lives it costs a
                life.
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              Every {MOLE_COMBO_STEP} moles hit in a row, points multiply: ×2, then ×3, up to ×{MOLE_COMBO_MAX}. The
              combo goes back to ×1 if you tap an empty hole, hit the bunny or a mole gets away.
            </Trans>
          </p>
          <p>{t`Before the game you choose the mode:`}</p>
          <ul>
            <li>{t`Timed: you have 60 seconds, at three difficulties (Easy, Medium, Hard). The harder, the quicker and more numerous the moles; near the end of the minute they get a bit faster still.`}</li>
            <li>
              <Trans>
                Three lives: no time limit, but you have {MOLE_LIVES} lives. Every mole that gets away costs one (not
                the golden mole). Every {MOLE_LIVES_STEP} moles hit, it gets faster.
              </Trans>
            </li>
          </ul>
          <p>{t`Two players play for 60 seconds, at the chosen difficulty:`}</p>
          <ul>
            <li>{t`Online: one meadow for both. Each mole goes to whoever hits it first, and the points show in their color.`}</li>
            <li>{t`On one device: a meadow each, with the same moles. On a phone the meadows are stacked and the top one is turned round, so you can play facing each other.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`With two players, whoever has more points when the minute is up wins; equal points is a draw.`}</p>
          <p>{t`Alone there's no winning or losing: the score is what counts. The best one for each mode and difficulty is saved on this device as a record. Games alone give no leaderboard points, which come only from missions.`}</p>
        </>
      }
    />
  );
}
