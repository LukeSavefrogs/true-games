import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { comboPoints, cribbageHand, cribbagePegging, type CribbageCard } from '@veroplay/shared';
import { RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardFace } from '../kaboo/KabooCard';
import { comboName } from './combos';
import { CribbageBoard } from './CribbageBoard';
import { MiniCard } from './CribbageTable';

/** Suits: 0 hearts, 1 diamonds, 2 spades, 3 clubs. */
const card = (rank: number, suit: number): CribbageCard => ({ id: suit * 13 + rank - 1, rank, suit });

const PILE = [card(4, 0), card(6, 2), card(5, 1)];
const HAND = [card(7, 0), card(8, 1), card(8, 2), card(9, 3)];
const STARTER = card(13, 0);

/** The table of the points: every combination with an example. */
const TABLE = [
  { kind: 'fifteen', cards: [card(7, 0), card(8, 2)], points: '2' },
  { kind: 'pair', cards: [card(4, 1), card(4, 3)], points: '2' },
  { kind: 'three', cards: [card(9, 0), card(9, 1), card(9, 2)], points: '6' },
  { kind: 'four', cards: [card(3, 0), card(3, 1), card(3, 2), card(3, 3)], points: '12' },
  { kind: 'flush', cards: [card(2, 0), card(6, 0), card(9, 0), card(12, 0)], points: '4–5' },
  { kind: 'nobs', cards: [card(11, 0)], points: '1' },
] as const;

export function CribbageRules() {
  const combos = cribbageHand(HAND, STARTER);
  return (
    <RulesSections
      goal={
        <>
          <p>{t`Be the first to move your pegs to the last hole of the board: 61 points in a quick game, 121 in a classic one.`}</p>
          <RulesExample
            caption={t`Each player has 2 pegs: the front one is the score, the back one is the score before the last points.`}
          >
            <CribbageBoard
              target={61}
              shown={[17, 9]}
              previous={[12, 7]}
              names={[t`You`, t`CPU`]}
              colors={['var(--x)', 'var(--o)']}
            />
          </RulesExample>
        </>
      }
      play={
        <>
          <p>
            <Trans>
              <b>1. The crib.</b> Each player gets 6 cards and puts 2 of them, face down, in the crib: 4 cards that will
              give points to the dealer. The dealer changes at every hand.
            </Trans>
          </p>
          <p>
            <Trans>
              <b>2. The starter.</b> A card of the deck is turned over: it will count for both hands and for the crib.
              If it is a Jack (His Heels), the dealer gets 2 points at once.
            </Trans>
          </p>
          <p>
            <Trans>
              <b>3. The play.</b> In turn, starting from who didn't deal, each player plays a card and adds it to the
              count, which can't go over 31. Figures are worth 10 and the ace 1. You get points for a count of 15 or 31
              (2), and for pairs and runs made with the cards just played.
            </Trans>
          </p>
          <RulesExample
            className="kb-area"
            caption={t`4, 6 and 5: a count of 15 (2 points) and a run of 3 (3 points), even if not in order. Total: ${comboPoints(cribbagePegging(PILE))} points.`}
          >
            {PILE.map((c) => (
              <CardFace key={c.id} card={c} />
            ))}
          </RulesExample>
          <p>
            {t`If you can't play without going over 31, the game says "Go" for you and the other player goes on. Whoever plays the last card gets 1 point, then the count starts again from 0.`}
          </p>
          <p>
            <Trans>
              <b>4. The count.</b> When the cards run out, each hand is counted together with the starter: first who
              didn't deal, then the dealer, and last the crib. The game counts everything by itself and shows you each
              combination.
            </Trans>
          </p>
          <RulesExample
            className="kb-area"
            caption={
              <>
                {t`This hand with the King as the starter is worth ${comboPoints(combos)} points:`}{' '}
                {combos.map((c) => `${comboName(c)} +${c.points}`).join(', ')}
              </>
            }
          >
            {[...HAND, STARTER].map((c) => (
              <CardFace key={c.id} card={c} />
            ))}
          </RulesExample>
        </>
      }
      win={
        <>
          <p>{t`The points of each combination:`}</p>
          <table className="cb-rules-table">
            <tbody>
              {TABLE.map((row) => (
                <tr key={row.kind}>
                  <th scope="row">{comboName({ kind: row.kind, cards: [...row.cards] })}</th>
                  <td>
                    <span className="cb-combo-cards">
                      {row.cards.map((c) => (
                        <MiniCard key={c.id} card={c} />
                      ))}
                    </span>
                  </td>
                  <td>
                    <b>{row.points}</b>
                  </td>
                </tr>
              ))}
              <tr>
                <th scope="row">{t`Run of 3 or more`}</th>
                <td>
                  <span className="cb-combo-cards">
                    <MiniCard card={card(4, 0)} />
                    <MiniCard card={card(5, 2)} />
                    <MiniCard card={card(6, 1)} />
                  </span>
                </td>
                <td>
                  <b>{t`1 per card`}</b>
                </td>
              </tr>
            </tbody>
          </table>
          <p>
            {t`A flush is 4 cards of the same suit in your hand, worth 4 points, or 5 if the starter matches too. In the crib it counts only with all 5 cards. His Nobs is a Jack in your hand of the same suit as the starter.`}
          </p>
          <p>
            {t`Whoever reaches the last hole wins at once, even in the middle of a count, so there are no draws. That's why it matters who counts first.`}
          </p>
        </>
      }
    />
  );
}
