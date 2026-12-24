import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { line4MoveLimit, LINE4_CLASSIC_SIZE } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './line4.css';

/**
 * Small static grid from rows written top to bottom:
 * x = pink, o = yellow, X/O = part of the winning line, - = row being removed.
 */
function MiniBoard({ rows }: { rows: string[] }) {
  return (
    <div className="rules-l4" style={{ ['--cols' as string]: rows[0].length }} aria-hidden>
      {rows
        .join('')
        .split('')
        .map((c, i) => {
          const cls = c.toLowerCase() === 'x' ? 'l4-p0' : c.toLowerCase() === 'o' ? 'l4-p1' : c === '-' ? 'gone' : '';
          return <span key={i} className={`${cls} ${c === 'X' || c === 'O' ? 'win' : ''}`} />;
        })}
    </div>
  );
}

export function Line4Rules() {
  const [cols, rows] = LINE4_CLASSIC_SIZE;
  const limit = line4MoveLimit({ cols, rows });
  return (
    <RulesSections
      goal={<p>{t`Line up four discs of your color before your opponent.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Two players share an upright grid: one has the <b>pink</b> discs, the other the <b>yellow</b> ones. Pink
              goes first, then in turn each player picks a column and the disc falls to the lowest free spot.
            </Trans>
          </p>
          <RulesExample caption={t`The disc always falls to the bottom of the column, on top of those already there.`}>
            <MiniBoard rows={['.......', '.......', '.......', '...o...', '..xx...']} />
            <RulesArrow />
            <MiniBoard rows={['.......', '.......', '...x...', '...o...', '..xx...']} />
          </RulesExample>
          <p>{t`Before the game you choose the mode:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Classic</b>: the usual grid, 7 columns by 6 rows.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Big grid</b>: 8 or 9 columns by 7 rows, for longer and more strategic games.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Row removal</b>: when the bottom row is completely full, whatever the colors, it disappears and all
                the discs above drop down one spot.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Row removal: the full row disappears and the discs above drop down.`}>
            <MiniBoard rows={['.......', '.......', '...o...', 'x..x...', 'xoxoox.']} />
            <RulesArrow />
            <MiniBoard rows={['.......', '.......', '...o...', 'x..x...', '-------']} />
            <RulesArrow />
            <MiniBoard rows={['.......', '.......', '.......', '...o...', 'x..x...']} />
          </RulesExample>
          <p>{t`You also choose the time:`}</p>
          <ul>
            <li>{t`no limit;`}</li>
            <li>{t`a time for each move: if it runs out, the disc goes in a random column;`}</li>
            <li>{t`a few minutes each, as in chess: your clock only runs on your turn and whoever runs out of time loses.`}</li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`The first to line up four discs of their color wins: horizontally, vertically or diagonally.`}</p>
          <RulesExample caption={t`Four in a row horizontally, vertically and diagonally.`}>
            <MiniBoard rows={['.....', '.....', '.....', 'oo.o.', 'XXXXo']} />
            <MiniBoard rows={['.....', '..O..', '.xO..', '.xO..', 'xxO..']} />
            <MiniBoard rows={['.....', '...X.', '..Xo.', '.Xxo.', 'Xoox.']} />
          </RulesExample>
          <p>{t`If the grid fills up without any line of four, the game is a draw.`}</p>
          <p>{t`With row removal the grid never fills up: after ${limit} moves without a winner (twice the number of spots) it's a draw.`}</p>
        </>
      }
    />
  );
}
