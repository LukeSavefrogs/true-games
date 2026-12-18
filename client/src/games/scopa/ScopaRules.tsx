import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { MATCH_WINS, SCOPA_TARGET, type ScopaCard } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { ScopaCardView } from './ScopaCard';
import './scopa.css';

const card = (rank: number, suit: ScopaCard['suit']): ScopaCard => ({ rank, suit });

export function ScopaRules() {
  const target = SCOPA_TARGET;
  const wins = MATCH_WINS;
  return (
    <RulesSections
      goal={
        <p>{t`Fare più punti degli avversari prendendo carte dalla tavola: di solito vince chi arriva per primo a ${target}.`}</p>
      }
      play={
        <>
          <p>
            {t`Si gioca in 2 oppure in 4 a coppie, con le 40 carte italiane: 3 carte a testa e 4 scoperte in tavola. Le carte valgono il loro numero; Fante 8, Cavallo 9 e Re 10. A turno giochi una carta:`}
          </p>
          <ul>
            <li>
              <Trans>
                prendi una carta di <b>pari valore</b> oppure più carte la cui <b>somma</b> è uguale. Se c'è una carta
                di pari valore devi prendere quella;
              </Trans>
            </li>
            <li>{t`se non puoi prendere, la carta resta in tavola.`}</li>
          </ul>
          <RulesExample className="scopa" caption={t`Il 7 prende il 3 e il 4 insieme (3 + 4 = 7).`}>
            <ScopaCardView card={card(7, 'bastoni')} />
            <RulesArrow />
            <ScopaCardView card={card(3, 'coppe')} />
            <span className="rules-plus">+</span>
            <ScopaCardView card={card(4, 'spade')} />
          </RulesExample>
          <p>
            <Trans>
              Se prendi tutte le carte in tavola fai <b>scopa</b> e guadagni un punto (non vale all'ultima giocata della
              mano). Finite le carte se ne distribuiscono altre 3; a fine mano le carte rimaste in tavola vanno a chi ha
              preso per ultimo.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>{t`A fine mano si contano i punti:`}</p>
          <ul>
            <li>{t`1 punto per ogni scopa;`}</li>
            <li>{t`1 punto a chi ha preso più carte (più di 20);`}</li>
            <li>{t`1 punto a chi ha preso più denari (più di 5);`}</li>
            <li>{t`1 punto a chi ha il settebello, il 7 di denari;`}</li>
            <li>{t`1 punto per la primiera migliore: si somma la carta più alta di ogni seme (prima il 7, poi 6, asso, 5…); serve almeno una carta per seme.`}</li>
          </ul>
          <RulesExample className="scopa" caption={t`Il settebello vale un punto da solo.`}>
            <ScopaCardView card={card(7, 'denari')} />
          </RulesExample>
          <p>{t`Prima della partita scegli la durata:`}</p>
          <ul>
            <li>
              <Trans>
                <b>fino a {target} punti</b> (normale): vince chi arriva ad almeno {target} punti ed è da solo in testa;
                altrimenti si gioca un'altra mano;
              </Trans>
            </li>
            <li>
              <Trans>
                <b>partita secca</b>: si gioca una sola mano e vince chi fa più punti; a pari punti la partita finisce
                pari;
              </Trans>
            </li>
            <li>
              <Trans>
                <b>al meglio di 3</b>: ogni mano la vince chi fa più punti, e vince la partita chi ne vince {wins}. Una
                mano finita pari non conta e se ne gioca un'altra.
              </Trans>
            </li>
          </ul>
          <p>{t`Puoi anche attivare varianti come Asso piglia tutto e Napola.`}</p>
        </>
      }
    />
  );
}
