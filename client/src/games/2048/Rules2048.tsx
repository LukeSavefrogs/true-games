import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { Undo2 } from 'lucide-react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './2048.css';

/** A row of tiles, 0 = empty. */
function MiniRow({ values }: { values: number[] }) {
  return (
    <div className="rules-2048" aria-hidden>
      {values.map((v, i) =>
        v ? (
          <span key={i} className="g2048-mini" data-v={v}>
            {v}
          </span>
        ) : (
          <span key={i} className="g2048-mini empty" />
        ),
      )}
    </div>
  );
}

export function Rules2048() {
  return (
    <RulesSections
      goal={
        <p>{t`Far scorrere le tessere numerate sulla griglia 4×4 e fondere quelle uguali fino a creare la tessera 2048.`}</p>
      }
      play={
        <>
          <p>{t`Scorri sulla griglia in una delle quattro direzioni (su un computer, frecce o WASD): tutte le tessere scivolano da quella parte finché non trovano il bordo o un'altra tessera.`}</p>
          <p>{t`Due tessere uguali che si scontrano si fondono in una sola con il valore doppio, e il nuovo valore si aggiunge al punteggio. In una mossa ogni tessera si fonde una volta sola.`}</p>
          <RulesExample caption={t`Verso sinistra: i due 2 diventano un 4, i due 4 un 8.`}>
            <MiniRow values={[2, 2, 4, 4]} />
            <RulesArrow />
            <MiniRow values={[4, 8, 0, 0]} />
          </RulesExample>
          <p>{t`Dopo ogni mossa compare una nuova tessera, un 2 o (più di rado) un 4, in una casella vuota.`}</p>
          <p>
            <Trans>
              <b>Annulla mossa</b> <Undo2 size={14} aria-hidden /> toglie l'ultima mossa, una volta sola: rifacendola
              compare la stessa tessera, quindi non serve a cambiare la fortuna. Il pulsante <b>Tutorial</b> ti guida
              nelle prime mosse.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>{t`Vinci quando crei la tessera 2048, e puoi continuare a giocare per alzare il punteggio. La partita finisce quando la griglia è piena e nessuna mossa può fondere più niente.`}</p>
          <p>{t`Il punteggio migliore resta salvato su questo dispositivo come record, e la partita in corso si salva da sola: la ritrovi quando torni. È un gioco per un giocatore: le partite non danno punti in classifica, che si guadagnano solo con le missioni (la tessera più alta di ogni partita conta per i traguardi).`}</p>
        </>
      }
    />
  );
}
