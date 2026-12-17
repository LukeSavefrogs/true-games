import { BURRACO_CPU_FIRST_MS, BURRACO_CPU_MS, KABOO_DEAL_MS, KABOO_TURN_GAP_MS } from '@veroplay/shared';
import { parseNonNegative } from '../../parseNonNegative';

/**
 * Every timing of the card games, in one place to tune them together. Values
 * the server needs too (online games) live in `shared` and are only read here.
 */

/**
 * Pause when the turn passes to another player: the last cards land, then
 * there is time to see what happened before the next move. Can be set at
 * build time with VITE_TURN_GAP_MS.
 */
export const TURN_GAP_MS = parseNonNegative(import.meta.env.VITE_TURN_GAP_MS) ?? 500;

/** Cards flying between places (CardMotion). */
export const FLIGHT = {
  /** How long a card takes to fly from one place to another. */
  durationMs: 680,
  /** Pause between cards flying from the same move (e.g. a deal). */
  arrivalStaggerMs: 70,
  /** Pause between cards leaving the table together (e.g. a capture). */
  exitStaggerMs: 40,
  easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
} as const;

/** How long the computer "thinks" once the last card has landed. */
export const CPU_THINK_MS = 1000;

/** The computer moves once the last card has landed and it has thought. */
export const CPU_DELAY_MS = FLIGHT.durationMs + CPU_THINK_MS;

const TRICK_HOLD_MS = 1500;

export const BRISCOLA = {
  /** How long a complete trick stays on the table before being collected. */
  trickHoldMs: TRICK_HOLD_MS,
  /** Cards drawn after a trick leave the deck once the trick is collected. */
  drawDelayMs: TRICK_HOLD_MS + FLIGHT.durationMs,
  /** When the last card arriving after a trick (up to 5, drawn cards included) has landed: the next card can be played. */
  drawLandMs: TRICK_HOLD_MS + 2 * FLIGHT.durationMs + 4 * FLIGHT.arrivalStaggerMs,
} as const;

export const SCOPA = {
  /** Cards taken by another player wait before flying to their seat. */
  captureFlightDelayMs: 300,
} as const;

export const RUBAMAZZO = {
  /** After a steal the CPU waits longer, so the animation can be seen. */
  cpuAfterStealMs: CPU_DELAY_MS + 600,
} as const;

export const SCARTINO = {
  /** With the twin card rule the CPU waits longer: there is time to respond. */
  cpuMoveWithTwinRuleMs: CPU_DELAY_MS + 500,
  /** How long a CPU waits before playing a twin. */
  cpuPlayTwinMs: 800,
  /** How long a CPU waits before catching someone who didn't say Scartino!. */
  cpuCatchMissedCallMs: 2200,
  /** Pause between the cards drawn by another player flying to their seat. */
  drawStaggerMs: 90,
  /** Cards drawn because of a +2/+4 leave the deck once the card played has landed. */
  penaltyDrawDelayMs: FLIGHT.durationMs,
} as const;

export const BURRACO = {
  /** How long the CPU thinks before a move (online too). */
  cpuMs: BURRACO_CPU_MS,
  /** The CPU's first move of its turn. */
  cpuFirstMs: BURRACO_CPU_FIRST_MS,
  /** How long the card drawn from the deck stays in the middle of the table. */
  drawnCardRevealMs: 2000,
  /** The card taken with the pozzetto waits before flying to the player. */
  pozzettoFlightDelayMs: 200,
} as const;

/** How long a Change! card takes to fly: slow enough to follow. */
const KABOO_FLIGHT_MS = 850;

/** Change! (game id kaboo) flies its own cards (KabooFlights). */
export const KABOO = {
  flightMs: KABOO_FLIGHT_MS,
  /** Cards dealt fly faster: the deal must fit in `dealMs`. */
  dealFlightMs: 480,
  /** Pause between two cards dealt. */
  dealStaggerMs: 45,
  /** In a swap, the card in hand leaves after the old one. */
  swapDelayMs: 300,
  /** The penalty card of a wrong quick discard leaves after the shown one. */
  penaltyDelayMs: 900,
  /** The whole deal (online too). */
  dealMs: KABOO_DEAL_MS,
  /**
   * Pause between the end of a turn and the start of the next: the last cards
   * land (a swap takes up to 300 + `flightMs`), then at least a second to see
   * them. The rules add it to the time limit of the turn (online too).
   */
  turnGapMs: KABOO_TURN_GAP_MS,
  /** How long the cards touched by a move stay highlighted. */
  touchedHighlightMs: 2600,
  /** How long a card looked at (or shown by a wrong quick discard) stays face up. */
  peekFaceUpMs: 2600,
  /** How long the «Change!» shout stays on screen. */
  shoutMs: 1800,
  /** Wait before a CPU's move inside its turn: the card it drew or took lands, then it thinks. */
  cpuMs: KABOO_FLIGHT_MS + CPU_THINK_MS,
  /** How long a CPU waits before looking at its cards. */
  cpuPeekStartMs: 500,
  /** How quick a CPU is at a quick discard, by level. */
  cpuQuickDiscardMs: { facile: 1300, medio: 1000, difficile: 700 },
} as const;

export const HABANERO = {
  /** How long the «Habanero!» shout (a Habanero drawn) stays on screen. */
  shoutMs: 2200,
  /** Wait before a CPU's move: the card played lands, then it thinks for a random time in this range. */
  cpuMs: [FLIGHT.durationMs + 1600, FLIGHT.durationMs + 2800],
  /** The CPUs' pace once you're out of the game, to see the end quickly. */
  cpuWhenOutMs: 500,
  /** When a CPU answers a card with a Sputa, by level: a random time in this range. */
  cpuSputaMs: { facile: [1000, 1800], medio: [700, 1500], difficile: [400, 1100] },
  /** When a CPU lets a card pass: a random time in this range. */
  cpuPassMs: [700, 1600],
  /** You let a card pass by yourself when you have no Sputa: just the time to see it. */
  autoPassMs: 600,
  /** How long the card you drew (or stole) stays big in the middle of the table. */
  drawnCardRevealMs: 2000,
  /** Then it flies into your hand this fast. */
  revealToHandMs: 450,
  /** A tap right after dragging a card doesn't open it. */
  clickAfterDragMs: 400,
} as const;

/** Durations used by the games' CSS: set as variables on the page by `applyCardTiming`. */
export const CSS_DURATIONS_MS = {
  /** A card reacting to the pointer (hover, selection). */
  '--card-hover': 150,
  /** A card played on the Briscola table. */
  '--briscola-played': 250,
  /** A card settling in place (Rubamazzo, Scartino, Change!). */
  '--card-land': 350,
  /** The card drawn in Burraco, shown in the middle. */
  '--burraco-reveal': 300,
  /** A pile robbed in Rubamazzo. */
  '--rubamazzo-steal': 700,
  '--kaboo-touched': KABOO.touchedHighlightMs,
  '--kaboo-shout': KABOO.shoutMs,
} as const;

/** Sets the CSS durations above on the page. */
export function applyCardTiming(root: HTMLElement = document.documentElement) {
  for (const [name, ms] of Object.entries(CSS_DURATIONS_MS)) root.style.setProperty(name, `${ms}ms`);
}
