import { solFoundationCount, SOL_CARDS, SOL_COLUMNS, type SolBoard, type SolDraw } from '@veroplay/shared';

export const SAVED_KEY = 'veroplay:solitaire-game';
const STATS_KEY = 'veroplay:solitaire-stats';

/** A game in progress, kept on the device so it can be resumed (without its undo steps). */
export interface Saved {
  board: SolBoard;
  seconds: number;
}

/** Games alone on this device, by cards drawn at a time. */
export type Stats = Partial<Record<SolDraw, { played: number; won: number; best?: number }>>;

const isDraw = (d: unknown): d is SolDraw => d === 1 || d === 3;
const isCard = (c: unknown) => Number.isInteger(c) && (c as number) >= 0 && (c as number) < SOL_CARDS;
const isCount = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;

/** Is it a board that can be played: every card once, foundations included? */
function isBoard(b: Partial<SolBoard> | undefined): b is SolBoard {
  if (!b || !isDraw(b.draw) || !Array.isArray(b.stock) || !Array.isArray(b.waste) || !Array.isArray(b.tableau))
    return false;
  if (!Array.isArray(b.foundations) || b.foundations.length !== 4 || !b.foundations.every((n) => isCount(n) && n <= 13))
    return false;
  if (b.tableau.length !== SOL_COLUMNS || !b.tableau.every((c) => Array.isArray(c?.down) && Array.isArray(c?.up)))
    return false;
  if (![b.score, b.moves, b.idleDraws].every(isCount)) return false;
  const loose = [...b.stock, ...b.waste, ...b.tableau.flatMap((c) => [...c.down, ...c.up])];
  if (!loose.every(isCard)) return false;
  const found = b.foundations.flatMap((n, suit) => Array.from({ length: n }, (_, i) => suit * 13 + i));
  return new Set([...loose, ...found]).size === SOL_CARDS && loose.length + found.length === SOL_CARDS;
}

/** The saved game, if it's still a game that can be played (it may be old or edited by hand). */
export function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as Partial<Saved> | null;
    if (!isBoard(raw?.board) || solFoundationCount(raw.board) === SOL_CARDS) return null;
    return { board: raw.board, seconds: Math.max(0, Math.floor(Number(raw.seconds) || 0)) };
  } catch {
    return null;
  }
}

export function readStats(): Stats {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) ?? '{}') as Stats;
    const out: Stats = {};
    for (const d of [1, 3] as const) {
      const s = raw[d];
      if (s && isCount(s.played) && isCount(s.won))
        out[d] = { played: s.played, won: s.won, best: isCount(s.best) && s.best! > 0 ? s.best : undefined };
    }
    return out;
  } catch {
    return {};
  }
}

/** Writes to the device; a full or blocked storage only loses the save, not the game. */
export function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the game goes on without being saved.
  }
}

/** Counts a finished game in the stats on this device; true if it's a new record. */
export function addStats(draw: SolDraw, won: boolean, seconds: number) {
  const all = readStats();
  const mine = all[draw] ?? { played: 0, won: 0 };
  const record = won && (mine.best === undefined || seconds < mine.best);
  store(
    STATS_KEY,
    JSON.stringify({
      ...all,
      [draw]: { played: mine.played + 1, won: mine.won + Number(won), best: record ? seconds : mine.best },
    }),
  );
  return record;
}
