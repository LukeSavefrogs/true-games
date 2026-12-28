import type { BoardRentEvent } from '@veroplay/shared';
import { loadSounds, playSound, type SoundName } from '../../audio';

/** One of the sounds of the site, at a `volume` that is only lower (0 to 1). */
interface Sound {
  name: SoundName;
  volume?: number;
}

/** What makes a sound in the game. The turn and the end of the game sound as everywhere on the site. */
export interface BoardRentSounds {
  dice: Sound;
  /** The pawn on its next square. */
  step: Sound;
  /** The pawn straight to a square: the prison, or where a card sends it. */
  jump: Sound;
  /** A card turned over. */
  card: Sound;
  /** A property bought, or won at the auction. */
  buy: Sound;
  salary: Sound;
  /** Rent, taxes, the prison fee, money from a card or raised for a debt. */
  pay: Sound;
  jailed: Sound;
  build: Sound;
  sell: Sound;
  trade: Sound;
  bankrupt: Sound;
}

export type BoardRentMoment = keyof BoardRentSounds;

/** Used by every theme for the moments it doesn't change. */
export const DEFAULT_SOUNDS: BoardRentSounds = {
  dice: { name: 'dice' },
  step: { name: 'step', volume: 0.5 },
  jump: { name: 'swish', volume: 0.7 },
  card: { name: 'flip' },
  buy: { name: 'right' },
  salary: { name: 'coin' },
  pay: { name: 'coin' },
  jailed: { name: 'capture' },
  build: { name: 'hammer' },
  sell: { name: 'hammer' },
  trade: { name: 'match' },
  bankrupt: { name: 'wrong' },
};

const EVENT_MOMENTS: Partial<Record<BoardRentEvent['kind'], BoardRentMoment>> = {
  buy: 'buy',
  won: 'buy',
  salary: 'salary',
  rent: 'pay',
  tax: 'pay',
  jailed: 'jailed',
  build: 'build',
  sell: 'sell',
  raise: 'pay',
  trade: 'trade',
  bankrupt: 'bankrupt',
};

/**
 * The moment of an event of the log, if it makes a sound. Dice, pawns and cards
 * turned over sound during the animation: here a card, like the way out of
 * prison, counts only for the money it moves.
 */
export function eventMoment(event: BoardRentEvent): BoardRentMoment | undefined {
  if (event.kind === 'card') return event.gains.some((gain) => gain !== 0) ? 'pay' : undefined;
  if (event.kind === 'freed') return event.how === 'fee' ? 'pay' : undefined;
  return EVENT_MOMENTS[event.kind];
}

/** Downloads the sounds of the theme in use. */
export const loadThemeSounds = (sounds: BoardRentSounds) => loadSounds(Object.values(sounds).map(({ name }) => name));

/** Plays a sound of the theme; `scale` lowers its volume further. */
export const playThemeSound = ({ name, volume = 1 }: Sound, delayMs = 0, scale = 1) =>
  playSound(name, delayMs, volume * scale);
