import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SOL_POINTS, SOL_STUCK_GRACE_SECONDS } from '@veroplay/shared';
import type { CSSProperties } from 'react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardBack, CardFace } from './SolitaireCard';
import './solitaire.css';

/** Card by rank and suit (0 hearts, 1 diamonds, 2 spades, 3 clubs). */
const card = (rank: number, suit: number) => suit * 13 + rank - 1;

export function SolitaireRules() {
  const p = SOL_POINTS;
  const grace = SOL_STUCK_GRACE_SECONDS / 60;
  return (
    <RulesSections
      goal={
        <p>
          <Trans>
            Una sfida a <b>Solitario</b> (Klondike) in due: ricevete <b>lo stesso identico mazzo</b>, mescolato allo stesso
            modo, e giocate in contemporanea, ognuno sul proprio tavolo. Vince chi è più bravo, non chi è più fortunato.
          </Trans>
        </p>
      }
      play={
        <>
          <p>
            <Trans>
              Sul tavolo ci sono <b>7 colonne</b>: nella prima 1 carta, nell'ultima 7, e solo quella in cima è scoperta.
              In alto ci sono il <b>mazzo</b>, gli <b>scarti</b> e le <b>4 scale</b>, una per seme, da costruire dall'Asso
              al Re.
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                Nelle colonne le carte si impilano <b>in ordine decrescente</b> e <b>a colori alterni</b> (rosso su nero,
                nero su rosso). Puoi spostare anche una fila intera di carte scoperte.
              </Trans>
            </li>
            <li>
              <Trans>
                In una colonna vuota può andare solo un <b>Re</b> (con la fila che ha sopra).
              </Trans>
            </li>
            <li>
              <Trans>
                Quando sposti l'ultima carta scoperta di una colonna, quella coperta sotto si gira.
              </Trans>
            </li>
            <li>
              <Trans>
                Tocca il mazzo per pescare. Quando finisce, toccalo ancora per rigirare gli scarti.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Il 6 di fiori va sul 7 di cuori: nero su rosso, uno in meno. Le scale invece salgono per seme: Asso, 2, 3…`}>
            <span className="sol-rules-col">
              <CardBack style={{ '--y': 0 } as CSSProperties} />
              <CardFace card={card(7, 0)} style={{ '--y': 0.18 } as CSSProperties} />
              <CardFace card={card(6, 3)} style={{ '--y': 0.48 } as CSSProperties} />
            </span>
            <RulesArrow />
            <span className="sol-rules-row">
              <CardFace card={card(1, 1)} />
              <CardFace card={card(2, 1)} />
              <CardFace card={card(3, 1)} />
            </span>
          </RulesExample>

          <h4>{t`Comandi rapidi`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Trascina</b> le carte dove vuoi metterle, oppure toccane una e poi tocca la colonna o la scala di arrivo.
              </Trans>
            </li>
            <li>
              <Trans>
                Con un <b>doppio tocco</b> (o doppio clic) una carta va da sola sulla sua scala, o se non può nella prima
                colonna dove sta.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Annulla mossa</b> torna indietro di una mossa, anche più volte, e restituisce i punti di prima.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Completamento automatico</b> compare quando tutte le carte del tavolo sono scoperte (pescando 3 carte, anche
                il mazzo deve essere finito): chiude le scale in un colpo.
              </Trans>
            </li>
          </ul>

          <h4>{t`Punteggio`}</h4>
          <ul>
            <li>{t`Carta su una scala: +${p.toFoundation}`}</li>
            <li>{t`Carta dagli scarti a una colonna: +${p.wasteToTableau}`}</li>
            <li>{t`Carta coperta che si gira: +${p.reveal}`}</li>
            <li>{t`Carta tolta da una scala e rimessa in colonna: ${p.foundationToTableau}`}</li>
            <li>{t`Scarti rigirati: ${p.recycle[1]} pescando 1 carta, ${p.recycle[3]} pescando 3 carte`}</li>
          </ul>
          <p>{t`Il punteggio non scende mai sotto zero.`}</p>

          <h4>{t`Opzioni prima della partita`}</h4>
          <ul>
            <li>
              <Trans>
                <b>1 carta alla volta</b>: più rapida e scorrevole. <b>3 carte alla volta</b>: la pescata classica, più
                tattica, in cui puoi giocare solo l'ultima delle tre.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Sfida a tempo</b> (3 o 5 minuti) oppure <b>Tempo libero</b>, senza cronometro.
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              In alto vedi quante carte ha già messo l'avversario sulle scale e il suo punteggio, ma non le sue mosse.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>
            <Trans>
              Chi completa per primo tutte e 4 le scale vince subito, in qualunque modalità.
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                <b>Sfida a tempo</b>: allo scadere vince il punteggio più alto (a parità, chi ha più carte sulle scale). Con
                tutto uguale è pareggio.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Tempo libero</b>: se non trovi più mosse premi «Non ho più mosse» (vale solo se davvero non ce ne sono più). L'avversario ha ancora {grace} minuti
                per completare le scale; poi, o se anche l'avversario si ferma, vince chi ha più carte sulle scale (a parità, il
                punteggio più alto).
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              <b>Da solo</b>: un solitario classico, senza limiti di tempo, pescando 1 o 3 carte. Vinci completando le 4 scale; se ti
              blocchi puoi abbandonare. Puoi lasciare la partita e riprenderla più tardi.
            </Trans>
          </p>
          <p>{t`Le partite online assegnano i punti in classifica. Quelle contro il computer sono solo allenamento, quelle da solo contano per le missioni in singolo.`}</p>
        </>
      }
    />
  );
}
