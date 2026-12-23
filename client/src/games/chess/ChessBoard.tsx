import { Dialog } from '@base-ui/react/dialog';
import { ph, t } from '@lingui/core/macro';
import {
  chessCellName,
  chessFile,
  chessRank,
  chessSide,
  type ChessCell,
  type ChessPlay,
  type ChessPromotion,
  type ChessView,
} from '@veroplay/shared';
import { useRef, useState } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { pieceName, pieceOf, PieceImg } from './pieces';
import { Button } from '../../components/ui/Button';

export interface ChessChoice {
  from: number;
  to: number;
  promo?: ChessPromotion;
}

interface Props {
  state: Pick<ChessView, 'board' | 'last' | 'moves' | 'check' | 'turn' | 'winners' | 'end'>;
  /** Moves you can make now (empty when it isn't your turn). */
  legal: ChessPlay[];
  onPlay: (move: ChessChoice) => void;
  /** Shows where the chosen piece can go. */
  hints: boolean;
  /** Black at the bottom: the board seen from the other side. */
  flip?: boolean;
  /** Color of the glow around the board (current player). */
  halo?: string;
  /** A move tried without hints that isn't legal. */
  onIllegal?: () => void;
}

const PROMOTIONS: ChessPromotion[] = ['q', 'r', 'b', 'n'];

/**
 * The 8×8 board: tap a piece, then where it goes. With hints on the legal
 * destinations are marked; a pawn reaching the last rank asks for its new piece.
 */
export function ChessBoard({ state, legal, onPlay, hints, flip = false, halo, onIllegal }: Props) {
  const { board, last } = state;
  // The selection belongs to one position: a new move clears it.
  const [selected, setSelected] = useState<{ moves: number; cell: number | null; promo: number | null }>({
    moves: state.moves,
    cell: null,
    promo: null,
  });
  const sel = selected.moves === state.moves ? selected.cell : null;
  const promoAt = selected.moves === state.moves ? selected.promo : null;
  const select = (cell: number | null, promo: number | null = null) => setSelected({ moves: state.moves, cell, promo });

  useOnIncrease(state.moves, () => {
    if (!last) return;
    playSound(last.capture !== null ? 'capture' : 'place', last.capture !== null ? 0.9 : 0.8);
  });

  const mine = (cell: number) => legal.some((m) => m.from === cell);
  const moves = sel === null ? [] : legal.filter((m) => m.from === sel);
  const targets = new Set(moves.map((m) => m.to));

  function tap(cell: number) {
    if (sel !== null && targets.has(cell)) {
      const options = moves.filter((m) => m.to === cell);
      if (options.some((m) => m.promo)) select(sel, cell);
      else {
        select(null);
        onPlay({ from: sel, to: cell });
      }
      return;
    }
    if (mine(cell) && sel !== cell) {
      select(cell);
      return;
    }
    // Without hints a wrong destination says so, instead of silently dropping the piece.
    if (sel !== null && sel !== cell && !hints) onIllegal?.();
    select(null);
  }

  const over = state.winners !== null;
  const kingInCheck = state.check ? board.findIndex((p) => p === (state.turn === 0 ? 'K' : 'k')) : -1;
  const matedKing = over && state.end === 'checkmate' ? kingInCheck : -1;
  const order = Array.from({ length: 64 }, (_, i) => {
    // Top rank first on screen: rank 8 for white, rank 1 when flipped.
    const r = flip ? Math.floor(i / 8) : 7 - Math.floor(i / 8);
    const f = flip ? 7 - (i % 8) : i % 8;
    return r * 8 + f;
  });
  const dir = flip ? -1 : 1;
  const slide = (from: number, to: number) => ({
    ['--dx' as string]: (chessFile(from) - chessFile(to)) * dir,
    ['--dy' as string]: (chessRank(to) - chessRank(from)) * dir,
  });
  const bottomRank = flip ? 7 : 0;
  const leftFile = flip ? 7 : 0;
  const frame = useRef<HTMLDivElement>(null);

  return (
    <div ref={frame} className="chess-frame turn-halo" style={{ ['--turn-color' as string]: halo }}>
      <div className="chess-board" role="group" aria-label={t`Scacchiera`}>
        {order.map((cell) => {
          const piece: ChessCell = board[cell];
          const dark = (chessRank(cell) + chessFile(cell)) % 2 === 0;
          const target = hints && targets.has(cell);
          const classes = [
            'chess-cell',
            dark ? 'dark' : 'light',
            sel === cell ? 'selected' : '',
            target ? (piece || moves.some((m) => m.to === cell && m.capture !== null) ? 'target take' : 'target') : '',
            last && (cell === last.from || cell === last.to) ? 'last' : '',
            cell === kingInCheck ? 'check' : '',
            cell === matedKing ? 'mated' : '',
            mine(cell) ? 'movable' : '',
          ];
          const name = chessCellName(cell);
          const moved = last && (cell === last.to || cell === last.castle?.[1]);
          const from = last && (cell === last.to ? last.from : last.castle?.[0]);
          return (
            <Button
              key={cell}
              className={classes.join(' ')}
              onClick={() => tap(cell)}
              disabled={!legal.length}
              aria-label={piece ? `${name}, ${pieceName(piece)}` : target ? t`${ph({ name })}: muovi qui` : name}
              aria-pressed={sel === cell || undefined}
            >
              {chessRank(cell) === bottomRank && <span className="chess-coord file">{name[0]}</span>}
              {chessFile(cell) === leftFile && <span className="chess-coord rank">{name[1]}</span>}
              {last?.capture === cell && last.taken && (
                // The captured piece fading away, under the one that took it.
                <PieceImg key={`gone-${state.moves}`} piece={last.taken} className="gone" />
              )}
              {piece && (
                <PieceImg
                  // A new key replays the slide of the piece that just moved.
                  key={moved ? `moved-${state.moves}` : 'piece'}
                  piece={piece}
                  className={`${moved ? 'arrived' : ''} ${moved && last?.promo && cell === last.to ? 'promoted' : ''}`}
                  style={moved && from != null ? slide(from, cell) : undefined}
                />
              )}
            </Button>
          );
        })}
      </div>
      {promoAt !== null && sel !== null && (
        // Over the board alone, so the rest of the page stays in sight.
        <Dialog.Root open modal="trap-focus" disablePointerDismissal onOpenChange={(open) => !open && select(null)}>
          <Dialog.Portal container={frame}>
            <Dialog.Popup className="chess-promo" aria-label={t`Promozione del pedone`}>
              <p>{t`Promuovi il pedone a:`}</p>
              <div className="row">
                {PROMOTIONS.map((p) => {
                  const piece = pieceOf(p, chessSide(board[sel]!));
                  return (
                    <Button
                      key={p}
                      className="btn chess-promo-choice"
                      onClick={() => {
                        select(null);
                        onPlay({ from: sel, to: promoAt, promo: p });
                      }}
                      aria-label={pieceName(piece)}
                    >
                      <PieceImg piece={piece} />
                    </Button>
                  );
                })}
              </div>
              <Button className="btn small" onClick={() => select(null)}>
                {t`Annulla`}
              </Button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}
