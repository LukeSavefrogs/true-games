import { ph, t } from '@lingui/core/macro';
import {
  airHockeyAdvance,
  airHockeyAim,
  airHockeyFromView,
  type AirHockeyState,
  type AirHockeyView,
} from '@veroplay/shared';
import { useCallback, useEffect, useRef } from 'react';
import type { OnlineGameProps } from '..';
import { AirHockeyTable } from './AirHockeyTable';
import './airhockey.css';

/** How often the mallet's position goes to the server (ms). */
const SEND_MS = 30;
/**
 * Moves can be dropped on a weak connection: the last one goes out again
 * this many times, this far apart (ms), so the server ends up with it.
 */
const RESENDS = 2;
const RESEND_MS = 200;
/** How fast a correction from the server fades in (ms). */
const SMOOTH_MS = 90;
/** Corrections bigger than this are applied at once (e.g. the puck back to the centre). */
const SNAP = 0.25;

interface Offset {
  x: number;
  y: number;
}

/**
 * Online match. The server runs the game; between its updates (about 30 a
 * second) the client keeps simulating, so the puck moves smoothly and your
 * mallet answers at once. Server corrections are blended in, not jumped to.
 */
export function AirHockeyOnline({ room, me, sendMove, streamMove }: OnlineGameProps) {
  const view = room.state as AirHockeyView | null;
  const seat = view?.me ?? -1;
  const sim = useRef<AirHockeyState | null>(null);
  // Difference between what's drawn and the simulation, fading to zero.
  const offset = useRef<{ puck: Offset; other: Offset; at: number }>({
    puck: { x: 0, y: 0 },
    other: { x: 0, y: 0 },
    at: 0,
  });
  const pending = useRef<{ x: number; y: number } | null>(null);
  const resend = useRef({ move: null as { x: number; y: number } | null, left: 0, at: 0 });
  // Someone is disconnected: the server holds the game still, and so does the table.
  const away = room.players.find((p) => !p.connected && view?.players.includes(p.id));
  const paused = useRef(false);
  paused.current = !!away && view?.winner === null;
  const send = streamMove ?? sendMove;
  if (!sim.current && view) sim.current = airHockeyFromView(view, Date.now());

  // A new table from the server.
  useEffect(() => {
    if (!view) return;
    const now = Date.now();
    const next = airHockeyFromView(view, now);
    const prev = sim.current;
    if (prev && seat >= 0) {
      // Your own mallet stays where you are pointing: the server's lags behind.
      const mallets = next.mallets.slice() as AirHockeyState['mallets'];
      mallets[seat] = prev.mallets[seat];
      next.mallets = mallets;
    }
    if (prev) {
      const o = blended(offset.current, now);
      const goal = prev.score[0] !== next.score[0] || prev.score[1] !== next.score[1];
      const other = seat === 1 ? 0 : 1;
      offset.current = {
        puck: goal ? zero() : correction(prev.puck.x + o.puck.x - next.puck.x, prev.puck.y + o.puck.y - next.puck.y),
        other: correction(
          prev.mallets[other].x + o.other.x - next.mallets[other].x,
          prev.mallets[other].y + o.other.y - next.mallets[other].y,
        ),
        at: now,
      };
    }
    sim.current = next;
  }, [view, seat]);

  const frame = useCallback(
    (now: number) => {
      // Goals are the server's: until it says so the puck waits in the net.
      const s = paused.current ? { ...sim.current!, at: now } : airHockeyAdvance(sim.current!, now, false);
      sim.current = s;
      const o = blended(offset.current, now);
      const other = seat === 1 ? 0 : 1;
      const mallets = s.mallets.slice() as AirHockeyState['mallets'];
      mallets[other] = { ...mallets[other], x: mallets[other].x + o.other.x, y: mallets[other].y + o.other.y };
      return { ...s, puck: { ...s.puck, x: s.puck.x + o.puck.x, y: s.puck.y + o.puck.y }, mallets };
    },
    [seat],
  );

  // The mallet's position goes out a few dozen times a second, the latest only.
  useEffect(() => {
    if (seat < 0) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const r = resend.current;
      if (pending.current) {
        send(pending.current);
        resend.current = { move: pending.current, left: RESENDS, at: now };
        pending.current = null;
      } else if (r.move && r.left > 0 && now - r.at >= RESEND_MS) {
        send(r.move);
        resend.current = { ...r, left: r.left - 1, at: now };
      }
    }, SEND_MS);
    return () => clearInterval(timer);
  }, [seat, send]);

  const aim = useCallback(
    (x: number, y: number) => {
      if (!sim.current || seat < 0) return;
      sim.current = airHockeyAim(sim.current, seat, x, y);
      const m = sim.current.mallets[seat];
      pending.current = { x: m.tx, y: m.ty };
    },
    [seat],
  );

  if (!view) return null;
  const name = (i: number) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
  const playing = me !== null && seat >= 0 && view.winner === null && !away;

  return (
    <div className="game-area">
      <AirHockeyTable
        frame={frame}
        me={me === null ? -1 : seat}
        table={view.table}
        players={[view.players[0], view.players[1]]}
        names={[name(0), name(1)]}
        score={view.score}
        target={view.target}
        onAim={playing ? aim : undefined}
        notice={away && view.winner === null ? t`In attesa di ${ph({ name: away.name })}…` : undefined}
      />
    </div>
  );
}

const zero = (): Offset => ({ x: 0, y: 0 });

const correction = (x: number, y: number): Offset => (Math.hypot(x, y) > SNAP ? zero() : { x, y });

/** The offsets still left at `now`. */
function blended(o: { puck: Offset; other: Offset; at: number }, now: number) {
  const k = Math.exp(-Math.max(0, now - o.at) / SMOOTH_MS);
  return { puck: { x: o.puck.x * k, y: o.puck.y * k }, other: { x: o.other.x * k, y: o.other.y * k } };
}
