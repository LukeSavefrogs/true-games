import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  DRAWPASS_DRAW_SECONDS,
  DRAWPASS_GUESS_SECONDS,
  DRAWPASS_WRITE_SECONDS,
  type DrawPassStroke,
} from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { Drawing } from './DrawPassPaper';
import './drawpass.css';

/** A little house in the sun. */
const EXAMPLE: DrawPassStroke[] = [
  { c: 6, w: 2, p: [470, 120, 500, 110, 510, 140, 480, 150, 470, 120] },
  { c: 1, w: 1, p: [160, 300, 160, 500] },
  { c: 1, w: 1, p: [160, 500, 420, 500] },
  { c: 1, w: 1, p: [420, 500, 420, 300] },
  { c: 12, w: 2, p: [130, 310, 290, 160] },
  { c: 12, w: 2, p: [290, 160, 450, 310] },
  { c: 11, w: 2, p: [290, 490, 290, 410] },
  { c: 8, w: 2, p: [40, 530, 560, 530] },
];

export function DrawPassRules() {
  const writeSeconds = DRAWPASS_WRITE_SECONDS;
  const drawMinutes = DRAWPASS_DRAW_SECONDS / 60;
  const guessSeconds = DRAWPASS_GUESS_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Pass sentences and drawings along, as in the telephone game, and laugh at how they change.`}</p>}
      play={
        <>
          <p>{t`Every player has an album. Everyone plays at the same time, and each turn the albums move to the next player.`}</p>
          <ol>
            <li>
              <Trans>
                <b>Write</b> a sentence: you have {writeSeconds} seconds.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Draw</b> the sentence you receive: you have {drawMinutes} minutes.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Guess</b> the drawing you receive: you have {guessSeconds} seconds. Then it's back to drawing.
              </Trans>
            </li>
          </ol>
          <RulesExample
            caption={t`You only see the step before yours: the sentence or the drawing.`}
            className="dp-example"
          >
            <span className="dp-sentence">{t`A house in the sun`}</span>
            <RulesArrow />
            <Drawing strokes={EXAMPLE} label={t`A house in the sun`} />
            <RulesArrow />
            <span className="dp-sentence">{t`A holiday in the country`}</span>
          </RulesExample>
          <ul>
            <li>{t`As soon as everyone has sent, the next turn starts. If time runs out, what you have done is sent by itself.`}</li>
            <li>{t`With 3 to 10 players there are as many turns as players. The host chooses whether you write the sentences or the game makes them up: then you start straight from the drawing.`}</li>
            <li>{t`With 2 players the game always makes up the sentences, and only the one drawing sees them. Take turns drawing and guessing, each time with a new sentence, for 4 or 6 turns as the host chooses.`}</li>
          </ul>
        </>
      }
      win={
        <p>{t`Nobody wins: at the end the host turns the pages of the albums for everyone, one step at a time. Online everyone gets the same points, as in a draw.`}</p>
      }
    />
  );
}
