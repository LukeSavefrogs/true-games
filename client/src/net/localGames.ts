import type { GameId, LocalGame } from '@veroplay/shared';
import { useEffect, useRef, useState } from 'react';
import { useSaved } from '../games/saveLocal';
import { isGameOver, useGameOver } from './localPlay';
import { createOutbox, SEND_TIMEOUT } from './outbox';
import { socket } from './socket';

/** Saves a game finished against the CPU or on the same screen, and sends it to the server as soon as it can. */
const reportLocal = createOutbox<LocalGame>('veroplay:local-pending', (results) =>
  socket.timeout(SEND_TIMEOUT).emitWithAck('local:finished', { results }),
);

/** Games that start over after a reload: their finished game never comes back. */
export const UNSAVED: readonly string[] = ['airhockey', 'mole'];

/**
 * Reports each game finished on this page, when its end screen shows; not
 * again when the finished game comes back after a reload.
 */
export function ReportLocalGames({ gameId, mode }: { gameId: GameId; mode: LocalGame['mode'] }) {
  const over = useGameOver();
  const saved = useSaved('reported', false);
  const unsaved = useState(false);
  const [reported, setReported] = UNSAVED.includes(gameId) ? unsaved : saved;
  const wasOver = useRef(false);
  useEffect(() => {
    // Read again: `over` may still be the end screen of the page just left.
    const now = isGameOver();
    if (now && !reported) {
      reportLocal({ gameId, mode });
      setReported(true);
    } else if (!now && wasOver.current) {
      // A rematch. After a reload the end screen takes a moment to come back: that isn't one.
      setReported(false);
    }
    wasOver.current = now;
  }, [over]);
  return null;
}
