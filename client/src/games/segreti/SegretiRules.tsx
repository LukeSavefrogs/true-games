import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SEGRETI_STEP_SECONDS, SEGRETI_STEPS } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { Story } from './SegretiStories';
import { QUESTIONS } from './segretiTexts';
import './segreti.css';

export function SegretiRules() {
  const seconds = SEGRETI_STEP_SECONDS;
  const count = SEGRETI_STEPS.length;
  // The example answers of the questions, without their "Es." in front.
  const example = SEGRETI_STEPS.map((step, q) => ({
    author: q,
    text: tr(QUESTIONS[step].example).replace(/^\S+\s+/, ''),
  }));
  return (
    <RulesSections
      goal={<p>{t`Scrivere insieme storie assurde, senza sapere cosa hanno scritto gli altri.`}</p>}
      play={
        <>
          <p>{t`Ognuno inizia un foglietto. Si gioca tutti insieme: a ogni domanda rispondi sul foglietto che hai davanti, poi lo pieghi e passa al giocatore dopo.`}</p>
          <p>
            <Trans>
              Le domande sono {count}, sempre in quest'ordine. Per ognuna hai {seconds} secondi.
            </Trans>
          </p>
          <ol>
            {SEGRETI_STEPS.map((step) => (
              <li key={step}>{tr(QUESTIONS[step].label)}</li>
            ))}
          </ol>
          <ul>
            <li>{t`Non vedi mai le risposte già scritte: sono piegate via.`}</li>
            <li>{t`Premi «Finisci il turno» per piegare il foglio. Appena tutti hanno finito, si passa alla domanda dopo.`}</li>
            <li>{t`Se il tempo finisce prima che tu scriva qualcosa, il gioco risponde al posto tuo.`}</li>
            <li>{t`Le storie si leggono senza sapere chi ha scritto cosa: per scoprirlo premi «Mostra i nomi», che vale solo sul tuo schermo.`}</li>
            <li>{t`L'host sceglie quanti round giocare: in ogni round ognuno inizia un foglietto nuovo.`}</li>
          </ul>
          <RulesExample caption={t`Alla fine il foglietto si apre e si legge la storia.`} className="sg-example">
            <div className="sg-paper">
              <Story lines={example} />
            </div>
          </RulesExample>
        </>
      }
      win={
        <p>{t`Non vince nessuno: alla fine di ogni round l'host apre i foglietti per tutti, una storia alla volta. Online tutti ricevono gli stessi punti, come in un pareggio.`}</p>
      }
    />
  );
}
