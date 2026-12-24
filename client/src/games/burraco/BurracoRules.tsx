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
  const quick = BURRACO_TARGETS.quick;
  const classic = BURRACO_TARGETS.classic;
  const long = BURRACO_TARGETS.long;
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
            Lay down cards in <b>sequences</b> and <b>sets</b>, make <b>burracos</b> (melds of at least 7 cards) and be
            the first to reach the target: {classic} points in the Classic game, {quick} in the Quick one and {long} in
            the Long one.
          </Trans>
        </p>
      }
      play={
        <>
          <p>
            <Trans>
              It's played by 2 (one against one), 3 or 4 (in pairs, with your partner opposite you), with two French
              decks and 4 jokers: 108 cards. Everyone gets {hand} cards and two face-down <b>pozzetti</b> of {hand}{' '}
              cards are set aside. In online games the empty seats can go to the computer.
            </Trans>
          </p>
          <p>
            <Trans>
              On your turn you <b>draw a card from the deck</b> or <b>take all the discards</b>. Then you can lay down
              new melds or add cards to your team's ones, and you end the turn by <b>discarding a card</b>.
            </Trans>
          </p>
          <RulesExample
            className="kb-area"
            caption={t`Run: at least 3 cards in a row of the same suit (the ace goes before the 2 or after the King).`}
          >
            <Fan cards={SEQ} />
          </RulesExample>
          <RulesExample className="kb-area" caption={t`Set: at least 3 cards of the same rank, of any suit.`}>
            <Fan cards={GROUP} />
          </RulesExample>
          <p>
            <Trans>
              The <b>joker</b> and the <b>pinella</b> (the 2) stand for any card, but there can be only one per meld. A
              2 in its own place in a run of its suit counts as a normal card.
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`The joker takes the place of the missing Jack.`}>
            <Fan cards={DIRTY} />
          </RulesExample>
          <p>
            <Trans>
              When you run out of cards you take the <b>pozzetto</b>: if you ran out laying down you take it on the fly
              and keep playing, if you ran out discarding you play it from your next turn. Each team takes only one
              pozzetto.
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`Out of cards, here comes the pozzetto: 11 more cards.`}>
            <CardBack />
            <RulesArrow />
            <CardBack />
            <CardBack />
            <CardBack />
          </RulesExample>
          <p>
            <Trans>
              You can <b>close</b> the hand by discarding your last card only if your team took its pozzetto and has at
              least one burraco, and the last card can't be a joker or a 2. If the deck gets down to 2 cards the hand
              ends without a close.
            </Trans>
          </p>
          <p>
            <Trans>
              <b>With 3 players</b> there are two pozzetti, of {big} and {hand} cards. At first everyone plays on their
              own: whoever runs out of cards first takes the {big}-card pozzetto and stays <b>alone</b>, the other two
              become a <b>pair</b>, can add cards to each other's melds and share the {hand}-card pozzetto.
            </Trans>
          </p>
          <p>
            <Trans>
              At the end of the hand the player alone gets all their points, while the pair splits theirs in half
              (rounded up to the ten). As soon as a player reaches {allAlone} points, from the next hand there are three
              pozzetti of {hand} cards and it's everyone for themselves until the end.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <RulesExample className="kb-area" caption={t`Clean burraco: 7 cards with no jokers or 2s, ${clean} points.`}>
            <Fan cards={CLEAN} />
          </RulesExample>
          <RulesExample
            className="kb-area"
            caption={t`Dirty burraco: 7 or more cards with a joker or a 2, ${dirty} points.`}
          >
            <Fan cards={[card(7, 0), card(8, 0), card(9, 0), ...SOILED]} />
          </RulesExample>
          <p>{t`At the end of a hand each team adds up:`}</p>
          <ul>
            <li>{t`the value of the cards laid down: joker 30, 2 20, ace 15, 8 to King 10, 3 to 7 5;`}</li>
            <li>{t`${clean} points for each clean burraco and ${dirty} for each dirty one;`}</li>
            <li>{t`${close} points for closing;`}</li>
            <li>{t`minus the value of the cards left in hand, and ${pozzetto} points less if it didn't take its pozzetto.`}</li>
          </ul>
          <p>
            <Trans>
              The first to reach the target ({quick}, {classic} or {long} points) wins; if more than one team passes it
              in the same hand, whoever has more points wins. Games with the computer award no leaderboard points.
            </Trans>
          </p>
        </>
      }
    />
  );
}
