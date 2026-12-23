import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  DRAWPASS_DRAW_SECONDS,
  DRAWPASS_GUESS_SECONDS,
  DRAWPASS_WRITE_SECONDS,
  SKETCH_CHOOSE_SECONDS,
  SKETCH_DRAW_MAX,
  SKETCH_GUESS_MAX,
  SKETCH_GUESS_MIN,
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
  return (
    <RulesSections
      goal={
        <>
          <p>{t`Classica: passarsi frasi e disegni come nel telefono senza fili, e ridere di come si trasformano.`}</p>
          <p>{t`Sketch & Guess: indovinare per primi il disegno degli altri, mentre lo fanno.`}</p>
        </>
      }
      play={
        <>
          <p>{t`L'host sceglie la modalità nella stanza, prima di iniziare.`}</p>
          <h4>{t`Classica`}</h4>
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
          <h4>Sketch &amp; Guess</h4>
          <ol>
            <li>{t`A turno, un giocatore ha ${chooseSeconds} secondi per scegliere una parola tra tre, poi la disegna.`}</li>
            <li>{t`Gli altri vedono il disegno mentre nasce e scrivono in chat che cos'è. Con il tempo compaiono una o due lettere della parola.`}</li>
            <li>{t`Se la risposta è quasi giusta, solo tu leggi "Fuochino!". Se è giusta, gli altri sanno che hai indovinato, ma non la parola.`}</li>
            <li>{t`Il turno finisce quando hanno indovinato tutti, o quando scade il tempo. In ogni giro disegnano tutti una volta.`}</li>
          </ol>
          <ul>
            <li>{t`Chi indovina prende da ${guessMax} a ${guessMin} punti: più è veloce, più ne prende.`}</li>
            <li>{t`Chi disegna prende fino a ${drawMax} punti, in base a quanti indovinano. Non può scrivere in chat, e non vale scrivere la parola sul foglio.`}</li>
            <li>{t`L'host sceglie da 2 a 5 giri, il tempo per turno (60, 80 o 100 secondi) e, se vuole, aggiunge parole sue.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Classica: non vince nessuno. Alla fine l'host sfoglia gli album per tutti, un passaggio alla volta. Online tutti ricevono gli stessi punti, come in un pareggio.`}</p>
          <p>{t`Sketch & Guess: vince chi ha più punti alla fine dei giri.`}</p>
        </>
      }
    />
  );
}
