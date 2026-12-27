import { msg, ph, t } from '@lingui/core/macro';
import {
  checkersCol,
  checkersDark,
  checkersIsKing,
  checkersRow,
  checkersSide,
  CHECKERS_SIZE,
  type CheckersCell,
  type CheckersPiece,
  type CheckersPlay,
  type CheckersSide,
  type CheckersState,
} from '@veroplay/shared';
import { Crown } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { tr } from '../../i18n';
import { Button } from '../../components/ui/Button';

/** English keys: translate with t() at render. */
export const SIDE_NAMES = [msg`white`, msg`red`] as const;

export const sideColor = (side: number) => (side === 0 ? 'var(--checkers-0)' : 'var(--checkers-1)');

/** Time of one step of the last move's slide: a whole move, or one jump of a capture. */
export const CHECKERS_STEP_MS = 320;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How long the last move takes to replay on the board (no replay with reduced motion). */
export const checkersReplayMs = (last: CheckersState['last']) =>
  last && !reducedMotion() ? (last.path.length - 1) * CHECKERS_STEP_MS : 0;

/** true while the board replays a new move. */
export function useCheckersReplay({ moves, last }: Pick<CheckersState, 'moves' | 'last'>) {
  const [seen, setSeen] = useState(moves);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `last` changes only with a new move
  useEffect(() => {
    if (seen === moves) return;
    // Fewer moves than before is a new game: nothing to replay.
    const id = setTimeout(() => setSeen(moves), moves > seen ? checkersReplayMs(last) : 0);
    return () => clearTimeout(id);
  }, [moves, seen]);
  return moves > seen;
}

/** Name of a cell as on a real board: column a–h, row 1–8 from white's side. */
export const cellName = (cell: number) => `${String.fromCharCode(97 + checkersCol(cell))}${checkersRow(cell) + 1}`;

export function PieceIcon({ side, king = false, size = 18 }: { side: CheckersSide; king?: boolean; size?: number }) {
  return (
    <i
      className={`checkers-piece checkers-p${side} ${king ? 'king' : ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={tr(SIDE_NAMES[side])}
    >
      {king && <Crown size={Math.round(size * 0.55)} aria-hidden />}
    </i>
  );
}

function pieceLabel(p: CheckersPiece) {
  const side = checkersSide(p);
  if (checkersIsKing(p)) return side === 0 ? t({ message: 'white king', context: 'checkers' }) : t`red king`;
  return side === 0 ? t`white man` : t`red man`;
}

interface Props {
  state: Pick<CheckersState, 'board' | 'last' | 'moves'>;
  /** Moves you can make now (empty when it isn't your turn). */
  legal: CheckersPlay[];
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
export function CheckersBoard({ state, legal, onPlay, flip = false, halo, showForced = false }: Props) {
  const { board, last } = state;
  // The selection belongs to one position: a new move clears it.
  const [selected, setSelected] = useState<{ moves: number; path: number[] }>({ moves: state.moves, path: [] });
  const sel = selected.moves === state.moves ? selected.path : [];

  const dir = flip ? -1 : 1;
  const moved = useRef<HTMLElement>(null);
  const sounds = useRef<number[]>([]);
  useOnIncrease(state.moves, () => {
    // A new move cuts short the sounds of the previous one.
    sounds.current.forEach(clearTimeout);
    sounds.current = [];
    if (!last) return;
    if (!last.captured.length) return playSound('place', 0.8);
    if (reducedMotion()) return playSound('capture', 0.9);
    // One capture sound for each jump, as the piece lands past the captured one.
    sounds.current = last.captured.map((_, i) =>
      window.setTimeout(() => playSound('capture', 0.9), (i + 0.6) * CHECKERS_STEP_MS),
    );
  });
  useLayoutEffect(() => () => sounds.current.forEach(clearTimeout), []);

  // The piece that just moved retraces its path from the start, one landing at a time.
  // biome-ignore lint/correctness/useExhaustiveDependencies: replays only when a new move arrives
  useLayoutEffect(() => {
    const el = moved.current;
    if (!el || !last || reducedMotion()) return;
    const end = last.path[last.path.length - 1];
    // Offset from the end cell, in piece widths (a piece is 78% of its cell).
    const at = (col: number, row: number, scale = 1) =>
      `translate(${(col - checkersCol(end)) * dir * 128}%, ${(checkersRow(end) - row) * dir * 128}%) scale(${scale})`;
    const steps = last.path.length - 1;
    const jumps = last.captured.length > 0;
    const frames: Keyframe[] = [];
    last.path.forEach((cell, i) => {
      const prev = last.path[i - 1];
      if (jumps && prev !== undefined) {
        // Halfway through a jump the piece rises a little over the one it takes.
        const col = (checkersCol(prev) + checkersCol(cell)) / 2;
        const row = (checkersRow(prev) + checkersRow(cell)) / 2;
        frames.push({ transform: at(col, row, 1.18), offset: (i - 0.5) / steps, easing: 'ease-in' });
      }
      frames.push({ transform: at(checkersCol(cell), checkersRow(cell)), offset: i / steps, easing: 'ease-out' });
    });
    const anim = el.animate(frames, { duration: steps * CHECKERS_STEP_MS });
    return () => anim.cancel();
    // Replays only when a new move arrives.
  }, [state.moves]);

  const extends_ = (m: CheckersPlay, prefix: number[]) =>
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

  const to = last?.path[last.path.length - 1];
  // Every cell the last move went through, so its route stays visible.
  const route = new Set(last?.path ?? []);
  const order = Array.from({ length: CHECKERS_SIZE * CHECKERS_SIZE }, (_, i) => {
    // Top row first on screen: row 7 for white, row 0 when flipped.
    const r = flip ? Math.floor(i / CHECKERS_SIZE) : CHECKERS_SIZE - 1 - Math.floor(i / CHECKERS_SIZE);
    const c = flip ? CHECKERS_SIZE - 1 - (i % CHECKERS_SIZE) : i % CHECKERS_SIZE;
    return r * CHECKERS_SIZE + c;
  });

  return (
    <div className="checkers-frame turn-halo" style={{ ['--turn-color' as string]: halo }}>
      <div className="checkers-board" role="group" aria-label={t({ message: 'Board', context: 'checkers' })}>
        {order.map((cell) => {
          if (!checkersDark(cell)) return <span key={cell} className="checkers-cell light" aria-hidden />;
          const piece: CheckersCell = board[cell];
          const lastIdx = last?.captured.indexOf(cell) ?? -1;
          const classes = [
            'checkers-cell dark',
            sel[0] === cell ? 'selected' : '',
            sel.includes(cell) && sel[0] !== cell ? 'hop' : '',
            targets.has(cell) ? 'target' : '',
            route.has(cell) ? 'last' : '',
            cell === to ? 'moving' : '',
            forced.has(cell) && !sel.length ? 'forced' : '',
            starts.has(cell) ? 'movable' : '',
          ];
          const name = cellName(cell);
          return (
            <Button
              key={cell}
              className={classes.join(' ')}
              onClick={() => tap(cell)}
              disabled={!legal.length}
              aria-label={
                piece ? `${name}, ${pieceLabel(piece)}` : targets.has(cell) ? t`${ph({ name })}: move here` : name
              }
              aria-pressed={sel[0] === cell || undefined}
            >
              {piece && (
                <i
                  // A new key per move: the crown animation replays on the new piece.
                  key={cell === to ? `moved-${state.moves}` : 'piece'}
                  ref={cell === to ? moved : undefined}
                  className={`checkers-piece checkers-p${checkersSide(piece)} ${checkersIsKing(piece) ? 'king' : ''} ${doomed.has(cell) ? 'doomed' : ''} ${cell === to && last?.promoted ? 'crowned' : ''}`}
                  style={
                    cell === to && last?.promoted
                      ? { ['--crown-delay' as string]: `${checkersReplayMs(last)}ms` }
                      : undefined
                  }
                >
                  {checkersIsKing(piece) && <Crown aria-hidden />}
                </i>
              )}
              {!piece && lastIdx >= 0 && (
                // The captured piece fading away.
                <i
                  key={`gone-${state.moves}`}
                  className={`checkers-piece checkers-p${checkersSide(last!.taken[lastIdx])} gone ${checkersIsKing(last!.taken[lastIdx]) ? 'king' : ''}`}
                  // It stays until the moving piece jumps over it.
                  style={{ animationDelay: `${(lastIdx + 0.5) * CHECKERS_STEP_MS}ms` }}
                  aria-hidden
                >
                  {checkersIsKing(last!.taken[lastIdx]) && <Crown aria-hidden />}
                </i>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
