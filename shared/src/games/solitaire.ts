import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { type Rng, shuffle } from '../random';

/*
 * Solitaire: Klondike solitaire raced by two players on the same
 * shuffled deck. Each player has a board of their own; the pure board
 * functions (`sol*`) don't know about the race, so a single-player mode can
 * reuse them as they are.
 */

/**
 * A French card, 0–51: suit = ⌊card / 13⌋ (hearts, diamonds, spades,
 * clubs: the first two are red), rank = card % 13 + 1 (1 = ace, 13 = king).
 * -1 is a card the viewer can't see (face down, or in the stock).
 */
export type SolCard = number;
export const SOL_HIDDEN = -1;

export const solSuit = (c: SolCard) => Math.floor(c / 13);
export const solRank = (c: SolCard) => (c % 13) + 1;
export const solIsRed = (c: SolCard) => solSuit(c) < 2;

export type SolDraw = 1 | 3;
/** The draws as option values (and as levels of the single-player results). */
export const SOL_DRAWS = ['1', '3'] as const;

export interface SolColumn {
  /** Face-down cards, the last one is the next to turn. */
  down: SolCard[];
  /** Face-up cards, from the bottom of the pile to the one on top. */
  up: SolCard[];
}

export interface SolBoard {
  draw: SolDraw;
  /** Face-down deck to draw from: the last card is the next one. */
  stock: SolCard[];
  /** Drawn cards: the last one is on top, the only one that can be played. */
  waste: SolCard[];
  /** How many cards each suit has on its foundation (0–13), by suit. */
  foundations: [number, number, number, number];
  tableau: SolColumn[];
  score: number;
  /** Moves made (draws and undos included). */
  moves: number;
  /** Draws and recycles since the last move of a card (to notice a stall). */
  idleDraws: number;
  /** Cards put on the foundations by auto-complete, once used (to show them going there). */
  autoPlayed?: number;
}

/**
 * Where a card is taken from or put: `w` waste, `t0`–`t6` a tableau column,
 * `f0`–`f3` the foundation of a suit (as a target, `f` is the card's own one).
 */
export type SolPile = string;

export type SolMove =
  | { type: 'draw' }
  | { type: 'move'; from: SolPile; to: SolPile; count: number }
  | { type: 'finish' }
  | { type: 'undo' }
  /** "I have no more moves": the game can end without completing the foundations. */
  | { type: 'stuck' };

/** Points of each kind of move (the classic scoring of Windows solitaire). */
export const SOL_POINTS = {
  wasteToTableau: 5,
  toFoundation: 10,
  reveal: 5,
  foundationToTableau: -15,
  /**
   * Turning the waste over to draw again: harsher drawing one card at a time.
   * Milder than in Windows (-100), which in a short race would wipe out minutes of play.
   */
  recycle: { 1: -20, 3: -10 } as Record<SolDraw, number>,
} as const;

export const SOL_COLUMNS = 7;
export const SOL_CARDS = 52;
/** Undo steps kept for each player. */
export const SOL_UNDO_LIMIT = 50;
/** Minutes of the timed challenges. */
export const SOL_TIMED_MINUTES = [3, 5] as const;
/**
 * Free time: once a player says they have no more moves, the other has this
 * long to complete the foundations (or to get stuck too).
 */
export const SOL_STUCK_GRACE_SECONDS = 120;

// The numbers in the labels are the constants above (checked by the tests).
export const SOLITAIRE_OPTIONS: readonly GameOption[] = [
  {
    id: 'draw',
    label: msg('Drawing from the deck'),
    default: '1',
    choices: [
      { value: '1', label: msg('1 card at a time') },
      { value: '3', label: msg('3 cards at a time') },
    ],
  },
  {
    id: 'time',
    label: msg('How to win'),
    default: '5',
    choices: [
      { value: '3', label: msg('Timed challenge: 3 minutes, the highest score wins') },
      { value: '5', label: msg('Timed challenge: 5 minutes, the highest score wins') },
      { value: 'free', label: msg('Free time: the first to complete the 4 foundations wins') },
    ],
  },
];

// --- Board -----------------------------------------------------------------

/** A shuffled deck (Fisher–Yates). */
export function solShuffle(rng: Rng = Math.random): SolCard[] {
  return shuffle(
    Array.from({ length: SOL_CARDS }, (_, i) => i),
    rng,
  );
}

/** Deals a deck: column i gets i + 1 cards, the last face up; the rest is the stock. */
export function solDeal(deck: readonly SolCard[], draw: SolDraw): SolBoard {
  const cards = [...deck];
  const tableau: SolColumn[] = Array.from({ length: SOL_COLUMNS }, () => ({ down: [], up: [] }));
  // Row by row, as at a real table.
  for (let row = 0; row < SOL_COLUMNS; row++) {
    for (let col = row; col < SOL_COLUMNS; col++) tableau[col].down.push(cards.shift()!);
  }
  for (const c of tableau) c.up.push(c.down.pop()!);
  return {
    draw,
    // The first card dealt from the rest is the first drawn.
    stock: cards.reverse(),
    waste: [],
    foundations: [0, 0, 0, 0],
    tableau,
    score: 0,
    moves: 0,
    idleDraws: 0,
  };
}

const cloneBoard = (b: SolBoard): SolBoard => ({
  ...b,
  stock: [...b.stock],
  waste: [...b.waste],
  foundations: [...b.foundations],
  tableau: b.tableau.map((c) => ({ down: [...c.down], up: [...c.up] })),
});

export const solFoundationCount = (b: Pick<SolBoard, 'foundations'>) => b.foundations.reduce((a, n) => a + n, 0);
export const solComplete = (b: Pick<SolBoard, 'foundations'>) => solFoundationCount(b) === SOL_CARDS;

/** The card on top of a foundation, null if it's empty. */
export const solFoundationTop = (b: Pick<SolBoard, 'foundations'>, suit: number): SolCard | null =>
  b.foundations[suit] > 0 ? suit * 13 + b.foundations[suit] - 1 : null;

/** Can `card` go on top of `target` in the tableau (null = empty column)? */
export function solFitsTableau(card: SolCard, target: SolCard | null): boolean {
  if (target === null) return solRank(card) === 13;
  return solIsRed(card) !== solIsRed(target) && solRank(card) === solRank(target) - 1;
}

/** Can `card` go on its foundation? */
export const solFitsFoundation = (b: Pick<SolBoard, 'foundations'>, card: SolCard) =>
  b.foundations[solSuit(card)] === solRank(card) - 1;

/** The cards a move would take, top-most last, or null if it can't take them. */
function taken(b: SolBoard, from: SolPile, count: number): SolCard[] | null {
  if (!Number.isInteger(count) || count < 1) return null;
  if (from === 'w') return count === 1 && b.waste.length > 0 ? [b.waste[b.waste.length - 1]] : null;
  const col = tableauIndex(from);
  if (col !== null) {
    const up = b.tableau[col].up;
    if (count > up.length) return null;
    return up.slice(up.length - count);
  }
  const suit = foundationIndex(from);
  if (suit !== null) return count === 1 && b.foundations[suit] > 0 ? [solFoundationTop(b, suit)!] : null;
  return null;
}

function tableauIndex(p: unknown): number | null {
  if (typeof p !== 'string' || !/^t[0-6]$/.test(p)) return null;
  return Number(p[1]);
}

function foundationIndex(p: unknown): number | null {
  if (typeof p !== 'string' || !/^f[0-3]$/.test(p)) return null;
  return Number(p[1]);
}

/** Is moving `count` cards from `from` to `to` allowed? */
export function solCanMove(b: SolBoard, from: SolPile, to: SolPile, count: number): boolean {
  if (from === to) return false;
  const cards = taken(b, from, count);
  if (!cards) return false;
  const card = cards[0];
  if (to === 'f' || foundationIndex(to) !== null) {
    if (cards.length !== 1 || foundationIndex(from) !== null) return false;
    if (to !== 'f' && foundationIndex(to) !== solSuit(card)) return false;
    return solFitsFoundation(b, card);
  }
  const col = tableauIndex(to);
  if (col === null) return false;
  const up = b.tableau[col].up;
  const target = up.length ? up[up.length - 1] : b.tableau[col].down.length ? undefined : null;
  // A column with only face-down cards takes nothing (it can't happen: the top one is turned).
  if (target === undefined) return false;
  return solFitsTableau(card, target);
}

const addScore = (b: SolBoard, points: number) => {
  b.score = Math.max(0, b.score + points);
};

/** Turns the top face-down card of a column whose face-up cards are gone. */
function reveal(b: SolBoard, col: number) {
  const c = b.tableau[col];
  if (c.up.length === 0 && c.down.length > 0) {
    c.up.push(c.down.pop()!);
    addScore(b, SOL_POINTS.reveal);
  }
}

/** Moves cards (checked with `solCanMove` first). */
export function solMoveCards(board: SolBoard, from: SolPile, to: SolPile, count: number): SolBoard {
  const b = cloneBoard(board);
  const cards = taken(b, from, count)!;
  const fromCol = tableauIndex(from);
  if (from === 'w') b.waste.pop();
  else if (fromCol !== null) b.tableau[fromCol].up.splice(-count);
  else b.foundations[foundationIndex(from)!]--;

  const toCol = tableauIndex(to);
  if (toCol === null) {
    b.foundations[solSuit(cards[0])]++;
    addScore(b, SOL_POINTS.toFoundation);
  } else {
    b.tableau[toCol].up.push(...cards);
    if (from === 'w') addScore(b, SOL_POINTS.wasteToTableau);
    else if (fromCol === null) addScore(b, SOL_POINTS.foundationToTableau);
  }
  if (fromCol !== null) reveal(b, fromCol);
  b.moves++;
  b.idleDraws = 0;
  return b;
}

/** Can the player draw (or turn the waste over)? */
export const solCanDraw = (b: SolBoard) => b.stock.length > 0 || b.waste.length > 0;

/** Draws `draw` cards from the stock, or turns the waste over when the stock is empty. */
export function solDrawCards(board: SolBoard): SolBoard {
  const b = cloneBoard(board);
  if (b.stock.length > 0) {
    for (let i = 0; i < b.draw && b.stock.length > 0; i++) b.waste.push(b.stock.pop()!);
  } else {
    b.stock = b.waste.reverse();
    b.waste = [];
    addScore(b, SOL_POINTS.recycle[b.draw]);
  }
  b.moves++;
  b.idleDraws++;
  return b;
}

/**
 * Completing by itself: every card is face up and, drawing three at a time,
 * the deck is used up (else some cards of the stock could stay out of reach).
 * Then the foundations can always be completed.
 */
export function solCanFinish(b: SolBoard): boolean {
  if (solComplete(b)) return false;
  if (b.tableau.some((c) => c.down.length > 0)) return false;
  return b.draw === 1 || b.stock.length + b.waste.length === 0;
}

/** Puts every remaining card on its foundation (after `solCanFinish`). */
export function solFinish(board: SolBoard): SolBoard {
  const b = cloneBoard(board);
  const left = SOL_CARDS - solFoundationCount(b);
  b.stock = [];
  b.waste = [];
  b.tableau = b.tableau.map(() => ({ down: [], up: [] }));
  b.foundations = [13, 13, 13, 13];
  addScore(b, left * SOL_POINTS.toFoundation);
  b.moves++;
  b.idleDraws = 0;
  b.autoPlayed = left;
  return b;
}

/** A card auto-complete puts on its foundation, and the board right after. */
export interface SolFinishStep {
  card: SolCard;
  from: SolPile | 's';
  board: SolBoard;
}

/**
 * Auto-complete one card at a time, the lowest ranks first: each card is then
 * free when its turn comes. Works on a player's view too: a card that isn't
 * in sight is in the stock (`s`).
 */
export function solFinishSteps(board: SolBoard): SolFinishStep[] {
  const steps: SolFinishStep[] = [];
  let b = board;
  for (let rank = 1; rank <= 13; rank++) {
    for (let suit = 0; suit < 4; suit++) {
      if (b.foundations[suit] >= rank) continue;
      b = cloneBoard(b);
      const card = suit * 13 + rank - 1;
      const col = b.tableau.findIndex((c) => c.up.includes(card));
      let from: SolFinishStep['from'] = 's';
      if (col >= 0) {
        from = `t${col}`;
        b.tableau[col].up.pop();
      } else if (b.waste.includes(card)) {
        from = 'w';
        b.waste = b.waste.filter((c) => c !== card);
      } else b.stock.pop();
      b.foundations[suit]++;
      steps.push({ card, from, board: b });
    }
  }
  return steps;
}

/** Where a double tap sends the cards from `from`: their foundation, else the first column they fit, else null. */
export function solAutoTarget(b: SolBoard, from: SolPile, count: number): SolPile | null {
  if (count === 1 && foundationIndex(from) === null && solCanMove(b, from, 'f', 1))
    return `f${solSuit(taken(b, from, 1)![0])}`;
  const fromCol = tableauIndex(from);
  for (let col = 0; col < SOL_COLUMNS; col++) {
    if (col === fromCol) continue;
    // A king alone at the bottom of its column gains nothing in an empty one.
    if (
      fromCol !== null &&
      b.tableau[col].up.length === 0 &&
      b.tableau[fromCol].down.length === 0 &&
      count === b.tableau[fromCol].up.length
    )
      continue;
    if (solCanMove(b, from, `t${col}`, count)) return `t${col}`;
  }
  return null;
}

// --- Computer --------------------------------------------------------------

export type SolCpuLevel = 'easy' | 'medium' | 'hard';

/** Pause before each computer move (ms), and how often it overlooks a move. */
export const SOL_CPU: Record<SolCpuLevel, { pauseMs: number; miss: number }> = {
  easy: { pauseMs: 2600, miss: 0.35 },
  medium: { pauseMs: 1600, miss: 0.12 },
  hard: { pauseMs: 900, miss: 0 },
};

/**
 * The computer's next move on its board (the real one, not hidden). It plays
 * only on what a player sees (face-up cards and the top of the waste); the
 * deck is read only to know when it may give up. After two passes of the
 * deck without moving a card it plays any move it overlooked, and gives up
 * (`stuck`) only when the rules would accept it.
 */
export function solCpuMove(b: SolBoard, level: SolCpuLevel, rng: Rng = Math.random): SolMove {
  if (solCanFinish(b)) return { type: 'finish' };
  const { miss } = SOL_CPU[level];
  const moves = solCpuCandidates(b, level).filter(() => rng() >= miss);
  if (moves.length > 0) return moves[0];
  const deck = b.stock.length + b.waste.length;
  const pass = Math.ceil(deck / b.draw) + 1;
  if (solCanDraw(b) && b.idleDraws <= 2 * pass) return { type: 'draw' };
  const overlooked = solCpuCandidates(b, 'hard');
  if (overlooked.length > 0) return overlooked[0];
  return solHasMoves(b) && solCanDraw(b) ? { type: 'draw' } : { type: 'stuck' };
}

/** The cards of the deck that drawing can bring on top of the waste, the current top first. */
function reachableDeck(board: SolBoard): SolCard[] {
  const seen: SolCard[] = board.waste.length ? [board.waste[board.waste.length - 1]] : [];
  let b = board;
  const draws = 2 * (Math.ceil((b.stock.length + b.waste.length) / b.draw) + 1);
  for (let i = 0; i < draws && solCanDraw(b); i++) {
    b = solDrawCards(b);
    if (b.waste.length) seen.push(b.waste[b.waste.length - 1]);
  }
  // Hidden cards (a player's view) can't tell.
  return seen.filter((c) => c !== SOL_HIDDEN);
}

/**
 * Is there still a useful move: a card for the foundations, a run that
 * uncovers a card, a card of the deck that fits somewhere, auto-complete?
 * Shuffling cards between columns without uncovering anything doesn't count.
 * "Non ho più mosse" is refused while there is one.
 */
export function solHasMoves(b: SolBoard): boolean {
  if (solCanFinish(b) || solCpuCandidates(b, 'hard').length > 0) return true;
  const tops = b.tableau.map((c) => (c.up.length ? c.up[c.up.length - 1] : c.down.length ? undefined : null));
  return reachableDeck(b).some(
    (card) => solFitsFoundation(b, card) || tops.some((top) => top !== undefined && solFitsTableau(card, top)),
  );
}

/** Useful card moves, best first. */
function solCpuCandidates(b: SolBoard, level: SolCpuLevel): SolMove[] {
  const out: SolMove[] = [];
  const move = (from: SolPile, to: SolPile, count: number) => ({ type: 'move', from, to, count }) as SolMove;
  const cols = b.tableau.map((c, i) => ({ c, i }));
  // 1. To the foundations, first the cards that uncover a face-down one.
  const toFoundation = cols
    .filter(({ i }) => solCanMove(b, `t${i}`, 'f', 1))
    .sort(
      (x, y) => Number(y.c.up.length === 1 && y.c.down.length > 0) - Number(x.c.up.length === 1 && x.c.down.length > 0),
    );
  out.push(...toFoundation.map(({ i }) => move(`t${i}`, 'f', 1)));
  if (solCanMove(b, 'w', 'f', 1)) out.push(move('w', 'f', 1));
  // 2. A whole face-up run that uncovers a card (or frees a column for a king).
  const runs = cols
    .filter(({ c }) => c.up.length > 0 && c.down.length > 0)
    .sort((x, y) => y.c.down.length - x.c.down.length);
  for (const { c, i } of runs) {
    for (let to = 0; to < SOL_COLUMNS; to++) {
      if (solCanMove(b, `t${i}`, `t${to}`, c.up.length)) {
        out.push(move(`t${i}`, `t${to}`, c.up.length));
        break;
      }
    }
  }
  // 3. From the waste to the tableau (a king only into an empty column).
  for (let to = 0; to < SOL_COLUMNS; to++) {
    if (solCanMove(b, 'w', `t${to}`, 1)) {
      out.push(move('w', `t${to}`, 1));
      break;
    }
  }
  // 4. Hard: part of a run, to uncover a card that goes to its foundation.
  if (level === 'hard') {
    for (const { c, i } of cols) {
      for (let count = 1; count < c.up.length; count++) {
        const under = c.up[c.up.length - count - 1];
        if (!solFitsFoundation(b, under)) continue;
        const to = solAutoTarget(b, `t${i}`, count);
        if (to && to.startsWith('t')) out.push(move(`t${i}`, to, count));
      }
    }
  }
  return out;
}

// --- The race --------------------------------------------------------------

export interface SolPlayer {
  board: SolBoard;
  /** Boards before the last moves, for "Annulla". */
  undo: SolBoard[];
  /** Said they have no more moves (cleared by their next move). */
  stuck: boolean;
}

export interface SolitaireState {
  players: PlayerId[];
  boards: [SolPlayer, SolPlayer];
  draw: SolDraw;
  /** Minutes of the timed challenge, null for free time. */
  minutes: number | null;
  startedAt: number;
  /** End of the timed challenge, or of the grace after a player got stuck (free time). */
  deadline: number | null;
  /** Indices of the winners when it's over (empty = draw). */
  winners: number[] | null;
  /** How it ended. */
  reason: 'complete' | 'time' | 'stuck' | null;
}

const fail = (error: string): MoveCheck<SolMove> => ({ ok: false, error });

/** Compares the two boards at the end: score first in the timed challenge, cards on the foundations first in free time. */
function ranking(s: SolitaireState): number[] {
  const key = (b: SolBoard) =>
    s.minutes !== null ? [b.score, solFoundationCount(b)] : [solFoundationCount(b), b.score];
  const [a, b] = s.boards.map((p) => key(p.board));
  for (let i = 0; i < 2; i++) {
    if (a[i] !== b[i]) return [a[i] > b[i] ? 0 : 1];
  }
  return [];
}

/** Ends the game if someone completed the foundations or both are stuck; arms the grace of free time. */
function settle(s: SolitaireState, now: number): SolitaireState {
  const done = s.boards.findIndex((p) => solComplete(p.board));
  if (done >= 0) return { ...s, winners: [done], reason: 'complete', deadline: null };
  if (s.boards.every((p) => p.stuck)) return { ...s, winners: ranking(s), reason: 'stuck', deadline: null };
  if (s.minutes !== null) return s;
  // Free time: a stuck player waits for the other only so long.
  const someone = s.boards.some((p) => p.stuck);
  return { ...s, deadline: someone ? (s.deadline ?? now + SOL_STUCK_GRACE_SECONDS * 1000) : null };
}

const isPile = (p: unknown, target: boolean): p is SolPile =>
  typeof p === 'string' && (/^(w|t[0-6]|f[0-3])$/.test(p) || (target && p === 'f'));

/** Validates a move of `board` from outside (untrusted). */
export function solCheckMove(p: SolPlayer, raw: unknown): MoveCheck<SolMove> {
  const m = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const b = p.board;
  switch (m.type) {
    case 'draw':
      return solCanDraw(b) ? { ok: true, move: { type: 'draw' } } : fail(msg('The deck is out of cards'));
    case 'move': {
      if (!isPile(m.from, false) || !isPile(m.to, true) || typeof m.count !== 'number')
        return fail(msg('Invalid move'));
      if (!solCanMove(b, m.from, m.to, m.count)) return fail(msg('Invalid move'));
      return { ok: true, move: { type: 'move', from: m.from, to: m.to, count: m.count } };
    }
    case 'finish':
      return solCanFinish(b) ? { ok: true, move: { type: 'finish' } } : fail(msg('There are still face-down cards'));
    case 'undo':
      return p.undo.length > 0 ? { ok: true, move: { type: 'undo' } } : fail(msg('No move to undo'));
    case 'stuck':
      if (p.stuck) return fail(msg('You already said you have no moves'));
      return solHasMoves(b) ? fail(msg('You still have moves to make')) : { ok: true, move: { type: 'stuck' } };
    default:
      return fail(msg('Invalid move'));
  }
}

/** Applies a checked move to a player's board. */
export function solApply(p: SolPlayer, move: SolMove): SolPlayer {
  const b = p.board;
  switch (move.type) {
    case 'stuck':
      return { ...p, stuck: true };
    case 'undo': {
      const undo = p.undo.slice(0, -1);
      const prev = p.undo[p.undo.length - 1];
      return { board: { ...prev, moves: b.moves + 1 }, undo, stuck: false };
    }
    default: {
      const next =
        move.type === 'draw'
          ? solDrawCards(b)
          : move.type === 'finish'
            ? solFinish(b)
            : solMoveCards(b, move.from, move.to, move.count);
      return { board: next, undo: [...p.undo, b].slice(-SOL_UNDO_LIMIT), stuck: false };
    }
  }
}

export const solitaire: TurnBasedGame<SolitaireState, SolMove> = {
  id: 'solitaire',
  minPlayers: 2,
  maxPlayers: 2,
  options: SOLITAIRE_OPTIONS,

  setup(players, options?: GameOptions) {
    return solitaireSetup(players, options);
  },

  // Both play at the same time, each on their own board.
  currentPlayer: () => null,

  checkMove(s, move, player) {
    if (s.winners !== null) return fail(msg('The game is over'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg("You're not in this game"));
    return solCheckMove(s.boards[me], move);
  },

  applyMove(s, move, player) {
    const me = s.players.indexOf(player);
    const boards = [...s.boards] as SolitaireState['boards'];
    boards[me] = solApply(boards[me], move);
    return settle({ ...s, boards }, Date.now());
  },

  result: (s): GameResult | null => (s.winners === null ? null : { winners: s.winners.map((i) => s.players[i]) }),

  participants: (s) => s.players,

  playerView: (s, viewer) => solitaireView(s, viewer),

  deadline: (s) => (s.winners === null ? s.deadline : null),

  expire(s, now) {
    if (s.winners !== null || s.deadline === null || s.deadline > now) return s;
    return { ...s, winners: ranking(s), reason: s.minutes !== null ? 'time' : 'stuck', deadline: null };
  },
};

/** A new race: the same deal for both players. `rng` shuffles (tests pass a seeded one). */
export function solitaireSetup(
  players: PlayerId[],
  options?: GameOptions,
  now = Date.now(),
  rng: Rng = Math.random,
): SolitaireState {
  const draw: SolDraw = options?.draw === '3' ? 3 : 1;
  const minutes = SOL_TIMED_MINUTES.find((m) => String(m) === options?.time) ?? (options?.time === 'free' ? null : 5);
  const deal = solDeal(solShuffle(rng), draw);
  const player = (): SolPlayer => ({ board: cloneBoard(deal), undo: [], stuck: false });
  return {
    players: players.slice(0, 2),
    boards: [player(), player()],
    draw,
    minutes,
    startedAt: now,
    deadline: minutes === null ? null : now + minutes * 60_000,
    winners: null,
    reason: null,
  };
}

// --- What each player sees ---------------------------------------------------

/** The opponent's progress: no cards, only how far they got. */
export interface SolOpponentView {
  foundations: number;
  score: number;
  stuck: boolean;
}

export interface SolitaireView {
  players: PlayerId[];
  /** The viewer's index, -1 for spectators (who see only the progress). */
  me: number;
  draw: SolDraw;
  minutes: number | null;
  /**
   * The viewer's board: face-down cards and the stock are SOL_HIDDEN, so the
   * shared rules (`solCanMove`, `solAutoTarget`…) still work on it. Null for
   * spectators: with the same deal, either board would tell the other player
   * their hidden cards (e.g. a player watching their own room from another tab).
   */
  board: SolBoard | null;
  canUndo: boolean;
  canFinish: boolean;
  stuck: boolean;
  /** Progress of every player, by index. */
  progress: SolOpponentView[];
  /** Time left (ms) of the challenge, or of the grace after someone got stuck. */
  timeLeft: number | null;
  winners: number[] | null;
  reason: SolitaireState['reason'];
}

/** A board with the cards the viewer can't see hidden. */
export function solHide(b: SolBoard): SolBoard {
  return {
    ...b,
    stock: b.stock.map(() => SOL_HIDDEN),
    waste: [...b.waste],
    foundations: [...b.foundations],
    tableau: b.tableau.map((c) => ({ down: c.down.map(() => SOL_HIDDEN), up: [...c.up] })),
  };
}

export function solitaireView(s: SolitaireState, viewer: PlayerId | null, now = Date.now()): SolitaireView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const own = s.boards[Math.max(0, me)];
  const progress = s.boards.map((p) => ({
    foundations: solFoundationCount(p.board),
    score: p.board.score,
    stuck: p.stuck,
  }));
  return {
    players: s.players,
    me,
    draw: s.draw,
    minutes: s.minutes,
    board: me >= 0 ? solHide(own.board) : null,
    canUndo: me >= 0 && own.undo.length > 0,
    canFinish: me >= 0 && solCanFinish(own.board),
    stuck: own.stuck,
    progress,
    timeLeft: s.deadline === null || s.winners !== null ? null : Math.max(0, s.deadline - now),
    winners: s.winners,
    reason: s.reason,
  };
}

// --- Single player -------------------------------------------------------------

/**
 * A game alone, with no time limit: it ends when the foundations are
 * complete (won) or when the player says they have no more moves (lost).
 */
export interface SolSoloState {
  player: SolPlayer;
  over: 'won' | 'lost' | null;
}

/** A new deal for one player. `rng` shuffles (tests pass a seeded one). */
export function solSoloSetup(draw: SolDraw, rng: Rng = Math.random): SolSoloState {
  return { player: { board: solDeal(solShuffle(rng), draw), undo: [], stuck: false }, over: null };
}

/** Checks and plays a move of the single player. */
export function solSoloMove(
  s: SolSoloState,
  raw: unknown,
): { ok: true; state: SolSoloState } | { ok: false; error: string } {
  if (s.over !== null) return { ok: false, error: msg('The game is over') };
  const check = solCheckMove(s.player, raw);
  if (!check.ok) return check;
  const player = solApply(s.player, check.move);
  const over = solComplete(player.board) ? 'won' : player.stuck ? 'lost' : null;
  return { ok: true, state: { player, over } };
}

/** The single player's game as the table shows it (one player, `id`, and no clock). */
export function solSoloView(s: SolSoloState, id: PlayerId): SolitaireView {
  const { board, undo, stuck } = s.player;
  return {
    players: [id],
    me: 0,
    draw: board.draw,
    minutes: null,
    board: solHide(board),
    canUndo: undo.length > 0,
    canFinish: solCanFinish(board),
    stuck,
    progress: [{ foundations: solFoundationCount(board), score: board.score, stuck }],
    timeLeft: null,
    winners: s.over === null ? null : s.over === 'won' ? [0] : [],
    reason: s.over === null ? null : s.over === 'won' ? 'complete' : 'stuck',
  };
}
