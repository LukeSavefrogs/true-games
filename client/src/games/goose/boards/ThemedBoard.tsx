import { t } from '@lingui/core/macro';
import { GOOSE_BOARDS, GOOSE_GOAL, isGoosePenalty } from '@veroplay/shared';
import { gooseSquareLabel } from '../names';
import { DRAWINGS, SCENES } from './art';
import { LAYOUTS, type ThemedBoardId } from './layouts';
import './boards.css';

/** A themed board, without its pawns. */
export function ThemedBoard({ board }: { board: ThemedBoardId }) {
  const { cells, goalLabel, trail } = LAYOUTS[board];
  const { squares } = GOOSE_BOARDS[board];
  const { Scene, Goal } = SCENES[board];
  // The rooms of the castle are tall, with space for the number over the drawing.
  const room = board === 'castle';
  const size = room ? 21 : 18.5;

  return (
    <>
      <Scene />
      {trail && <path d={trail} className="gb-trail" />}
      {cells.map(({ d, c: [x, y] }, sq) => {
        const special = squares[sq];
        const Icon = special && DRAWINGS[special.kind];
        const to = special && 'to' in special ? special.to : null;
        const look = sq === 0 ? 'start' : !special ? '' : isGoosePenalty(special.kind) ? 'malus' : 'bonus';
        const w = to !== null && !room ? 16.5 : size;
        const top = room ? y - 10 : y - 6.8;
        return (
          <g key={sq} className={`gb-cell ${look}`}>
            <title>{gooseSquareLabel(sq, board)}</title>
            <path d={d} />
            {Icon ? (
              <>
                <Icon x={x - w / 2} y={room ? y - 7 : y - 5.5} width={w} height={w} />
                <text x={x} y={top} className="gb-num">
                  {sq}
                </text>
                {to !== null && (
                  <g className="gb-to">
                    <rect x={x - 8} y={room ? y + 9.5 : y + 8.2} width="16" height="7.6" rx="3.8" />
                    <text x={x} y={room ? y + 15.4 : y + 14.1}>
                      →{to}
                    </text>
                  </g>
                )}
              </>
            ) : (
              <text x={x} y={sq === 0 ? y + 2.4 : y + 3.4} className="gb-num">
                {sq === 0 ? t`Go` : sq}
              </text>
            )}
          </g>
        );
      })}
      <g>
        <title>{gooseSquareLabel(GOOSE_GOAL, board)}</title>
        <Goal />
        <text x={goalLabel[0]} y={goalLabel[1]} className="gb-goal">
          {GOOSE_GOAL}
        </text>
      </g>
    </>
  );
}
