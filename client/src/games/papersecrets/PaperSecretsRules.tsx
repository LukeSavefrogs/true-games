import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { PAPERSECRETS_STEP_SECONDS, PAPERSECRETS_STEPS } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { Story } from './PaperSecretsStories';
import { QUESTIONS } from './paperSecretsTexts';
import './papersecrets.css';

export function PaperSecretsRules() {
  const seconds = PAPERSECRETS_STEP_SECONDS;
  const count = PAPERSECRETS_STEPS.length;
  // The example answers of the questions, without their "Es." in front.
  const example = PAPERSECRETS_STEPS.map((step) => ({ text: tr(QUESTIONS[step].example).replace(/^\S+\s+/, '') }));
  return (
    <RulesSections
      goal={<p>{t`Write absurd stories together, without knowing what the others wrote.`}</p>}
      play={
        <>
          <p>{t`Everyone starts a sheet. You all play at once: for each question you answer on the sheet in front of you, then fold it and it goes to the next player.`}</p>
          <p>
            <Trans>
              There are {count} questions, always in this order. You have {seconds} seconds for each.
            </Trans>
          </p>
          <ol>
            {PAPERSECRETS_STEPS.map((step) => (
              <li key={step}>{tr(QUESTIONS[step].label)}</li>
            ))}
          </ol>
          <ul>
            <li>{t`You never see the answers already written: they are folded away.`}</li>
            <li>{t`Press “End your turn” to fold the sheet. As soon as everyone is done, the next question starts.`}</li>
            <li>{t`Until then you can change what you wrote, with “Edit answer”. If time runs out first, the answer you sent stays.`}</li>
            <li>{t`If time runs out before you write anything, the game answers for you.`}</li>
            <li>{t`The stories are read in random order, without knowing who wrote what: only the host can reveal it to everyone, with «Show names».`}</li>
            <li>{t`The host chooses how many rounds to play: each round, everyone starts a new sheet.`}</li>
          </ul>
          <RulesExample caption={t`At the end the sheet is unfolded and the story is read.`} className="ps-example">
            <div className="ps-paper">
              <Story lines={example} />
            </div>
          </RulesExample>
        </>
      }
      win={
        <p>{t`Nobody wins: at the end of each round the host unfolds the sheets for everyone, one story at a time. Online everyone gets the same points, as in a draw.`}</p>
      }
    />
  );
}
