import {
  cleanOptions,
  type GameOption,
  type GameOptions,
  type GameResult,
  type MoveCheck,
  type PlayerId,
  type TurnBasedGame,
} from '../game';
import { msg } from '../i18n';
import { shuffle } from '../random';

/** A tile: its two halves, 0 to 6 pips each. */
export type DominoTile = readonly [number, number];
export type DominoEnd = 'left' | 'right';

export const DOMINO_MAX_PIPS = 6;
export const DOMINO_HAND = 7;
/** Seconds for each move with the timer: a move not made in time is played by itself. */
export const DOMINO_TURN_SECONDS = { '15': 15, '30': 30 } as const;
export const DOMINO_TARGETS = { '50': 50, '100': 100 } as const;
/** Extra time on the first move of a hand, to read the summary of the previous one. */
export const DOMINO_SUMMARY_MS = 8000;

// The numbers in the labels are the constants above (checked by the tests).
export const DOMINO_OPTIONS = [
  {
    id: 'length',
    label: msg('Length'),
    default: '50',
    choices: [
      { value: 'single', label: msg('Single hand') },
      { value: '50', label: msg('To 50 points') },
      { value: '100', label: msg('To 100 points') },
    ],
  },
  {
    id: 'teams',
    label: msg('With 4 players'),
    description: msg('Only for games of 4: players sitting opposite each other are partners.'),
    default: 'pairs',
    choices: [
      { value: 'pairs', label: msg('In pairs (2 against 2)') },
      { value: 'all', label: msg('Everyone for themselves') },
    ],
  },
  {
    id: 'timer',
    label: msg('Time'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('No limits') },
      { value: '15', label: msg('Timed: 15 seconds per move') },
      { value: '30', label: msg('Timed: 30 seconds per move') },
    ],
  },
] as const satisfies readonly GameOption[];

export interface DominoOptions {
  length: 'single' | '50' | '100';
  teams: 'pairs' | 'all';
  timer: 'none' | '15' | '30';
}

export const dominoOptions = (raw?: unknown) => cleanOptions(DOMINO_OPTIONS, raw) as unknown as DominoOptions;

/** Points to reach, null for a single hand. */
export const dominoTarget = (o: DominoOptions) => (o.length === 'single' ? null : DOMINO_TARGETS[o.length]);

export interface DominoSummary {
  /** Hand number (from 1). */
  round: number;
  /** 'domino': someone ran out of tiles; 'blocked': nobody could play. */
  kind: 'domino' | 'blocked';
  /** Seat that went out (domino), null when blocked. */
  seat: number | null;
  /** Winning side of the hand, null on a tie. */
  side: number | null;
  /** Tiles left in each hand, shown to everyone. */
  hands: DominoTile[][];
  /** Pips left, per side. */
  pips: number[];
  /** Points scored by the winning side. */
  points: number;
  /** Total score after the hand, per side. */
  scores: number[];
}

/** What happened last: a tile played, tiles drawn, or turns passed. */
export interface DominoLast {
  seat: number;
  kind: 'play' | 'draw';
  tile?: DominoTile;
  end?: DominoEnd;
  /** Played by itself because time ran out. */
  auto: boolean;
}

interface DominoPublic {
  players: PlayerId[];
  options: DominoOptions;
  /** Teams of two (4 players, couples), else everyone for themselves. */
  pairs: boolean;
  /** First tile of the line, null before the hand opens. */
  center: DominoTile | null;
  /** Tiles on each side of the center, from the center outwards: [inner, outer]. */
  left: DominoTile[];
  right: DominoTile[];
  /** Tile that must open the hand (highest double, or the heaviest tile). */
  opener: DominoTile | null;
  turn: number;
  /** Seats that had to pass since the last move, in order. */
  passed: number[];
  last: DominoLast | null;
  /** Total points, per side. */
  scores: number[];
  round: number;
  summary: DominoSummary | null;
  /** Winning sides when the game is over (empty = draw), null while playing. */
  winners: number[] | null;
  /** When the current move times out (ms since the epoch), null without a timer. */
  deadline: number | null;
}

export interface DominoState extends DominoPublic {
  hands: DominoTile[][];
  stock: DominoTile[];
}

export interface DominoView extends Omit<DominoPublic, 'deadline'> {
  /** The viewer's hand; null for the spectator. */
  hand: DominoTile[] | null;
  seat: number | null;
  handCounts: number[];
  stockCount: number;
  /** Time left for the current move (ms), null without a timer. */
  timeLeft: number | null;
}

export type DominoMove = { type: 'play'; tile: DominoTile; end: DominoEnd } | { type: 'draw' };

export const dominoPips = (t: DominoTile) => t[0] + t[1];
export const isDouble = (t: DominoTile) => t[0] === t[1];
export const sameTile = (a: DominoTile, b: DominoTile) =>
  (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
export const tileKey = (t: DominoTile) => `${Math.min(t[0], t[1])}-${Math.max(t[0], t[1])}`;
export const handPips = (hand: readonly DominoTile[]) => hand.reduce((a, t) => a + dominoPips(t), 0);

/** Side (team, or the player alone) of a seat. */
export const dominoSide = (s: Pick<DominoPublic, 'pairs'>, seat: number) => (s.pairs ? seat % 2 : seat);
export const dominoSideCount = (s: Pick<DominoPublic, 'pairs' | 'players'>) => (s.pairs ? 2 : s.players.length);

export function dominoSet(): DominoTile[] {
  const set: DominoTile[] = [];
  for (let a = 0; a <= DOMINO_MAX_PIPS; a++) for (let b = a; b <= DOMINO_MAX_PIPS; b++) set.push([a, b]);
  return set;
}

/** Open ends of the line: [left, right], null before the first tile. */
export function dominoEnds(s: Pick<DominoPublic, 'center' | 'left' | 'right'>): [number, number] | null {
  if (!s.center) return null;
  return [s.left.at(-1)?.[1] ?? s.center[0], s.right.at(-1)?.[1] ?? s.center[1]];
}

/** Ends where `tile` can go ('left' for the opening tile). */
export function dominoTileEnds(
  s: Pick<DominoPublic, 'center' | 'left' | 'right' | 'opener'>,
  tile: DominoTile,
): DominoEnd[] {
  const ends = dominoEnds(s);
  if (!ends) return !s.opener || sameTile(s.opener, tile) ? ['left'] : [];
  const out: DominoEnd[] = [];
  if (tile.includes(ends[0])) out.push('left');
  if (tile.includes(ends[1])) out.push('right');
  return out;
}

/** Tiles of `hand` that can be played now. */
export const dominoPlayable = (
  s: Pick<DominoPublic, 'center' | 'left' | 'right' | 'opener'>,
  hand: readonly DominoTile[],
) => hand.filter((t) => dominoTileEnds(s, t).length > 0);

/** Opening tile: the highest double, or without doubles the heaviest tile. */
function openerOf(hands: DominoTile[][]): { tile: DominoTile; seat: number } {
  let best: { tile: DominoTile; seat: number; rank: number } | null = null;
  hands.forEach((hand, seat) => {
    for (const tile of hand) {
      const rank = (isDouble(tile) ? 100 : 0) + dominoPips(tile) * 7 + Math.max(...tile);
      if (!best || rank > best.rank) best = { tile, seat, rank };
    }
  });
  return best!;
}

function deal(
  players: number,
): Pick<DominoState, 'hands' | 'stock' | 'opener' | 'turn' | 'center' | 'left' | 'right' | 'passed' | 'last'> {
  const set = shuffle(dominoSet());
  const hands = Array.from({ length: players }, () => set.splice(0, DOMINO_HAND));
  const { tile, seat } = openerOf(hands);
  return { hands, stock: set, opener: tile, turn: seat, center: null, left: [], right: [], passed: [], last: null };
}

const turnDeadline = (o: DominoOptions, now: number) =>
  o.timer === 'none' ? null : now + DOMINO_TURN_SECONDS[o.timer] * 1000;

/** Places `tile` at `end` of the line (already checked). */
type Line = Pick<DominoPublic, 'center' | 'left' | 'right'>;

function place(s: Line, tile: DominoTile, end: DominoEnd): Line {
  const ends = dominoEnds(s);
  if (!ends) return { center: tile, left: [], right: [] };
  const at = end === 'left' ? ends[0] : ends[1];
  const placed: DominoTile = tile[0] === at ? [tile[0], tile[1]] : [tile[1], tile[0]];
  return end === 'left'
    ? { center: s.center, left: [...s.left, placed], right: s.right }
    : { center: s.center, left: s.left, right: [...s.right, placed] };
}

/** Ends the hand: scores it and deals the next one, or ends the game. */
function endHand(s: DominoState, kind: DominoSummary['kind'], seat: number | null, now: number): DominoState {
  const sides = dominoSideCount(s);
  const pips = Array<number>(sides).fill(0);
  s.hands.forEach((h, i) => (pips[dominoSide(s, i)] += handPips(h)));
  let side: number | null;
  if (seat !== null) side = dominoSide(s, seat);
  else {
    const low = Math.min(...pips);
    side = pips.filter((p) => p === low).length === 1 ? pips.indexOf(low) : null;
  }
  const points = side === null ? 0 : pips.reduce((a, p, i) => (i === side ? a : a + p), 0);
  const scores = s.scores.map((v, i) => (i === side ? v + points : v));
  const summary: DominoSummary = { round: s.round, kind, seat, side, hands: s.hands, pips, points, scores };
  const target = dominoTarget(s.options);
  const over = target === null || (side !== null && scores[side] >= target);
  if (over) {
    const winners = target === null ? (side === null ? [] : [side]) : [side!];
    return { ...s, scores, summary, winners, deadline: null, passed: [] };
  }
  return {
    ...s,
    ...deal(s.players.length),
    scores,
    summary,
    round: s.round + 1,
    deadline: turnDeadline(s.options, now + DOMINO_SUMMARY_MS),
  };
}

/**
 * Turn passes on from `seat`: players who can't play nor draw pass by
 * themselves; if nobody can play, the hand is blocked.
 */
function advance(s: DominoState, seat: number, now: number): DominoState {
  const n = s.players.length;
  const canPlay = (i: number) => dominoPlayable(s, s.hands[i]).length > 0;
  if (!s.stock.length && !s.hands.some((_, i) => canPlay(i))) return endHand(s, 'blocked', null, now);
  const passed: number[] = [];
  let next = (seat + 1) % n;
  while (!s.stock.length && !canPlay(next)) {
    passed.push(next);
    next = (next + 1) % n;
  }
  return { ...s, turn: next, passed, deadline: turnDeadline(s.options, now) };
}

function apply(s: DominoState, move: DominoMove, now: number, auto: boolean): DominoState {
  const seat = s.turn;
  if (move.type === 'draw') {
    const stock = s.stock.slice();
    const tile = stock.pop()!;
    const hands = s.hands.map((h, i) => (i === seat ? [...h, tile] : h));
    const next: DominoState = { ...s, stock, hands, passed: [], last: { seat, kind: 'draw', auto } };
    // Still nothing to play and nothing to draw: the turn passes.
    if (!stock.length && !dominoPlayable(next, hands[seat]).length) return advance(next, seat, now);
    return { ...next, deadline: turnDeadline(s.options, now) };
  }
  const hands = s.hands.map((h, i) => (i === seat ? h.filter((t) => !sameTile(t, move.tile)) : h));
  const next: DominoState = {
    ...s,
    ...place(s, move.tile, move.end),
    hands,
    opener: null,
    passed: [],
    last: { seat, kind: 'play', tile: move.tile, end: move.end, auto },
  };
  if (!hands[seat].length) return endHand(next, 'domino', seat, now);
  return advance(next, seat, now);
}

const fail = (error: string): MoveCheck<DominoMove> => ({ ok: false, error });

function parseTile(v: unknown): DominoTile | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const ok = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= DOMINO_MAX_PIPS;
  return ok(v[0]) && ok(v[1]) ? [v[0], v[1]] : null;
}

export const dominoPlayersError = (count: number) =>
  count === 2 || count === 4 ? null : msg('Dominoes is played by 2 or 4');

export const domino: TurnBasedGame<DominoState, DominoMove> = {
  id: 'domino',
  minPlayers: 2,
  maxPlayers: 4,
  options: DOMINO_OPTIONS,
  checkPlayers: dominoPlayersError,
  teams: (count, options?: GameOptions) => (count === 4 && options?.teams !== 'all' ? [0, 1, 0, 1] : null),

  setup(players, raw) {
    const list = players.length >= 4 ? players.slice(0, 4) : players.slice(0, 2);
    const options = dominoOptions(raw);
    const pairs = list.length === 4 && options.teams === 'pairs';
    const sides = pairs ? 2 : list.length;
    return {
      players: list,
      options,
      pairs,
      ...deal(list.length),
      scores: Array(sides).fill(0),
      round: 1,
      summary: null,
      winners: null,
      deadline: turnDeadline(options, Date.now()),
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('The game is over'));
    if (s.players[s.turn] !== player) return fail(msg("It's not your turn"));
    if (typeof move !== 'object' || move === null) return fail(msg('Invalid move'));
    const m = move as { type?: unknown; tile?: unknown; end?: unknown };
    const hand = s.hands[s.turn];
    if (m.type === 'draw') {
      if (!s.stock.length) return fail(msg('The boneyard is empty'));
      if (dominoPlayable(s, hand).length) return fail(msg('You already have a tile to play'));
      return { ok: true, move: { type: 'draw' } };
    }
    if (m.type !== 'play') return fail(msg('Invalid move'));
    const tile = parseTile(m.tile);
    if (!tile) return fail(msg('Invalid tile'));
    const owned = hand.find((t) => sameTile(t, tile));
    if (!owned) return fail(msg("You don't have this tile"));
    const ends = dominoTileEnds(s, owned);
    if (!ends.length)
      return fail(s.center ? msg("This tile doesn't match") : msg('You must open with the highest tile'));
    const end =
      m.end === 'right' && ends.includes('right') ? 'right' : m.end === 'left' && ends.includes('left') ? 'left' : null;
    if (!end) {
      if (ends.length > 1) return fail(msg('Choose where to place the tile'));
      return { ok: true, move: { type: 'play', tile: owned, end: ends[0] } };
    }
    return { ok: true, move: { type: 'play', tile: owned, end } };
  },

  applyMove: (s, move) => apply(s, move, Date.now(), false),

  result(s): GameResult | null {
    if (!s.winners) return null;
    return { winners: s.players.filter((_, i) => s.winners!.includes(dominoSide(s, i))) };
  },

  participants: (s) => s.players,

  playerView: (s, viewer) => dominoView(s, viewer),

  deadline: (s) => (s.winners ? null : s.deadline),

  expire(s, now) {
    if (s.winners || s.deadline === null || s.deadline > now) return s;
    // A timed-out player draws until a tile fits (or the stock runs out), then plays it.
    const seat = s.turn;
    let next = apply(s, dominoCpuMove(dominoView(s, s.players[seat], now)), now, true);
    while (!next.winners && next.turn === seat && next.round === s.round && next.last?.kind === 'draw') {
      next = apply(next, dominoCpuMove(dominoView(next, next.players[seat], now)), now, true);
    }
    return next;
  },
};

export function dominoView(s: DominoState, viewer: PlayerId | null, now = Date.now()): DominoView {
  const { hands, stock, deadline, ...pub } = s;
  const seat = viewer === null ? -1 : s.players.indexOf(viewer);
  return {
    ...pub,
    hand: seat >= 0 ? hands[seat] : null,
    seat: seat >= 0 ? seat : null,
    handCounts: hands.map((h) => h.length),
    stockCount: stock.length,
    timeLeft: !s.winners && deadline !== null ? Math.max(0, deadline - now) : null,
  };
}

/** The time for the current move starts again from `now` (e.g. after a pause on the device). */
export const dominoRestartClock = (s: DominoState, now: number): DominoState =>
  s.winners || s.deadline === null ? s : { ...s, deadline: turnDeadline(s.options, now) };

export const dominoCurrent = (v: Pick<DominoPublic, 'winners' | 'players' | 'turn'>) =>
  v.winners ? null : v.players[v.turn];

/**
 * CPU move: sees only its own hand and the line. Gets rid of heavy tiles and
 * doubles first, and keeps open the numbers it holds most.
 */
export function dominoCpuMove(v: DominoView): DominoMove {
  const hand = v.hand ?? [];
  let best: { move: DominoMove; score: number } | null = null;
  for (const tile of dominoPlayable(v, hand)) {
    for (const end of dominoTileEnds(v, tile)) {
      const after = place(v, tile, end);
      const rest = hand.filter((t) => !sameTile(t, tile));
      const ends = dominoEnds(after)!;
      // Tiles still playable after this move.
      const follow = rest.filter((t) => t.includes(ends[0]) || t.includes(ends[1])).length;
      const score = dominoPips(tile) + (isDouble(tile) ? 4 : 0) + follow * 2 + Math.random() * 0.5;
      if (!best || score > best.score) best = { move: { type: 'play', tile, end }, score };
    }
  }
  return best?.move ?? { type: 'draw' };
}
