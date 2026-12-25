import { msg } from '../i18n';
import type { GameOption } from '../game';

/** Last square: who lands on it with the exact roll wins. 0 is the start. */
export const GOOSE_GOAL = 63;
/** Most turns spent in the Well when nobody comes to free you. */
export const GOOSE_WELL_TURNS = 3;
/** The same on the Desert island of the pirates. */
export const GOOSE_DESERT_TURNS = 2;

export type GooseBoardId = 'classic' | 'migration' | 'pirates' | 'space' | 'castle';

export type GooseJumpKind = 'bridge' | 'ladder' | 'forward' | 'back' | 'maze' | 'skeleton';
/** Squares of the other boards that send you to another one. */
export type GooseThemedJumpKind =
  'wind' | 'storm' | 'compass' | 'whirlpool' | 'flag' | 'wormhole' | 'passage' | 'trapdoor';
/** Squares that move again by the same roll. */
export type GooseDoubleKind = 'goose' | 'flock' | 'sails' | 'rocket';
/** Squares that protect from the next penalty. */
export type GooseShieldKind = 'nest' | 'shield' | 'candle';
/** Squares that change the next roll. */
export type GooseNextKind = 'fog' | 'mutiny' | 'booster' | 'star' | 'gravity' | 'potion';
/** Squares that hold you until you roll the right numbers. */
export type GooseTrapKind = 'ice' | 'web';

/** What a special square does to who stops on it. */
export type GooseSquare =
  | { kind: GooseDoubleKind }
  | { kind: GooseJumpKind | GooseThemedJumpKind; to: number }
  | { kind: 'inn' | 'prison' | 'fox' | 'siren' | 'oxygen' | 'armor'; turns: number }
  | { kind: 'well' | 'desert' }
  | { kind: GooseShieldKind | GooseNextKind | GooseTrapKind }
  | { kind: 'slipstream' | 'parrot' | 'boarding' | 'cannon' | 'map' | 'kraken' }
  | { kind: 'blackhole' | 'asteroids' | 'alien' | 'cat' | 'mirror' };

export type GooseKind = GooseSquare['kind'];

/** The rule of a whole board, on top of its squares. */
export type GooseSpecial = 'formation' | 'map' | 'hyperspace' | 'ghost';

export type GooseSquares = Readonly<Record<number, GooseSquare>>;

export interface GooseBoardDef {
  label: string;
  special: GooseSpecial | null;
  squares: GooseSquares;
}

/**
 * Special squares of the classic board. Ladders work both ways: up from their
 * foot, down from their top. Every other jump lands on a plain square, so
 * effects never chain except through the geese.
 */
export const GOOSE_SQUARES: GooseSquares = {
  4: { kind: 'ladder', to: 30 },
  5: { kind: 'goose' },
  6: { kind: 'bridge', to: 12 },
  9: { kind: 'goose' },
  13: { kind: 'ladder', to: 37 },
  14: { kind: 'goose' },
  16: { kind: 'forward', to: 20 },
  19: { kind: 'inn', turns: 1 },
  23: { kind: 'goose' },
  26: { kind: 'back', to: 24 },
  27: { kind: 'goose' },
  30: { kind: 'ladder', to: 4 },
  31: { kind: 'well' },
  32: { kind: 'goose' },
  34: { kind: 'forward', to: 40 },
  37: { kind: 'ladder', to: 13 },
  39: { kind: 'ladder', to: 56 },
  43: { kind: 'maze', to: 33 },
  45: { kind: 'goose' },
  47: { kind: 'back', to: 44 },
  50: { kind: 'goose' },
  52: { kind: 'prison', turns: 2 },
  54: { kind: 'goose' },
  56: { kind: 'ladder', to: 39 },
  57: { kind: 'back', to: 55 },
  58: { kind: 'skeleton', to: 1 },
  59: { kind: 'goose' },
};

const migration: GooseSquares = {
  3: { kind: 'ice' },
  5: { kind: 'flock' },
  8: { kind: 'wind', to: 15 },
  10: { kind: 'ice' },
  11: { kind: 'nest' },
  14: { kind: 'flock' },
  17: { kind: 'fog' },
  18: { kind: 'slipstream' },
  23: { kind: 'flock' },
  26: { kind: 'storm', to: 20 },
  29: { kind: 'wind', to: 36 },
  31: { kind: 'fox', turns: 1 },
  34: { kind: 'nest' },
  38: { kind: 'slipstream' },
  41: { kind: 'flock' },
  44: { kind: 'fog' },
  47: { kind: 'nest' },
  50: { kind: 'flock' },
  53: { kind: 'storm', to: 45 },
  56: { kind: 'fox', turns: 1 },
  61: { kind: 'compass', to: 46 },
};

const pirates: GooseSquares = {
  6: { kind: 'parrot' },
  9: { kind: 'sails' },
  12: { kind: 'map' },
  15: { kind: 'boarding' },
  17: { kind: 'whirlpool', to: 8 },
  21: { kind: 'parrot' },
  22: { kind: 'mutiny' },
  24: { kind: 'cannon' },
  27: { kind: 'sails' },
  30: { kind: 'map' },
  31: { kind: 'desert' },
  33: { kind: 'boarding' },
  36: { kind: 'kraken' },
  39: { kind: 'parrot' },
  40: { kind: 'siren', turns: 1 },
  42: { kind: 'map' },
  45: { kind: 'sails' },
  47: { kind: 'whirlpool', to: 28 },
  48: { kind: 'cannon' },
  51: { kind: 'parrot' },
  53: { kind: 'mutiny' },
  57: { kind: 'kraken' },
  60: { kind: 'flag', to: 35 },
};

const space: GooseSquares = {
  4: { kind: 'booster' },
  8: { kind: 'star' },
  11: { kind: 'wormhole', to: 29 },
  13: { kind: 'rocket' },
  16: { kind: 'shield' },
  19: { kind: 'asteroids' },
  22: { kind: 'rocket' },
  24: { kind: 'gravity' },
  26: { kind: 'booster' },
  29: { kind: 'wormhole', to: 11 },
  31: { kind: 'oxygen', turns: 1 },
  33: { kind: 'star' },
  36: { kind: 'alien' },
  38: { kind: 'wormhole', to: 52 },
  41: { kind: 'asteroids' },
  43: { kind: 'shield' },
  46: { kind: 'booster' },
  49: { kind: 'gravity' },
  52: { kind: 'wormhole', to: 38 },
  55: { kind: 'asteroids' },
  58: { kind: 'blackhole' },
  60: { kind: 'alien' },
};

/** Squares of a floor of the castle: passages and trapdoors lead to the room above or below. */
export const GOOSE_FLOOR = 9;

const castle: GooseSquares = {
  3: { kind: 'passage', to: 14 },
  7: { kind: 'cat' },
  10: { kind: 'armor', turns: 1 },
  12: { kind: 'candle' },
  16: { kind: 'trapdoor', to: 1 },
  20: { kind: 'potion' },
  22: { kind: 'passage', to: 31 },
  25: { kind: 'cat' },
  27: { kind: 'web' },
  29: { kind: 'trapdoor', to: 24 },
  33: { kind: 'candle' },
  35: { kind: 'mirror' },
  40: { kind: 'passage', to: 49 },
  42: { kind: 'armor', turns: 1 },
  44: { kind: 'cat' },
  47: { kind: 'potion' },
  50: { kind: 'candle' },
  52: { kind: 'trapdoor', to: 37 },
  54: { kind: 'web' },
  56: { kind: 'mirror' },
  58: { kind: 'trapdoor', to: 49 },
};

export const GOOSE_BOARDS: Readonly<Record<GooseBoardId, GooseBoardDef>> = {
  classic: { label: msg('Classic'), special: null, squares: GOOSE_SQUARES },
  migration: { label: msg('The Great Migration'), special: 'formation', squares: migration },
  pirates: { label: msg('Treasure Island'), special: 'map', squares: pirates },
  space: { label: msg('Goose in Space'), special: 'hyperspace', squares: space },
  castle: { label: msg('The Haunted Castle'), special: 'ghost', squares: castle },
};

export const isGooseBoard = (id: unknown): id is GooseBoardId =>
  typeof id === 'string' && Object.hasOwn(GOOSE_BOARDS, id);

export const GOOSE_OPTIONS: readonly GameOption[] = [
  {
    id: 'board',
    label: msg('Choose a board'),
    description: msg('Each one has its own path, bonuses and penalties.'),
    default: 'classic',
    choices: Object.entries(GOOSE_BOARDS).map(([value, { label }]) => ({ value, label })),
  },
];

const PENALTIES: ReadonlySet<GooseKind> = new Set<GooseKind>([
  ...(['back', 'maze', 'skeleton', 'inn', 'prison', 'well'] as const),
  ...(['ice', 'fog', 'storm', 'fox', 'compass'] as const),
  ...(['kraken', 'whirlpool', 'desert', 'mutiny', 'siren', 'flag'] as const),
  ...(['blackhole', 'asteroids', 'gravity', 'oxygen', 'alien'] as const),
  ...(['trapdoor', 'web', 'mirror', 'armor'] as const),
]);

/** Squares that set you back: a nest, a shield or a candle protects from them. */
export const isGoosePenalty = (kind: GooseKind): boolean => PENALTIES.has(kind);
