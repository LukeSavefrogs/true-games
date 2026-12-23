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
      goal={<p>{t`Passarsi frasi e disegni come nel telefono senza fili, e ridere di come si trasformano.`}</p>}
      play={
        <>
          <p>{t`Ogni giocatore ha un album. Si gioca tutti insieme, e a ogni turno gli album passano al giocatore dopo.`}</p>
          <ol>
            <li>
              <Trans>
                <b>Scrivi</b> una frase: hai {writeSeconds} secondi.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Disegna</b> la frase che ricevi: hai {drawMinutes} minuti.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Indovina</b> il disegno che ricevi: hai {guessSeconds} secondi. Poi si torna a disegnare.
              </Trans>
            </li>
          </ol>
          <RulesExample
            caption={t`Vedi solo il passaggio prima del tuo: la frase o il disegno.`}
            className="dp-example"
          >
            <span className="dp-sentence">{t`Una casa al sole`}</span>
            <RulesArrow />
            <Drawing strokes={EXAMPLE} label={t`Una casa al sole`} />
            <RulesArrow />
            <span className="dp-sentence">{t`Vacanze in campagna`}</span>
          </RulesExample>
          <ul>
            <li>{t`Appena tutti hanno inviato, si passa al turno dopo. Se il tempo finisce, si invia da solo quello che hai fatto.`}</li>
            <li>{t`Da 3 a 10 giocatori si fanno tanti turni quanti sono i giocatori. L'host sceglie se scrivete voi le frasi o se le genera il gioco: in quel caso si parte subito dal disegno.`}</li>
            <li>{t`In 2 giocatori le frasi le genera sempre il gioco, e le vede solo chi disegna. A turno disegnate e indovinate, ogni volta con una frase nuova, per 4 o 6 turni a scelta dell'host.`}</li>
          </ul>
        </>
      }
      win={
        <p>{t`Non vince nessuno: alla fine l'host sfoglia gli album per tutti, un passaggio alla volta. Online tutti ricevono gli stessi punti, come in un pareggio.`}</p>
      }
    />
  );
}
