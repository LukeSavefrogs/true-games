import { t } from '@lingui/core/macro';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './fifteen.css';

/** A row of small tiles, 0 = the gap. */
function MiniRow({ values }: { values: number[] }) {
  return (
    <div className="rules-fifteen" aria-hidden>
      {values.map((v, i) =>
        v ? (
          <span key={i} className="fifteen-mini" data-v={v}>
            {v}
          </span>
        ) : (
          <span key={i} className="fifteen-mini gap" />
        ),
      )}
    </div>
  );
}

export function RulesFifteen() {
  return (
    <RulesSections
      goal={
        <p>{t`Put the 15 numbered tiles of the 4×4 grid back in order, from 1 to 15, from the top left to the bottom right, with the empty square at the end.`}</p>
      }
      play={
        <>
          <p>{t`Tap a tile next to the empty square (above, below, right or left) and it slides into it. You can also drag it towards the empty square, or swipe on the grid; on a computer the arrow keys or WASD work too.`}</p>
          <p>{t`If you tap a tile further away but on the same row or column as the empty square, the ones in between slide along with it: every tile moved counts as one move.`}</p>
          <RulesExample caption={t`Tapping the 3 slides 1, 2 and 3: that's 3 moves.`}>
            <MiniRow values={[0, 1, 2, 3]} />
            <RulesArrow />
            <MiniRow values={[1, 2, 3, 0]} />
          </RulesExample>
          <p>{t`The tiles are shuffled at random in every new game, but always so that they can be put back in order.`}</p>
        </>
      }
      win={
        <>
          <p>{t`You win when all the tiles are in order. The timer starts with your first move: the less time and the fewer moves you need, the better.`}</p>
          <p>{t`The best time and the fewest moves stay saved on this device as records, and the game in progress saves itself: you'll find it when you come back. It's a single-player game: games give no leaderboard points, which are earned only with missions.`}</p>
        </>
      }
    />
  );
}
