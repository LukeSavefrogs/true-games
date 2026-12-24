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
      goal={<p>{t`Have the lowest total with your face-down cards, remembering where the good ones are.`}</p>}
      play={
        <>
          <p>
            <Trans>
              For 2 to 4 players. Everyone gets {hand} face-down cards in a 2×2 grid: at the start you have {seconds}{' '}
              seconds to tap <b>{peeks}</b> and look at them, then they turn back over. Remember them!
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`You look at 2 cards, the others stay a mystery.`}>
            <CardFace card={card(13, 0)} />
            <CardFace card={card(9, 3)} />
            <CardBack />
            <CardBack />
          </RulesExample>
          <p>
            <Trans>
              On your turn you <b>draw from the deck</b> or <b>take the top card of the discards</b>. You can keep it in
              place of one of your cards (which goes to the discards) or, if you drew it from the deck, discard it right
              away and use its power:
            </Trans>
          </p>
          <ul className="rules-tiles">
            <Power cards={[card(7, 0), card(8)]}>{t`7 or 8: secretly look at one of your face-down cards.`}</Power>
            <Power
              cards={[card(9, 1), card(10, 3)]}
            >{t`9 or 10: secretly look at an opponent's face-down card.`}</Power>
            <Power cards={[card(11), card(12, 0)]}>
              {t`Jack or Queen: swap two face-down cards on the table (yours or your opponents'), without looking at them.`}
            </Power>
            <Power cards={[card(13, 2), card(13, 3)]}>
              {t`Black King, only with the “Black King: look at a card and swap” variant: look at any card, then you may swap two.`}
            </Power>
          </ul>
          <p>
            <Trans>
              <b>Quick discard:</b> when someone discards, if you remember having a matching card (e.g. another 4 or
              another Jack) tap it right away, even out of turn: you discard it and have one card fewer. The fastest
              wins, until the next player draws. If you're wrong, the card is shown, goes back in place and you draw a
              penalty card.
            </Trans>
          </p>
          <RulesExample className="kb-area" caption={t`On the discarded 4 you throw your 4: one card fewer!`}>
            <CardFace card={card(4, 0)} />
            <RulesArrow />
            <CardFace card={card(4, 3)} />
          </RulesExample>
          <p>
            <Trans>
              When you think you have the lowest total, press <b>“Change!”</b> instead of drawing: your cards are locked
              (nobody can swap them) and everyone else plays one last turn. Then all the cards are revealed.
            </Trans>
          </p>
          <p>{t`Before the game you choose the length and whether to play without limits or timed (15 or 20 seconds per move: when time runs out, the turn passes).`}</p>
        </>
      }
      win={
        <>
          <p>{t`Every card is worth points: whoever has the fewest wins.`}</p>
          <table className="kb-values">
            <tbody>
              <Row cards={[card(0)]} value={<b>−1</b>} />
              <Row cards={[card(13, 0), card(13, 1)]} value={<b>0</b>} />
              <Row cards={[card(1, 3)]} value="1" />
              <Row cards={[card(2, 1), card(10, 2)]} value={t`2 to 10, their number`} />
              <Row cards={[card(11, 0), card(12, 3), card(13, 2)]} value="10" />
            </tbody>
          </table>
          <p>{t`Joker −1, red King (hearts and diamonds) 0, Ace 1, 2 to 10 their value, Jack, Queen and black King (spades and clubs) 10.`}</p>
          <p>
            <Trans>
              <b>Single hand:</b> whoever has the fewest points when the cards are revealed wins.{' '}
              <b>To points (50 or 100):</b> the points of every hand add up; as soon as someone reaches the target the
              game ends and the lowest total wins.
            </Trans>
          </p>
        </>
      }
    />
  );
}
