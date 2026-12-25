import { G2048_GOAL, G2048_MAX_TILE } from './games/2048';
import { BLOCK_PUZZLE_LEVELS, BLOCK_PUZZLE_MAX_POINTS_PER_SECOND } from './games/blockpuzzle';
import { BB_DIFFICULTIES, BB_MAX_POINTS_PER_SECOND, bbClearedBonus } from './games/brickbreaker';
import { BLOCKS_LEVELS, BLOCKS_MAX_POINTS_PER_SECOND } from './games/blocks';
import { FIFTEEN_MIN_DISTANCE } from './games/fifteen';
import { MOLE_GAME_MS, MOLE_LEVELS, MOLE_MAX_POINTS_PER_SECOND } from './games/mole';
import { SOL_CARDS, SOL_DRAWS } from './games/solitaire';
import { SNAKE_COLS, SNAKE_MAX_ROWS, SNAKE_SPEEDS } from './games/snake';
import { SUDOKU_LEVELS } from './games/sudoku';
import { SOLO_RESULT_GAMES, type SoloResultGameId } from './registry';

/*
 * Results of single-player games. They are played on the device, so the
 * client reports each finished game to the server, which keeps it for the
 * missions (see SOLO_MISSIONS in ./missions.ts). They give no points by
 * themselves. The server can't replay the game: it only rejects results
 * that can't be true (see checkSoloResult) and play time that adds up
 * faster than real time (see fitSoloBudget).
 */

/** A finished single-player game, as the client reports it. */
export interface SoloResult {
  /** Random id made by the client: a result sent twice is saved once. */
  id: string;
  gameId: SoloResultGameId;
  /** Difficulty or variant (e.g. Snake's speed), if the game has any. */
  level: string | null;
  /** Won (e.g. a Sudoku solved); games that can't be won report false. */
  won: boolean;
  /** Game-specific score: fruits eaten in Snake, cells found in Sudoku, cards on the foundations in Solitario, the biggest tile in 2048, the moves in the Gioco del 15, the points in the other games. */
  score: number;
  /** Active play time, without pauses. */
  seconds: number;
  /** Levels cleared, in the games made of levels (SOLO_RULES' `minScore`). */
  cleared?: number | null;
}

/** A single-player game, as saved by the server. */
export interface SoloRecord extends Omit<SoloResult, 'id' | 'gameId'> {
  gameId: string;
  /** UTC, `YYYY-MM-DD HH:MM:SS`. */
  playedAt: string;
}

/** A record is the best score, or the shortest time to win. */
export type SoloRecordKind = 'score' | 'time';

/** Most games sent together (e.g. the ones played offline). */
export const SOLO_BATCH = 50;

/** Longest game that counts: beyond it the time is cut, as for online games. */
export const SOLO_MAX_SECONDS = 2 * 60 * 60;

/**
 * What each single-player game can report: its levels, if any, and whether a
 * score fits the play time. Every game in SOLO_RESULT_GAMES needs a line here.
 */
export const SOLO_RULES: Record<
  SoloResultGameId,
  {
    levels: readonly string[];
    /** Levels from the easiest to the hardest, for missions asking for a minimum one; others (e.g. Snake's classic speed) never meet it. */
    difficulty: readonly string[];
    canWin: boolean;
    /**
     * What a record is, for each level apart: the highest `score` of any game
     * (e.g. fruits in Snake), or the shortest `time` of a won game.
     */
    record: SoloRecordKind;
    plausible: (r: SoloResult) => boolean;
    /** For games made of levels: the least points of a game that cleared so many. */
    minScore?: (cleared: number) => number;
  }
> = {
  snake: {
    levels: SNAKE_SPEEDS,
    // Classic starts slow and speeds up: it's a mode apart, not a difficulty.
    difficulty: ['easy', 'medium', 'hard'],
    canWin: false,
    record: 'score',
    // A fruit takes at least one step (70 ms at the fastest) and one cell of the grid.
    plausible: (r) => r.score <= SNAKE_COLS * SNAKE_MAX_ROWS && r.score * 0.07 <= r.seconds + 1,
  },
  sudoku: {
    levels: SUDOKU_LEVELS,
    difficulty: SUDOKU_LEVELS,
    canWin: true,
    record: 'time',
    // At most the 81 cells, and no one fills a cell in less than half a second.
    // A win fills every empty cell (at least 20 even when easy) and takes at
    // least a second each: a solved grid in no time would top the records.
    plausible: (r) =>
      r.score <= 81 && r.score * 0.5 <= r.seconds + 1 && (!r.won || (r.score >= 20 && r.seconds >= r.score)),
  },
  solitaire: {
    levels: SOL_DRAWS,
    // Drawing three cards at a time is harder.
    difficulty: SOL_DRAWS,
    canWin: true,
    record: 'time',
    // Cards put on the foundations; a win puts all of them, and no deal is won in less than half a minute.
    plausible: (r) => r.score <= SOL_CARDS && (!r.won || (r.score === SOL_CARDS && r.seconds >= 30)),
  },
  '2048': {
    levels: [],
    difficulty: [],
    // Making the 2048 tile, even going on after it.
    canWin: true,
    // The biggest tile, the score reported.
    record: 'score',
    // A tile of the grid, won from the goal on. Every move adds at most 4 to
    // the tiles' sum (merging keeps it), and even holding a key down a move
    // takes 30 ms.
    plausible: (r) =>
      r.score >= 2 &&
      r.score <= G2048_MAX_TILE &&
      (r.score & (r.score - 1)) === 0 &&
      r.won === r.score >= G2048_GOAL &&
      (r.score / 4 - 2) * 0.03 <= r.seconds + 1,
  },
  fifteen: {
    levels: [],
    difficulty: [],
    // Putting the tiles in order.
    canWin: true,
    // The fastest solve.
    record: 'time',
    // The moves played. A tap slides at most three tiles and takes at least
    // 0.1 s, so a move takes at least 30 ms; a solve takes at least the
    // shuffle's distance from solved, and some seconds even for the fastest.
    plausible: (r) =>
      r.score * 0.03 <= r.seconds + 1 && (!r.won || (r.score >= FIFTEEN_MIN_DISTANCE && r.seconds >= 5)),
  },
  mole: {
    levels: MOLE_LEVELS,
    // "Three lives" starts slow and speeds up: it's a mode apart, not a difficulty.
    difficulty: ['easy', 'medium', 'hard'],
    canWin: false,
    record: 'score',
    // Points come at a bounded pace, and a timed game lasts a minute.
    plausible: (r) =>
      r.score <= (r.seconds + 1) * MOLE_MAX_POINTS_PER_SECOND &&
      (r.level === 'lives' || r.seconds <= MOLE_GAME_MS / 1000 + 2),
  },
  blocks: {
    // The level a game starts from.
    levels: BLOCKS_LEVELS,
    difficulty: BLOCKS_LEVELS,
    canWin: false,
    record: 'score',
    // Points come at a bounded pace (see BLOCKS_MAX_POINTS_PER_SECOND).
    plausible: (r) => r.score <= (r.seconds + 1) * BLOCKS_MAX_POINTS_PER_SECOND,
  },
  blockpuzzle: {
    // The board ('8', '9' or '10' cells a side): none is simply harder than the others.
    levels: BLOCK_PUZZLE_LEVELS,
    difficulty: [],
    canWin: false,
    record: 'score',
    // Points come at a bounded pace (see BLOCK_PUZZLE_MAX_POINTS_PER_SECOND).
    plausible: (r) => r.score <= (r.seconds + 1) * BLOCK_PUZZLE_MAX_POINTS_PER_SECOND,
  },
  brickbreaker: {
    levels: BB_DIFFICULTIES,
    difficulty: BB_DIFFICULTIES,
    canWin: false,
    record: 'score',
    plausible: (r) => r.score <= (r.seconds + 1) * BB_MAX_POINTS_PER_SECOND,
    minScore: bbClearedBonus,
  },
};

/** Whether a game played at `level` meets a mission asking for `minLevel` or harder. */
export function meetsMinLevel(gameId: SoloResultGameId, level: string | null, minLevel: string) {
  const order = SOLO_RULES[gameId].difficulty;
  const at = level === null ? -1 : order.indexOf(level);
  return at >= 0 && at >= order.indexOf(minLevel);
}

const isSoloResultGameId = (id: unknown): id is SoloResultGameId => SOLO_RESULT_GAMES.includes(id as SoloResultGameId);
/** The most levels a solo result may say it cleared. */
const SOLO_MAX_CLEARED = 1000;
/** The highest score a solo result may carry. */
export const SOLO_MAX_SCORE = 1_000_000;

const isCount = (n: unknown, max: number): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;

/** The result if it's valid, with the time cut to SOLO_MAX_SECONDS; null otherwise. */
export function checkSoloResult(raw: unknown): SoloResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !/^[\w-]{8,64}$/.test(r.id) || !isSoloResultGameId(r.gameId)) return null;
  const rules = SOLO_RULES[r.gameId];
  const level = r.level ?? null;
  if (level !== null && !rules.levels.includes(level as string)) return null;
  if (level === null && rules.levels.length > 0) return null;
  if (typeof r.won !== 'boolean' || (r.won && !rules.canWin)) return null;
  if (!isCount(r.score, SOLO_MAX_SCORE) || !isCount(r.seconds, 24 * 60 * 60)) return null;
  const cleared = r.cleared ?? null;
  if (cleared !== null) {
    if (!rules.minScore || !isCount(cleared, SOLO_MAX_CLEARED)) return null;
    if (r.score < Math.min(rules.minScore(cleared), SOLO_MAX_SCORE)) return null;
  }
  const result: SoloResult = {
    id: r.id,
    gameId: r.gameId,
    level: level as string | null,
    won: r.won,
    score: r.score,
    seconds: Math.min(r.seconds, SOLO_MAX_SECONDS),
    ...(cleared !== null && { cleared }),
  };
  return rules.plausible({ ...result, seconds: r.seconds }) ? result : null;
}

/**
 * Splits games sent together into the ones that fit in `budget` seconds of
 * real time (since the player's previous games reached the server) and the
 * others, in order: play time can't add up faster than the clock.
 */
export function fitSoloBudget<T extends { seconds: number }>(games: readonly T[], budget: number) {
  const accepted: T[] = [];
  const rejected: T[] = [];
  let used = 0;
  for (const g of games) {
    if (used + g.seconds <= budget) {
      used += g.seconds;
      accepted.push(g);
    } else {
      rejected.push(g);
    }
  }
  return { accepted, rejected };
}
