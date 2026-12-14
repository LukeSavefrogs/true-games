import { t, ph } from '@lingui/core/macro';
import { useEffect, useRef, useState, type ReactNode } from 'react';

const DURATION = 1900;
/**
 * How long (ms) the player must stay idle on their turn before the
 * reminder: VITE_TURN_REMINDER_MS at build time, 5 seconds by default.
 */
const IDLE = parseIdle(import.meta.env.VITE_TURN_REMINDER_MS);

function parseIdle(value: string | undefined): number {
  const ms = Number(value);
  return value && Number.isFinite(ms) && ms >= 0 ? ms : 5000;
}

interface Props {
  /** Current player (null = none, e.g. game over). */
  current: string | null;
  /**
   * The player using this device. If set, the message only shows
   * on their turn ("Tocca a te"), and only after IDLE ms without a
   * move; otherwise at once on every turn change.
   */
  you?: string | null;
  /** Any value that changes on every move: restarts the idle wait. */
  activity?: unknown;
  name: (id: string) => string;
  /** Current player's color (CSS value). */
  color: (id: string) => string;
  icon?: (id: string) => ReactNode;
  /** Ignores turn changes (and stops the idle wait) while true. */
  paused?: boolean;
}

interface Shown {
  key: number;
  label: string;
  color: string;
  icon: ReactNode;
}

/** "Tocca a …" message in the center of the screen when the turn changes. */
export function TurnBanner({ current, you, activity, name, color, icon, paused = false }: Props) {
  const [shown, setShown] = useState<Shown | null>(null);
  const last = useRef<string | null>(null);
  // Latest callbacks: callers pass inline functions, which must not restart the waits.
  const props = useRef({ name, color, icon });
  props.current = { name, color, icon };

  const show = (id: string) => {
    const { name, color, icon } = props.current;
    setShown({
      key: Date.now(),
      label: id === you ? t`Tocca a te` : t`Tocca a ${ph({ name: name(id) })}`,
      color: color(id),
      icon: icon?.(id),
    });
  };

  // Shared device: every turn change, at once.
  useEffect(() => {
    if (you || paused || current === last.current) return;
    last.current = current;
    if (current) show(current);
  });

  // This device's player: only if they don't move for IDLE ms.
  const waiting = !!you && current === you && !paused;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => show(you!), IDLE);
    return () => clearTimeout(timer);
  }, [waiting, you, activity]);

  // Hides the message after the animation (restarts if a new one arrives).
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), DURATION);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown || (you && current !== you)) return null;
  return (
    // Covers the board: a tap closes it without reaching the game below.
    <div
      className="turn-banner"
      key={shown.key}
      role="status"
      title={t`Tocca per chiudere`}
      style={{ ['--turn-color' as string]: shown.color }}
      onClick={(e) => {
        e.stopPropagation();
        setShown(null);
      }}
    >
      <div className="turn-card">
        {shown.icon}
        <span>{shown.label}</span>
        <i className="turn-bar" />
      </div>
    </div>
  );
}
