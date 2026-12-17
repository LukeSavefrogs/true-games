import { Timer } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Seconds left of a time limit received as milliseconds: counts down
 * locally, starting again whenever `key` changes (a new update).
 */
export function useCountdown(ms: number | null, key: unknown): number | null {
  const [start, setStart] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const at = Date.now();
    setStart(at);
    setNow(at);
  }, [key]);
  useEffect(() => {
    if (ms === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [ms, key]);
  if (ms === null) return null;
  return Math.max(0, Math.ceil((ms - (now - start)) / 1000));
}

/** Time left as a chip; `active` = it's running (it pulses in the last 5 seconds). */
export function TimerChip({
  seconds,
  label,
  active = true,
}: {
  seconds: number | null;
  label: string;
  active?: boolean;
}) {
  if (seconds === null) return null;
  const m = Math.floor(seconds / 60);
  const text = m > 0 ? `${m}:${String(seconds % 60).padStart(2, '0')}` : `${seconds}s`;
  return (
    <span
      className={`timer-chip ${active && seconds <= 5 ? 'urgent' : ''} ${active ? '' : 'paused'}`}
      title={label}
      aria-label={`${label}: ${text}`}
    >
      <Timer size={16} /> {text}
    </span>
  );
}
