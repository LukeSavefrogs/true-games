import { msg, ph, t } from '@lingui/core/macro';
import {
  damaCol,
  damaDark,
  damaIsKing,
  damaRow,
  damaSide,
  DAMA_SIZE,
  type DamaCell,
  type DamaPiece,
  type DamaPlay,
  type DamaSide,
  type DamaState,
} from '@veroplay/shared';
import { Crown } from 'lucide-react';
import { useState } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { tr } from '../../i18n';

/** Italian keys: translate with t() at render. */
export const SIDE_NAMES = [msg`bianco`, msg`rosso`] as const;

export const sideColor = (side: number) => (side === 0 ? 'var(--dama-0)' : 'var(--dama-1)');

/** Name of a cell as on a real board: column a–h, row 1–8 from white's side. */
export const cellName = (cell: number) => `${String.fromCharCode(97 + damaCol(cell))}${damaRow(cell) + 1}`;

export function PieceIcon({ side, king = false, size = 18 }: { side: DamaSide; king?: boolean; size?: number }) {
  return (
    <i
      className={`dama-piece dama-p${side} ${king ? 'king' : ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={tr(SIDE_NAMES[side])}
    >
      {king && <Crown size={Math.round(size * 0.55)} aria-hidden />}
    </i>
  );
}

function pieceLabel(p: DamaPiece) {
  const side = damaSide(p);
  if (damaIsKing(p)) return side === 0 ? t`dama bianca` : t`dama rossa`;
  return side === 0 ? t`pedina bianca` : t`pedina rossa`;
}

interface Props {
  state: Pick<DamaState, 'board' | 'last' | 'moves'>;
  /** Moves you can make now (empty when it isn't your turn). */
  legal: DamaPlay[];
  onPlay: (path: number[]) => void;
  /** Black (red) at the bottom: the board seen from the other side. */
  flip?: boolean;
  /** Color of the glow around the board (current player). */
  halo?: string;
  /** Rings the pieces that must capture (forced captures). */
  showForced?: boolean;
}

/**
 * The 8×8 board: tap a piece, then where it goes. A capture of several
 * pieces goes one landing at a time, until the move is whole.
 */
export function DamaBoard({ state, legal, onPlay, flip = false, halo, showForced = false }: Props) {
  const { board, last } = state;
  // The selection belongs to one position: a new move clears it.
  const [selected, setSelected] = useState<{ moves: number; path: number[] }>({ moves: state.moves, path: [] });
  const sel = selected.moves === state.moves ? selected.path : [];

  useOnIncrease(state.moves, () => {
    if (!last) return;
    playSound(last.captured.length ? 'capture' : 'place', last.captured.length ? 0.9 : 0.8);
  });

  const extends_ = (m: DamaPlay, prefix: number[]) =>
    prefix.every((c, i) => m.path[i] === c) && m.path.length > prefix.length;
  const candidates = sel.length ? legal.filter((m) => extends_(m, sel)) : [];
  const targets = new Set(candidates.map((m) => m.path[sel.length]));
  const starts = new Set(legal.map((m) => m.path[0]));
  const forced = showForced && legal.some((m) => m.captured.length) ? starts : new Set<number>();
  // The pieces the chosen landings capture so far.
  const doomed = new Set(candidates[0]?.captured.slice(0, sel.length - 1) ?? []);

  function tap(cell: number) {
    if (targets.has(cell)) {
      const path = [...sel, cell];
      const whole = legal.find((m) => m.path.length === path.length && extends_(m, sel) && m.path[sel.length] === cell);
      if (whole) {
        setSelected({ moves: state.moves, path: [] });
        onPlay(path);
      } else setSelected({ moves: state.moves, path });
      return;
    }
    if (starts.has(cell) && sel[0] !== cell) {
      setSelected({ moves: state.moves, path: [cell] });
      return;
    }
    setSelected({ moves: state.moves, path: [] });
  }

  const from = last?.path[0];
  const to = last?.path[last.path.length - 1];
  const order = Array.from({ length: DAMA_SIZE * DAMA_SIZE }, (_, i) => {
    // Top row first on screen: row 7 for white, row 0 when flipped.
    const r = flip ? Math.floor(i / DAMA_SIZE) : DAMA_SIZE - 1 - Math.floor(i / DAMA_SIZE);
    const c = flip ? DAMA_SIZE - 1 - (i % DAMA_SIZE) : i % DAMA_SIZE;
    return r * DAMA_SIZE + c;
  });
  const dir = flip ? -1 : 1;

  return (
    <div className="dama-frame turn-halo" style={{ ['--turn-color' as string]: halo }}>
      <div className="dama-board" role="group" aria-label={t`Damiera`}>
        {order.map((cell) => {
          if (!damaDark(cell)) return <span key={cell} className="dama-cell light" aria-hidden />;
          const piece: DamaCell = board[cell];
          const lastIdx = last?.captured.indexOf(cell) ?? -1;
          const classes = [
            'dama-cell dark',
            sel[0] === cell ? 'selected' : '',
            sel.includes(cell) && sel[0] !== cell ? 'hop' : '',
            targets.has(cell) ? 'target' : '',
            cell === from || cell === to ? 'last' : '',
            forced.has(cell) && !sel.length ? 'forced' : '',
            starts.has(cell) ? 'movable' : '',
          ];
          const name = cellName(cell);
          return (
            <button
              key={cell}
              className={classes.join(' ')}
              onClick={() => tap(cell)}
              disabled={!legal.length}
              aria-label={
                piece ? `${name}, ${pieceLabel(piece)}` : targets.has(cell) ? t`${ph({ name })}: muovi qui` : name
              }
              aria-pressed={sel[0] === cell || undefined}
            >
              {piece && (
                <i
                  // A new key replays the slide of the piece that just moved.
                  key={cell === to ? `moved-${state.moves}` : 'piece'}
                  className={`dama-piece dama-p${damaSide(piece)} ${damaIsKing(piece) ? 'king' : ''} ${cell === to ? 'arrived' : ''} ${doomed.has(cell) ? 'doomed' : ''} ${cell === to && last?.promoted ? 'crowned' : ''}`}
                  style={
                    cell === to && from !== undefined
                      ? {
                          ['--dx' as string]: (damaCol(from) - damaCol(to)) * dir,
                          ['--dy' as string]: (damaRow(to) - damaRow(from)) * dir,
                        }
                      : undefined
                  }
                >
                  {damaIsKing(piece) && <Crown aria-hidden />}
                </i>
              )}
              {!piece && lastIdx >= 0 && (
                // The captured piece fading away.
                <i
                  key={`gone-${state.moves}`}
                  className={`dama-piece dama-p${damaSide(last!.taken[lastIdx])} gone ${damaIsKing(last!.taken[lastIdx]) ? 'king' : ''}`}
                  aria-hidden
                >
                  {damaIsKing(last!.taken[lastIdx]) && <Crown aria-hidden />}
                </i>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
