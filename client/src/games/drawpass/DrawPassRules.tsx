import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  DRAWPASS_DRAW_SECONDS,
  DRAWPASS_GUESS_SECONDS,
  DRAWPASS_WRITE_SECONDS,
  MACARON_LOOK_SECONDS,
  MACARON_MIN_PLAYERS,
  SKETCH_CHOOSE_SECONDS,
  SKETCH_DRAW_MAX,
  SKETCH_GUESS_MAX,
  SKETCH_GUESS_MIN,
  TURN_POINTS,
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
  const chooseSeconds = SKETCH_CHOOSE_SECONDS;
  const guessMax = SKETCH_GUESS_MAX;
  const guessMin = SKETCH_GUESS_MIN;
  const drawMax = SKETCH_DRAW_MAX;
  const lookSeconds = MACARON_LOOK_SECONDS;
  const macaronMin = MACARON_MIN_PLAYERS;
  const turnPoints = TURN_POINTS;
  return (
    <RulesSections
      goal={
        <>
          <p>{t`Classic: pass sentences and drawings along as in the telephone game, and laugh at how they change.`}</p>
          <p>{t`Sketch & Guess: be the first to guess what the others are drawing, while they draw it.`}</p>
          <p>{t`Macaron: copy the drawings from memory, from player to player, and see whether the last one still guesses the word.`}</p>
        </>
      }
      play={
        <>
          <p>{t`The host picks the mode in the room, before starting.`}</p>
          <h4>{t`Classic`}</h4>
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
          <h4>Sketch &amp; Guess</h4>
          <ol>
            <li>{t`In turn, a player has ${chooseSeconds} seconds to pick one word out of three, then draws it.`}</li>
            <li>{t`The others see the drawing as it is made and write in the chat what it is. As time passes, one or two letters of the word appear.`}</li>
            <li>{t`If your answer is almost right, only you read "So close!". If it's right, the others know that you guessed, but not the word.`}</li>
            <li>{t`The turn ends when everyone has guessed, or when the time is up. In each round everyone draws once.`}</li>
          </ol>
          <ul>
            <li>{t`Whoever guesses gets from ${guessMax} to ${guessMin} points: the faster, the more.`}</li>
            <li>{t`Whoever draws gets up to ${drawMax} points, depending on how many guess. They can't write in the chat, and writing the word on the sheet is not allowed.`}</li>
            <li>{t`The host picks from 2 to 5 rounds, the time per turn (60, 80 or 100 seconds) and can add their own words.`}</li>
          </ul>
          <h4>Macaron</h4>
          <ol>
            <li>{t`Everyone gets a word from the game and draws it, in ${drawMinutes} minutes.`}</li>
            <li>{t`Each turn the drawings move to the next player. You see the one you receive for ${lookSeconds} seconds: then it disappears, and you have ${drawMinutes} minutes to copy it from memory.`}</li>
            <li>{t`In the last turn, you have ${guessSeconds} seconds to guess the word from the last drawing of the chain.`}</li>
          </ol>
          <ul>
            <li>{t`You need at least ${macaronMin} players. There are as many turns as players, and you only play once on each chain.`}</li>
            <li>{t`If a player draws nothing in time, the next one gets the drawing before it.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Classic: nobody wins. At the end the host turns the pages of the albums for everyone, one step at a time. Online everyone gets the same points, as in a draw.`}</p>
          <p>{t`Sketch & Guess: whoever has the most points at the end of the rounds wins. Before the ranking, the host shows the drawings to everyone.`}</p>
          <p>{t`Macaron: nobody wins. The host shows every chain, from the word to the last guess. Everyone gets ${turnPoints} points for each turn, however long the game lasts.`}</p>
          <p>{t`In every mode, at the end you can look at all the drawings again.`}</p>
        </>
      }
    />
  );
}
