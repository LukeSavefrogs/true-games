import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { DOMINO_HAND, DOMINO_TARGETS, type DominoTile } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { TileShape, TileSvg } from './DominoTile';
import { bounds, layLine, type Line, type Placed } from './layout';
import './domino.css';

/** A short line of tiles; `spot` marks where the next tile can go. */
function MiniLine({ line, spot }: { line: Line; spot?: Placed }) {
  const tiles = layLine(line, 9);
  const [x, y, w, h] = bounds(spot ? [...tiles, spot] : tiles);
  return (
    <svg
      className="dm-rules-line"
      viewBox={`${x - 0.2} ${y - 0.2} ${w + 0.4} ${h + 0.4}`}
      style={{ width: `${(w + 0.4) * 22}px` }}
      aria-hidden
    >
      {tiles.map((p, i) => (
        <TileShape key={i} {...p} />
      ))}
      {spot && <rect className="dm-spot" x={spot.x + 0.06} y={spot.y + 0.06} width={1.88} height={0.88} rx={0.14} />}
    </svg>
  );
}

const tiles = (...list: [number, number][]): DominoTile[] => list;

export function DominoRules() {
  const [low, high] = Object.values(DOMINO_TARGETS);
  return (
    <div className="domino">
      <RulesSections
        goal={<p>{t`Be the first to run out of tiles, adding them one by one to the line on the table.`}</p>}
        play={
          <>
            <p>
              <Trans>
                The game uses the 28 tiles, from 0-0 to 6-6: each tile has two halves with 0 to 6 pips. It is played by
                2 or 4, everyone for themselves or <b>in pairs</b> (partners sit opposite each other). Everyone gets{' '}
                {DOMINO_HAND} face-down tiles; with 2 players the others make up the <b>boneyard</b>.
              </Trans>
            </p>
            <RulesExample caption={t`A double (6-6) and two ordinary tiles.`}>
              <TileSvg tile={[6, 6]} />
              <TileSvg tile={[6, 3]} />
              <TileSvg tile={[2, 5]} />
            </RulesExample>
            <p>{t`Whoever holds the highest double starts, laying it on the table. Then, in turn, players add a tile to one of the two open ends, with the half showing the same number. Doubles are placed crosswise.`}</p>
            <RulesExample caption={t`The 6-3 goes on the 6-6: now the open ends are 6 and 3.`}>
              <MiniLine line={{ center: [6, 6], left: [], right: [] }} />
              <RulesArrow />
              <MiniLine
                line={{ center: [6, 6], left: [], right: tiles([6, 3]) }}
                spot={{ x: 2.5, y: -0.5, vertical: false, values: [3, 0] }}
              />
            </RulesExample>
            <p>{t`When the line reaches the edge of the table it turns by itself. On your turn the tiles you can play and the ends where they fit are highlighted.`}</p>
            <p>
              <Trans>
                If you have no tile that fits you <b>draw from the boneyard</b> until you find one; if the boneyard is
                empty (or there are 4 players) you <b>pass</b>.
              </Trans>
            </p>
            <p>{t`You can play with no time limit or against the clock: if the time for a move runs out, a tile is played by itself.`}</p>
          </>
        }
        win={
          <>
            <p>
              <Trans>
                The hand ends when someone runs out of tiles (<b>Domino!</b>) or when nobody can play any more (
                <b>blocked</b>): then whoever has the fewest pips in hand wins (in pairs, partners add theirs up).
              </Trans>
            </p>
            <RulesExample caption={t`Blocked: 1 pip against 9, whoever holds the 1-0 wins and scores 9 points.`}>
              <TileSvg tile={[1, 0]} />
              <span className="rules-plus">·</span>
              <TileSvg tile={[4, 5]} />
            </RulesExample>
            <p>{t`Whoever wins the hand scores as many points as the pips left to the opponents.`}</p>
            <p>
              <Trans>
                In a <b>single hand</b> game whoever wins the only hand wins (a tied block is a draw). <b>On points</b>{' '}
                you play several hands until someone reaches {low} or {high} points.
              </Trans>
            </p>
          </>
        }
      />
    </div>
  );
}
