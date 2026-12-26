import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { PlayingCard } from './RubamazzoCard';
import './rubamazzo.css';

// Cards are numbers: suit * 10 + value - 1 (coins, cups, swords, clubs).
const SEVEN_CUPS = 16;
const SEVEN_SWORDS = 26;
const FIVE_COINS = 4;
const FIVE_CLUBS = 34;
const KING_SWORDS = 29;

export function RubamazzoRules() {
  return (
    <RulesSections
      goal={<p>{t`End the game with the biggest pile, stealing your opponents' piles.`}</p>}
      play={
        <>
          <p>
            {t`Played by 2 to 4 with the 40 Italian cards: 3 cards each and 4 face up on the table. Everyone has their own pile, with the top card face up. In turn you play a card:`}
          </p>
          <ol>
            <li>
              <Trans>
                <b>Steal</b>: if the top card of an opponent's pile has the same value, you take their whole pile.
              </Trans>
            </li>
          </ol>
          <RulesExample className="rm-area" caption={t`Your 7 steals the pile with a 7 on top.`}>
            <PlayingCard card={SEVEN_CUPS} />
            <RulesArrow />
            <PlayingCard card={null} />
            <PlayingCard card={SEVEN_SWORDS} />
          </RulesExample>
          <ol start={2}>
            <li>
              <Trans>
                <b>Capture</b>: if there is a card of the same value on the table, you take it and put it on your pile.
              </Trans>
            </li>
          </ol>
          <RulesExample className="rm-area" caption={t`The 5 captures the 5 on the table.`}>
            <PlayingCard card={FIVE_CLUBS} />
            <RulesArrow />
            <PlayingCard card={FIVE_COINS} />
            <PlayingCard card={KING_SWORDS} />
          </RulesExample>
          <ol start={3}>
            <li>{t`Otherwise the card stays on the table.`}</li>
          </ol>
          <p>
            {t`With the basic rules, if you can steal you must (stealing comes before capturing), and if you can capture you can't leave the card on the table. When everyone runs out of cards, 3 more are dealt while the deck lasts. Before the game you can choose some variants.`}
          </p>
        </>
      }
      win={
        <>
          <p>
            {t`When the deck and hands are empty, whoever has the pile with the most cards wins. In a tie everyone in the lead wins; if everyone is tied, nobody wins.`}
          </p>
          <p>
            {t`With the "Best of 3" length you play several hands: the first to win 2 wins the game. A hand without a single winner (for example 20 cards to 20) counts for nobody, and another one is played.`}
          </p>
        </>
      }
    />
  );
}
