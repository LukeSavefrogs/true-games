import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { randomInt, shuffle } from '../random';
import {
  BOARD_RENT_CARDS,
  BOARD_RENT_SQUARES,
  type BoardRentDeck,
  type BoardRentEffect,
  type BoardRentGroup,
  type BoardRentProperty,
  type BoardRentStreet,
} from './boardrent-board';
import { drawVerdict } from './earlyEnd';
import { BOARD_RENT_THEMES, type BoardRentThemeId, isBoardRentTheme } from './boardrent-themes';

/**
 * Board Rent: buy properties around a board of 40 squares, build on them and
 * collect rent from who stops there. Who can't pay a debt is out; the last
 * one left wins.
 */

export const BOARD_RENT_CASH = 1500;
/** Collected at the start, passing over it or stopping on it. */
export const BOARD_RENT_SALARY = 200;
export const BOARD_RENT_JAIL = 10;
export const BOARD_RENT_JAIL_FEE = 50;
export const BOARD_RENT_JAIL_TRIES = 3;
/** Level of a street with a hotel (1–4 are houses). */
export const BOARD_RENT_HOTEL = 5;
/** Time to outbid the last offer of an auction. */
export const BOARD_RENT_BID_MS = 15_000;
/** Least amount of the first bid, and of every raise. */
export const BOARD_RENT_MIN_RAISE = 10;
/** Time to answer a trade, then it counts as refused. */
export const BOARD_RENT_TRADE_MS = 45_000;
/** Trades a player can propose in one turn, so nobody is flooded with them. */
export const BOARD_RENT_MAX_TRADES = 3;
/** Counter-offers in a row in one trade, so it can't hold the game forever. */
export const BOARD_RENT_MAX_COUNTERS = 6;
/** Turns in a row without a move (the time ran out) that lead to bankruptcy. */
export const BOARD_RENT_MAX_SKIPS = 2;
export const BOARD_RENT_STATION_RENT = [25, 50, 100, 200] as const;
/** Times the dice, with one and with both utilities. */
export const BOARD_RENT_UTILITY_RENT = [4, 10] as const;
/** Laps everyone has to complete for the rents to grow, and how much they grow, with progressive rents. */
export const BOARD_RENT_RENT_STEPS = [
  { laps: 5, times: 2 },
  { laps: 1, times: 1.5 },
] as const;
/** Colours to choose from (more than the players, so everyone has a choice); the pawns are in the themes. */
export const BOARD_RENT_COLORS = 10;
/** Time to choose pawn and colour, then the game starts with what is chosen. */
export const BOARD_RENT_PICK_MS = 45_000;
/** Longest pause of an auction while a player writes a raise. */
export const BOARD_RENT_HOLD_MS = 20_000;
/** Time to answer a draw offer, then it counts as refused. */
export const BOARD_RENT_DRAW_MS = 30_000;
/** Turns to wait before offering a draw again. */
export const BOARD_RENT_DRAW_GAP = 5;
/** Events kept for the log. */
const LOG_SIZE = 40;

export const BOARD_RENT_OPTIONS: readonly GameOption[] = [
  // Only once there is more than one to choose from.
  ...(Object.keys(BOARD_RENT_THEMES).length > 1
    ? [
        {
          id: 'theme',
          label: msg('Choose a theme'),
          description: msg('Only names and look change: the rules stay the same.'),
          default: 'classic',
          choices: Object.entries(BOARD_RENT_THEMES).map(([value, { label }]) => ({ value, label })),
        },
      ]
    : []),
  {
    id: 'timer',
    label: msg('Time'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('No limits') },
      { value: '60', label: msg('Timed: 60 seconds per move') },
      { value: '30', label: msg('Timed: 30 seconds per move') },
    ],
  },
  {
    id: 'bankruptcy',
    label: msg('Going bankrupt because of another player'),
    default: 'creditor',
    choices: [
      { value: 'creditor', label: msg('Leaves everything to whoever was owed') },
      { value: 'bank', label: msg('Their properties are free again') },
    ],
  },
  {
    id: 'building',
    label: msg('Where you can build'),
    default: 'anywhere',
    choices: [
      { value: 'anywhere', label: msg('On all your properties') },
      { value: 'landing', label: msg('Only where you stop') },
    ],
  },
  {
    id: 'dealHalf',
    label: msg('Deal half the properties at random'),
    description: msg('At the start, half the properties go to the players for free, evenly and at random.'),
    default: false,
  },
  {
    id: 'progressive',
    label: msg('Progressive rents (1.5× / 2×)'),
    description: msg('Rents go up to 1.5× once everyone has completed 1 lap, and to 2× after 5 laps.'),
    default: false,
  },
];

/** One side of a trade. */
export interface BoardRentGoods {
  cash: number;
  properties: number[];
  /** "Get out of prison" cards. */
  freeCards: number;
}

export interface BoardRentTrade {
  /** Different for every offer, so an answer can't land on another one. */
  id: number;
  from: number;
  to: number;
  give: BoardRentGoods;
  get: BoardRentGoods;
  /** Counter-offers made so far. */
  counters: number;
}

export interface BoardRentAuction {
  at: number;
  /** Highest bid so far, 0 if none. */
  bid: number;
  bidder: number | null;
  /** Who can still bid. */
  active: boolean[];
  /** Who is writing a raise, with the auction's time stopped. */
  holder?: number | null;
  /** Time the auction had left when it was stopped. */
  left?: number | null;
  /** Who has already stopped the time since the last bid: once each. */
  held?: boolean[];
}

/** Pawn and colour of a player, as indexes of the client's lists. */
export interface BoardRentLook {
  pawn: number;
  color: number;
}

/** A draw offered to everyone still in the game. */
export interface BoardRentDraw {
  from: number;
  /** null = no answer yet. */
  accepted: (boolean | null)[];
}

export interface BoardRentDebt {
  player: number;
  /** null = the bank. */
  to: number | null;
  amount: number;
}

export type BoardRentEvent =
  | { kind: 'roll'; player: number; dice: [number, number]; at: number }
  | { kind: 'salary'; player: number }
  | { kind: 'buy' | 'won'; player: number; at: number; amount: number }
  | { kind: 'auction' | 'unsold'; at: number }
  | { kind: 'rent'; player: number; to: number; at: number; amount: number }
  | { kind: 'tax'; player: number; at: number; amount: number }
  /** Nobody collects the rent: the owner is in prison. */
  | { kind: 'spared'; player: number; to: number; at: number }
  /** Dice thrown again only to know the rent, as a card says. */
  | { kind: 'throw'; player: number; dice: [number, number] }
  /** `gains`: money the card gives to each player (or takes, if negative). */
  | { kind: 'card'; player: number; deck: BoardRentDeck; card: number; gains: number[] }
  | { kind: 'jailed'; player: number }
  | { kind: 'stuck'; player: number; dice: [number, number] }
  | { kind: 'freed'; player: number; how: 'double' | 'fee' | 'card' }
  | { kind: 'build' | 'sell'; player: number; at: number; level: number }
  | { kind: 'mortgage' | 'redeem'; player: number; at: number; amount: number }
  /** Buildings sold and properties mortgaged together, for `amount` in all. */
  | { kind: 'raise'; player: number; houses: number; mortgages: number[]; amount: number }
  | { kind: 'trade' | 'refused'; player: number; to: number }
  | { kind: 'bankrupt'; player: number; to: number | null }
  /** Properties given for free at the start. */
  | { kind: 'dealt'; player: number; properties: number[] }
  /** Everyone has completed `laps` laps: rents are now `times` as much. */
  | { kind: 'rents'; laps: number; times: number }
  | { kind: 'timeout' | 'resigned'; player: number }
  /** Mortgages lifted together, for `amount` in all. */
  | { kind: 'redeemed'; player: number; at: number[]; amount: number }
  | { kind: 'drawOffer' | 'drawRefused' | 'drawn'; player: number };

/** A stretch of the last move: square by square, or straight there. */
export interface BoardRentHop {
  to: number;
  walk: boolean;
}

/**
 * pick: everyone chooses pawn and colour; roll: the current player rolls (or leaves the prison); buy: buys the
 * square or sends it to auction; auction: everyone bids; debt: the first of
 * `debts` raises money; end: the current player can build, trade and ends
 * the turn.
 */
export type BoardRentPhase = 'pick' | 'roll' | 'buy' | 'auction' | 'debt' | 'end' | 'over';

export interface BoardRentState {
  players: PlayerId[];
  /** Names and look of the board; missing in games started before the themes. */
  theme?: BoardRentThemeId;
  /** Seconds per move, 0 = no limit. */
  timer: number;
  /** Does who goes bankrupt leave everything to the creditor (or to the bank)? */
  inherit: boolean;
  /** Can a player build only on the square where they have just stopped? */
  landing: boolean;
  /** Do rents grow as everyone completes laps? Missing in games started before it existed. */
  progressive?: boolean;
  /** Laps each player has completed, passing over the start. */
  laps?: number[];
  /** What rents are multiplied by now. */
  rentTimes?: number;
  /** Pawn and colour of each player; missing in older games, where they follow the order. */
  looks?: BoardRentLook[];
  /** Who has confirmed pawn and colour, while picking. */
  ready?: boolean[];
  /** The draw being offered, if any. */
  draw?: BoardRentDraw | null;
  /** Turns played in the whole game. */
  turns?: number;
  /** Turn from which each player can offer a draw again. */
  drawFrom?: number[];
  cash: number[];
  pos: number[];
  alive: boolean[];
  /** The try to leave the prison each player is at (1–3), 0 = free. */
  jail: number[];
  /** "Get out of prison" cards of each player, by the deck they go back to. */
  freeCards: BoardRentDeck[][];
  /** Owner of each square, null = the bank (or nobody can own it). */
  owner: (number | null)[];
  /** Buildings on each square: 1–4 houses, 5 = hotel. */
  level: number[];
  mortgaged: boolean[];
  /** Cards still to draw, the next one first. */
  decks: Record<BoardRentDeck, number[]>;
  turn: number;
  /** Has the current player made a move this turn? */
  acted: boolean;
  /** Turns in a row each player has let pass without a move. */
  skipped: number[];
  phase: BoardRentPhase;
  /** Doubles rolled in a row this turn. */
  doubles: number;
  /** The last roll was a double: the current player rolls again. */
  again: boolean;
  dice: [number, number] | null;
  /** Number of rolls made, to animate the dice. */
  rolls: number;
  /**
   * Where the last roll (and its cards) took the player, to animate the pawn;
   * `cash` is everyone's as it starts to walk, once the prison fee is paid.
   */
  move: { player: number; from: number; hops: BoardRentHop[]; cash: number[] } | null;
  auction: BoardRentAuction | null;
  trade: BoardRentTrade | null;
  /** Who is preparing a trade, a counter-offer or a raise, so the others know why they wait. */
  writing?: number[];
  /** Offers made in the whole game, counter-offers included. */
  offers: number;
  /** Trades proposed this turn. */
  trades: number;
  debts: BoardRentDebt[];
  /** Steps to walk once the debt is paid (the prison fee after the last try). */
  stepsLeft: number;
  deadline: number | null;
  /** Time the current player had left when a trade was proposed. */
  heldMs: number | null;
  log: { id: number; event: BoardRentEvent }[];
  seq: number;
  winner: number | null;
  startedAt: number;
  endedAt: number | null;
}

/** Buildings to sell and properties to mortgage, all together. */
export interface BoardRentSale {
  houses: { at: number; count: number }[];
  mortgages: number[];
}

export type BoardRentMove =
  | { type: 'roll' | 'payJail' | 'useCard' | 'buy' | 'auction' | 'pass' | 'end' | 'cancelTrade' }
  | { type: 'bid'; amount: number }
  | { type: BoardRentEstate; at: number }
  | ({ type: 'raise' } & BoardRentSale)
  | { type: 'trade'; to: number; give: BoardRentGoods; get: BoardRentGoods }
  /** Answers a trade with another one, seen from who answers. */
  | { type: 'counter'; id: number; give: BoardRentGoods; get: BoardRentGoods }
  | { type: 'answer'; id: number; accept: boolean }
  /** Takes a pawn and colour while choosing: nobody else can have them. */
  | ({ type: 'look' } & BoardRentLook)
  /** Confirms the pawn and colour taken. */
  | { type: 'ready' }
  | { type: 'hold' | 'release' | 'offerDraw' | 'resign' }
  /** Starts or stops preparing an offer: only shown to the others. */
  | { type: 'writing'; on: boolean }
  | { type: 'answerDraw'; accept: boolean }
  | { type: 'redeemAll'; at: number[] };

/** What an owner can do to a property. */
export type BoardRentEstate = 'build' | 'sell' | 'mortgage' | 'redeem';

/** The part of the game everyone can see: enough for all the checks below. */
export type BoardRentTableState = Omit<BoardRentState, 'decks' | 'deadline' | 'heldMs' | 'startedAt' | 'endedAt'>;

const PROPERTIES = BOARD_RENT_SQUARES.flatMap((sq, i) => ('price' in sq ? [i] : []));

/** Squares of each colour. */
export const BOARD_RENT_GROUPS = BOARD_RENT_SQUARES.reduce(
  (groups, sq, i) => {
    if (sq.kind === 'street') (groups[sq.group] ??= []).push(i);
    return groups;
  },
  {} as Record<BoardRentGroup, number[]>,
);

export const boardRentProperty = (at: number) => BOARD_RENT_SQUARES[at] as BoardRentProperty;
export const isBoardRentProperty = (at: unknown): at is number => PROPERTIES.includes(at as number);

/** Squares of the same colour, or of the same kind for stations and utilities. */
export function boardRentSiblings(at: number): number[] {
  const sq = boardRentProperty(at);
  if (sq.kind === 'street') return BOARD_RENT_GROUPS[sq.group];
  return PROPERTIES.filter((i) => boardRentProperty(i).kind === sq.kind);
}

export const boardRentMortgage = (at: number) => boardRentProperty(at).price / 2;
/** Mortgage plus 10%. */
export const boardRentRedeemCost = (at: number) => Math.ceil((boardRentMortgage(at) * 11) / 10);
export const boardRentOwned = (s: BoardRentTableState, player: number) =>
  PROPERTIES.filter((i) => s.owner[i] === player);
export const boardRentHasGroup = (s: BoardRentTableState, player: number, at: number) =>
  boardRentSiblings(at).every((i) => s.owner[i] === player);

/** Are there buildings on the squares of the same colour? They block mortgages and trades. */
export const boardRentGroupBuilt = (s: BoardRentTableState, at: number) =>
  boardRentSiblings(at).some((i) => s.level[i] > 0);

/** The owner is in prison, where no rent is collected. */
export const boardRentJailed = (s: BoardRentTableState, at: number) => {
  const owner = s.owner[at];
  return owner !== null && s.jail[owner] > 0;
};

/** What rents are multiplied by now: 1 without progressive rents. */
export const boardRentTimes = (s: BoardRentTableState) => s.rentTimes ?? 1;

/** A rent of the contract, as it is paid now (rounded up). */
export const boardRentScaled = (s: BoardRentTableState, rent: number) => Math.ceil(rent * boardRentTimes(s));

/** Rent due by who stops on `at`, 0 if nobody collects it. */
export function boardRentDue(s: BoardRentTableState, at: number): number {
  const owner = s.owner[at];
  if (owner === null || s.mortgaged[at] || boardRentJailed(s, at)) return 0;
  const sq = boardRentProperty(at);
  const owned = boardRentSiblings(at).filter((i) => s.owner[i] === owner).length;
  let rent: number;
  if (sq.kind !== 'street')
    rent =
      sq.kind === 'station'
        ? BOARD_RENT_STATION_RENT[owned - 1]
        : BOARD_RENT_UTILITY_RENT[owned - 1] * (s.dice ? s.dice[0] + s.dice[1] : 0);
  else if (s.level[at] > 0) rent = sq.rent[s.level[at]];
  else rent = sq.rent[0] * (boardRentHasGroup(s, owner, at) ? 2 : 1);
  return boardRentScaled(s, rent);
}

/** Money a player can raise: cash, buildings sold at half price and mortgages. */
export function boardRentWorth(s: BoardRentTableState, player: number): number {
  return boardRentOwned(s, player).reduce((sum, i) => {
    const sq = boardRentProperty(i);
    const buildings = sq.kind === 'street' ? (s.level[i] * sq.build) / 2 : 0;
    return sum + buildings + (s.mortgaged[i] ? 0 : boardRentMortgage(i));
  }, s.cash[player]);
}

/** Who has to move, null while everyone bids (or the game is over). */
export function boardRentActor(s: BoardRentTableState): number | null {
  if (s.phase === 'over' || s.phase === 'pick' || s.draw) return null;
  if (s.trade) return s.trade.to;
  if (s.phase === 'auction') return null;
  return s.phase === 'debt' ? s.debts[0].player : s.turn;
}

/** Can `player` prepare an offer now: a raise, a counter-offer or a new trade? */
export function boardRentCanWrite(s: BoardRentTableState, player: number): boolean {
  if (!s.alive[player] || s.draw) return false;
  if (s.trade) return s.trade.to === player && s.trade.counters < BOARD_RENT_MAX_COUNTERS;
  if (s.phase === 'auction') return s.auction!.active[player] && s.auction!.bidder !== player;
  return (s.phase === 'roll' || s.phase === 'end') && s.turn === player && s.trades < BOARD_RENT_MAX_TRADES;
}

/** Why `player` can't do this to the property `at` now, or null. */
export function boardRentEstateError(
  s: BoardRentTableState,
  player: number,
  type: BoardRentEstate,
  at: number,
): string | null {
  if (boardRentActor(s) !== player || s.trade) return msg("It's not your turn");
  const spending = type === 'build' || type === 'redeem';
  if (spending && s.phase !== 'roll' && s.phase !== 'end') return msg("You can't do that now");
  if (s.owner[at] !== player) return msg("It's not your property");
  const sq = boardRentProperty(at);
  if (type === 'mortgage') {
    if (s.mortgaged[at]) return msg("It's already mortgaged");
    return boardRentGroupBuilt(s, at) ? msg('Sell the houses of the group first') : null;
  }
  if (type === 'redeem') {
    if (!s.mortgaged[at]) return msg("It's not mortgaged");
    return s.cash[player] < boardRentRedeemCost(at) ? msg("You don't have enough money") : null;
  }
  if (sq.kind !== 'street') return msg("You can't build here");
  const levels = boardRentSiblings(at).map((i) => s.level[i]);
  if (type === 'sell') {
    if (s.level[at] === 0) return msg('There are no houses to sell');
    return s.level[at] < Math.max(...levels) ? msg('Sell evenly across the group') : null;
  }
  if (!boardRentHasGroup(s, player, at)) return msg('You need the whole group');
  if (boardRentSiblings(at).some((i) => s.mortgaged[i])) return msg('A property of the group is mortgaged');
  if (s.level[at] === BOARD_RENT_HOTEL) return msg("There's already a hotel");
  if (s.landing) {
    // Stopped there in this turn: at the start of the next one, the last move is somebody else's.
    if (s.pos[player] !== at || s.move?.player !== player) return msg('You can only build where you have just stopped');
  } else if (s.level[at] > Math.min(...levels)) return msg('Build evenly across the group');
  return s.cash[player] < sq.build ? msg("You don't have enough money") : null;
}

/**
 * The table after selling and mortgaging everything in `sale`, or why it can't
 * be done. The order of the list doesn't matter: buildings go first, evenly.
 */
export function boardRentSell(
  s: BoardRentTableState,
  player: number,
  { houses, mortgages }: BoardRentSale,
): { error: string } | { error: null; amount: number; level: number[]; mortgaged: boolean[] } {
  if (!houses.length && !mortgages.length) return { error: msg('Choose what to sell or mortgage') };
  const after = { ...s, level: s.level.slice(), mortgaged: s.mortgaged.slice() };
  let amount = 0;
  const left = houses.flatMap(({ at, count }) => Array<number>(count).fill(at));
  while (left.length) {
    const next = left.findIndex((at) => boardRentEstateError(after, player, 'sell', at) === null);
    if (next < 0) return { error: boardRentEstateError(after, player, 'sell', left[0])! };
    const [at] = left.splice(next, 1);
    after.level[at]--;
    amount += (boardRentProperty(at) as BoardRentStreet).build / 2;
  }
  for (const at of mortgages) {
    const error = boardRentEstateError(after, player, 'mortgage', at);
    if (error) return { error };
    after.mortgaged[at] = true;
    amount += boardRentMortgage(at);
  }
  return { error: null, amount, level: after.level, mortgaged: after.mortgaged };
}

/** Pawns to choose from. */
export const boardRentPawns = (s: BoardRentTableState) => BOARD_RENT_THEMES[s.theme ?? 'classic'].pawns;

/** Pawn and colour of a player: by default, those of their place in the order. */
export const boardRentLook = (s: BoardRentTableState, player: number): BoardRentLook =>
  s.looks?.[player] ?? { pawn: player, color: player };

/** Why `player` can't take this pawn and colour, or null. */
export function boardRentLookError(s: BoardRentTableState, player: number, look: BoardRentLook): string | null {
  if (s.phase !== 'pick') return msg("You can't do that now");
  if (s.ready?.[player]) return msg("You've already chosen");
  // Taken as soon as somebody picks it, even before confirming.
  const taken = s.players.map((_, i) => i).filter((i) => i !== player);
  if (taken.some((i) => boardRentLook(s, i).pawn === look.pawn)) return msg('Pawn already chosen by another player');
  if (taken.some((i) => boardRentLook(s, i).color === look.color))
    return msg('Colour already chosen by another player');
  return null;
}

/** Cost of lifting all these mortgages together, or why it can't be done. */
export function boardRentRedeemAll(
  s: BoardRentTableState,
  player: number,
  at: readonly number[],
): { error: string } | { error: null; amount: number } {
  if (!at.length) return { error: msg('Choose the mortgages to lift') };
  if (new Set(at).size !== at.length) return { error: msg('Invalid move') };
  for (const i of at) {
    const error = boardRentEstateError(s, player, 'redeem', i);
    // The money is checked on the total, below.
    if (error && error !== msg("You don't have enough money")) return { error };
  }
  const amount = at.reduce((sum, i) => sum + boardRentRedeemCost(i), 0);
  return amount > s.cash[player] ? { error: msg("You don't have enough money") } : { error: null, amount };
}

/** Why `player` can't offer a draw now, or null. */
export function boardRentDrawError(s: BoardRentTableState, player: number): string | null {
  if (s.phase !== 'roll' && s.phase !== 'end') return msg("You can't do that now");
  if (s.trade || s.draw || s.debts.length) return msg("You can't do that now");
  if (!s.alive[player]) return msg("You're out of the game");
  const from = s.drawFrom?.[player] ?? 0;
  return (s.turns ?? 0) < from ? msg('You offered a draw recently: wait a few turns') : null;
}

/** Why a trade can't be made, or null. */
export function boardRentTradeError(s: BoardRentTableState, t: Omit<BoardRentTrade, 'id' | 'counters'>): string | null {
  if (t.to === t.from || !s.alive[t.to]) return msg('Choose another player');
  for (const [player, goods] of [
    [t.from, t.give],
    [t.to, t.get],
  ] as const) {
    if (goods.cash > s.cash[player]) return msg("There isn't enough money for the trade");
    if (goods.freeCards > s.freeCards[player].length) return msg('Invalid trade');
    if (goods.properties.some((i) => s.owner[i] !== player)) return msg('Invalid trade');
    if (goods.properties.some((i) => boardRentGroupBuilt(s, i))) return msg('Sell the houses of the group first');
    if (!goods.cash && !goods.freeCards && !goods.properties.length) return msg('Each side must give something');
  }
  return null;
}

/** Least amount of the next bid. */
export const boardRentNextBid = (a: BoardRentAuction) => a.bid + BOARD_RENT_MIN_RAISE;

const fail = (error: string): MoveCheck<BoardRentMove> => ({ ok: false, error });
const ok = (move: BoardRentMove): MoveCheck<BoardRentMove> => ({ ok: true, move });

/** A side of a trade from outside, or null if it makes no sense. */
function cleanGoods(raw: unknown): BoardRentGoods | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { cash, properties, freeCards } = raw as Record<string, unknown>;
  const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
  if (!count(cash) || !count(freeCards) || !Array.isArray(properties)) return null;
  if (properties.length > PROPERTIES.length || !properties.every(isBoardRentProperty)) return null;
  if (new Set(properties).size !== properties.length) return null;
  return { cash, properties: properties.slice(), freeCards };
}

/** A list of things to sell from outside, or null if it makes no sense. */
function cleanSale(raw: Record<string, unknown>): BoardRentSale | null {
  const { houses, mortgages } = raw;
  if (!Array.isArray(houses) || !Array.isArray(mortgages)) return null;
  if (houses.length > PROPERTIES.length || mortgages.length > PROPERTIES.length) return null;
  if (!mortgages.every(isBoardRentProperty)) return null;
  const sales: BoardRentSale['houses'] = [];
  for (const house of houses as unknown[]) {
    if (typeof house !== 'object' || house === null) return null;
    const { at, count } = house as Record<string, unknown>;
    if (!isBoardRentProperty(at) || !Number.isInteger(count)) return null;
    if ((count as number) < 1 || (count as number) > BOARD_RENT_HOTEL) return null;
    sales.push({ at, count: count as number });
  }
  return { houses: sales, mortgages: mortgages.slice() };
}

/** The state is plain JSON. */
const clone = (s: BoardRentState): BoardRentState => JSON.parse(JSON.stringify(s));

// The functions below change the (copied) state in place.

function note(s: BoardRentState, event: BoardRentEvent) {
  s.log.push({ id: ++s.seq, event });
  if (s.log.length > LOG_SIZE) s.log.shift();
}

/** Starts a phase, with its time limit. */
function enter(s: BoardRentState, phase: BoardRentPhase, now: number) {
  s.phase = phase;
  if (phase === 'over') s.deadline = null;
  else if (phase === 'pick') s.deadline = now + BOARD_RENT_PICK_MS;
  else if (phase === 'auction') s.deadline = now + BOARD_RENT_BID_MS;
  else s.deadline = s.timer ? now + s.timer * 1000 : null;
}

function nextTurn(s: BoardRentState, now: number) {
  const me = s.turn;
  if (s.alive[me]) {
    s.skipped[me] = s.acted ? 0 : s.skipped[me] + 1;
    if (s.skipped[me] >= BOARD_RENT_MAX_SKIPS) bankrupt(s, me, null);
    if (s.winner !== null) return;
  }
  s.acted = false;
  s.turns = (s.turns ?? 0) + 1;
  do s.turn = (s.turn + 1) % s.players.length;
  while (!s.alive[s.turn]);
  s.doubles = 0;
  s.again = false;
  s.trades = 0;
  s.stepsLeft = 0;
  enter(s, 'roll', now);
}

/** Goes on once nothing is left to settle on the square. */
function proceed(s: BoardRentState, now: number) {
  settle(s);
  if (s.phase === 'over') return;
  if (s.debts.length) enter(s, 'debt', now);
  else if (!s.alive[s.turn]) nextTurn(s, now);
  else if (s.stepsLeft) {
    const steps = s.stepsLeft;
    s.stepsLeft = 0;
    s.move!.cash = s.cash.slice();
    walk(s, steps, now);
  } else enter(s, s.again ? 'roll' : 'end', now);
}

const freeCardOf = (deck: BoardRentDeck) => BOARD_RENT_CARDS[deck].findIndex((c) => c.effect.kind === 'free');

/** A player who can't pay leaves everything to the creditor, or to the bank. */
function bankrupt(s: BoardRentState, player: number, creditor: number | null) {
  note(s, { kind: 'bankrupt', player, to: creditor });
  remove(s, player, creditor);
}

/** `player` is out of the game: what they have goes to the creditor (or to the bank). */
function remove(s: BoardRentState, player: number, creditor: number | null) {
  const to = s.inherit ? creditor : null;
  for (const i of boardRentOwned(s, player)) {
    const sq = boardRentProperty(i);
    if (sq.kind === 'street') s.cash[player] += (s.level[i] * sq.build) / 2;
    s.level[i] = 0;
    s.owner[i] = to;
    if (to === null) s.mortgaged[i] = false;
  }
  if (to === null) {
    for (const deck of s.freeCards[player]) s.decks[deck].push(freeCardOf(deck));
  } else {
    s.cash[to] += s.cash[player];
    s.freeCards[to].push(...s.freeCards[player]);
  }
  s.cash[player] = 0;
  s.freeCards[player] = [];
  s.jail[player] = 0;
  s.alive[player] = false;
  if (s.alive.filter(Boolean).length > 1) {
    raiseRents(s);
    return;
  }
  s.winner = s.alive.indexOf(true);
  s.debts = [];
  s.phase = 'over';
  s.deadline = null;
  s.endedAt = Date.now();
}

/** With progressive rents, raises them once every player still in has completed enough laps. */
function raiseRents(s: BoardRentState) {
  if (!s.progressive || !s.laps) return;
  const laps = Math.min(...s.laps.filter((_, i) => s.alive[i]));
  const step = BOARD_RENT_RENT_STEPS.find((r) => laps >= r.laps);
  if (!step || step.times <= boardRentTimes(s)) return;
  s.rentTimes = step.times;
  note(s, { kind: 'rents', laps: step.laps, times: step.times });
}

/** Takes money from a player: at once, as a debt to settle, or with the bankruptcy. */
function charge(s: BoardRentState, player: number, to: number | null, amount: number) {
  if (s.cash[player] >= amount) {
    s.cash[player] -= amount;
    if (to !== null) s.cash[to] += amount;
  } else if (boardRentWorth(s, player) < amount) bankrupt(s, player, to);
  else s.debts.push({ player, to, amount });
}

/** Pays the debts that can be paid by now; who can't raise the money any more is bankrupt. */
function settle(s: BoardRentState) {
  while (s.debts.length) {
    const { player, to, amount } = s.debts[0];
    if (s.alive[player] && s.cash[player] < amount && boardRentWorth(s, player) >= amount) return;
    s.debts.shift();
    if (s.alive[player]) charge(s, player, to, amount);
  }
}

function toJail(s: BoardRentState) {
  const me = s.turn;
  s.pos[me] = BOARD_RENT_JAIL;
  s.jail[me] = 1;
  s.again = false;
  s.move!.hops.push({ to: BOARD_RENT_JAIL, walk: false });
  note(s, { kind: 'jailed', player: me });
}

/** Moves the current player forward, collecting at the start, and applies the square. */
function walk(s: BoardRentState, steps: number, now: number, sentTo?: 'station' | 'utility') {
  const me = s.turn;
  const to = s.pos[me] + steps;
  s.pos[me] = to % BOARD_RENT_SQUARES.length;
  s.move!.hops.push({ to: s.pos[me], walk: true });
  if (to >= BOARD_RENT_SQUARES.length) {
    s.cash[me] += BOARD_RENT_SALARY;
    note(s, { kind: 'salary', player: me });
    if (s.laps) {
      s.laps[me]++;
      raiseRents(s);
    }
  }
  land(s, now, sentTo);
}

/** Dice thrown only to know the rent of a utility. */
function throwRent(s: BoardRentState): number {
  const dice: [number, number] = [die(), die()];
  note(s, { kind: 'throw', player: s.turn, dice });
  return boardRentScaled(s, (dice[0] + dice[1]) * BOARD_RENT_UTILITY_RENT[1]);
}

/** Applies the square where the current player stopped; a card that sends there (`sentTo`) changes the rent. */
function land(s: BoardRentState, now: number, sentTo?: 'station' | 'utility') {
  const me = s.turn;
  const at = s.pos[me];
  const sq = BOARD_RENT_SQUARES[at];
  switch (sq.kind) {
    case 'street':
    case 'station':
    case 'utility': {
      const owner = s.owner[at];
      if (owner === null) {
        enter(s, 'buy', now);
        return;
      }
      const due = owner === me ? 0 : boardRentDue(s, at);
      if (due) {
        const amount = sentTo === 'utility' ? throwRent(s) : due * (sentTo === 'station' ? 2 : 1);
        note(s, { kind: 'rent', player: me, to: owner, at, amount });
        charge(s, me, owner, amount);
      } else if (owner !== me && !s.mortgaged[at] && boardRentJailed(s, at))
        note(s, { kind: 'spared', player: me, to: owner, at });
      break;
    }
    case 'tax':
      note(s, { kind: 'tax', player: me, at, amount: sq.amount });
      charge(s, me, null, sq.amount);
      break;
    case 'card':
      drawCard(s, sq.deck, now);
      return;
    case 'goToJail':
      toJail(s);
      break;
  }
  proceed(s, now);
}

/** Money a card gives to each player, or takes from them. */
function cardGains(s: BoardRentState, effect: BoardRentEffect): number[] {
  const me = s.turn;
  const others = s.alive.filter(Boolean).length - 1;
  const each = (mine: number, theirs: number) => s.alive.map((on, i) => (i === me ? mine : on ? theirs : 0));
  switch (effect.kind) {
    case 'cash':
      return each(effect.amount, 0);
    case 'collect':
      return each(effect.amount * others, -effect.amount);
    case 'treat':
      return each(-effect.amount * others, effect.amount);
    case 'repairs': {
      const levels = boardRentOwned(s, me).map((i) => s.level[i]);
      const hotels = levels.filter((l) => l === BOARD_RENT_HOTEL).length;
      const houses = levels.reduce((sum, l) => sum + (l < BOARD_RENT_HOTEL ? l : 0), 0);
      // Not -0, when there is nothing to repair.
      return each(0 - (houses * effect.house + hotels * effect.hotel), 0);
    }
    default:
      return each(0, 0);
  }
}

function drawCard(s: BoardRentState, deck: BoardRentDeck, now: number) {
  const me = s.turn;
  const card = s.decks[deck].shift()!;
  const { effect } = BOARD_RENT_CARDS[deck][card];
  const gains = cardGains(s, effect);
  note(s, { kind: 'card', player: me, deck, card, gains });
  if (effect.kind === 'free') s.freeCards[me].push(deck);
  else s.decks[deck].push(card);
  const size = BOARD_RENT_SQUARES.length;
  switch (effect.kind) {
    case 'cash':
      if (effect.amount > 0) s.cash[me] += effect.amount;
      else charge(s, me, null, -effect.amount);
      break;
    case 'collect':
      for (let i = 0; i < s.players.length && s.phase !== 'over'; i++)
        if (i !== me && s.alive[i]) charge(s, i, me, effect.amount);
      break;
    case 'treat':
      for (let i = 0; i < s.players.length && s.alive[me]; i++)
        if (i !== me && s.alive[i]) charge(s, me, i, effect.amount);
      break;
    case 'repairs':
      charge(s, me, null, -gains[me]);
      break;
    case 'goTo':
      walk(s, (effect.to - s.pos[me] + size) % size, now);
      return;
    case 'nextStation':
    case 'nextUtility': {
      const kind = effect.kind === 'nextStation' ? 'station' : 'utility';
      let steps = 1;
      while (BOARD_RENT_SQUARES[(s.pos[me] + steps) % size].kind !== kind) steps++;
      walk(s, steps, now, kind);
      return;
    }
    case 'back':
    case 'backTo':
      s.pos[me] = effect.kind === 'back' ? (s.pos[me] - effect.steps + size) % size : effect.to;
      s.move!.hops.push({ to: s.pos[me], walk: false });
      land(s, now);
      return;
    case 'jail':
      toJail(s);
      break;
  }
  proceed(s, now);
}

function leaveJail(s: BoardRentState, how: 'double' | 'fee' | 'card') {
  s.jail[s.turn] = 0;
  note(s, { kind: 'freed', player: s.turn, how });
}

function rollDice(s: BoardRentState, dice: [number, number], now: number) {
  const me = s.turn;
  const double = dice[0] === dice[1];
  const total = dice[0] + dice[1];
  s.dice = dice;
  s.rolls++;
  s.move = { player: me, from: s.pos[me], hops: [], cash: s.cash.slice() };
  if (s.jail[me] && !double && s.jail[me] < BOARD_RENT_JAIL_TRIES) {
    s.jail[me]++;
    note(s, { kind: 'stuck', player: me, dice });
    enter(s, 'end', now);
    return;
  }
  note(s, { kind: 'roll', player: me, dice, at: (s.pos[me] + total) % BOARD_RENT_SQUARES.length });
  if (s.jail[me]) {
    // A double frees the player, but gives no other roll; after the last try the fee is due.
    s.again = false;
    leaveJail(s, double ? 'double' : 'fee');
    s.stepsLeft = total;
    if (!double) charge(s, me, null, BOARD_RENT_JAIL_FEE);
    proceed(s, now);
    return;
  }
  s.again = double;
  s.doubles = double ? s.doubles + 1 : 0;
  if (s.doubles < 3) return walk(s, total, now);
  toJail(s);
  proceed(s, now);
}

function startAuction(s: BoardRentState, now: number) {
  const at = s.pos[s.turn];
  s.auction = { at, bid: 0, bidder: null, active: s.alive.slice() };
  note(s, { kind: 'auction', at });
  enter(s, 'auction', now);
  dropPoor(s, now);
}

/** Who can't afford the next bid is out of the auction, which ends when nobody is left to bid. */
function dropPoor(s: BoardRentState, now: number) {
  const a = s.auction!;
  a.active = a.active.map((on, i) => on && (i === a.bidder || s.cash[i] >= boardRentNextBid(a)));
  if (!a.active.some((on, i) => on && i !== a.bidder)) closeAuction(s, now);
}

/** The auction's time goes on from where it was stopped. */
function release(s: BoardRentState, now: number) {
  const a = s.auction!;
  if (a.holder === null || a.holder === undefined) return;
  s.deadline = now + (a.left ?? BOARD_RENT_BID_MS);
  a.holder = null;
  a.left = null;
}

function closeAuction(s: BoardRentState, now: number) {
  const { at, bid, bidder } = s.auction!;
  s.auction = null;
  if (bidder === null) note(s, { kind: 'unsold', at });
  else {
    s.cash[bidder] -= bid;
    s.owner[at] = bidder;
    note(s, { kind: 'won', player: bidder, at, amount: bid });
  }
  proceed(s, now);
}

function applyEstate(s: BoardRentState, player: number, type: BoardRentEstate, at: number, now: number) {
  const sq = boardRentProperty(at);
  if (sq.kind === 'street' && (type === 'build' || type === 'sell')) {
    s.cash[player] += type === 'build' ? -sq.build : sq.build / 2;
    s.level[at] += type === 'build' ? 1 : -1;
    note(s, { kind: type, player, at, level: s.level[at] });
  } else if (type === 'mortgage' || type === 'redeem') {
    const amount = type === 'mortgage' ? boardRentMortgage(at) : boardRentRedeemCost(at);
    s.cash[player] += type === 'mortgage' ? amount : -amount;
    s.mortgaged[at] = type === 'mortgage';
    note(s, { kind: type, player, at, amount });
  }
  payDebt(s, player, now);
}

/** A debt is paid as soon as there is enough money. */
function payDebt(s: BoardRentState, player: number, now: number) {
  if (s.phase === 'debt' && s.cash[player] >= s.debts[0].amount) proceed(s, now);
}

function applySale(s: BoardRentState, player: number, sale: BoardRentSale, now: number) {
  const sold = boardRentSell(s, player, sale);
  if (sold.error !== null) return;
  const { amount, level, mortgaged } = sold;
  const houses = sale.houses.reduce((sum, { count }) => sum + count, 0);
  s.cash[player] += amount;
  s.level = level;
  s.mortgaged = mortgaged;
  note(s, { kind: 'raise', player, houses, mortgages: sale.mortgages, amount });
  payDebt(s, player, now);
}

/** The trade is over: the current player's time starts again from where it was. */
function closeTrade(s: BoardRentState, accept: boolean, now: number) {
  const { from, to, give, get } = s.trade!;
  s.trade = null;
  s.deadline = s.heldMs === null ? null : now + s.heldMs;
  s.heldMs = null;
  note(s, { kind: accept ? 'trade' : 'refused', player: from, to });
  if (!accept) return;
  for (const [a, b, goods] of [
    [from, to, give],
    [to, from, get],
  ] as const) {
    s.cash[a] -= goods.cash;
    s.cash[b] += goods.cash;
    for (const i of goods.properties) s.owner[i] = b;
  }
  const given = s.freeCards[from].splice(0, give.freeCards);
  const got = s.freeCards[to].splice(0, get.freeCards);
  s.freeCards[to].push(...given);
  s.freeCards[from].push(...got);
}

const die = () => 1 + randomInt(6);

/** Everyone has chosen: the game starts. */
function startPlaying(s: BoardRentState, now: number) {
  s.ready = undefined;
  enter(s, 'roll', now);
}

/** The draw offer is over: the game ends, or goes on from where it was. */
function closeDraw(s: BoardRentState, passed: boolean, now: number) {
  const { from } = s.draw!;
  s.draw = null;
  if (passed) {
    note(s, { kind: 'drawn', player: from });
    s.debts = [];
    s.phase = 'over';
    s.deadline = null;
    s.endedAt = now;
    return;
  }
  note(s, { kind: 'drawRefused', player: from });
  s.deadline = s.heldMs === null ? null : now + s.heldMs;
  s.heldMs = null;
}

/** Closes the draw offer once the answers of who is still in decide it. */
function countDraw(s: BoardRentState, now: number) {
  const { from, accepted } = s.draw!;
  const answers = accepted.filter((_, i) => s.alive[i] && i !== from);
  const yes = answers.filter((a) => a === true).length + 1;
  const no = answers.filter((a) => a === false).length;
  const passed = s.alive[from] ? drawVerdict(yes, no, answers.length + 1) : false;
  if (passed !== null) closeDraw(s, passed, now);
}

const isOver = (s: BoardRentState) => s.phase === 'over';

/** `me` gives up: everything goes to the bank, and the others go on from where the game was. */
function resign(s: BoardRentState, me: number, now: number) {
  note(s, { kind: 'resigned', player: me });
  if (s.trade && (s.trade.from === me || s.trade.to === me)) closeTrade(s, false, now);
  const owing = s.debts.at(0)?.player === me;
  s.debts = s.debts.filter((d) => d.player !== me).map((d) => (d.to === me ? { ...d, to: null } : d));
  remove(s, me, null);
  if (isOver(s)) {
    s.auction = null;
    s.draw = null;
    return;
  }
  if (s.auction) {
    const a = s.auction;
    if (a.holder === me) release(s, now);
    a.active[me] = false;
    if (a.bidder === me) {
      // Nobody holds the best bid any more: the auction starts again.
      s.auction = { at: a.at, bid: 0, bidder: null, active: s.alive.slice() };
      enter(s, 'auction', now);
    }
    dropPoor(s, now);
    return;
  }
  if (owing) return proceed(s, now);
  if (s.draw) countDraw(s, now);
  if (isOver(s) || s.turn !== me) return;
  const until = s.draw ? s.deadline : null;
  nextTurn(s, now);
  if (!s.draw) return;
  // The offer is still open: the new turn's time waits for it.
  s.heldMs = s.deadline === null ? null : s.deadline - now;
  s.deadline = until;
}

/**
 * Gives half of the properties, drawn at random, to the players for free: the
 * same number each, so a few may stay with the bank.
 */
function dealHalf(s: BoardRentState) {
  const each = Math.floor(Math.floor(PROPERTIES.length / 2) / s.players.length);
  const drawn = shuffle(PROPERTIES.slice());
  s.players.forEach((_, player) => {
    const properties = drawn.splice(0, each).sort((a, b) => a - b);
    for (const i of properties) s.owner[i] = player;
    note(s, { kind: 'dealt', player, properties });
  });
}

/** Rolls the given dice for the current player (the game rolls random ones). */
export function boardRentRoll(prev: BoardRentState, dice: [number, number], now = Date.now()): BoardRentState {
  const s = clone(prev);
  rollDice(s, dice, now);
  return s;
}

export const boardrent: TurnBasedGame<BoardRentState, BoardRentMove> = {
  id: 'boardrent',
  minPlayers: 2,
  maxPlayers: 6,
  options: BOARD_RENT_OPTIONS,

  setup(players, options?: GameOptions) {
    // The order of play is drawn at random.
    const list = shuffle(players.slice(0, 6));
    const deck = (d: BoardRentDeck) => shuffle(BOARD_RENT_CARDS[d].map((_, i) => i));
    const now = Date.now();
    const s: BoardRentState = {
      players: list,
      theme: isBoardRentTheme(options?.theme) ? options.theme : 'classic',
      timer: options?.timer === '30' || options?.timer === '60' ? Number(options.timer) : 0,
      inherit: options?.bankruptcy !== 'bank',
      landing: options?.building === 'landing',
      progressive: options?.progressive === true,
      looks: list.map((_, i) => ({ pawn: i, color: i })),
      ready: list.map(() => false),
      draw: null,
      turns: 0,
      drawFrom: list.map(() => 0),
      laps: list.map(() => 0),
      rentTimes: 1,
      cash: list.map(() => BOARD_RENT_CASH),
      pos: list.map(() => 0),
      alive: list.map(() => true),
      jail: list.map(() => 0),
      freeCards: list.map(() => []),
      owner: BOARD_RENT_SQUARES.map(() => null),
      level: BOARD_RENT_SQUARES.map(() => 0),
      mortgaged: BOARD_RENT_SQUARES.map(() => false),
      decks: { chance: deck('chance'), chest: deck('chest') },
      turn: 0,
      acted: false,
      skipped: list.map(() => 0),
      phase: 'pick',
      doubles: 0,
      again: false,
      dice: null,
      rolls: 0,
      move: null,
      auction: null,
      trade: null,
      offers: 0,
      trades: 0,
      debts: [],
      stepsLeft: 0,
      deadline: null,
      heldMs: null,
      log: [],
      seq: 0,
      winner: null,
      startedAt: now,
      endedAt: null,
    };
    if (options?.dealHalf === true) dealHalf(s);
    enter(s, 'pick', now);
    return s;
  },

  currentPlayer(s) {
    const actor = boardRentActor(s);
    return actor === null ? null : s.players[actor];
  },

  checkMove(s, move, player) {
    if (s.phase === 'over') return fail(msg('The game is over'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg("You're not playing in this game"));
    if (!s.alive[me]) return fail(msg("You're out of the game"));
    if (typeof move !== 'object' || move === null) return fail(msg('Invalid move'));
    const m = move as Record<string, unknown>;

    // Never refused: it may cross with a move that has just closed the offer.
    if (m.type === 'writing') return ok({ type: 'writing', on: m.on === true && boardRentCanWrite(s, me) });

    if (s.phase === 'pick') {
      if (m.type === 'ready') return s.ready?.[me] ? fail(msg("You've already chosen")) : ok({ type: 'ready' });
      if (m.type !== 'look') return fail(msg('Choose pawn and colour first'));
      const look = { pawn: m.pawn, color: m.color };
      const inRange = (v: unknown, n: number): v is number =>
        Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
      if (!inRange(look.pawn, boardRentPawns(s)) || !inRange(look.color, BOARD_RENT_COLORS))
        return fail(msg('Invalid move'));
      const chosen = { pawn: look.pawn, color: look.color };
      const error = boardRentLookError(s, me, chosen);
      return error ? fail(error) : ok({ type: 'look', ...chosen });
    }

    if (m.type === 'resign') return ok({ type: 'resign' });

    if (s.draw) {
      if (me === s.draw.from || s.draw.accepted[me] !== null)
        return fail(msg('Wait for the answers to the draw offer'));
      if (m.type !== 'answerDraw' || typeof m.accept !== 'boolean') return fail(msg('Answer the draw offer first'));
      return ok({ type: 'answerDraw', accept: m.accept });
    }

    if (m.type === 'offerDraw') {
      const error = boardRentDrawError(s, me);
      return error ? fail(error) : ok({ type: 'offerDraw' });
    }

    if (s.trade) {
      if (m.type === 'cancelTrade' && me === s.trade.from) return ok({ type: 'cancelTrade' });
      if (me !== s.trade.to) return fail(msg('Wait for the answer to the trade'));
      if ((m.type === 'counter' || m.type === 'answer') && m.id !== s.trade.id)
        return fail(msg('The offer is no longer there'));
      if (m.type === 'counter') {
        if (s.trade.counters >= BOARD_RENT_MAX_COUNTERS)
          return fail(msg('Too many counter-offers: you can only accept or refuse'));
        const give = cleanGoods(m.give);
        const get = cleanGoods(m.get);
        if (!give || !get) return fail(msg('Invalid trade'));
        const error = boardRentTradeError(s, { from: me, to: s.trade.from, give, get });
        return error ? fail(error) : ok({ type: 'counter', id: s.trade.id, give, get });
      }
      if (m.type !== 'answer' || typeof m.accept !== 'boolean') return fail(msg('Answer the trade first'));
      return ok({ type: 'answer', id: s.trade.id, accept: m.accept });
    }

    if (s.phase === 'auction') {
      const a = s.auction!;
      if (!a.active[me]) return fail(msg("You're out of the auction"));
      if (me === a.bidder) return fail(msg('The highest bid is already yours'));
      const holder = a.holder ?? null;
      if (m.type === 'release') return holder === me ? ok({ type: 'release' }) : fail(msg('Invalid move'));
      if (m.type === 'hold') {
        if (holder !== null) return fail(msg('Another player is already raising'));
        if (a.held?.[me]) return fail(msg('You have already stopped the time for this bid'));
        return ok({ type: 'hold' });
      }
      if (m.type === 'pass') return ok({ type: 'pass' });
      // The time is stopped for who is raising: the others wait for their bid.
      if (holder !== null && holder !== me) return fail(msg('Another player is already raising'));
      if (m.type !== 'bid' || !Number.isSafeInteger(m.amount)) return fail(msg('Invalid move'));
      const amount = m.amount as number;
      if (amount < boardRentNextBid(a)) return fail(msg('Bid too low'));
      if (amount > s.cash[me]) return fail(msg("You don't have enough money"));
      return ok({ type: 'bid', amount });
    }

    if (boardRentActor(s) !== me) return fail(msg("It's not your turn"));
    const notNow = fail(msg("You can't do that now"));
    switch (m.type) {
      case 'build':
      case 'sell':
      case 'mortgage':
      case 'redeem': {
        if (!isBoardRentProperty(m.at)) return fail(msg('Invalid move'));
        const error = boardRentEstateError(s, me, m.type, m.at);
        return error ? fail(error) : ok({ type: m.type, at: m.at });
      }
      case 'redeemAll': {
        if (!Array.isArray(m.at) || m.at.length > PROPERTIES.length || !m.at.every(isBoardRentProperty))
          return fail(msg('Invalid move'));
        const at = m.at.slice();
        const { error } = boardRentRedeemAll(s, me, at);
        return error === null ? ok({ type: 'redeemAll', at }) : fail(error);
      }
      case 'raise': {
        const sale = cleanSale(m);
        if (!sale) return fail(msg('Invalid move'));
        const { error } = boardRentSell(s, me, sale);
        return error === null ? ok({ type: 'raise', ...sale }) : fail(error);
      }
      case 'roll':
        return s.phase === 'roll' ? ok({ type: 'roll' }) : notNow;
      case 'payJail':
        if (s.phase !== 'roll' || !s.jail[me]) return notNow;
        return s.cash[me] < BOARD_RENT_JAIL_FEE ? fail(msg("You don't have enough money")) : ok({ type: 'payJail' });
      case 'useCard':
        return s.phase === 'roll' && s.jail[me] && s.freeCards[me].length ? ok({ type: 'useCard' }) : notNow;
      case 'buy':
        if (s.phase !== 'buy') return notNow;
        return s.cash[me] < boardRentProperty(s.pos[me]).price
          ? fail(msg("You don't have enough money"))
          : ok({ type: 'buy' });
      case 'auction':
        return s.phase === 'buy' ? ok({ type: 'auction' }) : notNow;
      case 'end':
        return s.phase === 'end' ? ok({ type: 'end' }) : notNow;
      case 'trade': {
        if (s.phase !== 'roll' && s.phase !== 'end') return notNow;
        if (s.trades >= BOARD_RENT_MAX_TRADES) return fail(msg("You've already proposed too many trades this turn"));
        const give = cleanGoods(m.give);
        const get = cleanGoods(m.get);
        if (!give || !get || !Number.isInteger(m.to)) return fail(msg('Invalid trade'));
        const to = m.to as number;
        const error = boardRentTradeError(s, { from: me, to, give, get });
        return error ? fail(error) : ok({ type: 'trade', to, give, get });
      }
      default:
        return fail(msg('Invalid move'));
    }
  },

  isStatus: (move) => move.type === 'writing',

  applyMove(prev, move, player) {
    const s = clone(prev);
    const me = s.players.indexOf(player);
    const now = Date.now();
    if (move.type === 'writing') {
      const others = (s.writing ?? []).filter((i) => i !== me);
      s.writing = move.on ? [...others, me] : others;
      return s;
    }
    // Who is still preparing an offer says so again.
    s.writing = [];
    if (me === s.turn) s.acted = true;
    switch (move.type) {
      case 'roll':
        rollDice(s, [die(), die()], now);
        break;
      case 'payJail':
        s.cash[me] -= BOARD_RENT_JAIL_FEE;
        leaveJail(s, 'fee');
        break;
      case 'useCard': {
        const deck = s.freeCards[me].shift()!;
        s.decks[deck].push(freeCardOf(deck));
        leaveJail(s, 'card');
        break;
      }
      case 'buy': {
        const at = s.pos[me];
        const amount = boardRentProperty(at).price;
        s.cash[me] -= amount;
        s.owner[at] = me;
        note(s, { kind: 'buy', player: me, at, amount });
        proceed(s, now);
        break;
      }
      case 'auction':
        startAuction(s, now);
        break;
      case 'bid':
        s.auction!.bid = move.amount;
        s.auction!.bidder = me;
        s.auction!.holder = null;
        s.auction!.left = null;
        s.auction!.held = s.players.map(() => false);
        enter(s, 'auction', now);
        dropPoor(s, now);
        break;
      case 'pass':
        if (s.auction!.holder === me) release(s, now);
        s.auction!.active[me] = false;
        dropPoor(s, now);
        break;
      case 'hold': {
        const a = s.auction!;
        a.holder = me;
        a.left = Math.max(0, (s.deadline ?? now) - now);
        a.held = (a.held ?? s.players.map(() => false)).map((h, i) => h || i === me);
        s.deadline = now + BOARD_RENT_HOLD_MS;
        break;
      }
      case 'release':
        release(s, now);
        break;
      case 'look':
        s.looks![me] = { pawn: move.pawn, color: move.color };
        break;
      case 'ready':
        s.ready![me] = true;
        if (s.players.every((_, i) => s.ready![i])) startPlaying(s, now);
        break;
      case 'offerDraw':
        s.draw = { from: me, accepted: s.players.map(() => null) };
        s.drawFrom = (s.drawFrom ?? s.players.map(() => 0)).map((t, i) =>
          i === me ? (s.turns ?? 0) + BOARD_RENT_DRAW_GAP : t,
        );
        note(s, { kind: 'drawOffer', player: me });
        s.heldMs = s.deadline === null ? null : Math.max(0, s.deadline - now);
        s.deadline = now + BOARD_RENT_DRAW_MS;
        break;
      case 'answerDraw':
        s.draw!.accepted[me] = move.accept;
        countDraw(s, now);
        break;
      case 'resign':
        resign(s, me, now);
        break;
      case 'redeemAll': {
        const amount = move.at.reduce((sum, i) => sum + boardRentRedeemCost(i), 0);
        s.cash[me] -= amount;
        for (const i of move.at) s.mortgaged[i] = false;
        note(s, { kind: 'redeemed', player: me, at: move.at, amount });
        break;
      }
      case 'build':
      case 'sell':
      case 'mortgage':
      case 'redeem':
        applyEstate(s, me, move.type, move.at, now);
        break;
      case 'raise':
        applySale(s, me, move, now);
        break;
      case 'trade':
        s.trade = { id: ++s.offers, from: me, to: move.to, give: move.give, get: move.get, counters: 0 };
        s.trades++;
        s.heldMs = s.deadline === null ? null : Math.max(0, s.deadline - now);
        s.deadline = now + BOARD_RENT_TRADE_MS;
        break;
      case 'counter':
        s.trade = {
          id: ++s.offers,
          from: me,
          to: s.trade!.from,
          give: move.give,
          get: move.get,
          counters: s.trade!.counters + 1,
        };
        s.deadline = now + BOARD_RENT_TRADE_MS;
        break;
      case 'answer':
        closeTrade(s, move.accept, now);
        break;
      case 'cancelTrade':
        closeTrade(s, false, now);
        break;
      case 'end':
        nextTurn(s, now);
        break;
    }
    return s;
  },

  result: (s): GameResult | null => {
    if (s.phase !== 'over') return null;
    // A draw most players agreed to: no winner.
    if (s.winner === null) return { winners: [], losers: s.players.filter((_, i) => !s.alive[i]) };
    return { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,

  isOut: (s, player) => s.alive[s.players.indexOf(player)] === false,

  playerView: (s, viewer) => boardRentView(s, viewer),

  deadline: (s) => s.deadline,

  expire(prev, now) {
    if (prev.deadline === null || prev.deadline > now) return prev;
    const s = clone(prev);
    s.writing = [];
    if (s.phase === 'pick') {
      startPlaying(s, now);
      return s;
    }
    if (s.draw) {
      // Who hasn't answered refuses.
      s.draw.accepted = s.draw.accepted.map((a, i) => (i === s.draw!.from ? a : (a ?? false)));
      countDraw(s, now);
      return s;
    }
    if (s.trade) {
      closeTrade(s, false, now);
      return s;
    }
    if (s.phase === 'auction') {
      // Who stopped the time for too long lets it go on.
      if (s.auction!.holder !== null && s.auction!.holder !== undefined) release(s, now);
      else closeAuction(s, now);
      return s;
    }
    const player = boardRentActor(s)!;
    note(s, { kind: 'timeout', player });
    switch (s.phase) {
      case 'roll':
        rollDice(s, [die(), die()], now);
        break;
      case 'buy':
        startAuction(s, now);
        break;
      case 'end':
        nextTurn(s, now);
        break;
      case 'debt':
        // Sells and mortgages until the debt is paid.
        while (s.phase === 'debt' && s.debts[0].player === player) {
          const { type, at } = raiseMove(s, player);
          applyEstate(s, player, type, at, now);
        }
        break;
    }
    return s;
  },
};

export interface BoardRentView extends BoardRentTableState {
  /** Index of the viewer; -1 = spectator. */
  me: number;
  /** Time left before the deadline (ms). */
  timeLeft: number | null;
  /** How long the game has lasted so far (ms), or in all once it's over; null if it started before this was kept. */
  playedMs: number | null;
}

/** View of `viewer` (null = spectator): only the order of the cards is secret. */
export function boardRentView(s: BoardRentState, viewer: PlayerId | null, now = Date.now()): BoardRentView {
  const { decks: _decks, deadline, heldMs: _held, startedAt, endedAt, ...table } = s;
  return {
    ...table,
    me: viewer === null ? -1 : s.players.indexOf(viewer),
    timeLeft: deadline === null ? null : Math.max(0, deadline - now),
    playedMs: startedAt ? Math.max(0, (endedAt ?? now) - startedAt) : null,
  };
}

// The CPU.

/** Cash the CPU keeps for the rents to come. */
const RESERVE = 150;

/** Next thing to give up to raise money: spare mortgages, then buildings, then the rest. */
function raiseMove(s: BoardRentTableState, player: number): { type: 'sell' | 'mortgage'; at: number } {
  const owned = boardRentOwned(s, player).sort((a, b) => boardRentProperty(a).price - boardRentProperty(b).price);
  const can = (type: BoardRentEstate, at: number) => boardRentEstateError(s, player, type, at) === null;
  const spare = owned.find((i) => can('mortgage', i) && !boardRentHasGroup(s, player, i));
  if (spare !== undefined) return { type: 'mortgage', at: spare };
  const built = owned.find((i) => can('sell', i));
  if (built !== undefined) return { type: 'sell', at: built };
  return { type: 'mortgage', at: owned.find((i) => can('mortgage', i))! };
}

/** What the properties of a player are worth to them: complete groups count much more. */
function estateValue(s: BoardRentTableState, owner: readonly (number | null)[], player: number): number {
  let value = 0;
  for (const i of PROPERTIES) {
    if (owner[i] !== player) continue;
    const { price, kind } = boardRentProperty(i);
    const siblings = boardRentSiblings(i);
    const mine = siblings.filter((j) => owner[j] === player).length;
    const full = kind === 'street' && mine === siblings.length;
    value += price * (full ? 2.5 : 1 + 0.15 * (mine - 1)) - (s.mortgaged[i] ? price / 2 : 0);
  }
  return value;
}

/** What a trade is worth to `player`, less a part of what the other one gains. */
function tradeGain(s: BoardRentTableState, t: Omit<BoardRentTrade, 'id' | 'counters'>, player: number): number {
  const owner = s.owner.slice();
  for (const i of t.give.properties) owner[i] = t.to;
  for (const i of t.get.properties) owner[i] = t.from;
  const money = t.get.cash - t.give.cash + (t.get.freeCards - t.give.freeCards) * BOARD_RENT_JAIL_FEE;
  const gain = (p: number) => estateValue(s, owner, p) - estateValue(s, s.owner, p) + (p === t.from ? money : -money);
  return gain(player) - 0.3 * Math.max(0, gain(player === t.from ? t.to : t.from));
}

/** The best trade that completes a group and the other player would accept, or null. */
function cpuTrade(s: BoardRentTableState, me: number): BoardRentMove | null {
  let best: { move: BoardRentMove; gain: number } | null = null;
  for (const group of Object.values(BOARD_RENT_GROUPS)) {
    const missing = group.filter((i) => s.owner[i] !== me);
    if (missing.length !== 1) continue;
    const to = s.owner[missing[0]];
    if (to === null || boardRentGroupBuilt(s, missing[0])) continue;
    const spare = boardRentOwned(s, me).filter((i) => !group.includes(i) && !boardRentHasGroup(s, me, i));
    for (const properties of [[], ...spare.map((i) => [i])]) {
      // The least cash that makes it worth it to the other player.
      for (let cash = properties.length ? 0 : 50; cash <= s.cash[me] - RESERVE; cash += 50) {
        const give = { cash, properties, freeCards: 0 };
        const get = { cash: 0, properties: missing, freeCards: 0 };
        const gain = tradeGain(s, { from: me, to, give, get }, me);
        if (gain <= 0) break;
        if (tradeGain(s, { from: me, to, give, get }, to) <= 0) continue;
        if (!best || gain > best.gain) best = { move: { type: 'trade', to, give, get }, gain };
        break;
      }
    }
  }
  return best?.move ?? null;
}

/** The most the CPU pays for a property at an auction. */
function cpuLimit(s: BoardRentTableState, me: number, at: number): number {
  const others = boardRentSiblings(at).filter((i) => i !== at);
  const owner = s.owner[others[0]];
  // Completing a group, or keeping somebody else from it, is worth more than the price.
  const decisive = owner !== null && others.every((i) => s.owner[i] === owner);
  const worth = boardRentProperty(at).price * (decisive ? (owner === me ? 1.7 : 1.3) : 0.9);
  return Math.min(worth, s.cash[me] - (decisive ? 0 : 50));
}

/** Move of the CPU: for its turn, an auction, a trade or a debt. */
export function boardRentCpuMove(s: BoardRentTableState, player: PlayerId): BoardRentMove {
  const me = s.players.indexOf(player);
  const cash = s.cash[me];
  // Pawns and colours start all different: the CPU keeps its own.
  if (s.phase === 'pick') return { type: 'ready' };
  // A draw suits the CPU when it's behind.
  if (s.draw) return { type: 'answerDraw', accept: boardRentWorth(s, me) < boardRentWorth(s, s.draw.from) };
  if (s.trade) return { type: 'answer', id: s.trade.id, accept: tradeGain(s, s.trade, me) > 0 };
  if (s.phase === 'auction') {
    const limit = cpuLimit(s, me, s.auction!.at);
    const least = boardRentNextBid(s.auction!);
    if (least > limit) return { type: 'pass' };
    // Big steps at first, so auctions don't drag on.
    return { type: 'bid', amount: Math.max(least, Math.floor((least + limit / 2) / 20) * 10) };
  }
  if (s.phase === 'debt') return raiseMove(s, me);
  if (s.phase === 'buy') {
    const at = s.pos[me];
    const { price } = boardRentProperty(at);
    const worthIt = cash - price >= 50 || cpuLimit(s, me, at) >= price;
    return cash >= price && worthIt ? { type: 'buy' } : { type: 'auction' };
  }
  const owned = boardRentOwned(s, me);
  const build = owned
    .filter((i) => boardRentEstateError(s, me, 'build', i) === null)
    .filter((i) => cash - (boardRentProperty(i) as BoardRentStreet).build >= RESERVE)
    .sort((a, b) => boardRentProperty(b).price - boardRentProperty(a).price)[0];
  if (build !== undefined) return { type: 'build', at: build };
  const redeem = owned
    .filter((i) => s.mortgaged[i] && cash - boardRentRedeemCost(i) >= RESERVE * 2)
    .sort((a, b) => Number(boardRentHasGroup(s, me, b)) - Number(boardRentHasGroup(s, me, a)))[0];
  if (redeem !== undefined) return { type: 'redeem', at: redeem };
  if (s.phase === 'roll') {
    if (!s.jail[me]) return { type: 'roll' };
    // Early on it pays to be out buying; later the prison is a safe place.
    const early = PROPERTIES.filter((i) => s.owner[i] === null).length > 6;
    if (early && s.freeCards[me].length) return { type: 'useCard' };
    return early && cash >= RESERVE + BOARD_RENT_JAIL_FEE ? { type: 'payJail' } : { type: 'roll' };
  }
  // Now and then, not at every turn: a refused trade would come back at once.
  const trade = s.trades === 0 && randomInt(3) === 0 ? cpuTrade(s, me) : null;
  return trade ?? { type: 'end' };
}
