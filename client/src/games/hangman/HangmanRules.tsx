import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { HANGMAN_CHOOSE_SECONDS, HANGMAN_LETTER_SECONDS, HANGMAN_WORD_SECONDS } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { HangmanDrawing, HANGMAN_PARTS } from './HangmanDrawing';
import { HangmanWord } from './HangmanParts';
import './hangman.css';

export function HangmanRules() {
  const letterSeconds = HANGMAN_LETTER_SECONDS;
  const wordMinutes = HANGMAN_WORD_SECONDS / 60;
  const chooseSeconds = HANGMAN_CHOOSE_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Guess the hidden word before the stick figure is complete.`}</p>}
      win={
        <>
          <p>
            <Trans>
              At the <b>6th mistake</b> the little man is complete and the hand is lost. If you find all the letters
              first, you win.
            </Trans>
          </p>
          <RulesExample caption={t`Word revealed: you won.`}>
            <HangmanWord revealed={[...'GATTO']} />
          </RulesExample>
        </>
      }
      play={
        <div className="hm-rules">
          <p>
            {t`Guess the hidden word one letter at a time. If the letter is in it, it appears everywhere it occurs; if not, a piece is added to the little man.`}
          </p>

          <h4>{t`The 6 mistakes`}</h4>
          <p>{t`The gallows is there from the start. Each wrong letter draws, in this order:`}</p>
          <ol className="hm-rules-steps">
            {HANGMAN_PARTS.map((part, i) => {
              const n = i + 1;
              const name = tr(part);
              return (
                <li key={n}>
                  <HangmanDrawing misses={n} animate={false} className="mini" label={t`Mistake ${n}: ${name}`} />
                  <span>
                    {n}. {name}
                  </span>
                </li>
              );
            })}
          </ol>

          <h4>{t`Online mode (1 vs 1)`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Simultaneous challenge</b>: both look for the same word picked by the system, which can be filtered
                by category. If you choose a specific category you see it for the whole game (you chose it); if you
                choose "All" it stays hidden until the end, otherwise it would narrow the possible words too much.
                Whoever finds it first wins, or whoever is still in the game if the opponent is hanged. You don't see
                the other player's letters, only how many they found and how many mistakes they made.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Your own word</b>: one player writes the word (with a hint, if they like) and the other guesses it.
                Whoever wrote it wins if the opponent is hanged. The roles swap at every rematch.
              </Trans>
            </li>
          </ul>
          <p>{t`Online games award leaderboard points. Those against the computer are just practice.`}</p>

          <h4>{t`Options before the game`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Language of the words</b>: the words picked by the system are in Italian, English or Spanish. Against
                the computer it's your language, online the language of whoever creates the room; it can be changed
                before starting.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>First and last letter</b>: they can be shown right away, or the whole word can stay hidden.
              </Trans>
              <HangmanWord revealed={['G', null, null, null, null, 'O']} />
            </li>
            <li>
              <Trans>
                <b>No time limits</b>, or <b>timed</b>: {letterSeconds} seconds for each letter (if they run out it
                counts as a mistake) or {wordMinutes} minutes for the whole word (if they run out the hand is lost; in
                the simultaneous challenge it's a draw).
              </Trans>
            </li>
            <li>{t`When timed, whoever writes the word has ${chooseSeconds} seconds: then the system picks it.`}</li>
          </ul>
        </div>
      }
    />
  );
}
