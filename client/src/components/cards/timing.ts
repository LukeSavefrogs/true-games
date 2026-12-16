import { BURRACO_CPU_FIRST_MS, BURRACO_CPU_MS, KABOO_DEAL_MS, KABOO_TURN_GAP_MS } from '@veroplay/shared';

/**
 * Every timing of the card games, in milliseconds, in one place to tune them
 * together. Values the server needs too (online games) live in `shared` and
 * are only read here.
 */

const DEFAULT_TURN_GAP_MS = 2000;

/** Milliseconds from the variable, or the default if missing or invalid. */
export function parseGap(value: string | undefined): number {
  const n = Number(value);
  return value?.trim() && Number.isFinite(n) && n >= 0 ? n : DEFAULT_TURN_GAP_MS;
}

/**
 * Pause when the turn passes to another player: the last cards land, then
 * there is time to see what happened before the next move. Set at build
 * time with VITE_TURN_GAP_MS.
 */
export const TURN_GAP_MS = parseGap(import.meta.env.VITE_TURN_GAP_MS);

/** The computer moves once the pause is over and the cards have landed. */
export const CPU_DELAY_MS = TURN_GAP_MS + 300;

/** Cards flying between places (CardMotion). */
export const FLIGHT = {
  /** How long a card takes to fly from one place to another. */
  duration: 680,
  /** Pause between cards flying from the same move (e.g. a deal). */
  stagger: 70,
  /** Pause between cards leaving the table together (e.g. a capture). */
  exitStagger: 40,
  easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
} as const;

export const BRISCOLA = {
  /** How long a complete trick stays on the table before being collected. */
  trickHold: 1500,
} as const;

export const SCOPA = {
  /** Cards taken by another player wait before flying to their seat. */
  captureDelay: 300,
} as const;

export const RUBAMAZZO = {
  /** After a steal the CPU waits longer, so the animation can be seen. */
  cpuAfterSteal: CPU_DELAY_MS + 600,
} as const;

export const SCARTINO = {
  /** With the twin card rule the CPU waits longer: there is time to respond. */
  cpuWithTwin: CPU_DELAY_MS + 500,
  /** How long a CPU waits before playing a twin. */
  cpuTwin: 800,
  /** How long a CPU waits before catching someone who didn't say Scartino!. */
  cpuCatch: 2200,
  /** Pause between the cards drawn by another player flying to their seat. */
  drawStagger: 90,
} as const;

export const BURRACO = {
  /** How long the CPU thinks before a move (online too). */
  cpu: BURRACO_CPU_MS,
  /** The CPU's first move of its turn. */
  cpuFirst: BURRACO_CPU_FIRST_MS,
  /** How long the card drawn from the deck stays in the middle of the table. */
  reveal: 2000,
  /** The card taken with the pozzetto waits before flying to the player. */
  pozzettoDelay: 200,
} as const;

/** Change! (kaboo) flies its own cards (KabooFlights). */
export const CHANGE = {
  /** How long a card takes to fly: slow enough to follow. */
  flight: 850,
  /** Cards dealt fly faster: the deal must fit in `deal`. */
  dealFlight: 480,
  /** Pause between two cards dealt. */
  dealStagger: 45,
  /** In a swap, the card in hand leaves after the old one. */
  swapDelay: 300,
  /** The penalty card of a wrong quick discard leaves after the shown one. */
  penaltyDelay: 900,
  /** The whole deal (online too). */
  deal: KABOO_DEAL_MS,
  /**
   * Pause between the end of a turn and the start of the next: the last cards
   * land (a swap takes up to 300 + `flight`), then at least a second to see
   * them. The rules add it to the time limit of the turn (online too).
   */
  turnGap: KABOO_TURN_GAP_MS,
  /** How long the cards touched by a move stay highlighted. */
  touch: 2600,
  /** How long a card looked at (or shown by a wrong quick discard) stays face up. */
  flash: 2600,
  /** How long the «Change!» shout stays on screen. */
  shout: 1800,
  /** How long a CPU thinks before a move. */
  cpu: 1500,
  /** How long a CPU waits before looking at its cards. */
  cpuLook: 500,
  /** How quick a CPU is at a quick discard, by level. */
  cpuSnap: { facile: 1300, medio: 1000, difficile: 700 },
} as const;

/** Durations used by the games' CSS: set as variables on the page by `applyCardTiming`. */
export const CSS_TIMING = {
  /** A card reacting to the pointer (hover, selection). */
  '--card-hover': 150,
  /** A card played on the Briscola table. */
  '--card-played': 250,
  /** A card settling in place (Rubamazzo, Scartino, Change!). */
  '--card-land': 350,
  /** The card drawn in Burraco, shown in the middle. */
  '--card-reveal': 300,
  /** A pile robbed in Rubamazzo. */
  '--card-steal': 700,
  '--change-touch': CHANGE.touch,
  '--change-shout': CHANGE.shout,
} as const;

/** Sets the CSS durations above on the page. */
export function applyCardTiming(root: HTMLElement = document.documentElement) {
  for (const [name, ms] of Object.entries(CSS_TIMING)) root.style.setProperty(name, `${ms}ms`);
}
