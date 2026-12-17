import { DICE_ROLL_MS } from '../components/dice';

/**
 * How long the computer waits before its moves, in one place to tune them
 * together. Card games build on `CPU_THINK_MS` in components/cards/timing.ts;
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

/** The dice games: the computer waits for the dice to stop, then thinks. */
export const DICE_GAMES = {
  /** Farkle and 5 Dadi: choosing which dice to keep. */
  cpuPickMs: DICE_ROLL_MS + CPU_THINK_MS,
  /** Ludo: choosing which pawn to move (often there is only one). */
  cpuMoveMs: DICE_ROLL_MS + 1200,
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
} as const;

/**
 * Varies a computer's pause by up to 20% either way, so it doesn't move like
 * a clock. Only for the computer's own moves: never for pauses an animation
 * or a time limit depends on.
 */
export function cpuWait(ms: number): number {
  return Math.round(ms * (0.8 + Math.random() * 0.4));
}
