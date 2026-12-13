import { t, ph } from '@lingui/core/macro';
import { useEffect, useRef, useState, type ReactNode } from 'react';

const DURATION = 1900;

interface Props {
  /** Current player (null = none, e.g. game over). */
  current: string | null;
  /**
   * The player using this device. If set, the message only shows
   * on their turn ("Tocca a te"); otherwise on every turn change.
   */
  you?: string | null;
  name: (id: string) => string;
  /** Current player's color (CSS value). */
  color: (id: string) => string;
  icon?: (id: string) => ReactNode;
  /** Ignores turn changes while true (e.g. during a dice roll). */
  paused?: boolean;
}

interface Shown {
  key: number;
  label: string;
  color: string;
  icon: ReactNode;
}

/** "Tocca a …" message in the center of the screen when the turn changes. */
export function TurnBanner({ current, you, name, color, icon, paused = false }: Props) {
  const [shown, setShown] = useState<Shown | null>(null);
  const last = useRef<string | null>(null);

  const trigger = you ? (current === you ? current : null) : current;

  useEffect(() => {
    if (paused || trigger === last.current) return;
    last.current = trigger;
    if (!trigger) return;
    setShown({
      key: Date.now(),
      label: trigger === you ? t`Tocca a te` : t`Tocca a ${ph({ name: name(trigger) })}`,
      color: color(trigger),
      icon: icon?.(trigger),
    });
  }, [trigger, paused, you, name, color, icon]);

  // Hides the message after the animation (restarts if a new one arrives).
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), DURATION);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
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
