import { ph, t } from '@lingui/core/macro';
import {
  paddlesAdvance,
  paddlesAim,
  paddlesFromView,
  paddlesLateHit,
  type PaddlesMove,
  type PaddlesState,
  type PaddlesView,
} from '@veroplay/shared';
import { useCallback, useEffect, useRef } from 'react';
import type { OnlineGameProps } from '..';
import { PaddlesTable } from './PaddlesTable';

/** How often the paddle's position goes to the server (ms). */
const SEND_MS = 30;
/**
 * Moves can be dropped on a weak connection: the last one goes out again
 * this many times, this far apart (ms), so the server ends up with it.
 */
const RESENDS = 2;
const RESEND_MS = 200;
/** How fast a correction from the server fades in (ms). */
const SMOOTH_MS = 80;
/** Corrections bigger than this are applied at once. */
const SNAP = 0.25;

/** How far what's drawn is from the simulation: each ball, by id, and the opponent's paddle. */
interface Offsets {
  balls: Map<number, { x: number; y: number }>;
  paddle: number;
  at: number;
}

/** How much of an offset is left at `now`. */
const fading = (o: Offsets, now: number) => Math.exp(-Math.max(0, now - o.at) / SMOOTH_MS);

/**
 * Online match. The server runs the game; between its updates (about 30 a
 * second) the client keeps simulating, so the balls move smoothly and your
 * paddle answers at once. Server corrections are blended in, not jumped to.
 * The server hears of your paddle late, so your hits are sent as they happen.
 */
export function PaddlesOnline({ room, me, sendMove, streamMove }: OnlineGameProps) {
  const view = room.state as PaddlesView | null;
  const seat = me === null ? -1 : (view?.me ?? -1);
  const sim = useRef<PaddlesState | null>(null);
  const offsets = useRef<Offsets>({ balls: new Map(), paddle: 0, at: 0 });
  const pending = useRef<PaddlesMove | null>(null);
  const resend = useRef({ move: null as PaddlesMove | null, left: 0, at: 0 });
  /** Your last hit of each ball, by id, until the server has it too. */
  const hits = useRef(new Map<number, { count: number; x: number; at: number }>());
  // Someone is disconnected: the server holds the game still, and so does the field.
  const away = room.players.find((p) => !p.connected && view?.players.includes(p.id));
  const paused = useRef(false);
  paused.current = !!away && view?.winner === null;
  const send = streamMove ?? sendMove;
  if (!sim.current && view) sim.current = paddlesFromView(view, Date.now());
  /** For spectators, the paddle at the top is the one whose moves are smoothed. */
  const other = seat === 1 ? 0 : 1;

  // A new state from the server.
  useEffect(() => {
    if (!view) return;
    const now = Date.now();
    let next = paddlesFromView(view, now);
    const prev = sim.current;
    // Your own paddle stays where you are pointing: the server's lags behind.
    if (prev && seat >= 0) next = paddlesAim(next, seat, prev.paddles[seat].x);
    // Before the offsets, which would count your hits as corrections.
    for (const [id, hit] of hits.current) {
      const ball = next.balls.find((b) => b.id === id);
      if (!ball || ball.hits >= hit.count) hits.current.delete(id);
      else next = paddlesLateHit(next, seat, hit.x, hit.at);
    }
    if (prev) {
      const k = fading(offsets.current, now);
      const balls: Offsets['balls'] = new Map();
      for (const b of next.balls) {
        const before = prev.balls.find((p) => p.id === b.id);
        if (!before) continue;
        const o = offsets.current.balls.get(b.id);
        const x = before.x + (o?.x ?? 0) * k - b.x;
        const y = before.y + (o?.y ?? 0) * k - b.y;
        if (Math.hypot(x, y) <= SNAP) balls.set(b.id, { x, y });
      }
      const paddle = prev.paddles[other].x + offsets.current.paddle * k - next.paddles[other].x;
      offsets.current = { balls, paddle, at: now };
    }
    sim.current = next;
  }, [view, seat, other]);

  const frame = useCallback(
    (now: number) => {
      // Points and power-ups are the server's.
      const prev = sim.current!;
      const s = paused.current ? { ...prev, at: now } : paddlesAdvance(prev, now, false);
      sim.current = s;
      for (const b of s.balls) {
        if (b.last !== seat || b.hitAt === undefined || hits.current.get(b.id)?.count === b.hits) continue;
        if (b.hits === prev.balls.find((p) => p.id === b.id)?.hits) continue;
        const { x } = s.paddles[seat];
        hits.current.set(b.id, { count: b.hits, x, at: b.hitAt });
        const move: PaddlesMove = { x, hitAt: b.hitAt };
        send(move);
        // A repeat only has to place the paddle.
        resend.current = { move: { x }, left: RESENDS, at: now };
        pending.current = null;
      }
      const k = fading(offsets.current, now);
      const paddles = s.paddles.slice() as PaddlesState['paddles'];
      paddles[other] = { ...paddles[other], x: paddles[other].x + offsets.current.paddle * k };
      const balls = s.balls.map((b) => {
        const o = offsets.current.balls.get(b.id);
        return o ? { ...b, x: b.x + o.x * k, y: b.y + o.y * k } : b;
      });
      return { ...s, paddles, balls };
    },
    [other, seat, send],
  );

  // The paddle's position goes out a few dozen times a second, the latest only.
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

  const aim = useCallback((mine: number, x: number) => {
    if (!sim.current) return;
    sim.current = paddlesAim(sim.current, mine, x);
    pending.current = { x: sim.current.paddles[mine].x };
  }, []);

  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const playing = seat >= 0 && view.winner === null && !away;

  return (
    <div className="game-area">
      <PaddlesTable
        // The host may change it before a rematch.
        key={view.theme}
        frame={frame}
        seat={seat === 1 ? 1 : 0}
        me={seat < 0 ? null : seat}
        players={view.players}
        names={view.players.map(name)}
        score={view.score}
        theme={view.theme}
        target={view.target}
        onAim={playing ? aim : undefined}
        notice={away && view.winner === null ? t`Waiting for ${ph({ name: away.name })}…` : undefined}
      />
    </div>
  );
}
