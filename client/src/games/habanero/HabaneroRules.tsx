import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { HABANERO_BIG_TABLE, HABANERO_HAND, HABANERO_PEEK, type HabaneroKind } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { CardBack, CardFace, CARDS } from './HabaneroCard';
import './habanero.css';

const ACTIONS: HabaneroKind[] = ['fasting', 'taste', 'peek', 'plating', 'scrape', 'stir', 'steal', 'spit'];
/** Only in the deck with many players. */
const BIG_TABLE_ACTIONS: HabaneroKind[] = ['flame', 'hand', 'garlic'];

export function HabaneroRules() {
  const hand = HABANERO_HAND;
  const peek = HABANERO_PEEK;
  const many = HABANERO_BIG_TABLE;
  return (
    <RulesSections
      goal={
        <p>{t`Be the last one left in the game, never drawing a Habanero when you have no milk left to put out the fire.`}</p>
      }
      play={
        <>
          <p>
            <Trans>
              For 2 to 6 players. Everyone gets {hand} cards and a <b>Glass of Milk</b>; the deck gets one more Glass of
              Milk and as many<b> Habaneros</b> as there are players, minus one.
            </Trans>
          </p>
          <p>
            <Trans>
              On your turn you can play <b>as many action cards as you like</b> (even none), then end your turn by{' '}
              <b>drawing</b> the top card of the deck.
            </Trans>
          </p>
          <RulesExample
            className="hb-area hb-rules-cards"
            caption={t`You draw a Habanero: the milk saves you and you secretly put it back anywhere in the deck.`}
          >
            <CardBack />
            <RulesArrow />
            <CardFace kind="habanero" compact />
            <RulesArrow />
            <CardFace kind="milk" compact />
          </RulesExample>
          <p>
            <Trans>
              If you draw a Habanero and have no Glass of Milk, you're <b>out</b>. If you have one, you discard it and
              put the Habanero back in the deck where you choose (only you know where).
            </Trans>
          </p>
          <ul className="hb-rules-list hb-area">
            {ACTIONS.map((kind) => (
              <li key={kind}>
                <span className="hb-rules-cards">
                  <CardFace kind={kind} compact />
                </span>
                <span>
                  <b>{tr(CARDS[kind].name)}</b>: {tr(CARDS[kind].text)}
                  {kind === 'peek' && ` ${t`Only you see them, in the same order (${peek} cards).`}`}
                  {kind === 'taste' &&
                    ` ${t`If it was played on you, the turns add up: the next player plays 2 more.`}`}
                  {kind === 'spit' &&
                    ` ${t`It's played outside your turn too, in the 3 seconds after the card: if all the others let it pass, it takes effect at once. A Spit also cancels another Spit and starts the 3 seconds again. It doesn't stop Habanero and Milk.`}`}
                </span>
              </li>
            ))}
          </ul>
          <p>
            <Trans>
              With <b>{many} players or more</b> the deck is bigger and also has three new cards:
            </Trans>
          </p>
          <ul className="hb-rules-list hb-area">
            {BIG_TABLE_ACTIONS.map((kind) => (
              <li key={kind}>
                <span className="hb-rules-cards">
                  <CardFace kind={kind} compact />
                </span>
                <span>
                  <b>{tr(CARDS[kind].name)}</b>: {tr(CARDS[kind].text)}
                  {kind === 'flame' &&
                    ` ${t`Whoever gets it can draw, cancel it with a Spit or raise with another High Flame: they choose another player, who has to draw 2 more cards. If the raise is cancelled, the flame goes back to whoever raised.`}`}
                  {kind === 'hand' && ` ${t`If they don't have it, nothing happens.`}`}
                  {kind === 'garlic' && ` ${t`The discarded cards have no effect.`}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      }
      win={
        <p>
          {t`Every Habanero drawn without milk knocks a player out: when only one is left, they win. Counting the cards played and peeking at the deck at the right time makes the difference!`}
        </p>
      }
    />
  );
}
