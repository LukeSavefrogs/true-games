import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { HANGMAN_CHOOSE_SECONDS, HANGMAN_LETTER_SECONDS, HANGMAN_WORD_SECONDS } from '@veroplay/shared';
import { tr } from '../../i18n';
import { HangmanDrawing, HANGMAN_PARTS } from './HangmanDrawing';
import { HangmanWord } from './HangmanParts';
import './hangman.css';

export function HangmanRules() {
  const letterSeconds = HANGMAN_LETTER_SECONDS;
  const wordMinutes = HANGMAN_WORD_SECONDS / 60;
  const chooseSeconds = HANGMAN_CHOOSE_SECONDS;
  return (
    <div className="hm-rules">
      <p>
        {t`Indovina la parola nascosta scegliendo una lettera alla volta. Se la lettera c'è, compare in tutti i punti in cui si trova; se non c'è, si aggiunge un pezzo all'omino.`}
      </p>

      <h3>{t`I 6 errori`}</h3>
      <p>{t`Il patibolo c'è fin dall'inizio. A ogni lettera sbagliata si disegna, in quest'ordine:`}</p>
      <ol className="hm-rules-steps">
        {HANGMAN_PARTS.map((part, i) => {
          const n = i + 1;
          const name = tr(part);
          return (
            <li key={n}>
              <HangmanDrawing misses={n} animate={false} className="mini" label={t`${n}° errore: ${name}`} />
              <span>
                {n}. {name}
              </span>
            </li>
          );
        })}
      </ol>
      <p>
        <Trans>
          Al <b>6° errore</b> l'omino è completo e la mano è persa. Se scopri tutte le lettere prima, vinci.
        </Trans>
      </p>

      <h3>{t`Modalità online (1 contro 1)`}</h3>
      <ul>
        <li>
          <Trans>
            <b>Sfida simultanea</b>: tutti e due cercano la stessa parola scelta dal sistema, filtrabile per
            categoria. Se scegli una categoria precisa la vedi per tutta la partita (l'hai scelta tu); se scegli
            "Tutte" resta nascosta fino alla fine, altrimenti ridurrebbe troppo le parole possibili. Vince chi la
            scopre per primo, oppure chi resta in gioco se l'avversario viene impiccato. Non vedi le lettere
            dell'altro, solo quante ne ha trovate e quanti errori ha fatto.
          </Trans>
        </li>
        <li>
          <Trans>
            <b>Parola a scelta</b>: un giocatore scrive la parola (con un indizio, se vuole) e l'altro la indovina.
            Chi l'ha scritta vince se l'avversario viene impiccato. A ogni rivincita i ruoli si scambiano.
          </Trans>
        </li>
      </ul>
      <p>{t`Le partite online assegnano i punti in classifica. Quelle contro il computer sono solo allenamento.`}</p>

      <h3>{t`Opzioni prima della partita`}</h3>
      <ul>
        <li>
          <Trans>
            <b>Lingua delle parole</b>: le parole scelte dal sistema sono in italiano, inglese o spagnolo. Contro il
            computer è la tua lingua, online quella di chi crea la stanza; si può cambiare prima di iniziare.
          </Trans>
        </li>
        <li>
          <Trans>
            <b>Prima e ultima lettera</b>: si possono mostrare subito, oppure lasciare la parola tutta nascosta.
          </Trans>
          <HangmanWord revealed={['G', null, null, null, null, 'O']} />
        </li>
        <li>
          <Trans>
            <b>Senza limiti</b> di tempo, oppure <b>a tempo</b>: {letterSeconds} secondi per ogni lettera (se
            scadono conta come un errore) o {wordMinutes} minuti per tutta la parola (se scadono la mano è persa;
            nella sfida simultanea finisce in parità).
          </Trans>
        </li>
        <li>{t`A tempo, chi scrive la parola ha ${chooseSeconds} secondi: poi la sceglie il sistema.`}</li>
      </ul>
    </div>
  );
}
