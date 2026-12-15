import { fifteenCheck, type FifteenState } from '@veroplay/shared';

export const SAVED_KEY = 'veroplay:fifteen-game';
export const BEST_KEY = 'veroplay:fifteen-best';

/** A game in progress, kept on the device so it can be resumed. */
export interface Saved {
  state: FifteenState;
  seconds: number;
}

/** The records on this device: the fastest solve and the fewest moves (maybe of different games). */
export interface Best {
  seconds: number;
  moves: number;
}

/** The saved game, if it's still a game that can be played (it may be old or edited by hand). */
export function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as Partial<Saved> | null;
    const state = fifteenCheck(raw?.state);
    if (!raw || !state || state.solved) return null;
    return { state, seconds: Math.max(0, Math.floor(Number(raw.seconds) || 0)) };
  } catch {
    return null;
  }
}

/** The records on this device, if a puzzle was ever solved here. */
export function readBest(): Best | null {
  try {
    const raw = JSON.parse(localStorage.getItem(BEST_KEY) ?? 'null') as Partial<Best> | null;
    const ok = (n: unknown) => Number.isInteger(n) && (n as number) > 0;
    return raw && ok(raw.seconds) && ok(raw.moves) ? { seconds: raw.seconds!, moves: raw.moves! } : null;
  } catch {
    return null;
  }
}

/** What a game reports for the missions: the moves played, won once solved. */
export const fifteenResult = (state: FifteenState, seconds: number) => ({
  gameId: 'fifteen' as const,
  level: null,
  won: state.solved,
  score: state.moves,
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
