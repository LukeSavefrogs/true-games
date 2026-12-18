import { t } from '@lingui/core/macro';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './fifteen.css';

/** A row of small tiles, 0 = the gap. */
function MiniRow({ values }: { values: number[] }) {
  return (
    <div className="rules-fifteen" aria-hidden>
      {values.map((v, i) =>
        v ? (
          <span key={i} className="fifteen-mini" data-v={v}>
            {v}
          </span>
        ) : (
          <span key={i} className="fifteen-mini gap" />
        ),
      )}
    </div>
  );
}

export function RulesFifteen() {
  return (
    <RulesSections
      goal={
        <p>{t`Rimettere in ordine le 15 tessere numerate della griglia 4×4, da 1 a 15, dall'alto a sinistra fino in basso a destra, con la casella vuota in fondo.`}</p>
      }
      play={
        <>
          <p>{t`Tocca una tessera accanto alla casella vuota (sopra, sotto, a destra o a sinistra) e scivola al suo posto. Puoi anche trascinarla verso la casella vuota, o scorrere sulla griglia; su un computer vanno bene anche le frecce o WASD.`}</p>
          <p>{t`Se tocchi una tessera più lontana ma sulla stessa riga o colonna della casella vuota, scivolano insieme anche quelle in mezzo: ogni tessera spostata conta come una mossa.`}</p>
          <RulesExample caption={t`Toccando il 3 scivolano 1, 2 e 3: sono 3 mosse.`}>
            <MiniRow values={[0, 1, 2, 3]} />
            <RulesArrow />
            <MiniRow values={[1, 2, 3, 0]} />
          </RulesExample>
          <p>{t`Le tessere vengono mescolate a caso a ogni nuova partita, ma sempre in modo che si possano rimettere in ordine.`}</p>
        </>
      }
      win={
        <>
          <p>{t`Vinci quando tutte le tessere sono in ordine. Il cronometro parte con la prima mossa: meno tempo e meno mosse ti servono, meglio è.`}</p>
          <p>{t`Il tempo migliore e il minor numero di mosse restano salvati su questo dispositivo come record, e la partita in corso si salva da sola: la ritrovi quando torni. È un gioco per un giocatore: le partite non danno punti in classifica, che si guadagnano solo con le missioni.`}</p>
        </>
      }
    />
  );
}
