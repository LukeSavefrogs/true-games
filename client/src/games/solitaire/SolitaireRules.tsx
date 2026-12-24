import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SOL_POINTS, SOL_STUCK_GRACE_SECONDS } from '@veroplay/shared';
import type { CSSProperties } from 'react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { CardBack, CardFace } from './SolitaireCard';
import './solitaire.css';

/** Card by rank and suit (0 hearts, 1 diamonds, 2 spades, 3 clubs). */
const card = (rank: number, suit: number) => suit * 13 + rank - 1;

export function SolitaireRules() {
  const p = SOL_POINTS;
  const grace = SOL_STUCK_GRACE_SECONDS / 60;
  return (
    <RulesSections
      goal={
        <p>
          <Trans>
            A two-player <b>Solitaire</b> (Klondike) challenge: you both get <b>the very same deck</b>, shuffled the
            same way, and play at the same time, each on your own table. The better player wins, not the luckier one.
          </Trans>
        </p>
      }
      play={
        <>
          <p>
            <Trans>
              The table has <b>7 columns</b>: 1 card in the first, 7 in the last, and only the top one is face up. At
              the top are the <b>deck</b>, the <b>waste</b> and the <b>4 foundations</b>, one per suit, to build from
              Ace to King.
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                In the columns cards stack <b>in descending order</b> and <b>in alternating colors</b> (red on black,
                black on red). You can also move a whole run of face-up cards.
              </Trans>
            </li>
            <li>
              <Trans>
                Only a <b>King</b> (with the run on top of it) can go into an empty column.
              </Trans>
            </li>
            <li>
              <Trans>When you move the last face-up card of a column, the face-down one below turns over.</Trans>
            </li>
            <li>
              <Trans>Tap the deck to draw. When it runs out, tap it again to turn the waste over.</Trans>
            </li>
          </ul>
          <RulesExample
            caption={t`The 6 of clubs goes on the 7 of hearts: black on red, one lower. The foundations instead go up by suit: Ace, 2, 3…`}
          >
            <span className="sol-rules-col">
              <CardBack style={{ '--y': 0 } as CSSProperties} />
              <CardFace card={card(7, 0)} style={{ '--y': 0.18 } as CSSProperties} />
              <CardFace card={card(6, 3)} style={{ '--y': 0.48 } as CSSProperties} />
            </span>
            <RulesArrow />
            <span className="sol-rules-row">
              <CardFace card={card(1, 1)} />
              <CardFace card={card(2, 1)} />
              <CardFace card={card(3, 1)} />
            </span>
          </RulesExample>

          <h4>{t`Quick controls`}</h4>
          <ul>
            <li>
              <Trans>
                <b>Drag</b> the cards where you want them, or tap one and then tap the column or foundation to move it
                to.
              </Trans>
            </li>
            <li>
              <Trans>
                With a <b>double tap</b> (or double click) a card goes by itself to its foundation or, if it can't, to
                the first column where it fits.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Undo move</b> goes back one move, even several times, and restores the score you had.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Auto-complete</b> appears when every card on the table is face up (drawing 3 cards, the deck must be
                used up too): it completes the foundations in one go.
              </Trans>
            </li>
          </ul>

          <h4>{t`Score`}</h4>
          <ul>
            <li>{t`Card on a foundation: +${p.toFoundation}`}</li>
            <li>{t`Card from the waste to a column: +${p.wasteToTableau}`}</li>
            <li>{t`Face-down card turned over: +${p.reveal}`}</li>
            <li>{t`Card taken from a foundation back to a column: ${p.foundationToTableau}`}</li>
            <li>{t`Waste turned over: ${p.recycle[1]} drawing 1 card, ${p.recycle[3]} drawing 3 cards`}</li>
          </ul>
          <p>{t`The score never goes below zero.`}</p>

          <h4>{t`Options before the game`}</h4>
          <ul>
            <li>
              <Trans>
                <b>1 card at a time</b>: quicker and smoother. <b>3 cards at a time</b>: the classic draw, more
                tactical, where you can only play the last of the three.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Timed challenge</b> (3 or 5 minutes) or <b>Free time</b>, with no clock.
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              At the top you see how many cards your opponent has put on the foundations and their score, but not their
              moves.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>
            <Trans>Whoever completes all 4 foundations first wins at once, in any mode.</Trans>
          </p>
          <ul>
            <li>
              <Trans>
                <b>Timed challenge</b>: when time is up the highest score wins (if tied, whoever has more cards on the
                foundations). If everything is equal it's a draw.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Free time</b>: if you can't find any more moves, press “No more moves” (it only works when there
                really are none left). Your opponent still has {grace} minutes to complete the foundations; then, or if
                they stop too, whoever has more cards on the foundations wins (if tied, the highest score).
              </Trans>
            </li>
          </ul>
          <p>
            <Trans>
              <b>Alone</b>: a classic solitaire, with no time limit, drawing 1 or 3 cards. You win by completing the 4
              foundations; if you get stuck you can give up. You can leave the game and resume it later.
            </Trans>
          </p>
          <p>{t`Online games award leaderboard points. Games against the computer are just practice, games alone count for the single-player missions.`}</p>
        </>
      }
    />
  );
}
