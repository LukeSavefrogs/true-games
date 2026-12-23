import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { playSound } from '../../audio';
import './motion.css';
import { FLIGHT } from './timing';

/** Moves inside the same zone shorter than this are ignored (hover, selection…). */
const NUDGE_PX = 20;

/** A destination with a delay, to let another flight go first. */
export interface Target {
  spot: string;
  delay?: number;
}

/** A copy of an element flying between two spots (e.g. cards drawn by an opponent). */
export interface ExtraFlight {
  /** Selector, inside the area, of the element to copy. */
  like: string;
  from: string;
  to: string;
  delay?: number;
}

interface Props {
  /** Changes with every move: only then `from`, `to` and `extra` are asked. */
  trigger: unknown;
  /** Changes when the table is seen from another seat: nothing flies then. */
  reset?: unknown;
  /** Spot a card that just appeared comes from (default: none, it just appears). */
  from?: (key: string) => string | Target | null | undefined;
  /** Spot a card that just disappeared goes to (default: none, it just disappears). */
  to?: (key: string) => string | Target | null | undefined;
  extra?: () => ExtraFlight[];
  className?: string;
  children: ReactNode;
}

interface Snap {
  el: HTMLElement;
  zone: string | null;
  /** Center, in page coordinates. */
  x: number;
  y: number;
  /** Center, relative to the zone. */
  zx: number;
  zy: number;
  /** Layout size (without transforms). */
  w: number;
  h: number;
  angle: number;
  scale: number;
  /** Kept here: a card that left the page has no computed style. */
  radius: string;
}

interface Pose {
  x: number;
  y: number;
  angle: number;
  /** Scale relative to the ghost's size. */
  scale: number;
  opacity: number;
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The card's own finite animations (an entry "pop", a transition), not the endless ones. */
const ownAnimations = (el: HTMLElement) =>
  el.getAnimations().filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));

/**
 * Where the card rests: its entry animation or transition, if any, is
 * skipped to the end while measuring, then put back.
 */
function measure(el: HTMLElement): Snap {
  const anims = ownAnimations(el);
  const times = anims.map((a) => a.currentTime);
  anims.forEach((a) => (a.currentTime = Number(a.effect!.getComputedTiming().endTime)));
  try {
    return measureNow(el);
  } finally {
    anims.forEach((a, i) => (a.currentTime = times[i]));
  }
}

function measureNow(el: HTMLElement): Snap {
  const r = el.getBoundingClientRect();
  const zoneEl = el.closest<HTMLElement>('[data-zone]');
  const z = zoneEl?.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const style = getComputedStyle(el);
  const transform = style.transform;
  const m = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform) : null;
  return {
    el,
    zone: zoneEl?.dataset.zone ?? null,
    x: cx + scrollX,
    y: cy + scrollY,
    zx: z ? cx - z.left : cx,
    zy: z ? cy - z.top : cy,
    w: el.offsetWidth,
    h: el.offsetHeight,
    angle: m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0,
    scale: m ? Math.hypot(m.a, m.b) : 1,
    radius: style.borderRadius,
  };
}

/**
 * Animates the cards inside it: every element with `data-card="<key>"` that
 * changes place flies from where it was; a card that appears comes from the
 * spot (`data-spot="<name>"`) given by `data-from` or `from`; a card that
 * disappears goes to the one given by `data-to` (set before it leaves) or `to`.
 * Moves inside the same `data-zone` (e.g. a hand that reflows) fly too.
 */
export function CardMotion({ trigger, reset, from, to, extra, className = '', children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const seen = useRef<Map<string, Snap> | null>(null);
  const last = useRef({ trigger, reset });
  /** Flight in progress for each real card, to stop it if the card moves again. */
  const running = useRef(new Map<Element, () => void>());

  useEffect(() => {
    const flights = running.current;
    return () => flights.forEach((stop) => stop());
  }, []);

  useLayoutEffect(() => {
    const el = root.current;
    const ghosts = layer.current;
    if (!el || !ghosts) return;
    const now = new Map<string, Snap>();
    el.querySelectorAll<HTMLElement>('[data-card]').forEach((c) => {
      if (!ghosts.contains(c)) now.set(c.dataset.card!, measure(c));
    });
    const before = seen.current;
    const moved = last.current.trigger !== trigger;
    const rotated = last.current.reset !== reset;
    seen.current = now;
    last.current = { trigger, reset };
    if (!before || rotated) return;
    if (reduced()) {
      // No flights, but still the sound of the move.
      if (moved) playSound('card');
      return;
    }

    const spot = (name: string | null | undefined) => {
      if (!name) return null;
      const find = (at: ParentNode) => at.querySelector<HTMLElement>(`[data-spot="${name}"]`);
      // The players can be in the bar of the room (see Seats), outside the table.
      const s = find(el) ?? find(document);
      if (!s) return null;
      const r = s.getBoundingClientRect();
      return r.width || r.height ? r : null;
    };
    /** Pose at a spot: centered, shrunk to its height, never larger than the card. */
    const at = (r: DOMRect, h: number, opacity: number): Pose => ({
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      angle: 0,
      scale: Math.min(1, Math.max(0.35, r.height / h)),
      opacity,
    });
    const pose = (s: Snap, size: number): Pose => ({
      x: s.x - scrollX,
      y: s.y - scrollY,
      angle: s.angle,
      scale: (s.w * s.scale) / (size || 1),
      opacity: 1,
    });

    /**
     * Copies landing in the same zone leave together: a copy that landed sits
     * above the real cards, so a neighbour still in flight would cover the
     * wrong side of it for a moment.
     */
    const groups = new Map<string, { flying: number; landed: (() => void)[]; endMs: number }>();

    let arrivals = 0;
    now.forEach((s, key) => {
      const old = before.get(key);
      if (old) {
        const sameZone = old.zone === s.zone;
        // Inside a zone only a move reflows the cards: anything else (hover, selection) stays put.
        if (sameZone && !moved) return;
        const dist = sameZone ? Math.hypot(s.zx - old.zx, s.zy - old.zy) : Math.hypot(s.x - old.x, s.y - old.y);
        if (dist < (sameZone ? NUDGE_PX : 2)) return;
        // Inside a zone, the zone itself may have moved: start from the same offset.
        const start = sameZone ? { ...old, x: s.x + old.zx - s.zx, y: s.y + old.zy - s.zy } : old;
        launch(s.el, s, pose(start, s.w), pose(s, s.w), 0);
        return;
      }
      const f = s.el.dataset.from ?? (moved ? from?.(key) : null);
      const source = typeof f === 'string' ? { spot: f } : f;
      const r = spot(source?.spot);
      if (r)
        launch(s.el, s, at(r, s.h, 0.2), pose(s, s.w), (source!.delay ?? 0) + arrivals++ * FLIGHT.arrivalStaggerMs);
    });

    let exits = 0;
    before.forEach((s, key) => {
      if (now.has(key)) return;
      const t = s.el.dataset.to ?? (moved ? to?.(key) : null);
      const target = typeof t === 'string' ? { spot: t } : t;
      const r = spot(target?.spot);
      if (r) launch(null, s, pose(s, s.w), at(r, s.h, 0), (target!.delay ?? 0) + exits++ * FLIGHT.exitStaggerMs);
    });

    if (moved && extra) {
      for (const f of extra()) {
        const like = el.querySelector<HTMLElement>(f.like);
        const a = spot(f.from);
        const b = spot(f.to);
        if (!like || !a || !b || ghosts.contains(like)) continue;
        const s = measure(like);
        launch(null, s, at(a, s.h, 0.2), at(b, s.h, 0), f.delay ?? 0);
      }
    }

    /**
     * Flies a copy of `s.el` from `a` to `b`. With `real`, that card stays
     * hidden until the copy lands on it.
     */
    function launch(real: HTMLElement | null, s: Snap, a: Pose, b: Pose, delay: number) {
      if (real) {
        running.current.get(real)?.();
        // It lands in place: its own entry animation would play again under the copy.
        ownAnimations(real).forEach((x) => x.cancel());
      }
      // The rustle of the card leaving its place.
      playSound('card', delay);
      const g = s.el.cloneNode(true) as HTMLElement;
      g.removeAttribute('data-card');
      g.removeAttribute('data-spot');
      g.removeAttribute('data-zone');
      g.removeAttribute('id');
      g.setAttribute('aria-hidden', 'true');
      g.classList.add('cm-ghost');
      // Which card it lands on (for tests and debugging).
      if (real?.dataset.card) g.dataset.for = real.dataset.card;
      Object.assign(g.style, {
        left: `${b.x - s.w / 2}px`,
        top: `${b.y - s.h / 2}px`,
        width: `${s.w}px`,
        height: `${s.h}px`,
        borderRadius: s.radius,
        visibility: 'visible',
      });
      ghosts!.appendChild(g);
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const lift = Math.min(40, Math.hypot(dx, dy) * 0.15);
      const anim = g.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) rotate(${a.angle}deg) scale(${a.scale})`, opacity: a.opacity },
          {
            transform: `translate(${dx / 2}px, ${dy / 2 - lift}px) rotate(${(a.angle + b.angle) / 2 - 4}deg) scale(${(a.scale + b.scale) / 2 + 0.06})`,
            opacity: 1,
            offset: 0.5,
          },
          { transform: `rotate(${b.angle}deg) scale(${b.scale})`, opacity: b.opacity },
        ],
        { duration: FLIGHT.durationMs, delay, easing: FLIGHT.easing, fill: 'both' },
      );
      if (real) real.style.visibility = 'hidden';
      const group = real && s.zone ? (groups.get(s.zone) ?? { flying: 0, landed: [], endMs: 0 }) : null;
      if (group && s.zone) {
        group.flying++;
        group.endMs = Math.max(group.endMs, delay + FLIGHT.durationMs);
        groups.set(s.zone, group);
      }
      let done = false;
      let landed = false;
      const stop = () => {
        if (done) return;
        done = true;
        clearTimeout(safety);
        anim.cancel();
        g.remove();
        if (real) {
          real.style.visibility = '';
          if (running.current.get(real) === stop) running.current.delete(real);
        }
        // Stopped before landing (the card moved again): the others don't wait for it.
        if (!landed) land();
      };
      function land() {
        if (landed) return;
        landed = true;
        if (!group) return stop();
        group.landed.push(stop);
        if (--group.flying === 0) group.landed.splice(0).forEach((f) => f());
        else {
          // Wait for the last neighbour to land, but never forever if its animation stalled.
          clearTimeout(safety);
          safety = setTimeout(stop, group.endMs - delay - FLIGHT.durationMs + 800);
        }
      }
      anim.onfinish = land;
      // In a background tab animations can stall: never leave a card hidden.
      let safety = setTimeout(stop, FLIGHT.durationMs + delay + 800);
      if (real) running.current.set(real, stop);
    }
  });

  return (
    <div ref={root} className={`card-motion ${className}`}>
      {children}
      <div ref={layer} className="cm-layer" aria-hidden />
    </div>
  );
}
