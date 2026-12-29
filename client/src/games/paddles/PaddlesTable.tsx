import { ph, t } from '@lingui/core/macro';
import { PD_W, type PaddlesState, type PaddlesTheme } from '@veroplay/shared';
import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { playSound } from '../../audio';
import { dialogOpen } from '../../components/dialogOpen';
import { Seats } from '../../components/Seats';
import { Button } from '../../components/ui/Button';
import { lookOf } from './look';
import { createField } from './PaddlesScene';
import './paddles.css';

/** How fast a paddle moves with the keys (units per second). */
const KEY_SPEED = 1.5;

interface Props {
  frame: (now: number) => PaddlesState;
  /** The seat at the bottom of the field. */
  seat: number;
  /** The viewer's seat: null for spectators and for two players on one device. */
  me: number | null;
  /** Ids and names of the two players, by seat. */
  players: string[];
  names: string[];
  score: [number, number];
  target: number;
  theme: PaddlesTheme;
  /** Moves a seat's paddle; missing when there's nothing to move. */
  onAim?: (seat: number, x: number) => void;
  /** Both paddles are played on this device: each one from its half of the field. */
  both?: boolean;
  /** Shown over the field while the game stands still (e.g. a player is away). */
  notice?: string;
  /** Only where the game can be stopped. */
  pause?: { on: boolean; set: (on: boolean) => void };
}

/** The players, the field and who scores each point. */
export function PaddlesTable(props: Props) {
  const { seat, me, players, names, score, target, theme, onAim, both = false, notice, pause } = props;
  const flash = usePointFlash(score, me);
  const { holder, touch } = useField(props);
  let text = '';
  if (flash) {
    if (me === null) text = t`Point for ${ph({ name: names[flash.seat] })}!`;
    else text = flash.seat === me ? t`Point!` : t`Point lost!`;
  }

  return (
    <div className="pd-wrap">
      <Seats
        // Your side is the near one, so you come last.
        seats={[1 - seat, seat].map((i) => ({
          id: players[i],
          color: lookOf(theme).colors[i === seat ? 0 : 1],
          value: score[i],
          valueLabel: t`Points`,
        }))}
        name={(id) => names[players.indexOf(id)]}
        you={me === null ? null : players[me]}
      />
      <div className="pd-head">
        <span className="pd-target">{t`first to ${ph({ n: target })} points`}</span>
        {pause && (
          <Button
            className="btn pd-stop"
            aria-label={t`Pause`}
            title={t`Pause`}
            disabled={pause.on}
            // Keeps the focus, so P still resumes (Firefox sends no keys from a disabled button).
            focusableWhenDisabled
            onClick={() => pause.set(true)}
          >
            <Pause size={18} />
          </Button>
        )}
      </div>
      <div className="pd-stage">
        <div className={`pd-frame pd-${lookOf(theme).id}${onAim ? ' playable' : ''}${both ? ' both' : ''}`} {...touch}>
          <div ref={holder} className="pd-field" role="img" aria-label={t`Game field`} />
          {flash && (
            <div
              key={flash.key}
              className={`pd-flash ${me === null || flash.seat === me ? 'good' : 'bad'}`}
              role="status"
            >
              {text}
            </div>
          )}
        </div>
        {notice && (
          <div className="pd-over" role="status">
            <b className="card">{notice}</b>
          </div>
        )}
        {pause?.on && (
          <div className="pd-over">
            <div className="card stack center">
              <h3>{t`Paused`}</h3>
              <Button className="btn primary with-icon" onClick={() => pause.set(false)}>
                <Play size={18} aria-hidden /> {t`Resume`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Draws the field, and moves the paddles with the mouse, the fingers and the keys. */
function useField(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const holder = useRef<HTMLDivElement>(null);
  /** Which paddle each finger moves. */
  const fingers = useRef(new Map<number, number>());

  /** The middle of the paddle goes right where the mouse or the finger is. */
  const follow = (seat: number, e: { clientX: number }) => {
    if (!holder.current) return;
    const { left, width } = holder.current.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * PD_W;
    latest.current.onAim?.(seat, latest.current.seat === 1 ? PD_W - x : x);
  };

  useEffect(() => {
    /** The keys held down, the last one pressed first: the paddle they move and which way. */
    let held: { key: string; near: boolean; dir: number }[] = [];
    let before = Date.now();
    // The setup may have been scrolled down.
    holder.current!.closest('.pd-wrap')!.scrollIntoView({ block: 'nearest' });

    const remove = createField(holder.current!, {
      theme: latest.current.theme,
      seat: () => latest.current.seat,
      frame: (now) => {
        const { frame, onAim, seat } = latest.current;
        let s = frame(now);
        const dt = Math.min(0.1, (now - before) / 1000);
        before = now;
        for (const near of [true, false]) {
          const key = held.find((k) => k.near === near);
          if (!key || !onAim) continue;
          const mine = near ? seat : 1 - seat;
          onAim(mine, s.paddles[mine].x + key.dir * (seat === 1 ? -1 : 1) * KEY_SPEED * dt);
          s = frame(now);
        }
        return s;
      },
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return;
      const { onAim, both, pause } = latest.current;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (pause && (key === 'p' || key === 'Escape')) {
        if (!e.repeat) pause.set(!pause.on);
        e.preventDefault();
        return;
      }
      const arrow = key === 'ArrowLeft' || key === 'ArrowRight';
      if (!onAim || !(arrow || key === 'a' || key === 'd')) return;
      const dir = key === 'ArrowLeft' || key === 'a' ? -1 : 1;
      // With two players here, the letters are for the one at the top.
      held = [{ key, near: arrow || !both, dir }, ...held.filter((k) => k.key !== key)];
      e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      held = held.filter((k) => k.key !== key);
    };
    const onBlur = () => {
      held = [];
    };
    // On the whole page: a fast mouse leaves the field before the paddle gets to the wall.
    const onMouse = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !dialogOpen()) follow(latest.current.seat, e);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointermove', onMouse);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointermove', onMouse);
      remove();
    };
  }, []);

  const lift = (e: ReactPointerEvent) => {
    fingers.current.delete(e.pointerId);
  };
  const touch = {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse' || !holder.current) return;
      const { top, height } = holder.current.getBoundingClientRect();
      const far = props.both && e.clientY < top + height / 2;
      const mine = far ? 1 - props.seat : props.seat;
      e.currentTarget.setPointerCapture(e.pointerId);
      fingers.current.set(e.pointerId, mine);
      follow(mine, e);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const mine = fingers.current.get(e.pointerId);
      if (mine !== undefined) follow(mine, e);
    },
    onPointerUp: lift,
    onPointerCancel: lift,
  };
  return { holder, touch };
}

/** Who just scored, for a moment after each point. */
function usePointFlash(score: [number, number], me: number | null) {
  const [flash, setFlash] = useState<{ seat: number; key: number } | null>(null);
  const last = useRef(score);
  const [a, b] = score;
  useEffect(() => {
    const [pa, pb] = last.current;
    last.current = [a, b];
    const seat = a > pa ? 0 : b > pb ? 1 : null;
    if (seat === null) return;
    playSound(me === null || seat === me ? 'right' : 'wrong');
    setFlash({ seat, key: a + b });
    const timer = setTimeout(() => setFlash(null), 1100);
    return () => clearTimeout(timer);
  }, [a, b]);
  return flash;
}
