import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import {
  BURRACO_ALL_ALONE,
  BURRACO_CLEAN,
  BURRACO_CLOSE,
  BURRACO_DIRTY,
  BURRACO_HAND,
  BURRACO_NO_POZZETTO,
  BURRACO_POZZETTO_ALONE,
  BURRACO_TARGETS,
  type BurracoCard,
} from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardBack, CardFace } from './BurracoCard';
import './burraco.css';

let id = 0;
const card = (rank: number, suit: number | null = 0): BurracoCard => ({
  id: id++,
  rank,
  suit: rank === 0 ? null : suit,
});

function Fan({ cards }: { cards: BurracoCard[] }) {
  return (
    <span className="bu-fan kb-area bu-rules-cards">
      {cards.map((c) => (
        <CardFace key={c.id} card={c} />
      ))}
    </span>
  );
}

const SEQ = [card(5, 2), card(6, 2), card(7, 2), card(8, 2)];
const GROUP = [card(12, 0), card(12, 2), card(12, 3)];
const DIRTY = [card(9, 3), card(10, 3), card(0), card(12, 3)];
const CLEAN = [3, 4, 5, 6, 7, 8, 9].map((r) => card(r, 1));
const SOILED = [card(10, 0), card(11, 0), card(2, 2), card(13, 0), card(1, 0)];

export function BurracoRules() {
  const hand = BURRACO_HAND;
  const rapida = BURRACO_TARGETS.rapida;
  const classica = BURRACO_TARGETS.classica;
  const lunga = BURRACO_TARGETS.lunga;
  const big = BURRACO_POZZETTO_ALONE;
  const allAlone = BURRACO_ALL_ALONE;
  const clean = BURRACO_CLEAN;
  const dirty = BURRACO_DIRTY;
  const close = BURRACO_CLOSE;
  const pozzetto = BURRACO_NO_POZZETTO;
  return (
    <RulesSections
      goal={
        <p>
          <Trans>
            Calare le carte in <b>scale</b> e <b>tris</b>, fare <b>burraco</b> (combinazioni di almeno 7 carte) e
            arrivare per primi al traguardo: {classica} punti nella partita Classica, {rapida} nella Rapida e {lunga}{' '}
            nella Lunga.
          </Trans>
        </p>
      }
      play={
        <>
          <p>
            <Trans>
              Si gioca in 2 (uno contro uno), in 3 o in 4 (a coppie, col compagno di fronte), con due mazzi di carte
              francesi e 4 jolly: 108 carte. Ognuno riceve {hand} carte e a parte si preparano due <b>pozzetti</b>{' '}
              coperti da {hand} carte. Nelle partite online i posti liberi possono andare al computer.
            </Trans>
          </p>
          <p>
            <Trans>
              Al tuo turno <b>peschi una carta dal mazzo</b> oppure <b>prendi tutti gli scarti</b>. Poi puoi calare
              nuove combinazioni o attaccare carte a quelle della tua squadra, e finisci il turno{' '}
              <b>scartando una carta</b>.
            </Trans>
          </p>
          <RulesExample
            className="kb-area"
            caption={t`Scala: almeno 3 carte in fila dello stesso seme (l'asso va prima del 2 o dopo il Re).`}
          >
            <Fan cards={SEQ} />
          </RulesExample>
          <RulesExample className="kb-area" caption={t`Tris: almeno 3 carte dello stesso valore, di qualsiasi seme.`}>
            <Fan cards={GROUP} />
          </RulesExample>
          <p>
            <Trans>
              Il <b>jolly</b> e la <b>pinella</b> (il 2) sostituiscono qualsiasi carta, ma ce ne può essere solo una per
              combinazione. Un 2 messo al suo posto nella scala del suo seme conta come carta normale.
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`Il jolly prende il posto del Jack mancante.`}>
            <Fan cards={DIRTY} />
          </RulesExample>
          <p>
            <Trans>
              Quando finisci le carte prendi il <b>pozzetto</b>: se le hai finite calando lo prendi «al volo» e continui
              a giocare, se le hai finite scartando lo giochi dal turno dopo. Ogni squadra prende un solo pozzetto.
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`Finite le carte, arriva il pozzetto: altre 11 carte.`}>
            <CardBack />
            <RulesArrow />
            <CardBack />
            <CardBack />
            <CardBack />
          </RulesExample>
          <p>
            <Trans>
              Puoi <b>chiudere</b> la smazzata scartando la tua ultima carta solo se la tua squadra ha preso il pozzetto
              e ha almeno un burraco, e l'ultima carta non può essere un jolly o una pinella. Se il mazzo arriva a 2
              carte la smazzata finisce senza chiusura.
            </Trans>
          </p>
          <p>
            <Trans>
              <b>In 3 giocatori</b> i pozzetti sono due, da {big} e da {hand} carte. All'inizio ognuno gioca per conto
              suo: chi finisce per primo le carte prende il pozzetto da {big} e resta <b>da solo</b>, gli altri due
              diventano una <b>coppia</b>, si possono attaccare carte a vicenda e prendono insieme il pozzetto da {hand}
              .
            </Trans>
          </p>
          <p>
            <Trans>
              A fine smazzata chi gioca da solo prende tutti i suoi punti, mentre la coppia li divide a metà
              (arrotondati per eccesso alla decina). Appena un giocatore arriva a {allAlone} punti, dalla smazzata dopo
              si usano tre pozzetti da {hand} carte e si gioca tutti contro tutti fino alla fine.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <RulesExample
            className="kb-area"
            caption={t`Burraco pulito: 7 carte senza jolly né pinelle, ${clean} punti.`}
          >
            <Fan cards={CLEAN} />
          </RulesExample>
          <RulesExample
            className="kb-area"
            caption={t`Burraco sporco: 7 carte o più con un jolly o una pinella, ${dirty} punti.`}
          >
            <Fan cards={[card(7, 0), card(8, 0), card(9, 0), ...SOILED]} />
          </RulesExample>
          <p>{t`A fine smazzata ogni squadra somma:`}</p>
          <ul>
            <li>{t`il valore delle carte calate: jolly 30, pinella 20, asso 15, dall'8 al Re 10, dal 3 al 7 5;`}</li>
            <li>{t`${clean} punti per ogni burraco pulito e ${dirty} per ogni burraco sporco;`}</li>
            <li>{t`${close} punti per la chiusura;`}</li>
            <li>{t`meno il valore delle carte rimaste in mano, e ${pozzetto} punti in meno se non ha preso il pozzetto.`}</li>
          </ul>
          <p>
            <Trans>
              Vince chi arriva per primo al traguardo ({rapida}, {classica} o {lunga} punti); se più squadre lo superano
              nella stessa smazzata vince chi ha più punti. Le partite con il computer non assegnano punti in
              classifica.
            </Trans>
          </p>
        </>
      }
    />
  );
}
