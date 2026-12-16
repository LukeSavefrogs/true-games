import { t, ph } from '@lingui/core/macro';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { playSound } from '../audio';

const DURATION = 1900;
/** Default idle time (ms) before the reminder. */
const IDLE = 10000;
/** Idle time (ms) for slow, thoughtful games (e.g. Burraco, Chess). */
export const SLOW_IDLE = 30000;
/** VITE_TURN_REMINDER_MS at build time overrides every game's wait (e.g. in tests). */
const FORCED_IDLE = parseIdle(import.meta.env.VITE_TURN_REMINDER_MS);

function parseIdle(value: string | undefined): number | undefined {
  const ms = Number(value);
  return value && Number.isFinite(ms) && ms >= 0 ? ms : undefined;
}

interface Props {
  /** Current player (null = none, e.g. game over). */
  current: string | null;
  /**
   * The player using this device. If set, the message only shows
   * on their turn ("Tocca a te"), and only after `idle` ms without a
   * tap or key press; otherwise at once on every turn change.
   */
  you?: string | null;
  /** How long (ms) the player must stay idle before the reminder (10 s by default). */
  idle?: number;
  name: (id: string) => string;
  /** Current player's color (CSS value). */
  color: (id: string) => string;
  icon?: (id: string) => ReactNode;
  /** Ignores turn changes (and holds the idle wait) while true. */
  paused?: boolean;
  /** The player can't move yet (pause between turns): holds the idle wait. */
  settling?: boolean;
}

interface Shown {
  key: number;
  label: string;
  color: string;
  icon: ReactNode;
}

function onBanner(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest('.turn-banner');
}

/**
 * Keeps the rest of a tap that started on the message (its pointerup and
 * click) away from the game, even if the message disappears meanwhile
 * (end of the animation): otherwise it lands on the board below, e.g.
 * firing a shot. Then calls close. Only the main button or finger counts,
 * and a lost pointerup (e.g. a context menu) can't swallow a later click.
 */
function swallowTap(down: ReactPointerEvent, close: () => void) {
  if (down.button !== 0 || !down.isPrimary) return;
  const id = down.pointerId;
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const click = (e: Event) => {
    stop(e);
    window.removeEventListener('click', click, true);
  };
  const off = () => {
    clearTimeout(safety);
    window.removeEventListener('pointerup', end, true);
    window.removeEventListener('pointercancel', end, true);
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    stop(e);
    off();
    close();
    // The click (if any) follows the pointerup; touch may delay it a bit.
    setTimeout(() => window.removeEventListener('click', click, true), 500);
  };
  const safety = setTimeout(() => {
    off();
    window.removeEventListener('click', click, true);
  }, 5000);
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
  window.addEventListener('click', click, true);
}

/** "Tocca a …" message in the center of the screen when the turn changes. */
export function TurnBanner({ current, you, name, color, icon, idle = IDLE, paused = false, settling = false }: Props) {
  const wait = FORCED_IDLE ?? idle;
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

  // A chime when your turn starts (on a shared device, at every turn change),
  // held while paused (e.g. the dice rolling).
  const chime = useRef<{ for: string | null; due: boolean }>({ for: null, due: false });
  useEffect(() => {
    const c = chime.current;
    if (current !== c.for) chime.current = { for: current, due: !!current && (!you || current === you) };
    if (chime.current.due && !paused) {
      chime.current.due = false;
      playSound('turn');
    }
  });

  // Shared device: every turn change, at once.
  useEffect(() => {
    if (you || paused || current === last.current) return;
    last.current = current;
    if (current) show(current);
  });

  // This device's player: only if they don't touch the game for `wait` ms.
  // Every tap or key press (a move, or a step of one) restarts the wait.
  const waiting = !!you && current === you && !paused && !settling;
  useEffect(() => {
    if (!waiting) return;
    let timer = setTimeout(() => show(you!), wait);
    const restart = (e: Event) => {
      clearTimeout(timer);
      // A tap on the message itself closes it at its end (see swallowTap).
      if (!onBanner(e.target)) setShown(null);
      timer = setTimeout(() => show(you!), wait);
    };
    window.addEventListener('pointerdown', restart, true);
    window.addEventListener('keydown', restart, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', restart, true);
      window.removeEventListener('keydown', restart, true);
    };
  }, [waiting, you, wait]);

  // Hides the message after the animation (restarts if a new one arrives).
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), DURATION);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown || (you && current !== you)) return null;
  return (
    // Covers the board: a tap anywhere (card or backdrop) closes it
    // without reaching the game below.
    <div
      className={you ? 'turn-banner turn-reminder' : 'turn-banner'}
      key={shown.key}
      role="status"
      title={t`Tocca per chiudere`}
      style={{ ['--turn-color' as string]: shown.color }}
      onPointerDown={(e) => swallowTap(e, () => setShown(null))}
    >
      <div className="turn-card">
        {shown.icon}
        <span>{shown.label}</span>
        <i className="turn-bar" />
      </div>
    </div>
  );
}
