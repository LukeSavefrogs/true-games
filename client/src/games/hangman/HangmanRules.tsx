import { HANGMAN_CHOOSE_SECONDS, HANGMAN_LETTER_SECONDS, HANGMAN_WORD_SECONDS } from '@veroplay/shared';
import { HangmanDrawing, HANGMAN_PARTS } from './HangmanDrawing';
import { HangmanWord } from './HangmanParts';
import './hangman.css';

export function HangmanRules() {
  return (
    <div className="hm-rules">
      <p>
        Indovina la parola nascosta scegliendo una lettera alla volta. Se la lettera c'è, compare in tutti i
        punti in cui si trova; se non c'è, si aggiunge un pezzo all'omino.
      </p>

      <h3>I 6 errori</h3>
      <p>Il patibolo c'è fin dall'inizio. A ogni lettera sbagliata si disegna, in quest'ordine:</p>
      <ol className="hm-rules-steps">
        {HANGMAN_PARTS.map((part, i) => (
          <li key={part}>
            <HangmanDrawing misses={i + 1} animate={false} className="mini" label={`${i + 1}° errore: ${part}`} />
            <span>
              {i + 1}. {part}
            </span>
          </li>
        ))}
      </ol>
      <p>
        Al <b>6° errore</b> l'omino è completo e la mano è persa. Se scopri tutte le lettere prima, vinci.
      </p>

      <h3>Modalità online (1 contro 1)</h3>
      <ul>
        <li>
          <b>Sfida simultanea</b>: tutti e due cercano la stessa parola scelta dal sistema, filtrabile per
          categoria. Se scegli una categoria precisa la vedi per tutta la partita (l'hai scelta tu); se scegli
          "Tutte" resta nascosta fino alla fine, altrimenti ridurrebbe troppo le parole possibili.
          Vince chi la scopre per primo, oppure chi resta in gioco se l'avversario viene impiccato.
          Non vedi le lettere dell'altro, solo quante ne ha trovate e quanti errori ha fatto.
        </li>
        <li>
          <b>Parola a scelta</b>: un giocatore scrive la parola (con un indizio, se vuole) e l'altro la indovina.
          Chi l'ha scritta vince se l'avversario viene impiccato. A ogni rivincita i ruoli si scambiano.
        </li>
      </ul>
      <p>Le partite online assegnano i punti in classifica. Quelle contro il computer sono solo allenamento.</p>

      <h3>Opzioni prima della partita</h3>
      <ul>
        <li>
          <b>Prima e ultima lettera</b>: si possono mostrare subito, oppure lasciare la parola tutta nascosta.
          <HangmanWord revealed={['G', null, null, null, null, 'O']} />
        </li>
        <li>
          <b>Senza limiti</b> di tempo, oppure <b>a tempo</b>: {HANGMAN_LETTER_SECONDS} secondi per ogni lettera
          (se scadono conta come un errore) o {HANGMAN_WORD_SECONDS / 60} minuti per tutta la parola (se scadono
          la mano è persa; nella sfida simultanea finisce in parità).
        </li>
        <li>A tempo, chi scrive la parola ha {HANGMAN_CHOOSE_SECONDS} secondi: poi la sceglie il sistema.</li>
      </ul>
    </div>
  );
}
