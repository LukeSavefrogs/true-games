import { KABOO_TURN_GAP_MS, type KabooCard, type KabooView } from '@veroplay/shared';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { playSound } from '../../audio';
import { CardBack, CardFace } from './KabooCard';

/** How long a card takes to fly from one place to another: slow enough to follow. */
const FLIGHT_MS = 850;
/** Cards dealt fly faster: the deal must fit in KABOO_DEAL_MS. */
const DEAL_FLIGHT_MS = 480;
/** Pause between two cards dealt. */
const DEAL_STAGGER = 45;
/** How long the cards touched by a move stay highlighted. */
const TOUCH_MS = 2600;
/**
 * Pause between the end of a turn and the start of the next: the last cards
 * land (a swap takes up to 300 + FLIGHT_MS), then at least a second to see them.
 * The rules add it to the time limit of the turn.
 */
export const TURN_GAP_MS = KABOO_TURN_GAP_MS;

/** A card moving from one place on the table to another (screen positions). */
export interface Flight {
  id: number;
  from: DOMRect;
  to: DOMRect;
  /** Face shown while flying; null = face down. */
  card: KabooCard | null;
  delay: number;
  duration: number;
  /** Place (data-kb key) hidden until the card lands. */
  target: string;
}

export interface Touched {
  keys: string[];
  /** Seat of whoever made the move. */
  seat: number;
  /** The move was a peek: shows an eye on the card. */
  peek: boolean;
}

export const slotKey = (owner: number, slot: number) => `slot-${owner}-${slot}`;

/**
 * Animations of the last move: cards flying between deck, discards, the card
 * in hand and the players' grids, and the cards touched highlighted. Places
 * are found by their `data-kb` attribute inside `root`.
 */
export function useFlights(root: RefObject<HTMLElement | null>, v: KabooView) {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [touched, setTouched] = useState<Touched | null>(null);
  const prev = useRef<{ last: string; hand: number; holding: boolean; top: number | null } | null>(null);
  const nextId = useRef(0);

  useLayoutEffect(() => {
    const p = prev.current;
    const last = JSON.stringify(v.last);
    prev.current = { last, hand: v.hand, holding: v.holding, top: v.top?.id ?? null };
    const el = root.current;
    if (!el) return;
    const dealt = v.phase === 'peek' && (!p || p.hand !== v.hand);
    if (!dealt && (!p || p.last === last)) return;

    const box = (key: string) => {
      const n = el.querySelector(`[data-kb="${key}"]`);
      if (!n) return null;
      return (n.matches('.kb-card') ? n : (n.querySelector('.kb-card') ?? n)).getBoundingClientRect();
    };
    const list: Omit<Flight, 'id'>[] = [];
    const fly = (from: string, to: string, card: KabooCard | null, delay = 0, duration = FLIGHT_MS) => {
      const a = box(from);
      const b = box(to);
      if (a && b) list.push({ from: a, to: b, card, delay, duration, target: to });
    };
    let touch: Touched | null = null;

    if (dealt) {
      // Round after round, one card each, as at a real table.
      let i = 0;
      const most = Math.max(...v.slots.map((s) => s.length));
      for (let s = 0; s < most; s++) {
        v.slots.forEach((cards, o) => {
          if (s < cards.length) fly('deck', slotKey(o, s), null, i++ * DEAL_STAGGER, DEAL_FLIGHT_MS);
        });
      }
    } else if (v.last) {
      const l = v.last;
      switch (l.kind) {
        case 'draw':
          fly('deck', 'held', null);
          break;
        case 'take':
          fly('discard', 'held', l.card);
          break;
        case 'swap':
          // The old card goes to the discards, the one in hand takes its place.
          fly(slotKey(l.player, l.slot), 'discard', l.card);
          fly('held', slotKey(l.player, l.slot), null, 300);
          touch = { keys: [slotKey(l.player, l.slot)], seat: l.player, peek: false };
          break;
        case 'discard':
          fly('held', 'discard', l.card);
          break;
        case 'peek':
          touch = { keys: [slotKey(l.owner, l.slot)], seat: l.player, peek: true };
          break;
        case 'exchange': {
          const a = slotKey(l.a.owner, l.a.slot);
          const b = slotKey(l.b.owner, l.b.slot);
          fly(a, b, null);
          fly(b, a, null);
          touch = { keys: [a, b], seat: l.player, peek: false };
          break;
        }
        case 'snap': {
          const key = slotKey(l.player, l.slot);
          if (l.ok) fly(key, 'discard', l.card);
          else if (l.penalty) fly('deck', slotKey(l.player, v.slots[l.player].length - 1), null, 900);
          touch = { keys: [key], seat: l.player, peek: false };
          break;
        }
        case 'timeout':
          // The card in hand, if any, was discarded.
          if (p?.holding && v.top && v.top.id !== p.top) fly('held', 'discard', v.top);
          break;
      }
    }

    // The rustle of each card moved, even when they don't fly.
    for (const f of list) playSound('card', f.delay);
    if (list.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFlights((f) => [...f, ...list.map((x) => ({ ...x, id: nextId.current++ }))]);
    }
    if (touch) setTouched(touch);
  }, [v.seq, v.hand]);

  useEffect(() => {
    if (!touched) return;
    const timer = setTimeout(() => setTouched(null), TOUCH_MS);
    return () => clearTimeout(timer);
  }, [touched]);

  const landed = (id: number) => setFlights((f) => f.filter((x) => x.id !== id));
  const hidden = new Set(flights.map((f) => f.target));
  return { flights, hidden, touched, landed };
}

function Ghost({ flight: f, onDone }: { flight: Flight; onDone: (id: number) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const dx = f.from.left - f.to.left;
    const dy = f.from.top - f.to.top;
    const scale = f.from.width / f.to.width;
    const anim = ref.current!.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        { transform: `translate(${dx / 2}px, ${dy / 2 - 24}px) scale(${(scale + 1) / 2 + 0.08}) rotate(-6deg)`, offset: 0.5 },
        { transform: 'none' },
      ],
      { duration: f.duration, delay: f.delay, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)', fill: 'backwards' },
    );
    anim.onfinish = () => onDone(f.id);
    // In a background tab animations can stall: never leave a card hidden.
    const safety = setTimeout(() => onDone(f.id), f.duration + f.delay + 800);
    return () => {
      anim.cancel();
      clearTimeout(safety);
    };
  }, []);
  return (
    <span
      ref={ref}
      className="kb-ghost"
      style={{ left: f.to.left, top: f.to.top, ['--card-w' as string]: `${f.to.width}px` }}
    >
      {f.card ? <CardFace card={f.card} /> : <CardBack />}
    </span>
  );
}

/** The cards in flight, above the table. */
export function Flights({ flights, onDone }: { flights: Flight[]; onDone: (id: number) => void }) {
  if (!flights.length) return null;
  return (
    <div className="kb-flights" aria-hidden>
      {flights.map((f) => (
        <Ghost key={f.id} flight={f} onDone={onDone} />
      ))}
    </div>
  );
}
