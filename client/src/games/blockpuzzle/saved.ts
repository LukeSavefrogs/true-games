import {
  BLOCK_PUZZLE_DEFAULT_SIZE,
  BLOCK_PUZZLE_SIZES,
  SOLO_MAX_SCORE,
  blockPuzzleCheck,
  type BlockPuzzleSize,
  type BlockPuzzleState,
} from '@veroplay/shared';

export const SAVED_KEY = 'veroplay:blockpuzzle-game';
const BEST_KEY = 'veroplay:blockpuzzle-best';
const SIZE_KEY = 'veroplay:blockpuzzle-size';

/** A game in progress, kept on the device so it can be resumed. */
export interface Saved {
  state: BlockPuzzleState;
  seconds: number;
}

/** The saved game, if it's still a game that can be played (it may be old or edited by hand). */
export function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as Partial<Saved> | null;
    const state = blockPuzzleCheck(raw?.state);
    if (!raw || !state || state.over) return null;
    return { state, seconds: Math.max(0, Math.floor(Number(raw.seconds) || 0)) };
  } catch {
    return null;
  }
}

export type Best = Record<BlockPuzzleSize, number>;

/** The best score on this device, for each board. */
export function readBest(): Best {
  const best = { 8: 0, 9: 0, 10: 0 } as Best;
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as Partial<Record<string, number>>;
    for (const s of BLOCK_PUZZLE_SIZES) if (Number.isInteger(saved[s])) best[s] = saved[s] as number;
  } catch {
    // A broken record starts again from zero.
  }
  return best;
}

/** Saves a finished game's score; whether it beat the record of its board. */
export function saveBest(size: BlockPuzzleSize, score: number) {
  const best = readBest();
  if (score <= best[size]) return false;
  store(BEST_KEY, JSON.stringify({ ...best, [size]: score }));
  return true;
}

/** The board chosen last time. */
export function readSize(): BlockPuzzleSize {
  const n = Number(localStorage.getItem(SIZE_KEY));
  return BLOCK_PUZZLE_SIZES.includes(n as BlockPuzzleSize) ? (n as BlockPuzzleSize) : BLOCK_PUZZLE_DEFAULT_SIZE;
}

export const saveSize = (size: BlockPuzzleSize) => store(SIZE_KEY, String(size));

/** What a game reports for the missions: its points, on its board. */
export const blockPuzzleResult = (state: BlockPuzzleState, seconds: number) => ({
  gameId: 'blockpuzzle' as const,
  level: String(state.size),
  won: false,
  score: Math.min(state.score, SOLO_MAX_SCORE),
  seconds,
});

/** Writes to the device; a full or blocked storage only loses the save, not the game. */
export function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the game goes on without being saved.
  }
}
