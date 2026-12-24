import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { CHESS_QUIET_MOVES, CHESS_REPETITIONS, chessStartBoard, type ChessPiece } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { PieceImg } from './pieces';
import './chess.css';

/**
 * Small static board from rows written top to bottom, the bottom left cell
 * dark as on a real board: pieces as in FEN (uppercase white, lowercase
 * black), `.` empty. `marks` has the same shape: `*` where the piece can
 * go, `o` a piece it can capture, `+` a king in check, `-` a piece just
 * captured (faded).
 */
function MiniBoard({ rows, marks = [] }: { rows: string[]; marks?: string[] }) {
  const cols = rows[0].length;
  return (
    <div className="rules-chess" style={{ ['--cols' as string]: cols }} aria-hidden>
      {rows.flatMap((row, r) =>
        row.split('').map((c, col) => {
          const dark = (rows.length - 1 - r + col) % 2 === 0;
          const mark = marks[r]?.[col] ?? '.';
          const cls = [
            dark ? 'dark' : '',
            mark === '*' ? 'to' : '',
            mark === 'o' ? 'hit' : '',
            mark === '+' ? 'check' : '',
          ];
          return (
            <span key={`${r}-${col}`} className={cls.join(' ')}>
              {c !== '.' && <PieceImg piece={c as ChessPiece} className={mark === '-' ? 'gone' : ''} />}
            </span>
          );
        }),
      )}
    </div>
  );
}

const START = Array.from({ length: 8 }, (_, i) =>
  chessStartBoard()
    .slice((7 - i) * 8, (8 - i) * 8)
    .map((c) => c ?? '.')
    .join(''),
);

export function ChessRules() {
  return (
    <RulesSections
      goal={<p>{t`Checkmate the opponent's king: attack it so that it has no way out.`}</p>}
      play={
        <>
          <p>
            <Trans>
              Two players on an 8×8 board, with a light square in the bottom right corner. Each has <b>16 pieces</b>: a
              king, a queen, two rooks, two bishops, two knights and eight pawns. One plays <b>white</b>, the other{' '}
              <b>black</b>; white moves first, then the players take turns, one move each.
            </Trans>
          </p>
          <RulesExample caption={t`The starting position: the queen stands on a square of her own color.`}>
            <MiniBoard rows={START} />
          </RulesExample>
          <p>
            <Trans>
              A piece can't jump over the others (except the knight) and stops on an opponent's piece to <b>capture</b>{' '}
              it: the captured piece leaves the board.
            </Trans>
          </p>
          <ul>
            <li>
              <Trans>
                <b>King</b>: one square in any direction.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Queen</b>: any number of squares, horizontally, vertically and diagonally.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Rook</b>: any number of squares, horizontally and vertically.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Bishop</b>: any number of squares, diagonally (it always stays on the same color).
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Knight</b>: in an «L», two squares in one direction and one to the side; it is the only one that
                jumps over other pieces.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Pawn</b>: one square forward (two on its first move), but it captures diagonally forward.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`King, rook and bishop: where they can go.`}>
            <MiniBoard
              rows={['.....', '.....', '..K..', '.....', '.....']}
              marks={['.....', '.***.', '.*.*.', '.***.', '.....']}
            />
            <MiniBoard
              rows={['.....', '.....', '..R..', '.....', '.....']}
              marks={['..*..', '..*..', '**.**', '..*..', '..*..']}
            />
            <MiniBoard
              rows={['.....', '.....', '..B..', '.....', '.....']}
              marks={['*...*', '.*.*.', '.....', '.*.*.', '*...*']}
            />
          </RulesExample>
          <RulesExample caption={t`Knight and pawn: the pawn moves straight but captures diagonally.`}>
            <MiniBoard
              rows={['.....', '.....', '..N..', '.....', '.....']}
              marks={['.*.*.', '*...*', '.....', '*...*', '.*.*.']}
            />
            <MiniBoard
              rows={['.....', '.n...', '.....', '..P..', '.....']}
              marks={['.....', '.o...', '..*..', '.....', '.....']}
            />
          </RulesExample>
          <p>
            <Trans>
              When the king is attacked it is <b>in check</b> and must be saved at once: by moving it, capturing the
              attacker or putting a piece in between. You can never make a move that leaves your own king in check.
            </Trans>
          </p>
          <RulesExample caption={t`Check: the rook attacks the black king, which must move.`}>
            <MiniBoard
              rows={['..k..', '.....', '.....', '.....', '..R..']}
              marks={['..+..', '.....', '.....', '.....', '.....']}
            />
          </RulesExample>
          <p>{t`There are three special moves:`}</p>
          <ul>
            <li>
              <Trans>
                <b>Castling</b>: the king moves two squares toward a rook and the rook jumps over it. Allowed only if
                the king and the rook have never moved, there are no pieces between them and the king is not in check,
                nor passes through or lands on an attacked square. To castle, tap the king and then the square where it
                lands.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>En passant</b>: if a pawn advances two squares and lands next to an opponent's pawn, that pawn can
                capture it as if it had advanced only one, but only on the very next move.
              </Trans>
            </li>
            <li>
              <Trans>
                <b>Promotion</b>: a pawn reaching the last rank becomes a queen, rook, bishop or knight, as you choose.
              </Trans>
            </li>
          </ul>
          <RulesExample caption={t`Short castling: the king moves two squares, the rook jumps over it.`}>
            <MiniBoard rows={['....', 'K..R']} marks={['....', '..*.']} />
            <RulesArrow />
            <MiniBoard rows={['....', '.RK.']} />
          </RulesExample>
          <RulesExample
            caption={t`En passant: the black pawn advances two squares, the white one captures it by passing behind.`}
          >
            <MiniBoard rows={['.p.', '...', 'P..']} marks={['...', '...', '.*.']} />
            <RulesArrow />
            <MiniBoard rows={['...', '...', 'Pp.']} marks={['...', '.*.', '.o.']} />
            <RulesArrow />
            <MiniBoard rows={['...', '.P.', '.p.']} marks={['...', '...', '.-.']} />
          </RulesExample>
          <p>{t`Before the game you choose:`}</p>
          <ul>
            <li>
              <Trans>
                the <b>time</b>: no limit, or a few minutes each (Bullet 1 minute, Blitz 3 or 5, Rapid 10 or 15). Your
                clock runs only on your turn and whoever runs out of time loses;
              </Trans>
            </li>
            <li>
              <Trans>
                the <b>move hints</b>: when on, tapping a piece shows the squares it can move to (a dot, or a ring
                around the pieces it can capture).
              </Trans>
            </li>
          </ul>
        </>
      }
      win={
        <>
          <p>{t`Whoever gives checkmate wins: the opponent's king is in check and no move can save it.`}</p>
          <RulesExample caption={t`Checkmate: the rook attacks the king, which has no free square.`}>
            <MiniBoard rows={['R....k', '....pp', '......']} marks={['.....+', '......', '......']} />
          </RulesExample>
          <p>{t`You also win if the opponent gives up («Give up») or runs out of time.`}</p>
          <p>{t`The game ends in a draw:`}</p>
          <ul>
            <li>{t`by stalemate: the player to move is not in check but has no legal move;`}</li>
            <li>{t`if neither side has enough pieces left to checkmate (for example king against king, or king and knight against king);`}</li>
            <li>{t`if the same position occurs ${CHESS_REPETITIONS} times;`}</li>
            <li>{t`after ${CHESS_QUIET_MOVES} moves each with no captures and no pawn moves;`}</li>
            <li>{t`if time runs out but the opponent no longer has the pieces to checkmate;`}</li>
            <li>{t`by agreement: on your turn you can offer it with «Offer a draw» and the other player accepts or declines (moving counts as declining).`}</li>
          </ul>
          <p>{t`Against the computer the game is practice: it gives no points or progress.`}</p>
        </>
      }
    />
  );
}
