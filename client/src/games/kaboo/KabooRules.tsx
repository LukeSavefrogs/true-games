import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { KABOO_HAND, KABOO_PEEK_SECONDS, KABOO_PEEKS, type KabooCard } from '@veroplay/shared';
import type { ReactNode } from 'react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardBack, CardFace } from './KabooCard';

const card = (rank: number, suit: number | null = 2): KabooCard => ({ id: 0, rank, suit: rank === 0 ? null : suit });

function Row({ cards, value }: { cards: KabooCard[]; value: ReactNode }) {
  return (
    <tr>
      <td>
        <span className="kb-area rules-cards kb-rules-cards">
          {cards.map((c, i) => (
            <CardFace key={i} card={c} />
          ))}
        </span>
      </td>
      <td>{value}</td>
    </tr>
  );
}

function Power({ cards, children }: { cards: KabooCard[]; children: ReactNode }) {
  return (
    <li>
      <span className="kb-area rules-cards kb-rules-cards">
        {cards.map((c, i) => (
          <CardFace key={i} card={c} />
        ))}
      </span>
      <span>{children}</span>
    </li>
  );
}

export function KabooRules() {
  const hand = KABOO_HAND;
  const peeks = KABOO_PEEKS;
  const seconds = KABOO_PEEK_SECONDS;
  return (
    <RulesSections
      goal={<p>{t`Avere il totale più basso con le tue carte coperte, ricordando dove sono quelle buone.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Si gioca da 2 a 4. Ognuno riceve {hand} carte coperte in una griglia 2×2: all'inizio hai {seconds} secondi
              per toccarne <b>{peeks}</b> e guardarle, poi si rigirano. Ricordale!
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`Guardi 2 carte, le altre restano un mistero.`}>
            <CardFace card={card(13, 0)} />
            <CardFace card={card(9, 3)} />
            <CardBack />
            <CardBack />
          </RulesExample>
          <p>
            <Trans>
              Al tuo turno <b>peschi dal mazzo</b> o <b>prendi la carta in cima agli scarti</b>. Puoi tenerla al posto
              di una tua carta (che va negli scarti) oppure, se l'hai pescata dal mazzo, scartarla subito e usarne il
              potere:
            </Trans>
          </p>
          <ul className="rules-tiles">
            <Power cards={[card(7, 0), card(8)]}>{t`7 o 8: guardi di nascosto una tua carta coperta.`}</Power>
            <Power
              cards={[card(9, 1), card(10, 3)]}
            >{t`9 o 10: guardi di nascosto una carta coperta di un avversario.`}</Power>
            <Power cards={[card(11), card(12, 0)]}>
              {t`Jack o Donna: scambi di posto due carte coperte sul tavolo (tue o degli avversari), senza guardarle.`}
            </Power>
            <Power cards={[card(13, 2), card(13, 3)]}>
              {t`Re nero, solo con la variante «Re nero: guarda una carta e scambia»: guardi una carta qualsiasi, poi puoi scambiarne due.`}
            </Power>
          </ul>
          <p>
            <Trans>
              <b>Scarto rapido:</b> quando qualcuno scarta, se ricordi di avere una carta uguale (es. un altro 4 o un
              altro Jack) toccala subito, anche fuori turno: la scarti e resti con una carta in meno. Vale il più
              veloce, finché il giocatore successivo non pesca. Se sbagli, la carta viene mostrata, torna al suo posto e
              peschi una carta di penalità.
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`Sul 4 scartato butti il tuo 4: una carta in meno!`}>
            <CardFace card={card(4, 0)} />
            <RulesArrow />
            <CardFace card={card(4, 3)} />
          </RulesExample>
          <p>
            <Trans>
              Quando pensi di avere il totale più basso, al posto di pescare premi <b>«Change!»</b>: le tue carte
              restano bloccate (nessuno può scambiarle) e gli altri giocano un ultimo turno a testa. Poi si scoprono
              tutte le carte.
            </Trans>
          </p>
          <p>{t`Prima della partita si sceglie la durata e se giocare senza limiti o a tempo (15 o 20 secondi per mossa: allo scadere il turno passa).`}</p>
        </>
      }
      win={
        <>
          <p>{t`Ogni carta vale dei punti: vince chi ne ha di meno.`}</p>
          <table className="kb-values">
            <tbody>
              <Row cards={[card(0)]} value={<b>−1</b>} />
              <Row cards={[card(13, 0), card(13, 1)]} value={<b>0</b>} />
              <Row cards={[card(1, 3)]} value="1" />
              <Row cards={[card(2, 1), card(10, 2)]} value={t`da 2 a 10, il loro numero`} />
              <Row cards={[card(11, 0), card(12, 3), card(13, 2)]} value="10" />
            </tbody>
          </table>
          <p>{t`Jolly −1, Re rosso (cuori e quadri) 0, Asso 1, dal 2 al 10 il loro valore, Jack, Donna e Re nero (picche e fiori) 10.`}</p>
          <p>
            <Trans>
              <b>Mano secca:</b> vince chi ha meno punti quando si scoprono le carte. <b>A punti (50 o 100):</b> si
              sommano i punti di ogni mano; appena qualcuno arriva alla soglia la partita finisce e vince chi ha il
              totale più basso.
            </Trans>
          </p>
        </>
      }
    />
  );
}
