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
import { useLayoutEffect, useRef, useState } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { tr } from '../../i18n';
import { Button } from '../../components/ui/Button';

/** Italian keys: translate with t() at render. */
export const SIDE_NAMES = [msg`bianco`, msg`rosso`] as const;

export const sideColor = (side: number) => (side === 0 ? 'var(--dama-0)' : 'var(--dama-1)');

/** Time of one step of the last move's slide: a whole move, or one jump of a capture. */
export const DAMA_STEP_MS = 320;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How long the last move takes to replay on the board (no replay with reduced motion). */
export const damaReplayMs = (last: DamaState['last']) =>
  last && !reducedMotion() ? (last.path.length - 1) * DAMA_STEP_MS : 0;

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
      window.setTimeout(() => playSound('capture', 0.9), (i + 0.6) * DAMA_STEP_MS),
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
      `translate(${(col - damaCol(end)) * dir * 128}%, ${(damaRow(end) - row) * dir * 128}%) scale(${scale})`;
    const steps = last.path.length - 1;
    const jumps = last.captured.length > 0;
    const frames: Keyframe[] = [];
    last.path.forEach((cell, i) => {
      const prev = last.path[i - 1];
      if (jumps && prev !== undefined) {
        // Halfway through a jump the piece rises a little over the one it takes.
        const col = (damaCol(prev) + damaCol(cell)) / 2;
        const row = (damaRow(prev) + damaRow(cell)) / 2;
        frames.push({ transform: at(col, row, 1.18), offset: (i - 0.5) / steps, easing: 'ease-in' });
      }
      frames.push({ transform: at(damaCol(cell), damaRow(cell)), offset: i / steps, easing: 'ease-out' });
    });
    const anim = el.animate(frames, { duration: steps * DAMA_STEP_MS });
    return () => anim.cancel();
    // Replays only when a new move arrives.
  }, [state.moves]);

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

  const to = last?.path[last.path.length - 1];
  // Every cell the last move went through, so its route stays visible.
  const route = new Set(last?.path ?? []);
  const order = Array.from({ length: DAMA_SIZE * DAMA_SIZE }, (_, i) => {
    // Top row first on screen: row 7 for white, row 0 when flipped.
    const r = flip ? Math.floor(i / DAMA_SIZE) : DAMA_SIZE - 1 - Math.floor(i / DAMA_SIZE);
    const c = flip ? DAMA_SIZE - 1 - (i % DAMA_SIZE) : i % DAMA_SIZE;
    return r * DAMA_SIZE + c;
  });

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
                piece ? `${name}, ${pieceLabel(piece)}` : targets.has(cell) ? t`${ph({ name })}: muovi qui` : name
              }
              aria-pressed={sel[0] === cell || undefined}
            >
              {piece && (
                <i
                  // A new key per move: the crown animation replays on the new piece.
                  key={cell === to ? `moved-${state.moves}` : 'piece'}
                  ref={cell === to ? moved : undefined}
                  className={`dama-piece dama-p${damaSide(piece)} ${damaIsKing(piece) ? 'king' : ''} ${doomed.has(cell) ? 'doomed' : ''} ${cell === to && last?.promoted ? 'crowned' : ''}`}
                  style={
                    cell === to && last?.promoted
                      ? { ['--crown-delay' as string]: `${damaReplayMs(last)}ms` }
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
                  // It stays until the moving piece jumps over it.
                  style={{ animationDelay: `${(lastIdx + 0.5) * DAMA_STEP_MS}ms` }}
                  aria-hidden
                >
                  {damaIsKing(last!.taken[lastIdx]) && <Crown aria-hidden />}
                </i>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
