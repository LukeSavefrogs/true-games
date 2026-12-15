import { tr } from '../../i18n';
import { t, ph } from '@lingui/core/macro';
import { LUDO_BASE, ludoIsSafe, type LudoState } from '@veroplay/shared';
import { useEffect, useState } from 'react';

import { playSound } from '../../audio';
import { BASE_ORIGIN, COLOR_NAMES, HOME_COLUMN, TRACK, tokenPoint } from './geometry';
import './ludo.css';

const STEP_MS = 120;

/**
 * Pawns advance one square at a time toward their actual position; captured
 * ones go back to base after the capturing pawn has arrived.
 */
export function useSteppedTokens(target: number[][]) {
  const [shown, setShown] = useState(target);
  const sameShape =
    shown.length === target.length && shown.every((row, i) => row.length === target[i].length);
  const pending = sameShape && shown.some((row, i) => row.some((p, j) => p !== target[i][j]));

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => {
      const forward = (p: number, to: number) => p !== LUDO_BASE && to > p;
      const moving = shown.some((row, i) => row.some((p, j) => forward(p, target[i][j])));
      let captured = false;
      const next = shown.map((row, i) =>
        row.map((p, j) => {
          const to = target[i][j];
          if (p === to) return p;
          if (forward(p, to)) return p + 1;
          if (moving) return p;
          // Leaving the base, or captured and sent back there.
          if (to === LUDO_BASE) captured = true;
          return to;
        }),
      );
      // A tap for every square, a thud for a pawn sent home. Every pawn going
      // back to base at once is a new game (e.g. a rematch), not a capture.
      const newGame = target.every((row) => row.every((p) => p === LUDO_BASE));
      if (!captured) playSound('step', 0, 0.5);
      else if (!newGame) playSound('capture');
      setShown(next);
    }, STEP_MS);
    return () => clearTimeout(id);
  }, [pending, shown, target]);

  return { tokens: sameShape ? shown : target, moving: pending };
}

interface Props {
  state: LudoState;
  /** Pawn positions on screen, from `useSteppedTokens`. */
  tokens: number[][];
  /** Movable pawns of the current player. */
  movable: number[];
  onToken: (token: number) => void;
}

export function LudoBoard({ state, tokens, movable, onToken }: Props) {
  const turnColor = state.colors[state.turn];

  // Pawns on the same square: placed side by side and shrunk.
  const pieces = tokens.flatMap((toks, pl) =>
    toks.map((p, token) => ({ pl, token, color: state.colors[pl], point: tokenPoint(state.colors[pl], p, token) })),
  );
  const groups = new Map<string, number>();
  const placed = pieces.map((pc) => {
    const key = pc.point.join(',');
    const n = groups.get(key) ?? 0;
    groups.set(key, n + 1);
    return { ...pc, key, n };
  });

  return (
    <div className="ludo-board">
      <svg viewBox="0 0 15 15" aria-hidden="true">
        <rect width="15" height="15" rx="0.4" className="ludo-bg" />
        {BASE_ORIGIN.map(([r, c], color) => (
          <g key={color} className={`c${color} ${state.colors.includes(color) ? '' : 'unused'}`}>
            <rect x={c + 0.15} y={r + 0.15} width="5.7" height="5.7" rx="0.5" className="ludo-base" />
            <rect x={c + 1} y={r + 1} width="4" height="4" rx="0.4" className="ludo-yard" />
            {[0, 1, 2, 3].map((i) => {
              const [y, x] = tokenPoint(color, LUDO_BASE, i);
              return <circle key={i} cx={x} cy={y} r="0.55" className="ludo-slot" />;
            })}
          </g>
        ))}
        {TRACK.map(([r, c], sq) => {
          const startOf = sq % 13 === 0 ? sq / 13 : null;
          return (
            <g key={sq} className={startOf !== null ? `c${startOf}` : ''}>
              <rect
                x={c + 0.04} y={r + 0.04} width="0.92" height="0.92" rx="0.12"
                className={startOf !== null ? 'ludo-cell colored' : 'ludo-cell'}
              />
              {ludoIsSafe(sq) && (
                <text x={c + 0.5} y={r + 0.56} className="ludo-star">★</text>
              )}
            </g>
          );
        })}
        {HOME_COLUMN.map((cells, color) => (
          <g key={color} className={`c${color}`}>
            {cells.map(([r, c], i) => (
              <rect key={i} x={c + 0.04} y={r + 0.04} width="0.92" height="0.92" rx="0.12" className="ludo-cell colored" />
            ))}
          </g>
        ))}
        <g className="c0"><polygon points="6,6 7.5,7.5 6,9" className="ludo-finish" /></g>
        <g className="c1"><polygon points="6,6 7.5,7.5 9,6" className="ludo-finish" /></g>
        <g className="c2"><polygon points="9,6 7.5,7.5 9,9" className="ludo-finish" /></g>
        <g className="c3"><polygon points="6,9 7.5,7.5 9,9" className="ludo-finish" /></g>
        <g className={`c${turnColor}`}>
          <circle cx="7.5" cy="7.5" r="0.35" className="ludo-turn-dot" />
        </g>
      </svg>

      {placed.map(({ pl, token, color, point: [y, x], key, n }) => {
        const count = groups.get(key)!;
        const shift = count > 1 ? (n - (count - 1) / 2) * 0.32 : 0;
        const canMove = pl === state.turn && movable.includes(token);
        return (
          <button
            key={`${pl}-${token}`}
            className={`ludo-token c${color} ${canMove ? 'movable' : ''} ${count > 1 ? 'small' : ''}`}
            style={{ left: `${((x + shift) / 15) * 100}%`, top: `${(y / 15) * 100}%`, zIndex: canMove ? 3 : 2 }}
            disabled={!canMove}
            onClick={() => onToken(token)}
            aria-label={t`Pedina ${ph({ n: token + 1 })} ${ph({ color: tr(COLOR_NAMES[color]) })}`}
          />
        );
      })}
    </div>
  );
}

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Duration of the dice animation. */
export const DICE_MS = 600;

/** true while the die spins after a new roll (`rollKey` change). */
export function useRolling(rollKey: number) {
  const [settled, setSettled] = useState(rollKey);
  useEffect(() => {
    if (settled === rollKey) return;
    const id = setTimeout(() => setSettled(rollKey), rollKey > settled ? DICE_MS : 0);
    return () => clearTimeout(id);
  }, [rollKey, settled]);
  return rollKey > settled;
}

interface DiceProps {
  value: number | null;
  rolling: boolean;
  color: number;
  canRoll: boolean;
  onRoll: () => void;
}

export function LudoDice({ value, rolling, color, canRoll, onRoll }: DiceProps) {
  const [face, setFace] = useState(1);

  useEffect(() => {
    if (!rolling) return;
    playSound('dice');
    const spin = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    return () => clearInterval(spin);
  }, [rolling]);

  const shown = rolling || value === null ? face : value;
  return (
    <button
      className={`ludo-dice c${color} ${rolling ? 'rolling' : ''} ${canRoll ? 'ready' : ''} ${value === null && !rolling ? 'idle' : ''}`}
      disabled={!canRoll || rolling}
      onClick={onRoll}
      aria-label={canRoll ? t`Tira il dado` : t`Dado: ${ph({ n: shown })}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[shown].includes(i) ? 'pip' : ''} />
      ))}
    </button>
  );
}
