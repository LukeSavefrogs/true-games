import type { BoardRentEvent } from '@veroplay/shared';
import { playSound, type SoundName } from '../../audio';

/** What makes a sound in the game. The turn and the end of the game sound as everywhere on the site. */
export type BoardRentMoment =
  | 'dice'
  /** The pawn on its next square, or straight where a card sends it. */
  | 'step'
  | 'jump'
  /** A card turned over. */
  | 'card'
  /** A property bought, or won at the auction. */
  | 'buy'
  | 'salary'
  /** Any other money changing hands. */
  | 'pay'
  | 'jailed'
  | 'build'
  | 'sell'
  | 'trade'
  | 'bankrupt';

/** One of the sounds of the site, at a `volume` that is only lower (0 to 1). */
interface Sound {
  name: SoundName;
  volume?: number;
}

export type BoardRentSounds = Readonly<Record<BoardRentMoment, Sound>>;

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

/** Cards and the way out of prison sound only when money changes hands. */
export function eventMoment(event: BoardRentEvent): BoardRentMoment | undefined {
  if (event.kind === 'card') return event.gains.some((gain) => gain !== 0) ? 'pay' : undefined;
  if (event.kind === 'freed') return event.how === 'fee' ? 'pay' : undefined;
  return EVENT_MOMENTS[event.kind];
}

/** `scale` lowers the volume of the sound further. */
export const play = ({ name, volume = 1 }: Sound, delayMs = 0, scale = 1) => playSound(name, delayMs, volume * scale);
