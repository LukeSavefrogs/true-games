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
        <p>{t`Score more points than your opponents by taking cards from the table: usually the first to ${target} wins.`}</p>
      }
      play={
        <>
          <p>
            {t`Played by 2, or by 4 in pairs, with the 40 Italian cards: 3 cards each and 4 face up on the table. Cards are worth their number; Jack 8, Knight 9 and King 10. In turn you play a card:`}
          </p>
          <ul>
            <li>
              <Trans>
                capture a card of <b>equal value</b> or several cards whose <b>sum</b> is the same. If there is a card
                of equal value you must take that one;
              </Trans>
            </li>
            <li>{t`if you can't capture, the card stays on the table.`}</li>
          </ul>
          <RulesExample className="scopa" caption={t`The 7 captures the 3 and the 4 together (3 + 4 = 7).`}>
            <ScopaCardView card={card(7, 'clubs')} />
            <RulesArrow />
            <ScopaCardView card={card(3, 'cups')} />
            <span className="rules-plus">+</span>
            <ScopaCardView card={card(4, 'swords')} />
          </RulesExample>
          <p>
            <Trans>
              If you capture all the cards on the table you make a <b>sweep</b> and score a point (not on the last play
              of the hand). When the cards run out, 3 more are dealt; at the end of the hand the cards left on the table
              go to whoever captured last.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>{t`At the end of each hand points are counted:`}</p>
          <ul>
            <li>{t`1 point for each sweep;`}</li>
            <li>{t`1 point to whoever took the most cards (more than 20);`}</li>
            <li>{t`1 point to whoever took the most coins (more than 5);`}</li>
            <li>{t`1 point to whoever has the settebello, the 7 of coins;`}</li>
            <li>{t`1 point for the best primiera: add up the highest card of each suit (7 first, then 6, ace, 5…); you need at least one card of each suit.`}</li>
          </ul>
          <RulesExample className="scopa" caption={t`The settebello is worth a point on its own.`}>
            <ScopaCardView card={card(7, 'coins')} />
          </RulesExample>
          <p>{t`Before the game, choose its length:`}</p>
          <ul>
            <li>
              <Trans>
                <b>up to {target} points</b> (standard): whoever reaches at least {target} points and is alone in the
                lead wins; otherwise another hand is played;
              </Trans>
            </li>
            <li>
              <Trans>
                <b>single game</b>: only one hand is played and whoever scores more points wins; with equal points the
                game is a draw;
              </Trans>
            </li>
            <li>
              <Trans>
                <b>best of 3</b>: each hand goes to whoever scores more points, and the first to win {wins} hands wins
                the game. A tied hand doesn't count and another one is played.
              </Trans>
            </li>
          </ul>
          <p>{t`You can also turn on variants such as Asso piglia tutto and Napola.`}</p>
        </>
      }
    />
  );
}
