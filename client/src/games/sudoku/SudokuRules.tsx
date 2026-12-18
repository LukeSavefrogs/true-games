import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SUDOKU_DUEL_MAX_MISTAKES } from '@veroplay/shared';
import { Lightbulb } from 'lucide-react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './sudoku.css';

/**
 * Tiny grid from cells: "5" = given, "+5" = found, "!5" = wrong,
 * "a5"/"b5" = found by the first or second player of a duel,
 * "n27" = pencil marks, "" = empty; a leading ">" selects the cell.
 */
function MiniGrid({ cells, cols = 3 }: { cells: string[]; cols?: number }) {
  return (
    <div className="rules-sudoku" style={{ ['--cols' as string]: cols }} aria-hidden>
      {cells.map((raw, i) => {
        const sel = raw.startsWith('>');
        const c = sel ? raw.slice(1) : raw;
        const kinds: Record<string, string> = { '+': 'found', '!': 'wrong', n: 'notes', a: 'own0', b: 'own1' };
        const kind = kinds[c[0]] ?? '';
        const text = kind ? c.slice(1) : c;
        return (
          <span key={i} className={[kind, sel ? 'sel' : ''].join(' ')}>
            {kind === 'notes' ? text.split('').join(' ') : text}
          </span>
        );
      })}
    </div>
  );
}

export function SudokuRules() {
  return (
    <RulesSections
      goal={
        <p>{t`Riempire la griglia 9×9 in modo che ogni riga, ogni colonna e ogni riquadro 3×3 contenga tutti i numeri da 1 a 9, senza ripetizioni.`}</p>
      }
      play={
        <>
          <p>{t`Tocca una casella vuota e poi un numero. Le caselle della stessa riga, colonna e riquadro, e i numeri uguali, si colorano per aiutarti a vedere cosa manca.`}</p>
          <RulesExample caption={t`Nel riquadro manca solo il 3: va nella casella vuota.`}>
            <MiniGrid cells={['1', '>', '2', '4', '5', '6', '7', '8', '9']} />
            <RulesArrow />
            <MiniGrid cells={['1', '>+3', '2', '4', '5', '6', '7', '8', '9']} />
          </RulesExample>
          <p>
            <Trans>
              Con la <b>Matita</b> attiva i numeri diventano appunti: piccoli candidati da segnare nelle caselle vuote.
              Quando scrivi un numero giusto, lo stesso appunto sparisce da riga, colonna e riquadro.
            </Trans>
          </p>
          <RulesExample caption={t`Appunti: qui può andare il 2, il 5 o il 7.`}>
            <MiniGrid cells={['1', 'n257', '3', '', '4', '9', '8', '6', '']} />
          </RulesExample>
          <p>
            <Trans>
              Ogni numero sbagliato resta in rosso e conta come <b>errore</b>: in <b>Facile</b> e <b>Medio</b> la
              partita finisce al 5° errore, in <b>Difficile</b> e <b>Master</b> già al 3°.
            </Trans>
          </p>
          <RulesExample caption={t`L'8 c'è già nel riquadro: errore.`}>
            <MiniGrid cells={['1', '!8', '2', '4', '5', '6', '7', '8', '9']} />
          </RulesExample>
          <p>
            <Trans>
              Il pulsante <b>Aiuto</b> <Lightbulb size={14} aria-hidden /> rivela il numero giusto della casella
              selezionata. All'inizio è scarico: ogni riquadro 3×3 completato ti dà un aiuto.
            </Trans>
          </p>
          <p>
            <Trans>
              Nella <b>sfida 1 contro 1 online</b> due giocatori riempiono la stessa griglia nello stesso momento, senza
              turni: una casella va a chi scrive per primo il numero giusto, e prende il suo colore. Errori e appunti
              sono di ciascuno e l'avversario non li vede. Non ci sono aiuti, e gli errori concessi sono{' '}
              {SUDOKU_DUEL_MAX_MISTAKES} a ogni difficoltà.
            </Trans>
          </p>
          <RulesExample caption={t`Le caselle trovate da te e dall'avversario, in due colori.`}>
            <MiniGrid cells={['1', 'a3', '2', 'b4', '5', '', 'a7', '8', 'b9']} />
          </RulesExample>
        </>
      }
      win={
        <>
          <p>{t`Da solo vinci quando tutte le caselle sono giuste. Il cronometro misura quanto ci metti: il tempo migliore di ogni difficoltà resta salvato come record, da confrontare con gli altri giocatori nella pagina Classifica.`}</p>
          <p>{t`Una partita interrotta resta salvata e si può continuare più tardi. Da solo le partite non danno punti in classifica, che si guadagnano solo con le missioni.`}</p>
          <p>
            <Trans>
              <b>Sfida 1 contro 1 online</b>: quando la griglia è completa vince chi ha trovato più caselle (con lo
              stesso numero è pareggio), e chi arriva al {SUDOKU_DUEL_MAX_MISTAKES}° errore perde subito. Come ogni
              partita online, assegna punti in base alla durata e conta per le missioni.
            </Trans>
          </p>
        </>
      }
    />
  );
}
