import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { Undo2 } from 'lucide-react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './2048.css';

/** A row of tiles, 0 = empty. */
function MiniRow({ values }: { values: number[] }) {
  return (
    <div className="rules-2048" aria-hidden>
      {values.map((v, i) =>
        v ? (
          <span key={i} className="g2048-mini" data-v={v}>
            {v}
          </span>
        ) : (
          <span key={i} className="g2048-mini empty" />
        ),
      )}
    </div>
  );
}

export function Rules2048() {
  return (
    <RulesSections
      goal={<p>{t`Slide the numbered tiles on the 4×4 grid and merge equal ones until you make the 2048 tile.`}</p>}
      play={
        <>
          <p>{t`Swipe on the grid in one of the four directions (on a computer, arrow keys or WASD): every tile slides that way until it meets the edge or another tile.`}</p>
          <p>{t`Two equal tiles that collide merge into one with double the value, and the new value is added to the score. In one move each tile merges only once.`}</p>
          <RulesExample caption={t`To the left: the two 2s become a 4, the two 4s an 8.`}>
            <MiniRow values={[2, 2, 4, 4]} />
            <RulesArrow />
            <MiniRow values={[4, 8, 0, 0]} />
          </RulesExample>
          <p>{t`After every move a new tile appears in an empty cell: a 2 or (more rarely) a 4.`}</p>
          <p>
            <Trans>
              <b>Undo move</b> <Undo2 size={14} aria-hidden /> takes back the last move, only once: playing it again
              brings the same tile, so it can't change your luck. The <b>Tutorial</b> button guides you through the
              first moves.
            </Trans>
          </p>
        </>
      }
      win={
        <>
          <p>{t`You win when you make the 2048 tile, and you can keep playing to raise your score. The game ends when the grid is full and no move can merge anything.`}</p>
          <p>{t`Your best score stays saved on this device as your record, and the game in progress saves itself: you'll find it when you come back. It's a single-player game: games give no leaderboard points, which you earn only with missions (the biggest tile of each game counts for the milestones).`}</p>
        </>
      }
    />
  );
}
