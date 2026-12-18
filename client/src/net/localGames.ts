import type { GameId, LocalGame } from '@veroplay/shared';
import { useEffect, useRef } from 'react';
import { useSaved } from '../games/saveLocal';
import { useGameOver } from './localPlay';
import { createOutbox, SEND_TIMEOUT } from './outbox';
import { socket } from './socket';

/** Saves a game finished against the CPU or on the same screen, and sends it to the server as soon as it can. */
const reportLocal = createOutbox<LocalGame>('veroplay:local-pending', (results) =>
  socket.timeout(SEND_TIMEOUT).emitWithAck('local:finished', { results }),
);

/**
 * Reports each game finished on this page, when its end screen shows; not
 * again when the finished game comes back after a reload.
 */
export function ReportLocalGames({ gameId, mode }: { gameId: GameId; mode: LocalGame['mode'] }) {
  const over = useGameOver();
  const [reported, setReported] = useSaved('reported', false);
  const wasOver = useRef(false);
  useEffect(() => {
    if (over && !reported) {
      reportLocal({ gameId, mode });
      setReported(true);
    } else if (!over && wasOver.current) {
      // A rematch. After a reload the end screen takes a moment to come back: that isn't one.
      setReported(false);
    }
    wasOver.current = over;
  }, [over]);
  return null;
}
