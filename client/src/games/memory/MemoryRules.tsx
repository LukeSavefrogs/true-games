import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { MEMORY_SIZES, MEMORY_TURN_SECONDS } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { MemoryFace, SeatIcon, useMemoryTheme } from './MemoryCard';
import './memory.css';

/**
 * Row of small cards: a number is a face-up picture of the animals theme,
 * "." a card face down, "a"/"b" a card found by the first/second player.
 */
function MiniCards({ cards }: { cards: (number | '.' | 'a' | 'b')[] }) {
  const drawings = useMemoryTheme('animals');
  return (
    <div className="rules-mem" style={{ ['--cols' as string]: cards.length }} aria-hidden>
      {cards.map((c, i) => (
        <MemoryFace
          key={i}
          picture={typeof c === 'number' ? c : c === '.' ? null : 0}
          drawings={drawings}
          up={c !== '.'}
          taken={c === 'a' ? 0 : c === 'b' ? 1 : null}
          tint={i % 2}
        />
      ))}
    </div>
  );
}

function MiniGrid({ size, label }: { size: keyof typeof MEMORY_SIZES; label: string }) {
  const [cols, rows] = MEMORY_SIZES[size];
  return (
    <span className="rules-mem-size">
      <i style={{ ['--cols' as string]: cols }} aria-hidden>
        {Array.from({ length: cols * rows }, (_, i) => (
          <span key={i} />
        ))}
      </i>
      {label}
    </span>
  );
}

export function MemoryRules() {
  const [short, long] = [MEMORY_TURN_SECONDS.turn15, MEMORY_TURN_SECONDS.turn30];
  return (
    <RulesSections
      goal={<p>{t`Find more pairs of matching cards than your opponent, by remembering where the pictures are.`}</p>}
      play={
        <>
          <p>
            <Trans>
              All the cards lie face down on the table, in a grid. Taking turns, each player <b>turns two cards</b>:
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                if the pictures <b>match</b> you made a pair: the cards go to your pile and you score a point;
              </Trans>
            </li>
            <li>{t`if they are different they stay face up for a moment, then turn back over: try to remember them!`}</li>
          </ul>
          <RulesExample caption={t`Two dogs: a pair! The cards go to your pile.`}>
            <MiniCards cards={['.', 0, '.', 0]} />
            <RulesArrow />
            <MiniCards cards={['.', 'a', '.', 'a']} />
          </RulesExample>
          <RulesExample caption={t`A dog and a cat: they turn back over and the turn passes.`}>
            <MiniCards cards={[0, '.', 1, '.']} />
            <RulesArrow />
            <MiniCards cards={['.', '.', '.', '.']} />
          </RulesExample>
          <p>{t`Before the game you choose the grid, that is how long the game lasts:`}</p>
          <RulesExample
            caption={t`Quick: 16 cards (8 pairs). Classic: 36 cards (18 pairs). Long challenge: 48 cards (24 pairs).`}
          >
            <div className="rules-mem-sizes">
              <MiniGrid size="4x4" label="4×4" />
              <MiniGrid size="6x6" label="6×6" />
              <MiniGrid size="8x6" label="8×6" />
            </div>
          </RulesExample>
          <p>{t`You also choose the theme of the pictures (animals, emoji, flags, food, sports or monuments) and how the turns pass:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Classic (extra turn)</b>: whoever makes a pair plays again and keeps turning cards until they miss.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Alternate turns</b>: after every try the turn passes to the other player, even if you made a pair.
                One try each.
              </Trans>
            </li>
          </ul>
          <RulesExample
            caption={t`After a pair: with the extra turn the same player plays again, with alternate turns it's the other player's turn.`}
          >
            <span className="with-icon">
              <SeatIcon seat={0} size={22} /> {t`Pair!`}
            </span>
            <RulesArrow />
            <span className="with-icon">
              <SeatIcon seat={0} size={22} /> {t`Extra turn`}
            </span>
            <span className="muted">/</span>
            <span className="with-icon">
              <SeatIcon seat={1} size={22} /> {t`Alternate turns`}
            </span>
          </RulesExample>
          <p>{t`Lastly the time: no limit, or ${short} or ${long} seconds per turn. If time runs out, the cards turn back over and the turn passes.`}</p>
        </>
      }
      win={
        <>
          <p>{t`The game ends when all the pairs have been found: whoever has the most wins.`}</p>
          <p>{t`If both players have the same number of pairs, it's a draw.`}</p>
        </>
      }
    />
  );
}
