import { SNAKE_COLS, SNAKE_MAX_ROWS, SNAKE_SPEEDS } from './games/snake';
import { SOLO_GAMES, type SoloGameId } from './registry';

/*
 * Results of single-player games. They are played on the device, so the
 * client reports each finished game to the server, which keeps it for the
 * missions (see SOLO_MISSIONS in ./missions.ts). They give no points by
 * themselves. The server can't replay the game: it only rejects results
 * that can't be true (see checkSoloResult).
 */

/** A finished single-player game, as the client reports it. */
export interface SoloResult {
  /** Random id made by the client: a result sent twice is saved once. */
  id: string;
  gameId: SoloGameId;
  /** Difficulty or variant (e.g. Snake's speed), if the game has any. */
  level: string | null;
  /** Won (e.g. a Sudoku solved); games that can't be won report false. */
  won: boolean;
  /** Game-specific score: fruits eaten in Snake. */
  score: number;
  /** Active play time, without pauses. */
  seconds: number;
}

/** A single-player game, as saved by the server. */
export interface SoloRecord extends Omit<SoloResult, 'id' | 'gameId'> {
  gameId: string;
  /** UTC, `YYYY-MM-DD HH:MM:SS`. */
  playedAt: string;
}

/** Longest game that counts: beyond it the time is cut, as for online games. */
export const SOLO_MAX_SECONDS = 2 * 60 * 60;

/**
 * What each single-player game can report: its levels, if any, and whether a
 * score fits the play time. Every game in SOLO_GAMES needs a line here.
 */
export const SOLO_RULES: Record<SoloGameId, { levels: readonly string[]; canWin: boolean; plausible: (r: SoloResult) => boolean }> = {
  snake: {
    levels: SNAKE_SPEEDS,
    canWin: false,
    // A fruit takes at least one step (70 ms at the fastest) and one cell of the grid.
    plausible: (r) => r.score <= SNAKE_COLS * SNAKE_MAX_ROWS && r.score * 0.07 <= r.seconds + 1,
  },
};

const isSoloGameId = (id: unknown): id is SoloGameId => SOLO_GAMES.includes(id as SoloGameId);
const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;

/** The result if it's valid, with the time cut to SOLO_MAX_SECONDS; null otherwise. */
export function checkSoloResult(raw: unknown): SoloResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !/^[\w-]{8,64}$/.test(r.id) || !isSoloGameId(r.gameId)) return null;
  const rules = SOLO_RULES[r.gameId];
  const level = r.level ?? null;
  if (level !== null && !rules.levels.includes(level as string)) return null;
  if (level === null && rules.levels.length > 0) return null;
  if (typeof r.won !== 'boolean' || (r.won && !rules.canWin)) return null;
  if (!isCount(r.score, 1_000_000) || !isCount(r.seconds, 24 * 60 * 60)) return null;
  const result: SoloResult = {
    id: r.id,
    gameId: r.gameId,
    level: level as string | null,
    won: r.won,
    score: r.score,
    seconds: Math.min(r.seconds, SOLO_MAX_SECONDS),
  };
  return rules.plausible({ ...result, seconds: r.seconds }) ? result : null;
}
