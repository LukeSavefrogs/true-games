import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { BRISCOLA_VALUES, type BriscolaCard, type BriscolaRank } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardBack, PlayingCard } from './cards';

/** Cards worth points, strongest first. */
const SCORING: BriscolaRank[] = [1, 3, 10, 9, 8];

export function BriscolaRules() {
  return (
    <RulesSections
      goal={<p>{t`Fare più di 60 punti dei 120 in palio, con le carte prese nelle mani.`}</p>}
      play={
        <>
          <p>
            {t`Si gioca in 2 oppure in 4 a coppie, con le 40 carte italiane: 3 carte a testa. L'ultima carta del mazzo resta scoperta e il suo seme è la briscola, il seme più forte.`}
          </p>
          <RulesExample
            className="bc-area"
            caption={t`La carta scoperta sotto il mazzo indica la briscola: qui Spade.`}
          >
            <CardBack />
            <PlayingCard card={{ suit: 'spade', rank: 4 }} />
          </RulesExample>
          <p>
            <Trans>
              {/* biome-ignore lint/suspicious/noSuspiciousSemicolonInJsx: a semicolon in the Italian text */}A turno
              ognuno gioca una carta, senza obbligo di rispondere al seme. Prende la <b>briscola più alta</b>; se non ce
              ne sono, la carta più alta del <b>seme giocato per primo</b>. Chi prende raccoglie le carte, gioca per
              primo la mano dopo e tutti pescano una carta.
            </Trans>
          </p>
          <RulesExample className="bc-area" caption={t`Con briscola Spade, il 2 di spade batte l'asso di coppe.`}>
            <PlayingCard card={{ suit: 'coppe', rank: 1 }} />
            <RulesArrow />
            <PlayingCard card={{ suit: 'spade', rank: 2 }} highlight />
          </RulesExample>
          <p>{t`Dalla più forte: Asso, 3, Re, Cavallo, Fante, poi 7, 6, 5, 4 e 2.`}</p>
        </>
      }
      win={
        <>
          <p>{t`Finite le carte si contano i punti presi:`}</p>
          <RulesExample className="bc-area" caption={t`Le altre carte valgono 0.`}>
            {SCORING.map((rank) => {
              const c: BriscolaCard = { suit: 'denari', rank };
              const points = BRISCOLA_VALUES[rank];
              return (
                <span key={rank} className="rules-points">
                  <PlayingCard card={c} />
                  {t`${points} pt`}
                </span>
              );
            })}
          </RulesExample>
          <p>{t`Vince chi supera i 60 punti (in 4, sommando quelli della coppia). Con 60 a 60 è pareggio.`}</p>
          <p>
            {t`Con la durata "Al meglio di 3" si giocano più mani: vince la partita chi ne vince per primo 2. Una mano finita 60 a 60 non conta per nessuno e se ne gioca un'altra.`}
          </p>
        </>
      }
    />
  );
}
