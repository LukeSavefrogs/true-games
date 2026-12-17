import { g2048Check, g2048MaxTile, type G2048State } from '@veroplay/shared';

export const SAVED_KEY = 'veroplay:2048-game';
export const BEST_KEY = 'veroplay:2048-best';

/** A game in progress, kept on the device so it can be resumed. */
export interface Saved {
  state: G2048State;
  /** The state before the last move, while it can still be undone. */
  prev: G2048State | null;
  seconds: number;
  /** The 2048 tile was made and the player chose to go on. */
  keepGoing: boolean;
}

/** The saved game, if it's still a game that can be played (it may be old or edited by hand). */
export function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as Partial<Saved> | null;
    const state = g2048Check(raw?.state);
    if (!raw || !state || state.over) return null;
    const prev = raw.prev == null ? null : g2048Check(raw.prev);
    return {
      state,
      prev,
      seconds: Math.max(0, Math.floor(Number(raw.seconds) || 0)),
      keepGoing: raw.keepGoing === true,
    };
  } catch {
    return null;
  }
}

/** The best score on this device. */
export function readBest() {
  const n = Number(localStorage.getItem(BEST_KEY));
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** What a game reports for the missions: the biggest tile, won with 2048. */
export const g2048Result = (state: G2048State, seconds: number) => ({
  gameId: '2048' as const,
  level: null,
  won: state.won,
  score: g2048MaxTile(state.cells),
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
