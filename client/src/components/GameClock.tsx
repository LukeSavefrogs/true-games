import { t } from '@lingui/core/macro';
import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatClock } from '../games/soloRecords';

/** How long the game has lasted: counts up from `ms`, received with the update `tick`. */
export function GameClock({ ms, running, tick }: { ms: number; running: boolean; tick: unknown }) {
  const [{ start, now }, setTime] = useState(() => ({ start: Date.now(), now: Date.now() }));
  // biome-ignore lint/correctness/useExhaustiveDependencies: every update starts the count again
  useEffect(() => setTime({ start: Date.now(), now: Date.now() }), [tick]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTime((time) => ({ ...time, now: Date.now() })), 1000);
    return () => clearInterval(id);
  }, [running]);
  const time = formatClock(Math.floor((running ? ms + now - start : ms) / 1000));
  const label = t`Durata della partita: ${time}`;
  return (
    <span className="game-clock" role="timer" aria-label={label} title={label}>
      <Clock size={14} aria-hidden /> {time}
    </span>
  );
}

/** The whole length of a game, for the end screen. */
export function GameLength({ ms }: { ms: number }) {
  const time = formatClock(Math.floor(ms / 1000));
  return (
    <span className="game-clock">
      <Clock size={14} aria-hidden /> {t`Durata della partita: ${time}`}
    </span>
  );
}
