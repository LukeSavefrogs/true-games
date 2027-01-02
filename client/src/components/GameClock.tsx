import { t } from '@lingui/core/macro';
import { Clock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocalSeconds } from '../games/matchClock';
import { formatClock } from '../games/soloRecords';

function ClockFace({ seconds }: { seconds: number }) {
  const time = formatClock(seconds);
  const label = t`Game length: ${time}`;
  return (
    <span className="game-clock" role="timer" aria-label={label} title={label}>
      <Clock size={14} aria-hidden /> {time}
    </span>
  );
}

/** Seconds an online game has lasted: counts up from `ms`, as the server last sent it. */
export function useOnlineSeconds(ms: number, running: boolean) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: every new `ms` starts the count again
  const start = useMemo(() => Date.now(), [ms]);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [running]);
  return Math.floor((running ? ms + Date.now() - start : ms) / 1000);
}

/** How long an online game has lasted. */
export function GameClock({ ms, running }: { ms: number; running: boolean }) {
  return <ClockFace seconds={useOnlineSeconds(ms, running)} />;
}

/** The same for the game on this device, once it has started. */
export function LocalClock() {
  const seconds = useLocalSeconds();
  return seconds === null ? null : <ClockFace seconds={seconds} />;
}

/** The whole length of a game, for the end screen. With `last`, it's only the last of a series. */
export function GameLength({ seconds, last = false }: { seconds: number; last?: boolean }) {
  const time = formatClock(seconds);
  return (
    <span className="game-clock">
      <Clock size={14} aria-hidden /> {last ? t`Length of the last game: ${time}` : t`Game length: ${time}`}
    </span>
  );
}
