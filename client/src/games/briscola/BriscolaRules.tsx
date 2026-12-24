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
      goal={<p>{t`Score more than 60 of the 120 points at stake, with the cards you take in the tricks.`}</p>}
      play={
        <>
          <p>
            {t`Played by 2, or by 4 in pairs, with the 40 Italian cards: 3 cards each. The last card of the deck stays face up and its suit is the trump, the strongest suit.`}
          </p>
          <RulesExample className="bc-area" caption={t`The face-up card under the deck shows the trump: here Swords.`}>
            <CardBack />
            <PlayingCard card={{ suit: 'swords', rank: 4 }} />
          </RulesExample>
          <p>
            <Trans>
              In turn everyone plays a card, with no need to follow suit. The <b>highest trump</b> takes the trick; if
              there is none, the highest card of the <b>suit led first</b>. Whoever takes it collects the cards, leads
              the next trick and everyone draws a card.
            </Trans>
          </p>
          <RulesExample className="bc-area" caption={t`With Swords as trump, the 2 of swords beats the ace of cups.`}>
            <PlayingCard card={{ suit: 'cups', rank: 1 }} />
            <RulesArrow />
            <PlayingCard card={{ suit: 'swords', rank: 2 }} highlight />
          </RulesExample>
          <p>{t`From the strongest: Ace, 3, King, Knight, Jack, then 7, 6, 5, 4 and 2.`}</p>
        </>
      }
      win={
        <>
          <p>{t`When the cards run out, the points taken are counted:`}</p>
          <RulesExample className="bc-area" caption={t`The other cards are worth 0.`}>
            {SCORING.map((rank) => {
              const c: BriscolaCard = { suit: 'coins', rank };
              const points = BRISCOLA_VALUES[rank];
              return (
                <span key={rank} className="rules-points">
                  <PlayingCard card={c} />
                  {t`${points} pt`}
                </span>
              );
            })}
          </RulesExample>
          <p>{t`Whoever goes over 60 points wins (with 4, adding up the pair's points). 60 to 60 is a draw.`}</p>
          <p>
            {t`With the "Best of 3" length you play several hands: the first to win 2 wins the game. A hand ending 60 all counts for nobody, and another one is played.`}
          </p>
        </>
      }
    />
  );
}
