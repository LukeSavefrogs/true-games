/*
 * Sudoku: played alone on the device (the `sudoku*` rules below, run in the
 * client), or as a 1 vs 1 online duel on one shared grid (`sudoku`, at the
 * end), where both players fill cells at the same time and the most cells
 * found wins. The generator takes a random source so that the same seed
 * gives the same puzzle.
 *
 * A grid is 81 numbers, row by row: 1-9, or 0 for an empty cell.
 */

import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import type { Rng } from './snake';

export type SudokuLevel = 'easy' | 'medium' | 'hard' | 'master';
export const SUDOKU_LEVELS: readonly SudokuLevel[] = ['easy', 'medium', 'hard', 'master'];

export const isSudokuLevel = (v: unknown): v is SudokuLevel => SUDOKU_LEVELS.includes(v as SudokuLevel);

/** Mistakes allowed: the game is lost when they reach this number. */
export const SUDOKU_MAX_MISTAKES: Record<SudokuLevel, number> = { easy: 5, medium: 5, hard: 3, master: 3 };

export interface SudokuPuzzle {
  level: SudokuLevel;
  /** The numbers shown at the start (0 = to find). */
  givens: number[];
  solution: number[];
}

export interface SudokuState extends SudokuPuzzle {
  /** What is in each cell: givens, the player's numbers (also wrong ones), 0. */
  values: number[];
  /** Pencil marks of each cell, as bits (bit d = number d). */
  notes: number[];
  mistakes: number;
  /** Hints that can be used now: one for each 3×3 box completed. */
  hints: number;
  /** Boxes already completed (they gave their hint, or were full at the start). */
  boxesDone: boolean[];
  /** null while playing. */
  over: 'won' | 'lost' | null;
}

// --- Geometry ----------------------------------------------------------------

export const sudokuRow = (cell: number) => Math.floor(cell / 9);
export const sudokuCol = (cell: number) => cell % 9;
export const sudokuBox = (cell: number) => Math.floor(cell / 27) * 3 + Math.floor((cell % 9) / 3);

/** The 27 units (9 rows, 9 columns, 9 boxes), as lists of cells. */
const UNITS: number[][] = [];
for (let i = 0; i < 9; i++) {
  UNITS.push(Array.from({ length: 9 }, (_, j) => i * 9 + j));
  UNITS.push(Array.from({ length: 9 }, (_, j) => j * 9 + i));
  UNITS.push(
    Array.from({ length: 9 }, (_, j) => Math.floor(i / 3) * 27 + (i % 3) * 3 + Math.floor(j / 3) * 9 + (j % 3)),
  );
}
/** Cells of each box. */
export const SUDOKU_BOXES: number[][] = UNITS.filter((_, i) => i % 3 === 2);

/** For each cell, the 20 other cells of its row, column and box. */
export const SUDOKU_PEERS: number[][] = Array.from({ length: 81 }, (_, c) => {
  const set = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (i !== c && (sudokuRow(i) === sudokuRow(c) || sudokuCol(i) === sudokuCol(c) || sudokuBox(i) === sudokuBox(c)))
      set.add(i);
  }
  return [...set];
});

const ALL = 0b1111111110;
const bit = (d: number) => 1 << d;
const popcount = (m: number) => {
  let n = 0;
  for (; m; m &= m - 1) n++;
  return n;
};
const digitsOf = (m: number) => {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d);
  return out;
};

function shuffle<T>(list: T[], rng: Rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// --- Solver ------------------------------------------------------------------

/** Numbers still possible in each cell (0 for filled cells), or null if a number repeats. */
function candidates(grid: readonly number[]): number[] | null {
  const cand = new Array<number>(81);
  for (let c = 0; c < 81; c++) {
    if (grid[c]) {
      cand[c] = 0;
      continue;
    }
    let m = ALL;
    for (const p of SUDOKU_PEERS[c]) if (grid[p]) m &= ~bit(grid[p]);
    cand[c] = m;
  }
  for (let c = 0; c < 81; c++) {
    if (grid[c] && SUDOKU_PEERS[c].some((p) => grid[p] === grid[c])) return null;
  }
  return cand;
}

/**
 * Counts the solutions of a grid, stopping at `limit` (2 is enough to know if
 * it's unique). With `rng` it tries the numbers in random order and, in `out`,
 * keeps the first solution found.
 */
export function sudokuCountSolutions(grid: readonly number[], limit = 2, rng?: Rng, out?: number[]): number {
  const g = [...grid];
  if (!candidates(g)) return 0;
  let found = 0;
  const search = (): boolean => {
    // The empty cell with fewest options first.
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let c = 0; c < 81; c++) {
      if (g[c]) continue;
      let m = ALL;
      for (const p of SUDOKU_PEERS[c]) if (g[p]) m &= ~bit(g[p]);
      const n = popcount(m);
      if (n === 0) return false;
      if (n < bestCount) {
        best = c;
        bestMask = m;
        bestCount = n;
        if (n === 1) break;
      }
    }
    if (best < 0) {
      if (found === 0 && out) out.splice(0, 81, ...g);
      found++;
      return found >= limit;
    }
    const ds = digitsOf(bestMask);
    if (rng) shuffle(ds, rng);
    for (const d of ds) {
      g[best] = d;
      if (search()) return true;
    }
    g[best] = 0;
    return false;
  };
  search();
  return found;
}

/**
 * How hard a grid is for a person, by the techniques it needs:
 * 1 = singles (a cell with one option, or a number with one place in a unit),
 * 2 = also locked candidates and naked or hidden pairs and triples,
 * 3 = harder techniques (or guesses). 0 if it has no solution.
 */
export function sudokuGrade(grid: readonly number[]): 0 | 1 | 2 | 3 {
  const g = [...grid];
  const cand = candidates(g);
  if (!cand) return 0;
  let level: 1 | 2 = 1;

  const place = (c: number, d: number) => {
    g[c] = d;
    cand[c] = 0;
    for (const p of SUDOKU_PEERS[c]) cand[p] &= ~bit(d);
  };

  /** Naked and hidden singles; false if a cell or a number has no place left. */
  const singles = (): boolean | 'stuck' => {
    for (let c = 0; c < 81; c++) {
      if (g[c]) continue;
      if (cand[c] === 0) return 'stuck';
      if (popcount(cand[c]) === 1) {
        place(c, digitsOf(cand[c])[0]);
        return true;
      }
    }
    for (const unit of UNITS) {
      for (let d = 1; d <= 9; d++) {
        if (unit.some((c) => g[c] === d)) continue;
        const spots = unit.filter((c) => cand[c] & bit(d));
        if (spots.length === 0) return 'stuck';
        if (spots.length === 1) {
          place(spots[0], d);
          return true;
        }
      }
    }
    return false;
  };

  /** Removes candidates with locked candidates and subsets; true if any went. */
  const eliminate = (): boolean => {
    let changed = false;
    // Locked candidates: in a box a number only on one row or column (pointing),
    // or in a row or column only inside one box (claiming).
    for (const unit of UNITS) {
      for (let d = 1; d <= 9; d++) {
        const spots = unit.filter((c) => cand[c] & bit(d));
        if (spots.length < 2) continue;
        for (const key of [sudokuRow, sudokuCol, sudokuBox]) {
          const k = key(spots[0]);
          if (!spots.every((c) => key(c) === k)) continue;
          for (let c = 0; c < 81; c++) {
            if (key(c) === k && !unit.includes(c) && cand[c] & bit(d)) {
              cand[c] &= ~bit(d);
              changed = true;
            }
          }
        }
      }
    }
    // Naked subsets: n cells of a unit with n numbers in all.
    for (const unit of UNITS) {
      const open = unit.filter((c) => !g[c]);
      for (const size of [2, 3]) {
        for (const group of combinations(open, size)) {
          const m = group.reduce((acc, c) => acc | cand[c], 0);
          if (popcount(m) !== size) continue;
          for (const c of open) {
            if (!group.includes(c) && cand[c] & m) {
              cand[c] &= ~m;
              changed = true;
            }
          }
        }
      }
      // Hidden subsets: n numbers of a unit that fit only in the same n cells.
      const missing = digitsOf(ALL).filter((d) => !unit.some((c) => g[c] === d));
      for (const size of [2, 3]) {
        for (const ds of combinations(missing, size)) {
          const cells = open.filter((c) => ds.some((d) => cand[c] & bit(d)));
          if (cells.length !== size) continue;
          const keep = ds.reduce((acc, d) => acc | bit(d), 0);
          for (const c of cells) {
            if (cand[c] & ~keep) {
              cand[c] &= keep;
              changed = true;
            }
          }
        }
      }
    }
    return changed;
  };

  for (;;) {
    const s = singles();
    if (s === 'stuck') return 0;
    if (s) continue;
    if (g.every((v) => v)) return level;
    if (!eliminate()) return 3;
    level = 2;
  }
}

function combinations<T>(list: T[], size: number): T[][] {
  if (size === 0) return [[]];
  const out: T[][] = [];
  list.forEach((x, i) => {
    for (const rest of combinations(list.slice(i + 1), size - 1)) out.push([x, ...rest]);
  });
  return out;
}

// --- Generator ---------------------------------------------------------------

/** Clues kept at least, and the grade the puzzle must have, for each level. */
const LEVEL_SPEC: Record<SudokuLevel, { minClues: number; grade: 1 | 2 | 3 }> = {
  easy: { minClues: 40, grade: 1 },
  medium: { minClues: 32, grade: 1 },
  hard: { minClues: 24, grade: 2 },
  master: { minClues: 17, grade: 3 },
};

/** Tries before settling for the closest puzzle found. */
const MAX_TRIES = 60;

/** A full, valid grid, at random. */
export function sudokuFullGrid(rng: Rng = Math.random): number[] {
  const out = new Array<number>(81).fill(0);
  sudokuCountSolutions(new Array(81).fill(0), 1, rng, out);
  return out;
}

/** Empties cells (in symmetric pairs) while the solution stays unique, down to `minClues`. */
function carve(solution: number[], minClues: number, rng: Rng): number[] {
  const grid = [...solution];
  let clues = 81;
  const order = shuffle(
    Array.from({ length: 41 }, (_, i) => i),
    rng,
  );
  for (const c of order) {
    const pair = c === 40 ? [c] : [c, 80 - c];
    if (clues - pair.length < minClues) continue;
    for (const p of pair) grid[p] = 0;
    if (sudokuCountSolutions(grid) === 1) clues -= pair.length;
    else for (const p of pair) grid[p] = solution[p];
  }
  return grid;
}

/**
 * A new puzzle of the level, with a unique solution: easy and medium are
 * solved with singles alone (medium with fewer clues), hard needs locked
 * candidates or pairs, master needs harder techniques.
 */
export function sudokuGenerate(level: SudokuLevel, rng: Rng = Math.random): SudokuPuzzle {
  const spec = LEVEL_SPEC[level];
  let best: SudokuPuzzle | null = null;
  let bestGap = Infinity;
  for (let i = 0; i < MAX_TRIES; i++) {
    const solution = sudokuFullGrid(rng);
    const givens = carve(solution, spec.minClues, rng);
    const gap = Math.abs(sudokuGrade(givens) - spec.grade);
    if (gap < bestGap) {
      best = { level, givens, solution };
      bestGap = gap;
    }
    if (gap === 0) break;
  }
  return best!;
}

// --- Moves -------------------------------------------------------------------

const boxComplete = (s: Pick<SudokuState, 'values' | 'solution'>, box: number) =>
  SUDOKU_BOXES[box].every((c) => s.values[c] === s.solution[c]);

export function sudokuStart(puzzle: SudokuPuzzle): SudokuState {
  const s: SudokuState = {
    ...puzzle,
    values: [...puzzle.givens],
    notes: new Array(81).fill(0),
    mistakes: 0,
    hints: 0,
    boxesDone: [],
    over: null,
  };
  s.boxesDone = SUDOKU_BOXES.map((_, b) => boxComplete(s, b));
  return s;
}

/** The cell holds its right number (a given or found), so it can't change. */
export const sudokuLocked = (s: SudokuState, cell: number) =>
  s.values[cell] !== 0 && s.values[cell] === s.solution[cell];

/** A number of the player that isn't the right one. */
export const sudokuWrong = (s: SudokuState, cell: number) =>
  s.values[cell] !== 0 && s.values[cell] !== s.solution[cell];

/** Puts the right number in a cell: clears its notes and those of its peers, credits the box. */
function settle(s: SudokuState, cell: number): SudokuState {
  const d = s.solution[cell];
  const values = [...s.values];
  values[cell] = d;
  const notes = [...s.notes];
  notes[cell] = 0;
  for (const p of SUDOKU_PEERS[cell]) notes[p] &= ~bit(d);
  const next = { ...s, values, notes };
  const box = sudokuBox(cell);
  if (!s.boxesDone[box] && boxComplete(next, box)) {
    next.boxesDone = s.boxesDone.map((done, b) => done || b === box);
    next.hints = s.hints + 1;
  }
  if (values.every((v, i) => v === s.solution[i])) next.over = 'won';
  return next;
}

/**
 * Writes a number in a cell. A wrong one stays (shown as a mistake) and
 * counts as an error: with too many the game is lost.
 */
export function sudokuPlace(s: SudokuState, cell: number, digit: number): SudokuState {
  if (s.over || sudokuLocked(s, cell) || s.values[cell] === digit || digit < 1 || digit > 9) return s;
  if (digit === s.solution[cell]) return settle(s, cell);
  const values = [...s.values];
  values[cell] = digit;
  const mistakes = s.mistakes + 1;
  return { ...s, values, mistakes, over: mistakes >= SUDOKU_MAX_MISTAKES[s.level] ? 'lost' : null };
}

/** Adds or removes a pencil mark in an empty cell. */
export function sudokuToggleNote(s: SudokuState, cell: number, digit: number): SudokuState {
  if (s.over || s.values[cell] !== 0 || digit < 1 || digit > 9) return s;
  const notes = [...s.notes];
  notes[cell] ^= bit(digit);
  return { ...s, notes };
}

/** Clears a cell: a wrong number, or else its pencil marks. */
export function sudokuErase(s: SudokuState, cell: number): SudokuState {
  if (s.over || sudokuLocked(s, cell)) return s;
  if (s.values[cell]) {
    const values = [...s.values];
    values[cell] = 0;
    return { ...s, values };
  }
  if (!s.notes[cell]) return s;
  const notes = [...s.notes];
  notes[cell] = 0;
  return { ...s, notes };
}

/** Uses a hint: the cell gets its right number. Needs a charge and a cell to find. */
export function sudokuHint(s: SudokuState, cell: number): SudokuState {
  if (s.over || s.hints < 1 || sudokuLocked(s, cell)) return s;
  return settle({ ...s, hints: s.hints - 1 }, cell);
}

/** The pencil marks of a cell, as numbers. */
export const sudokuNotes = (s: SudokuState, cell: number) => digitsOf(s.notes[cell]);

/** How many times a number is placed right on the grid (9 = all done). */
export const sudokuPlaced = (s: SudokuState, digit: number) =>
  s.values.reduce((n, v, i) => n + (v === digit && v === s.solution[i] ? 1 : 0), 0);

// --- Duel (1 vs 1 online) ----------------------------------------------------

/** Mistakes allowed to each player of a duel: at this number they lose. */
export const SUDOKU_DUEL_MAX_MISTAKES = 5;

export const SUDOKU_OPTIONS: readonly GameOption[] = [
  {
    id: 'level',
    label: msg('Difficoltà'),
    default: 'easy',
    choices: [
      { value: 'easy', label: msg('Facile') },
      { value: 'medium', label: msg('Medio') },
      { value: 'hard', label: msg('Difficile') },
      { value: 'master', label: msg('Master') },
    ],
  },
];

export type SudokuDuelMove =
  | { type: 'place'; cell: number; digit: number }
  | { type: 'note'; cell: number; digit: number }
  | { type: 'erase'; cell: number };

export interface SudokuDuelPlayer {
  mistakes: number;
  /** Cells this player found (the right number written first). */
  found: number;
  /** This player's wrong numbers (0 = none), seen only by them. */
  wrong: number[];
  /** This player's pencil marks, as bits (bit d = number d). */
  notes: number[];
}

export interface SudokuDuelState extends SudokuPuzzle {
  players: PlayerId[];
  /** The right numbers on the shared grid: givens and cells found. */
  values: number[];
  /** Who found each cell (index in `players`), -1 for givens and empty cells. */
  owners: number[];
  boards: [SudokuDuelPlayer, SudokuDuelPlayer];
  startedAt: number;
  /** Indices of the winners when it's over (empty = draw). */
  winners: number[] | null;
  /** `solved`: the grid is complete; `mistakes`: a player made too many. */
  reason: 'solved' | 'mistakes' | null;
}

const duelFail = (error: string): MoveCheck<SudokuDuelMove> => ({ ok: false, error });

/** A new duel: one puzzle of the level for both. `rng` makes it (tests pass a seeded one). */
export function sudokuDuelSetup(
  players: PlayerId[],
  options?: GameOptions,
  now = Date.now(),
  rng: Rng = Math.random,
): SudokuDuelState {
  const level = isSudokuLevel(options?.level) ? options.level : 'easy';
  const puzzle = sudokuGenerate(level, rng);
  const player = (): SudokuDuelPlayer => ({
    mistakes: 0,
    found: 0,
    wrong: new Array(81).fill(0),
    notes: new Array(81).fill(0),
  });
  return {
    ...puzzle,
    players: players.slice(0, 2),
    values: [...puzzle.givens],
    owners: new Array(81).fill(-1),
    boards: [player(), player()],
    startedAt: now,
    winners: null,
    reason: null,
  };
}

const isCell = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 81;
const isDigit = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 9;

/** Validates a move from outside (untrusted). */
export function sudokuDuelCheck(s: SudokuDuelState, raw: unknown, player: PlayerId): MoveCheck<SudokuDuelMove> {
  if (s.winners !== null) return duelFail(msg('La partita è finita'));
  const me = s.players.indexOf(player);
  if (me < 0) return duelFail(msg('Non sei in questa partita'));
  const m = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  if (!isCell(m.cell)) return duelFail(msg('Mossa non valida'));
  const cell = m.cell;
  if (s.values[cell]) return duelFail(msg('Questa casella è già risolta'));
  const mine = s.boards[me];
  switch (m.type) {
    case 'place':
      if (!isDigit(m.digit)) return duelFail(msg('Mossa non valida'));
      // Writing the same wrong number again isn't a new mistake.
      if (mine.wrong[cell] === m.digit) return duelFail(msg('Hai già scritto questo numero'));
      return { ok: true, move: { type: 'place', cell, digit: m.digit } };
    case 'note':
      if (!isDigit(m.digit)) return duelFail(msg('Mossa non valida'));
      return { ok: true, move: { type: 'note', cell, digit: m.digit } };
    case 'erase':
      if (!mine.wrong[cell] && !mine.notes[cell]) return duelFail(msg('Non c’è niente da cancellare'));
      return { ok: true, move: { type: 'erase', cell } };
    default:
      return duelFail(msg('Mossa non valida'));
  }
}

/** Compares the cells found at the end: more wins, the same is a draw. */
function duelRanking(s: SudokuDuelState): number[] {
  const [a, b] = s.boards.map((p) => p.found);
  return a === b ? [] : [a > b ? 0 : 1];
}

/** Applies a checked move of `player`. */
export function sudokuDuelApply(s: SudokuDuelState, move: SudokuDuelMove, player: PlayerId): SudokuDuelState {
  const me = s.players.indexOf(player);
  const { cell } = move;
  const boards = s.boards.map((p) => ({ ...p })) as SudokuDuelState['boards'];
  const mine = boards[me];
  if (move.type === 'note') {
    // The pencil never writes a number: over a wrong one, it clears it first.
    mine.wrong = [...mine.wrong];
    mine.wrong[cell] = 0;
    mine.notes = [...mine.notes];
    mine.notes[cell] ^= bit(move.digit);
    return { ...s, boards };
  }
  if (move.type === 'erase') {
    if (mine.wrong[cell]) {
      mine.wrong = [...mine.wrong];
      mine.wrong[cell] = 0;
    } else {
      mine.notes = [...mine.notes];
      mine.notes[cell] = 0;
    }
    return { ...s, boards };
  }
  if (move.digit !== s.solution[cell]) {
    mine.wrong = [...mine.wrong];
    mine.wrong[cell] = move.digit;
    mine.mistakes++;
    if (mine.mistakes >= SUDOKU_DUEL_MAX_MISTAKES) return { ...s, boards, winners: [1 - me], reason: 'mistakes' };
    return { ...s, boards };
  }
  // Found: the cell is the player's, and nobody's notes or mistakes stay there.
  const values = [...s.values];
  values[cell] = move.digit;
  const owners = [...s.owners];
  owners[cell] = me;
  mine.found++;
  for (const p of boards) {
    p.wrong = [...p.wrong];
    p.wrong[cell] = 0;
    p.notes = [...p.notes];
    p.notes[cell] = 0;
    for (const peer of SUDOKU_PEERS[cell]) p.notes[peer] &= ~bit(move.digit);
  }
  const next: SudokuDuelState = { ...s, values, owners, boards };
  if (values.every((v) => v)) return { ...next, winners: duelRanking(next), reason: 'solved' };
  return next;
}

/** What a player sees: never the solution, and only their own mistakes and notes. */
export interface SudokuDuelView {
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  level: SudokuLevel;
  givens: number[];
  /** The shared grid with the viewer's wrong numbers on top. */
  values: number[];
  /** Cells holding one of the viewer's wrong numbers. */
  wrong: boolean[];
  notes: number[];
  owners: number[];
  /** Mistakes and cells found of every player, by index. */
  progress: { mistakes: number; found: number }[];
  startedAt: number;
  winners: number[] | null;
  reason: SudokuDuelState['reason'];
}

export function sudokuDuelView(s: SudokuDuelState, viewer: PlayerId | null): SudokuDuelView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const own = me >= 0 ? s.boards[me] : null;
  return {
    players: s.players,
    me,
    level: s.level,
    givens: s.givens,
    values: s.values.map((v, c) => v || own?.wrong[c] || 0),
    wrong: s.values.map((v, c) => !v && !!own?.wrong[c]),
    notes: own ? own.notes : new Array(81).fill(0),
    owners: s.owners,
    progress: s.boards.map((p) => ({ mistakes: p.mistakes, found: p.found })),
    startedAt: s.startedAt,
    winners: s.winners,
    reason: s.reason,
  };
}

/**
 * Sudoku 1 vs 1: one grid shared by two players, who fill it at the same
 * time (no turns). A cell goes to whoever writes its right number first;
 * when the grid is complete, whoever found more cells wins. Mistakes are
 * each player's own: at SUDOKU_DUEL_MAX_MISTAKES a player loses.
 */
export const sudoku: TurnBasedGame<SudokuDuelState, SudokuDuelMove> = {
  id: 'sudoku',
  minPlayers: 2,
  maxPlayers: 2,
  options: SUDOKU_OPTIONS,

  setup: (players, options) => sudokuDuelSetup(players, options),

  // Both play at the same time, on the same grid.
  currentPlayer: () => null,

  checkMove: sudokuDuelCheck,

  applyMove: sudokuDuelApply,

  result: (s): GameResult | null => (s.winners === null ? null : { winners: s.winners.map((i) => s.players[i]) }),

  participants: (s) => s.players,

  playerView: (s, viewer) => sudokuDuelView(s, viewer),
};
