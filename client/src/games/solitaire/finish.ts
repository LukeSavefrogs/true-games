import type { SolBoard } from '@veroplay/shared';
import { reducedMotion } from '../../audio';

/** Auto-complete: how long a card takes to fly to its foundation. */
export const FINISH_FLIGHT_MS = 350;
/** Pause between two cards, shorter when they are many. */
const STAGGER_MS = 110;
const MAX_STAGGER_TOTAL_MS = 3000;

export const finishStaggerMs = (cards: number) => Math.min(STAGGER_MS, MAX_STAGGER_TOTAL_MS / cards);

/** How long the auto-complete that ended the game takes to show (0 if it wasn't used, or with reduced motion). */
export const solFinishMs = (b: SolBoard | null) =>
  b?.autoPlayed && !reducedMotion() ? b.autoPlayed * finishStaggerMs(b.autoPlayed) + FINISH_FLIGHT_MS : 0;
