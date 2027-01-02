import type { GameOptions } from './game';
import type { Outcome } from './points';
import {
  ADDED_AT,
  games,
  hasWinner,
  ONLINE_SINCE,
  type GameId,
  type SoloResultGameId,
  type WinnableGameId,
} from './registry';
import { meetsMinLevel, type SoloRecord } from './solo';

/*
 * Missions: quick daily goals that rotate every day (UTC), long-term
 * achievements and timed challenges, computed from the player's online
 * games, plus the permanent goals of single-player games (`solo`), computed
 * from the results the client reports (see ./solo.ts). Client and server
 * agree on them; the server records
 * each completion once (with its bonus points) when the player finishes a
 * game or opens the profile. Ids are stored in the database: never rename
 * or reuse one.
 */

/** An online game of the player, as saved by the server. */
export interface GameRecord {
  gameId: string;
  outcome: Outcome;
  /** Active play time (see GameClock on the server). */
  seconds: number;
  /** UTC, `YYYY-MM-DD HH:MM:SS`. */
  playedAt: string;
  /** Rules chosen for the game; null for games saved before they were kept. */
  options?: GameOptions | null;
}

export type Goal =
  /** Play `count` games (of one game, if given). */
  | { kind: 'games'; count: number; gameId?: GameId }
  /** Win `count` games (of one game, if given). */
  | { kind: 'wins'; count: number; gameId?: GameId }
  | { kind: 'playtime'; minutes: number }
  /** Play `count` different games. */
  | { kind: 'variety'; count: number }
  /** Win `count` games (default: one) of `gameId`, each within `seconds` of active play. */
  | { kind: 'fastWin'; gameId: GameId; seconds: number; count?: number }
  /** Complete the main timed challenge (`fast-<game>`) of `count` games. */
  | { kind: 'challenges'; count: number }
  /** Become a master (MASTER_WINS wins) of `count` games. */
  | { kind: 'masteries'; count: number }
  /** Complete `count` daily missions. */
  | { kind: 'dailies'; count: number }
  /**
   * Single-player: play (or win, if `won`) `count` games of `gameId` (at
   * `level`, or at `minLevel` or harder, if given; see SOLO_RULES' difficulty).
   */
  | { kind: 'soloGames'; gameId: SoloResultGameId; count: number; won?: boolean; level?: string; minLevel?: string }
  | { kind: 'soloPlaytime'; gameId: SoloResultGameId; minutes: number }
  /** Single-player: score `count` in total (e.g. fruits eaten), across all games. */
  | { kind: 'soloScore'; gameId: SoloResultGameId; count: number }
  /** Single-player: score `count` in one game (at `level` or `minLevel`, as for soloGames). */
  | { kind: 'soloBest'; gameId: SoloResultGameId; count: number; level?: string; minLevel?: string }
  /** Single-player: clear the level number `count` (at `level` or `minLevel`, as for soloGames), in games made of levels. */
  | { kind: 'soloCleared'; gameId: SoloResultGameId; count: number; level?: string; minLevel?: string }
  /** Single-player: win a game (at `level` or `minLevel`, as for soloGames) within `seconds`. */
  | { kind: 'soloFast'; gameId: SoloResultGameId; seconds: number; level?: string; minLevel?: string }
  /** Single-player: win a game (at `level` or `minLevel`, as for soloGames) with a score of `count` or less (e.g. moves). */
  | { kind: 'soloFewest'; gameId: SoloResultGameId; count: number; level?: string; minLevel?: string };

export type MissionCategory = 'daily' | 'achievement' | 'challenge' | 'solo';

export interface MissionDef {
  id: string;
  category: MissionCategory;
  goal: Goal;
  /** Bonus points, added to the player's total (and level). */
  reward: number;
}

export interface MissionStatus extends MissionDef {
  current: number;
  target: number;
  done: boolean;
}

/**
 * How long a 2-player game usually lasts (active time) and the time limit of
 * its main timed challenge: about 60% of the usual duration, so it takes a clean,
 * quick win. Both are for the game's standard length: `challengeRules` lists,
 * for each rule that makes the game shorter or longer, the values the
 * challenge counts with (the standard one and the longer ones), so a short
 * variant (e.g. a single hand) can't complete it. Every registered game
 * with a winner needs a line here.
 */
export const GAME_PACE: Record<
  WinnableGameId,
  { typicalSeconds: number; fastSeconds: number; challengeRules?: Record<string, readonly string[]> }
> = {
  tictactoe: { typicalSeconds: 60, fastSeconds: 30 },
  rps: { typicalSeconds: 60, fastSeconds: 35, challengeRules: { length: ['5', '7'] } },
  airhockey: { typicalSeconds: 4 * 60, fastSeconds: 150, challengeRules: { goals: ['7', '10'] } },
  tennis: { typicalSeconds: 150, fastSeconds: 90, challengeRules: { points: ['7', '11'] } },
  hangman: { typicalSeconds: 3 * 60, fastSeconds: 90 },
  kaboo: { typicalSeconds: 5 * 60, fastSeconds: 3 * 60 },
  line4: { typicalSeconds: 4 * 60, fastSeconds: 2 * 60 },
  checkers: { typicalSeconds: 10 * 60, fastSeconds: 6 * 60 },
  chess: { typicalSeconds: 15 * 60, fastSeconds: 9 * 60, challengeRules: { timer: ['none', 'rapid10', 'rapid15'] } },
  battleship: { typicalSeconds: 8 * 60, fastSeconds: 5 * 60 },
  memory: { typicalSeconds: 4 * 60, fastSeconds: 2 * 60 },
  farkle: { typicalSeconds: 6 * 60, fastSeconds: 4 * 60 },
  fivedice: { typicalSeconds: 8 * 60, fastSeconds: 5 * 60 },
  habanero: { typicalSeconds: 6 * 60, fastSeconds: 3 * 60 },
  goose: { typicalSeconds: 3 * 60, fastSeconds: 2 * 60 },
  briscola: { typicalSeconds: 7 * 60, fastSeconds: 4 * 60 },
  domino: { typicalSeconds: 8 * 60, fastSeconds: 5 * 60, challengeRules: { length: ['50', '100'] } },
  cribbage: { typicalSeconds: 15 * 60, fastSeconds: 9 * 60, challengeRules: { target: ['121'] } },
  rubamazzo: { typicalSeconds: 6 * 60, fastSeconds: 4 * 60 },
  scartino: { typicalSeconds: 6 * 60, fastSeconds: 3 * 60 },
  scopa: { typicalSeconds: 18 * 60, fastSeconds: 11 * 60, challengeRules: { mode: ['target'] } },
  ludo: { typicalSeconds: 20 * 60, fastSeconds: 12 * 60 },
  solitaire: { typicalSeconds: 5 * 60, fastSeconds: 150 },
  sudoku: { typicalSeconds: 8 * 60, fastSeconds: 5 * 60 },
  burraco: { typicalSeconds: 25 * 60, fastSeconds: 15 * 60, challengeRules: { target: ['classic', 'long'] } },
  boardrent: { typicalSeconds: 40 * 60, fastSeconds: 20 * 60 },
  // Always a minute (plus the countdown): any win is quick enough.
  mole: { typicalSeconds: 70, fastSeconds: 65 },
};

/**
 * Whether a game played with `options` can complete its timed challenge (see
 * `challengeRules`). Games saved without their rules count, as before.
 */
export function countsForChallenge(gameId: string, options: GameOptions | null | undefined): boolean {
  const rules = GAME_PACE[gameId as WinnableGameId]?.challengeRules;
  if (!rules || !options) return true;
  return Object.entries(rules).every(
    ([id, values]) => options[id] === undefined || values.includes(String(options[id])),
  );
}

/** Wins in one game to become its master. */
export const MASTER_WINS = 10;

/** Achievements and timed challenges of each game (a game without a winner has no challenges). */
export const MISSIONS_PER_GAME = 3;

const GAME_IDS = Object.keys(games) as GameId[];
/** The games with missions to win them. */
const WINNABLE_IDS = GAME_IDS.filter(hasWinner);

/**
 * Permanent goals of each single-player game, with rewards growing with how
 * long or hard they are: a goal asking for a harder level pays more than the
 * same goal at any level. Every game in SOLO_RESULT_GAMES needs a line here.
 */
export const SOLO_MISSIONS: Record<SoloResultGameId, readonly { id: string; goal: Goal; reward: number }[]> = {
  snake: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'snake', count: 10 }, reward: 10 },
    { id: 'games-100', goal: { kind: 'soloGames', gameId: 'snake', count: 100 }, reward: 50 },
    { id: 'time-30', goal: { kind: 'soloPlaytime', gameId: 'snake', minutes: 30 }, reward: 30 },
    { id: 'time-120', goal: { kind: 'soloPlaytime', gameId: 'snake', minutes: 120 }, reward: 80 },
    { id: 'fruits-100', goal: { kind: 'soloScore', gameId: 'snake', count: 100 }, reward: 20 },
    { id: 'fruits-500', goal: { kind: 'soloScore', gameId: 'snake', count: 500 }, reward: 50 },
    { id: 'fruits-2000', goal: { kind: 'soloScore', gameId: 'snake', count: 2000 }, reward: 150 },
    { id: 'best-20', goal: { kind: 'soloBest', gameId: 'snake', count: 20 }, reward: 20 },
    { id: 'best-50', goal: { kind: 'soloBest', gameId: 'snake', count: 50 }, reward: 60 },
    { id: 'best-100', goal: { kind: 'soloBest', gameId: 'snake', count: 100 }, reward: 120 },
    { id: 'hard-30', goal: { kind: 'soloBest', gameId: 'snake', count: 30, level: 'hard' }, reward: 80 },
    { id: 'medium-games-20', goal: { kind: 'soloGames', gameId: 'snake', count: 20, minLevel: 'medium' }, reward: 30 },
    { id: 'medium-best-50', goal: { kind: 'soloBest', gameId: 'snake', count: 50, minLevel: 'medium' }, reward: 100 },
  ],
  sudoku: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'sudoku', count: 10 }, reward: 10 },
    { id: 'solved-10', goal: { kind: 'soloGames', gameId: 'sudoku', count: 10, won: true }, reward: 30 },
    { id: 'solved-50', goal: { kind: 'soloGames', gameId: 'sudoku', count: 50, won: true }, reward: 100 },
    {
      id: 'solved-medium-10',
      goal: { kind: 'soloGames', gameId: 'sudoku', count: 10, won: true, minLevel: 'medium' },
      reward: 60,
    },
    {
      id: 'solved-hard-10',
      goal: { kind: 'soloGames', gameId: 'sudoku', count: 10, won: true, minLevel: 'hard' },
      reward: 100,
    },
    {
      id: 'solved-master-5',
      goal: { kind: 'soloGames', gameId: 'sudoku', count: 5, won: true, level: 'master' },
      reward: 150,
    },
    { id: 'time-60', goal: { kind: 'soloPlaytime', gameId: 'sudoku', minutes: 60 }, reward: 30 },
    { id: 'time-300', goal: { kind: 'soloPlaytime', gameId: 'sudoku', minutes: 300 }, reward: 100 },
    { id: 'cells-500', goal: { kind: 'soloScore', gameId: 'sudoku', count: 500 }, reward: 30 },
    { id: 'fast-easy', goal: { kind: 'soloFast', gameId: 'sudoku', seconds: 8 * 60, level: 'easy' }, reward: 20 },
    { id: 'fast-medium', goal: { kind: 'soloFast', gameId: 'sudoku', seconds: 12 * 60, level: 'medium' }, reward: 40 },
    { id: 'fast-hard', goal: { kind: 'soloFast', gameId: 'sudoku', seconds: 20 * 60, level: 'hard' }, reward: 70 },
    { id: 'fast-master', goal: { kind: 'soloFast', gameId: 'sudoku', seconds: 30 * 60, level: 'master' }, reward: 120 },
  ],
  // Levels are the cards drawn at a time: drawing three is harder.
  solitaire: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'solitaire', count: 10 }, reward: 10 },
    { id: 'won-5', goal: { kind: 'soloGames', gameId: 'solitaire', count: 5, won: true }, reward: 30 },
    { id: 'won-25', goal: { kind: 'soloGames', gameId: 'solitaire', count: 25, won: true }, reward: 80 },
    { id: 'won3-5', goal: { kind: 'soloGames', gameId: 'solitaire', count: 5, won: true, level: '3' }, reward: 60 },
    { id: 'won3-25', goal: { kind: 'soloGames', gameId: 'solitaire', count: 25, won: true, level: '3' }, reward: 160 },
    { id: 'time-60', goal: { kind: 'soloPlaytime', gameId: 'solitaire', minutes: 60 }, reward: 30 },
    { id: 'time-300', goal: { kind: 'soloPlaytime', gameId: 'solitaire', minutes: 300 }, reward: 100 },
    { id: 'cards-500', goal: { kind: 'soloScore', gameId: 'solitaire', count: 500 }, reward: 30 },
    { id: 'fast-1', goal: { kind: 'soloFast', gameId: 'solitaire', seconds: 5 * 60, level: '1' }, reward: 50 },
    { id: 'fast-3', goal: { kind: 'soloFast', gameId: 'solitaire', seconds: 6 * 60, level: '3' }, reward: 80 },
  ],
  // The score is the biggest tile made; a game is won with the 2048 tile.
  '2048': [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: '2048', count: 10 }, reward: 10 },
    { id: 'games-50', goal: { kind: 'soloGames', gameId: '2048', count: 50 }, reward: 40 },
    { id: 'tile-256', goal: { kind: 'soloBest', gameId: '2048', count: 256 }, reward: 10 },
    { id: 'tile-512', goal: { kind: 'soloBest', gameId: '2048', count: 512 }, reward: 20 },
    { id: 'tile-1024', goal: { kind: 'soloBest', gameId: '2048', count: 1024 }, reward: 50 },
    { id: 'won-1', goal: { kind: 'soloGames', gameId: '2048', count: 1, won: true }, reward: 80 },
    { id: 'won-5', goal: { kind: 'soloGames', gameId: '2048', count: 5, won: true }, reward: 150 },
    { id: 'tile-4096', goal: { kind: 'soloBest', gameId: '2048', count: 4096 }, reward: 200 },
    { id: 'time-60', goal: { kind: 'soloPlaytime', gameId: '2048', minutes: 60 }, reward: 30 },
    { id: 'time-300', goal: { kind: 'soloPlaytime', gameId: '2048', minutes: 300 }, reward: 100 },
  ],
  // The score is the moves played; a game is won with the tiles in order.
  fifteen: [
    { id: 'won-1', goal: { kind: 'soloGames', gameId: 'fifteen', count: 1, won: true }, reward: 10 },
    { id: 'won-5', goal: { kind: 'soloGames', gameId: 'fifteen', count: 5, won: true }, reward: 20 },
    { id: 'won-25', goal: { kind: 'soloGames', gameId: 'fifteen', count: 25, won: true }, reward: 60 },
    { id: 'won-100', goal: { kind: 'soloGames', gameId: 'fifteen', count: 100, won: true }, reward: 150 },
    { id: 'fast-180', goal: { kind: 'soloFast', gameId: 'fifteen', seconds: 3 * 60 }, reward: 20 },
    { id: 'fast-120', goal: { kind: 'soloFast', gameId: 'fifteen', seconds: 2 * 60 }, reward: 40 },
    { id: 'fast-60', goal: { kind: 'soloFast', gameId: 'fifteen', seconds: 60 }, reward: 100 },
    { id: 'moves-150', goal: { kind: 'soloFewest', gameId: 'fifteen', count: 150 }, reward: 30 },
    { id: 'moves-80', goal: { kind: 'soloFewest', gameId: 'fifteen', count: 80 }, reward: 120 },
    { id: 'time-60', goal: { kind: 'soloPlaytime', gameId: 'fifteen', minutes: 60 }, reward: 30 },
  ],
  // The score is the points of a game; the level is the one it starts from.
  blocks: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'blocks', count: 10 }, reward: 10 },
    { id: 'games-100', goal: { kind: 'soloGames', gameId: 'blocks', count: 100 }, reward: 50 },
    { id: 'time-30', goal: { kind: 'soloPlaytime', gameId: 'blocks', minutes: 30 }, reward: 30 },
    { id: 'time-120', goal: { kind: 'soloPlaytime', gameId: 'blocks', minutes: 120 }, reward: 80 },
    { id: 'best-1000', goal: { kind: 'soloBest', gameId: 'blocks', count: 1000 }, reward: 10 },
    { id: 'best-5000', goal: { kind: 'soloBest', gameId: 'blocks', count: 5000 }, reward: 30 },
    { id: 'best-20000', goal: { kind: 'soloBest', gameId: 'blocks', count: 20000 }, reward: 80 },
    { id: 'best-50000', goal: { kind: 'soloBest', gameId: 'blocks', count: 50000 }, reward: 150 },
    { id: 'points-100000', goal: { kind: 'soloScore', gameId: 'blocks', count: 100000 }, reward: 50 },
    { id: 'points-500000', goal: { kind: 'soloScore', gameId: 'blocks', count: 500000 }, reward: 150 },
    { id: 'medium-games-20', goal: { kind: 'soloGames', gameId: 'blocks', count: 20, minLevel: 'medium' }, reward: 30 },
    { id: 'hard-best-20000', goal: { kind: 'soloBest', gameId: 'blocks', count: 20000, level: 'hard' }, reward: 150 },
  ],
  brickbreaker: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'brickbreaker', count: 10 }, reward: 10 },
    { id: 'games-100', goal: { kind: 'soloGames', gameId: 'brickbreaker', count: 100 }, reward: 50 },
    { id: 'time-30', goal: { kind: 'soloPlaytime', gameId: 'brickbreaker', minutes: 30 }, reward: 30 },
    { id: 'time-120', goal: { kind: 'soloPlaytime', gameId: 'brickbreaker', minutes: 120 }, reward: 80 },
    { id: 'best-1000', goal: { kind: 'soloBest', gameId: 'brickbreaker', count: 1000 }, reward: 10 },
    { id: 'best-5000', goal: { kind: 'soloBest', gameId: 'brickbreaker', count: 5000 }, reward: 30 },
    { id: 'best-15000', goal: { kind: 'soloBest', gameId: 'brickbreaker', count: 15000 }, reward: 80 },
    { id: 'best-35000', goal: { kind: 'soloBest', gameId: 'brickbreaker', count: 35000 }, reward: 150 },
    { id: 'points-75000', goal: { kind: 'soloScore', gameId: 'brickbreaker', count: 75000 }, reward: 50 },
    { id: 'points-350000', goal: { kind: 'soloScore', gameId: 'brickbreaker', count: 350000 }, reward: 150 },
    { id: 'level-5', goal: { kind: 'soloCleared', gameId: 'brickbreaker', count: 5 }, reward: 20 },
    { id: 'level-10', goal: { kind: 'soloCleared', gameId: 'brickbreaker', count: 10 }, reward: 50 },
    { id: 'level-15', goal: { kind: 'soloCleared', gameId: 'brickbreaker', count: 15 }, reward: 120 },
    { id: 'level-30', goal: { kind: 'soloCleared', gameId: 'brickbreaker', count: 30 }, reward: 200 },
    {
      id: 'medium-games-20',
      goal: { kind: 'soloGames', gameId: 'brickbreaker', count: 20, minLevel: 'medium' },
      reward: 30,
    },
    {
      id: 'hard-best-15000',
      goal: { kind: 'soloBest', gameId: 'brickbreaker', count: 15000, level: 'hard' },
      reward: 150,
    },
    {
      id: 'hard-level-10',
      goal: { kind: 'soloCleared', gameId: 'brickbreaker', count: 10, level: 'hard' },
      reward: 100,
    },
  ],
  // The score is the points of a game; the level is the board, all of them count.
  blockpuzzle: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'blockpuzzle', count: 10 }, reward: 10 },
    { id: 'games-100', goal: { kind: 'soloGames', gameId: 'blockpuzzle', count: 100 }, reward: 50 },
    { id: 'time-30', goal: { kind: 'soloPlaytime', gameId: 'blockpuzzle', minutes: 30 }, reward: 30 },
    { id: 'time-120', goal: { kind: 'soloPlaytime', gameId: 'blockpuzzle', minutes: 120 }, reward: 80 },
    { id: 'best-500', goal: { kind: 'soloBest', gameId: 'blockpuzzle', count: 500 }, reward: 10 },
    { id: 'best-1000', goal: { kind: 'soloBest', gameId: 'blockpuzzle', count: 1000 }, reward: 30 },
    { id: 'best-3000', goal: { kind: 'soloBest', gameId: 'blockpuzzle', count: 3000 }, reward: 80 },
    { id: 'best-10000', goal: { kind: 'soloBest', gameId: 'blockpuzzle', count: 10000 }, reward: 150 },
    { id: 'points-10000', goal: { kind: 'soloScore', gameId: 'blockpuzzle', count: 10000 }, reward: 50 },
    { id: 'points-50000', goal: { kind: 'soloScore', gameId: 'blockpuzzle', count: 50000 }, reward: 150 },
  ],
  // The score is the points of a game; "lives" is a mode apart, Easy to Hard last a minute.
  mole: [
    { id: 'games-10', goal: { kind: 'soloGames', gameId: 'mole', count: 10 }, reward: 10 },
    { id: 'games-100', goal: { kind: 'soloGames', gameId: 'mole', count: 100 }, reward: 50 },
    { id: 'time-30', goal: { kind: 'soloPlaytime', gameId: 'mole', minutes: 30 }, reward: 30 },
    { id: 'time-120', goal: { kind: 'soloPlaytime', gameId: 'mole', minutes: 120 }, reward: 80 },
    { id: 'points-1000', goal: { kind: 'soloScore', gameId: 'mole', count: 1000 }, reward: 20 },
    { id: 'points-5000', goal: { kind: 'soloScore', gameId: 'mole', count: 5000 }, reward: 50 },
    { id: 'points-20000', goal: { kind: 'soloScore', gameId: 'mole', count: 20000 }, reward: 150 },
    { id: 'best-100', goal: { kind: 'soloBest', gameId: 'mole', count: 100 }, reward: 20 },
    { id: 'best-200', goal: { kind: 'soloBest', gameId: 'mole', count: 200 }, reward: 60 },
    { id: 'lives-100', goal: { kind: 'soloBest', gameId: 'mole', count: 100, level: 'lives' }, reward: 50 },
    { id: 'hard-200', goal: { kind: 'soloBest', gameId: 'mole', count: 200, level: 'hard' }, reward: 100 },
    { id: 'medium-games-20', goal: { kind: 'soloGames', gameId: 'mole', count: 20, minLevel: 'medium' }, reward: 30 },
  ],
};

const mission = (id: string, category: MissionCategory, goal: Goal, reward: number): MissionDef => ({
  id,
  category,
  goal,
  reward,
});

/** Achievements of a game, from the easiest. */
const gameAchievements = (g: GameId): MissionDef[] =>
  hasWinner(g)
    ? [
        mission(`played-20-${g}`, 'achievement', { kind: 'games', count: 20, gameId: g }, 20),
        mission(`master-${g}`, 'achievement', { kind: 'wins', count: MASTER_WINS, gameId: g }, 50),
        mission(`wins-50-${g}`, 'achievement', { kind: 'wins', count: 50, gameId: g }, 150),
      ]
    : [
        mission(`played-5-${g}`, 'achievement', { kind: 'games', count: 5, gameId: g }, 10),
        mission(`played-20-${g}`, 'achievement', { kind: 'games', count: 20, gameId: g }, 20),
        mission(`played-50-${g}`, 'achievement', { kind: 'games', count: 50, gameId: g }, 50),
      ];

/** Timed challenges of a game, from the easiest: the middle one is its main one. */
const gameChallenges = (g: WinnableGameId): MissionDef[] => {
  const { typicalSeconds, fastSeconds } = GAME_PACE[g];
  return [
    mission(`quick-${g}`, 'challenge', { kind: 'fastWin', gameId: g, seconds: typicalSeconds }, 20),
    mission(`fast-${g}`, 'challenge', { kind: 'fastWin', gameId: g, seconds: fastSeconds }, 40),
    mission(`fast-5-${g}`, 'challenge', { kind: 'fastWin', gameId: g, seconds: fastSeconds, count: 5 }, 100),
  ];
};

/** Long-term goals, always visible in the profile. */
export const MISSIONS: readonly MissionDef[] = [
  mission('wins-20', 'achievement', { kind: 'wins', count: 20 }, 40),
  mission('wins-30', 'achievement', { kind: 'wins', count: 30 }, 60),
  mission('wins-50', 'achievement', { kind: 'wins', count: 50 }, 100),
  mission('wins-100', 'achievement', { kind: 'wins', count: 100 }, 200),
  mission('games-50', 'achievement', { kind: 'games', count: 50 }, 50),
  mission('games-200', 'achievement', { kind: 'games', count: 200 }, 150),
  mission('time-10h', 'achievement', { kind: 'playtime', minutes: 10 * 60 }, 100),
  mission('dailies-7', 'achievement', { kind: 'dailies', count: 7 }, 30),
  mission('dailies-30', 'achievement', { kind: 'dailies', count: 30 }, 100),
  ...GAME_IDS.flatMap(gameAchievements),
  mission('masters-3', 'achievement', { kind: 'masteries', count: 3 }, 100),
  ...WINNABLE_IDS.flatMap(gameChallenges),
  mission('fast-3', 'challenge', { kind: 'challenges', count: 3 }, 80),
  mission('fast-all', 'challenge', { kind: 'challenges', count: WINNABLE_IDS.length }, 200),
  ...Object.entries(SOLO_MISSIONS).flatMap(([g, list]) =>
    list.map((m) => mission(`solo-${g}-${m.id}`, 'solo', m.goal, m.reward)),
  ),
];

/**
 * Games released up to this time (the ones on the platform when #124 was
 * fixed) are in the daily missions from that day; later ones only from the
 * day after they went live (the server records it, see `game_releases`;
 * `ADDED_AT` without it), so a game deployed during the day never changes
 * that day's missions.
 */
const DAILY_POOL_START = { at: '2026-12-14T21:00:00+01:00', day: '2026-12-14' };

/** Time for a merged game to be deployed: one released near midnight UTC waits a day more. */
const DEPLOY_MARGIN_MS = 2 * 3_600_000;

/** UTC day from which a daily mission can ask to play a game added at `addedAt`. */
function dailyFrom(addedAt: string) {
  const at = Date.parse(addedAt);
  if (at <= Date.parse(DAILY_POOL_START.at)) return DAILY_POOL_START.day;
  const live = new Date(at + DEPLOY_MARGIN_MS).toISOString().slice(0, 10);
  return new Date(Date.parse(`${live}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/**
 * The games a daily mission can ask to play on `day`, oldest first: a new
 * game goes after all the others, so the days before it keep their pick.
 */
function dailyGames(day: string, addedAt: Partial<Record<GameId, string>>): GameId[] {
  return (Object.entries(addedAt) as [GameId, string][])
    .filter(([, at]) => dailyFrom(at) <= day)
    .sort(([a, x], [b, y]) => Date.parse(x) - Date.parse(y) || a.localeCompare(b))
    .map(([g]) => g);
}

/**
 * When each online game was added (merge time, or when its online mode was,
 * for games first played alone), the fallback for when it went live.
 */
export const ONLINE_ADDED_AT = Object.fromEntries(GAME_IDS.map((g) => [g, ONLINE_SINCE[g] ?? ADDED_AT[g]])) as Record<
  GameId,
  string
>;

/*
 * Daily missions: one from each slot, picked by the date, so everyone gets
 * the same three and they change at midnight UTC.
 */
const dailySlots = (
  day: string,
  addedAt: Partial<Record<GameId, string>>,
): readonly (readonly Omit<MissionDef, 'category'>[])[] => [
  [
    { id: 'play-3', goal: { kind: 'games', count: 3 }, reward: 10 },
    { id: 'play-5', goal: { kind: 'games', count: 5 }, reward: 20 },
    { id: 'time-15', goal: { kind: 'playtime', minutes: 15 }, reward: 15 },
    { id: 'time-30', goal: { kind: 'playtime', minutes: 30 }, reward: 25 },
  ],
  [
    { id: 'win-1', goal: { kind: 'wins', count: 1 }, reward: 10 },
    { id: 'win-2', goal: { kind: 'wins', count: 2 }, reward: 20 },
    { id: 'win-3', goal: { kind: 'wins', count: 3 }, reward: 30 },
  ],
  [
    { id: 'variety-2', goal: { kind: 'variety', count: 2 }, reward: 10 },
    { id: 'variety-3', goal: { kind: 'variety', count: 3 }, reward: 20 },
    ...dailyGames(day, addedAt).map((g) => ({
      id: `play-${g}`,
      goal: { kind: 'games', count: 1, gameId: g } as Goal,
      reward: 10,
    })),
  ],
];

/** FNV-1a: a small, stable hash to pick the daily missions. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** UTC day of a date, `YYYY-MM-DD`. */
export const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The three daily missions of a UTC day (`YYYY-MM-DD`); `addedAt` is when
 * each online game went live (default: when it was added).
 */
export function dailyMissions(day: string, addedAt: Partial<Record<GameId, string>> = ONLINE_ADDED_AT): MissionDef[] {
  return dailySlots(day, addedAt).map((slot, i) => {
    const m = slot[hash(`${day}#${i}`) % slot.length];
    return { ...m, id: `daily:${day}:${m.id}`, category: 'daily' };
  });
}

export const isDailyId = (id: string) => id.startsWith('daily:');

/** A long-term mission, or a daily one of any day, from its id. */
export function getMission(id: string): MissionDef | undefined {
  if (!isDailyId(id)) return MISSIONS.find((m) => m.id === id);
  const slotId = id.split(':')[2];
  // From the last day on, every game is among the daily missions.
  const m = dailySlots('9999-12-31', ONLINE_ADDED_AT)
    .flat()
    .find((m) => m.id === slotId);
  return m && { ...m, id, category: 'daily' };
}

interface Played {
  records: readonly GameRecord[];
  solo: readonly SoloRecord[];
}

function measure(
  goal: Goal,
  { records, solo }: Played,
  done: { challenges: number; masteries: number; dailies: number },
) {
  const of = (gameId?: string) => (gameId ? records.filter((r) => r.gameId === gameId) : records);
  const soloOf = (gameId: SoloResultGameId, at: { level?: string; minLevel?: string } = {}) =>
    solo.filter(
      (r) =>
        r.gameId === gameId &&
        (at.level === undefined || r.level === at.level) &&
        (at.minLevel === undefined || meetsMinLevel(gameId, r.level, at.minLevel)),
    );
  switch (goal.kind) {
    case 'games':
      return of(goal.gameId).length;
    case 'wins':
      return of(goal.gameId).filter((r) => r.outcome === 'win').length;
    case 'playtime':
      return Math.floor(records.reduce((s, r) => s + r.seconds, 0) / 60);
    case 'variety':
      return new Set(records.map((r) => r.gameId)).size;
    case 'fastWin':
      // Old results have no duration (0): they don't count.
      return of(goal.gameId).filter(
        (r) =>
          r.outcome === 'win' && r.seconds > 0 && r.seconds <= goal.seconds && countsForChallenge(r.gameId, r.options),
      ).length;
    case 'challenges':
      return done.challenges;
    case 'masteries':
      return done.masteries;
    case 'dailies':
      return done.dailies;
    case 'soloGames':
      return soloOf(goal.gameId, goal).filter((r) => !goal.won || r.won).length;
    case 'soloPlaytime':
      return Math.floor(soloOf(goal.gameId).reduce((s, r) => s + r.seconds, 0) / 60);
    case 'soloScore':
      return soloOf(goal.gameId).reduce((s, r) => s + r.score, 0);
    case 'soloBest':
      return soloOf(goal.gameId, goal).reduce((best, r) => Math.max(best, r.score), 0);
    case 'soloCleared':
      return soloOf(goal.gameId, goal).reduce((best, r) => Math.max(best, r.cleared ?? 0), 0);
    case 'soloFast':
      return soloOf(goal.gameId, goal).some((r) => r.won && r.seconds > 0 && r.seconds <= goal.seconds) ? 1 : 0;
    case 'soloFewest':
      return soloOf(goal.gameId, goal).some((r) => r.won && r.score <= goal.count) ? 1 : 0;
  }
}

function target(goal: Goal) {
  switch (goal.kind) {
    case 'playtime':
    case 'soloPlaytime':
      return goal.minutes;
    case 'fastWin':
      return goal.count ?? 1;
    case 'soloFast':
    case 'soloFewest':
      return 1;
    default:
      return goal.count;
  }
}

function status(m: MissionDef, played: Played, done: Parameters<typeof measure>[2]): MissionStatus {
  const t = target(m.goal);
  const current = Math.min(measure(m.goal, played, done), t);
  return { ...m, current, target: t, done: current >= t };
}

/**
 * Progress of today's daily missions and of all the long-term ones.
 * `pastDailies` is how many daily missions the player completed before
 * `today` (the server keeps them: old days aren't evaluated again).
 * `solo` are the single-player games, which count only for their missions.
 * `liveAt` is when each online game went live (default: `ADDED_AT`).
 */
export function evaluateMissions(
  records: readonly GameRecord[],
  pastDailies: number,
  today: string,
  solo: readonly SoloRecord[] = [],
  liveAt: Partial<Record<GameId, string>> = ONLINE_ADDED_AT,
): MissionStatus[] {
  const played = { records, solo };
  const ofToday = { records: records.filter((r) => r.playedAt.startsWith(today)), solo: [] };
  const daily = dailyMissions(today, liveAt).map((m) =>
    status(m, ofToday, { challenges: 0, masteries: 0, dailies: 0 }),
  );

  // Missions counting other missions come last, once those are known.
  const isMeta = (m: MissionDef) =>
    m.goal.kind === 'challenges' || m.goal.kind === 'masteries' || m.goal.kind === 'dailies';
  const base = MISSIONS.filter((m) => !isMeta(m)).map((m) =>
    status(m, played, { challenges: 0, masteries: 0, dailies: 0 }),
  );
  const mainChallenges = new Set(WINNABLE_IDS.map((g) => `fast-${g}`));
  const done = {
    challenges: base.filter((m) => m.done && mainChallenges.has(m.id)).length,
    masteries: base.filter((m) => m.done && m.id.startsWith('master-')).length,
    dailies: pastDailies + daily.filter((m) => m.done).length,
  };
  const meta = new Map(MISSIONS.filter(isMeta).map((m) => [m.id, status(m, played, done)]));
  const byId = new Map(base.map((m) => [m.id, m]));
  return [...daily, ...MISSIONS.map((m) => byId.get(m.id) ?? meta.get(m.id)!)];
}
