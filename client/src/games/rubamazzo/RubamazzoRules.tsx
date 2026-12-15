import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { PlayingCard } from './RubamazzoCard';
import './rubamazzo.css';

// Cards are numbers: suit * 10 + value - 1 (denari, coppe, spade, bastoni).
const SEVEN_COPPE = 16;
const SEVEN_SPADE = 26;
const FIVE_DENARI = 4;
const FIVE_BASTONI = 34;
const KING_SPADE = 29;

export function RubamazzoRules() {
  return (
    <RulesSections
      goal={<p>{t`Finire la partita con il mazzetto più alto, rubando quelli degli avversari.`}</p>}
      play={
        <>
          <p>
            {t`Si gioca da 2 a 4 con le 40 carte italiane: 3 carte a testa e 4 scoperte in tavola. Ognuno ha il proprio mazzetto, con la carta in cima scoperta. A turno giochi una carta:`}
          </p>
          <ol>
            <li>
              <Trans>
                <b>Rubi</b>: se la carta in cima al mazzetto di un avversario ha lo stesso valore, ti prendi tutto il
                suo mazzetto.
              </Trans>
            </li>
          </ol>
          <RulesExample className="rm-area" caption={t`Il tuo 7 ruba il mazzetto con un 7 in cima.`}>
            <PlayingCard card={SEVEN_COPPE} />
            <RulesArrow />
            <PlayingCard card={null} />
            <PlayingCard card={SEVEN_SPADE} />
          </RulesExample>
          <ol start={2}>
            <li>
              <Trans>
                <b>Prendi</b>: se in tavola c'è una carta dello stesso valore, la prendi e la metti sul tuo mazzetto.
              </Trans>
            </li>
          </ol>
          <RulesExample className="rm-area" caption={t`Il 5 prende il 5 in tavola.`}>
            <PlayingCard card={FIVE_BASTONI} />
            <RulesArrow />
            <PlayingCard card={FIVE_DENARI} />
            <PlayingCard card={KING_SPADE} />
          </RulesExample>
          <ol start={3}>
            <li>{t`Altrimenti la carta resta in tavola.`}</li>
          </ol>
          <p>
            {t`Con le regole base, se puoi rubare devi farlo (rubare viene prima di prendere) e se puoi prendere non puoi lasciare la carta in tavola. Quando tutti finiscono le carte se ne distribuiscono altre 3, finché c'è mazzo. Prima della partita puoi scegliere alcune varianti.`}
          </p>
        </>
      }
      win={
        <>
          <p>
            {t`Quando mazzo e mani sono finiti, vince chi ha il mazzetto con più carte. In caso di parità vincono tutti quelli in testa; se sono tutti pari, nessuno vince.`}
          </p>
          <p>
            {t`Con la durata "Al meglio di 3" si giocano più mani: vince la partita chi ne vince per primo 2. Una mano senza un solo vincitore (per esempio 20 carte a 20) non conta per nessuno e se ne gioca un'altra.`}
          </p>
        </>
      }
    />
  );
}
