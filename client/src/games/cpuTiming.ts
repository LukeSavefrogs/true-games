import { parseNonNegative } from '../parseNonNegative';

/**
 * How long the computer waits before its moves, in one place to tune them
 * together. Card games add `CPU_THINK_MS` to their card flights
 * (components/cards/timing.ts);
 * Burraco's pauses live in `shared` (online games use them too). Games where
 * the computer's speed is its difficulty (Solitario Sfida, Acchiappa la talpa,
 * Air hockey) or a reaction (quick discards, twins) keep their own values.
 */

/** How long the computer "thinks" before a move, once the last one can be seen. */
export const CPU_THINK_MS = 1600;

/** How long the computer waits before rolling the dice. */
export const CPU_ROLL_MS = 1100;

/** How long the computer takes to answer a draw offer (Dama, Scacchi). */
export const CPU_DRAW_ANSWER_MS = 2000;

export const LUDO = {
  /** Choosing which pawn to move, once the dice stop (often there is only one). */
  cpuChooseMs: 1200,
} as const;

export const TRIS = {
  cpuMoveMs: 1200,
} as const;

export const FORZA4 = {
  /** Its disc falls only after this, so the last one can be seen landing. */
  cpuMoveMs: 1400,
} as const;

export const BATTLESHIP = {
  /** Pause before each shot, so every shot can be followed. */
  cpuShotMs: 1300,
} as const;

export const MEMORY = {
  /** Pause before each card the computer turns. */
  cpuFlipMs: 1100,
} as const;

export const CHESS = {
  /** Pause before asking Stockfish, which then thinks 0.15–0.9 s by level. */
  cpuPauseMs: 1000,
  /** With clocks the pause uses up the computer's own time, so it stays short (Bullet is 1 minute). */
  cpuPauseWithClockMs: 300,
} as const;

/**
 * How much shorter a computer's pause can be, in percent (0–100). Can be set
 * at build time with VITE_CPU_PAUSE_SHORTER_PERCENT.
 */
export const CPU_PAUSE_SHORTER_PERCENT = Math.min(
  100,
  parseNonNegative(import.meta.env.VITE_CPU_PAUSE_SHORTER_PERCENT) ?? 20,
);

/**
 * How much longer a computer's pause can be, in percent. Can be set at build
 * time with VITE_CPU_PAUSE_LONGER_PERCENT.
 */
export const CPU_PAUSE_LONGER_PERCENT = parseNonNegative(import.meta.env.VITE_CPU_PAUSE_LONGER_PERCENT) ?? 20;

/**
 * A computer's pause, varied at random between `CPU_PAUSE_SHORTER_PERCENT`
 * shorter and `CPU_PAUSE_LONGER_PERCENT` longer, so it doesn't move like a
 * clock. Only for the computer's thinking: where a game knows how long its
 * animations take (card flights, dice, Dama replays) it adds that time
 * outside. Elsewhere the whole pause varies, so a very high
 * `CPU_PAUSE_SHORTER_PERCENT` can let the computer move before the last move
 * has landed.
 */
export function varyCpuPause(
  ms: number,
  shorterPercent = CPU_PAUSE_SHORTER_PERCENT,
  longerPercent = CPU_PAUSE_LONGER_PERCENT,
): number {
  const min = 1 - shorterPercent / 100;
  const max = 1 + longerPercent / 100;
  return Math.round(ms * (min + Math.random() * (max - min)));
}
