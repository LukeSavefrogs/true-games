import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';
import {
  habaneroCanSpit,
  habaneroFlameDraws,
  habaneroFlameTargets,
  habaneroNext,
  habaneroWaitingFor,
  HABANERO_FLAME_DRAWS,
  HABANERO_SPIT_MS,
  habaneroTargets,
  isHabaneroAction,
  type HabaneroCard,
  type HabaneroEvent,
  type HabaneroKind,
  type HabaneroMove,
  type HabaneroView,
  type PlayerId,
} from '@veroplay/shared';
import { Window } from '../../components/Dialog';
import { Seats } from '../../components/Seats';
import { FLIGHT, HABANERO } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Flame,
  Hand,
  Layers,
  PartyPopper,
  Shuffle,
  Skull,
  Timer,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CardStatus } from '../../components/cards/CardStatus';
import { CardMotion, type ExtraFlight } from '../../components/cards/CardMotion';
import { playSound } from '../../audio';
import { TurnBanner } from '../../components/TurnBanner';
import { useEndShown } from '../../components/useEndShown';
import { useCountdown } from '../../components/TimerChip';
import { listNames, tr } from '../../i18n';
import { CardBack, CardFace, CARDS, cardName, CloseCard } from './HabaneroCard';
import { useCardDrag } from './drag';
import { HabaneroPick } from './HabaneroPick';
import { SliderField } from '../../components/ui/SliderField';
import { Button } from '../../components/ui/Button';

const KIND_ORDER = Object.keys(CARDS);

/** Color of each seat at the table. */
const SEAT_COLORS = [
  'var(--x)',
  'var(--o)',
  'var(--ok)',
  'var(--gold)',
  'var(--accent)',
  'light-dark(#3b6fc9, #8fb8f7)',
];
export const seatColor = (i: number) => SEAT_COLORS[i % SEAT_COLORS.length];

interface Props {
  view: HabaneroView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: HabaneroMove) => void;
  /** About the match, for the list of the players. */
  info?: ReactNode;
  /** Changes with every update, to restart the countdown. */
  tick: unknown;
  /** Without a Spit you let the cards pass by yourself (games against the computer). */
  autoPass?: boolean;
}

/** Where a card of the hand can be dropped: on the table, or on an opponent (cards played against someone). */
type HandTarget = { kind: 'table' } | { kind: 'seat'; seat: number };

/** Cards played against an opponent. */
const isAimed = (kind: HabaneroKind) => kind === 'steal' || kind === 'flame' || kind === 'hand';

/** The cards you drew (more than one after a High Flame) or stole, shown big in the middle for a moment. */
interface Reveal {
  cards: HabaneroCard[];
  stolen: boolean;
  seq: number;
}

interface Shout {
  seq: number;
  player: number;
  saved: boolean;
}

/** Habanero table: shared by online games and games against the computer. */
export function HabaneroTable({ view: v, name, canAct, you, onMove, info, tick, autoPass = false }: Props) {
  const me = v.me;
  const mine = canAct && me >= 0 && v.alive[me];
  const isYou = (i: number) => you != null && v.players[i] === you;
  const who = (i: number) => (isYou(i) ? t`You` : name(v.players[i]));
  /** Second-person text for "you", third-person (with `{name}`) for the others. */
  const say = (
    i: number,
    yours: MessageDescriptor,
    theirs: MessageDescriptor,
    params: Record<string, string | number> = {},
  ) => (isYou(i) ? tr(yours, params) : tr(theirs, { name: name(v.players[i]), ...params }));

  // The winner is told once the last Habanero has been shown.
  const { shown: ended } = useEndShown(v.phase === 'over', HABANERO.shoutMs);

  const [selected, setSelected] = useState<number | null>(null);
  /** The Steal card whose details list the opponents to rob. */
  const [robbing, setRobbing] = useState<number | null>(null);
  /** The card in the popup that asks whom it is played against (and the opponent it was dropped on). */
  const [picking, setPicking] = useState<{ card: number; seat: number | null } | null>(null);
  const [shout, setShout] = useState<Shout | null>(null);
  /** Order chosen for Plating (old indices). */
  const [order, setOrder] = useState<number[]>([]);
  /** Place chosen for the Habanero (0 = top). */
  const [pos, setPos] = useState(0);

  // Equal cards side by side, in the order of the rules.
  const hand = v.hand.slice().sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id - b.id);
  const myTurn = mine && v.turn === me;
  // A new turn starts only after a pause, to follow the last move.
  const settling = useTurnGap(v.turn);
  const playing = myTurn && v.phase === 'play' && !settling;
  /** You are the victim of a High Flame: draw, raise or Spit. */
  const flamed = mine && v.phase === 'flame' && v.actor === me;
  /** You have to throw a card away. */
  const discarding = mine && v.discarding.includes(me);
  const waiting = habaneroWaitingFor(v);
  const robCard = playing && robbing !== null && v.hand.some((c) => c.id === robbing) ? robbing : null;
  /** You still have to answer the card on the table. */
  const canAnswer = mine && waiting.includes(me);
  // Just after a Spit no answer is taken for a moment: the buttons wait too.
  const [locked, setLocked] = useState(false);
  useLayoutEffect(() => {
    if (!v.lockLeft) return setLocked(false);
    setLocked(true);
    const timer = setTimeout(() => setLocked(false), v.lockLeft);
    return () => clearTimeout(timer);
  }, [v.seq]);
  const canSpit = mine && habaneroCanSpit(v, me) && !locked && v.hand.some((c) => c.kind === 'spit');
  const canPass = canAnswer && (v.hand.some((c) => c.kind === 'spit') || !autoPass);
  const counted = useCountdown(v.timeLeft, tick);
  const selCard = v.hand.find((c) => c.id === selected) ?? null;

  // Sounds, the cards seen and the big Habanero, once per update.
  const seen = useRef(v.seq);
  useEffect(() => {
    if (seen.current === v.seq) return;
    seen.current = v.seq;
    for (const e of v.events) {
      switch (e.kind) {
        case 'play':
        case 'raise':
        case 'discard':
          playSound('card');
          break;
        case 'spit':
          playSound('swish');
          break;
        case 'shuffle':
          playSound('shuffle');
          break;
        case 'peek':
          playSound('fan');
          break;
        case 'steal':
          playSound('card', 0, 0.8);
          break;
        case 'claim':
          if (e.found) playSound('card', 0, 0.8);
          break;
        case 'draw':
          if (e.card?.kind === 'habanero') playSound('flame');
          else playSound('card', 0, 0.7);
          break;
        case 'milk':
          playSound('gulp', 500);
          break;
      }
    }
    const hot = v.events.find((e) => e.kind === 'draw' && e.card?.kind === 'habanero');
    if (hot) setShout({ seq: v.seq, player: hot.player, saved: v.events.some((e) => e.kind === 'milk') });
  }, [v.seq]);
  useEffect(() => {
    if (!shout) return;
    const timer = setTimeout(() => setShout(null), HABANERO.shoutMs);
    return () => clearTimeout(timer);
  }, [shout]);

  // The card you drew (or stole) is shown big in the middle for a moment, then it flies into the hand.
  // Worked out while rendering, so the card is never in the hand for a frame before the reveal.
  const [dismissed, setDismissed] = useState<number | null>(null);
  const reveal = useMemo(() => {
    const cards: HabaneroCard[] = [];
    let stolen = false;
    for (const e of v.events) {
      if (e.kind === 'draw' && e.player === me && e.card) cards.push(e.card);
      if ((e.kind === 'steal' || e.kind === 'claim') && e.player === me && e.card) {
        cards.push(e.card);
        stolen = true;
      }
    }
    // Any other move ends the reveal at once, so the cards are never held back.
    const held = cards.filter((c) => v.hand.some((h) => h.id === c.id));
    const found: Reveal | null = held.length ? { cards: held, stolen, seq: v.seq } : null;
    return dismissed !== v.seq ? found : null;
  }, [v.seq, dismissed]);
  const revealRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!reveal) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      // Where everything is now: the hand makes room for the card only as it flies in.
      const from = new Map<string, DOMRect>();
      revealRef.current?.querySelectorAll<HTMLElement>('[data-revealed]').forEach((el) => {
        from.set(el.dataset.revealed!, el.getBoundingClientRect());
      });
      const before = new Map<string, DOMRect>();
      handRef.current?.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
        before.set(el.dataset.card!, el.getBoundingClientRect());
      });
      landing.current = { from, before };
      setDismissed(reveal.seq);
    };
    const timer = setTimeout(finish, HABANERO.drawnCardRevealMs);
    // A tap on the card shown only sends it to the hand: the rest of the tap
    // (pointerup, click) must not reach the card below, which would open.
    const swallow = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    const down = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('.hb-reveal')) {
        swallow(e);
        addEventListener('pointerup', swallow, { capture: true, once: true });
        addEventListener('click', swallow, { capture: true, once: true });
        // Touch may send the click a bit later; never keep a later click away.
        setTimeout(() => removeEventListener('click', swallow, { capture: true }), 600);
      }
      // The first touch anywhere sends the card to the hand.
      finish();
    };
    addEventListener('pointerdown', down, { capture: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('pointerdown', down, { capture: true });
    };
  }, [reveal]);

  // The revealed card flies into the hand, and the others slide to make room.
  const landing = useRef<{ from: Map<string, DOMRect>; before: Map<string, DOMRect> } | null>(null);
  useLayoutEffect(() => {
    const l = landing.current;
    landing.current = null;
    if (!l || reveal || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    handRef.current?.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const old = l.from.get(el.dataset.card!) ?? l.before.get(el.dataset.card!);
      if (!old) return;
      const dx = old.left + old.width / 2 - (r.left + r.width / 2);
      const dy = old.top + old.height / 2 - (r.top + r.height / 2);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      const scale = old.width / r.width;
      el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }], {
        duration: HABANERO.revealToHandMs,
        easing: FLIGHT.easing,
      });
    });
  }, [reveal]);

  // The card chosen goes away once played (or stolen).
  useEffect(() => {
    if (selected !== null && !v.hand.some((c) => c.id === selected)) setSelected(null);
  }, [v.hand, selected]);
  // The popup closes when its card can't be played any more.
  const pickCard = picking && (playing || flamed) ? (v.hand.find((c) => c.id === picking.card) ?? null) : null;
  useEffect(() => {
    if (picking && !pickCard) setPicking(null);
  }, [picking, pickCard]);
  useEffect(() => {
    if (v.phase === 'arrange' && v.arrange) setOrder(v.arrange.map((_, i) => i));
    if (v.phase === 'insert') setPos(0);
  }, [v.phase, v.seq]);

  /** Cards drawn from the top in this update (always by one player), Habaneros apart. */
  const draws = v.events.flatMap((e) => (e.kind === 'draw' && !e.bottom && e.card?.kind !== 'habanero' ? [e] : []));
  /** Sentence about an event, if it deserves one. */
  function sentence(e: HabaneroEvent, i: number): ReactNode {
    switch (e.kind) {
      case 'play': {
        const card = e.declared ? `${cardName(e.card.kind)} (${cardName(e.declared)})` : cardName(e.card.kind);
        if (e.target === null)
          return say(e.player, msg({ message: 'You play {card}' }), msg({ message: '{name} plays {card}' }), { card });
        if (isYou(e.target))
          return tr(msg({ message: '{name} plays {card} against you' }), { name: name(v.players[e.player]), card });
        return say(
          e.player,
          msg({ message: 'You play {card} against {target}' }),
          msg({ message: '{name} plays {card} against {target}' }),
          {
            card,
            target: name(v.players[e.target]),
          },
        );
      }
      case 'raise':
        if (isYou(e.target))
          return t`${ph({ name: name(v.players[e.player]) })} raises the High Flame against you: ${ph({ n: e.draws })} cards`;
        return say(
          e.player,
          msg({ message: 'You raise the High Flame against {target}: {n} cards' }),
          msg({ message: '{name} raises the High Flame against {target}: {n} cards' }),
          { target: name(v.players[e.target]), n: e.draws },
        );
      case 'claim': {
        const card = cardName(e.declared);
        const target = name(v.players[e.target]);
        if (isYou(e.player))
          return e.found
            ? t`You steal ${ph({ card })} from ${ph({ target })}`
            : t`${ph({ target })} doesn't have ${ph({ card })}`;
        if (isYou(e.target))
          return e.found
            ? t`${ph({ name: name(v.players[e.player]) })} steals ${ph({ card })} from you`
            : t`You don't have ${ph({ card })}: nothing happens`;
        return e.found
          ? t`${ph({ name: name(v.players[e.player]) })} steals ${ph({ card })} from ${ph({ target })}`
          : t`${ph({ target })} doesn't have ${ph({ card })}`;
      }
      case 'garlic':
        return e.players.length ? null : t`No opponent has cards to discard`;
      case 'discard':
        // Thrown away by the game: one sentence says both things.
        if (v.events[i - 1]?.kind === 'timeout')
          return (
            <>
              <Timer size={16} />{' '}
              {say(
                e.player,
                msg({ message: "Time's up: you discard the {card}" }),
                msg({ message: "Time's up: {name} discards the {card}" }),
                { card: cardName(e.card.kind) },
              )}
            </>
          );
        return say(
          e.player,
          msg({ message: 'You discard the {card}' }),
          msg({ message: '{name} discards the {card}' }),
          {
            card: cardName(e.card.kind),
          },
        );
      case 'spit':
        return (
          <>
            <Hand size={16} />{' '}
            {e.cancels
              ? say(
                  e.player,
                  msg`You spit: the card is cancelled!`,
                  msg({ message: '{name} spits: the card is cancelled!' }),
                )
              : say(
                  e.player,
                  msg`You spit on the Spit: the card is back on!`,
                  msg({ message: '{name} spits on the Spit: the card is back on!' }),
                )}
          </>
        );
      case 'resolve':
        return e.cancelled ? (
          <>
            <X size={16} /> {t`${ph({ card: cardName(e.card.kind) })} has no effect`}
          </>
        ) : null;
      case 'skip':
        return say(e.player, msg`You fast: no drawing`, msg({ message: '{name} fasts: no drawing' }));
      case 'attack':
        return isYou(e.target)
          ? t`You Taste It! Now you must play ${ph({ n: e.turns })} turns`
          : t`You Taste It! ${ph({ name: name(v.players[e.target]) })} must play ${ph({ n: e.turns })} turns`;
      case 'peek':
        return (
          <>
            <Eye size={16} />{' '}
            {e.arrange
              ? say(
                  e.player,
                  msg`You look at the top cards of the deck to reorder them`,
                  msg({ message: '{name} looks at the top cards of the deck to reorder them' }),
                )
              : say(
                  e.player,
                  msg`You peek at the top 3 cards of the deck`,
                  msg({ message: '{name} peeks at the top 3 cards of the deck' }),
                )}
          </>
        );
      case 'arranged':
        return say(
          e.player,
          msg`You reorder the top cards of the deck`,
          msg({ message: '{name} reorders the top cards of the deck' }),
        );
      case 'steal':
        if (e.card && isYou(e.player))
          return t`You steal ${ph({ card: cardName(e.card.kind) })} from ${ph({ target: name(v.players[e.target]) })}`;
        if (e.card && isYou(e.target))
          return t`${ph({ name: name(v.players[e.player]) })} steals ${ph({ card: cardName(e.card.kind) })} from you`;
        return t`${ph({ name: name(v.players[e.player]) })} steals a card from ${ph({ target: name(v.players[e.target]) })}`;
      case 'stealFail':
        return t`${ph({ target: who(e.target) })}: no cards to steal`;
      case 'shuffle':
        return (
          <>
            <Shuffle size={16} />{' '}
            {say(e.player, msg`You shuffle the deck`, msg({ message: '{name} shuffles the deck' }))}
          </>
        );
      case 'draw':
        if (e.card?.kind === 'habanero') {
          return (
            <>
              <Flame size={16} />{' '}
              {say(e.player, msg`You draw a Habanero!`, msg({ message: '{name} draws a Habanero!' }))}
            </>
          );
        }
        if (e.bottom) {
          return e.card && isYou(e.player)
            ? t`You draw from the bottom: ${ph({ card: cardName(e.card.kind) })}`
            : t`${ph({ name: name(v.players[e.player]) })} draws from the bottom of the deck`;
        }
        // The cards drawn because of a High Flame share one sentence, on the first.
        if (draws[0] !== e) return null;
        if (isYou(e.player) && e.card) {
          const names = draws.flatMap((d) => (d.card ? [cardName(d.card.kind)] : []));
          return t`You draw: ${ph({ card: listNames(names) })}`;
        }
        return draws.length > 1
          ? t`${ph({ name: name(v.players[e.player]) })} draws ${ph({ n: draws.length })} cards`
          : t`${ph({ name: name(v.players[e.player]) })} draws a card`;
      case 'milk':
        return say(
          e.player,
          msg`You drink the milk and you're saved!`,
          msg({ message: '{name} drinks the milk and is saved!' }),
        );
      case 'insert':
        return e.pos !== null
          ? t`You put the Habanero back in the deck: it's card no. ${ph({ n: e.pos + 1 })}`
          : t`${ph({ name: name(v.players[e.player]) })} secretly puts the Habanero back in the deck`;
      case 'out':
        return (
          <>
            <Skull size={16} />{' '}
            {say(e.player, msg`You're out of the game!`, msg({ message: '{name} is out of the game!' }))}
          </>
        );
      case 'timeout':
        if (v.events[i + 1]?.kind === 'discard') return null;
        return (
          <>
            <Timer size={16} /> {say(e.player, msg`Time's up`, msg({ message: "Time's up for {name}" }))}
          </>
        );
    }
  }
  const notes = v.events.map(sentence).filter(Boolean);
  /** Cards to draw for the High Flame on the table. */
  const flameDraws = v.pending?.card.kind === 'flame' ? habaneroFlameDraws(v.pending) : 0;

  const inserting = mine && v.phase === 'insert' && v.actor === me;
  // Whose turn it is, the players say: here only what happens and what you can do.
  let status: ReactNode = null;
  if (v.phase === 'over') {
    status = !ended ? null : v.winner !== null && isYou(v.winner) ? (
      <>
        {t`You won!`} <PartyPopper size={20} />
      </>
    ) : (
      <>
        {t`${ph({ name: v.winner !== null ? name(v.players[v.winner]) : '?' })} wins!`} <PartyPopper size={20} />
      </>
    );
  } else if (v.phase === 'pending' && v.pending) {
    const card = cardName(v.pending.card.kind);
    const by = who(v.pending.spit.length ? v.pending.spit[v.pending.spit.length - 1] : v.pending.player);
    const last = v.pending.spit.length ? cardName('spit') : card;
    if (canAnswer && v.hand.some((c) => c.kind === 'spit'))
      status = t`${ph({ name: by })}: ${ph({ card: last })}. Cancel it with a Spit?`;
    else if (canPass) status = t`${ph({ name: by })}: ${ph({ card: last })}. You have no Spit: let it pass`;
    else
      status = t`${ph({ card })} is about to take effect: waiting for ${ph({ names: listNames(waiting.map((i) => who(i))) })}`;
  } else if (flamed) {
    status = (
      <>
        <Flame size={18} /> {t`High Flame! You have to draw ${ph({ n: flameDraws })} cards, unless you answer`}
      </>
    );
  } else if (v.phase === 'flame') {
    status = t`High Flame: ${ph({ name: who(v.actor!) })} has to draw ${ph({ n: flameDraws })} cards or answer…`;
  } else if (discarding) {
    status = t`Garlic Clove! Choose a card to discard: it will have no effect`;
  } else if (v.phase === 'discard') {
    status = t`Garlic Clove: still to discard: ${ph({ names: listNames(v.discarding.map(who)) })}`;
  } else if (myTurn && v.phase === 'arrange') {
    status = t`Reorder the top cards of the deck: the leftmost one is the top card`;
  } else if (inserting) {
    status = t`Choose where to put the Habanero back in the deck`;
  } else if (robCard !== null) {
    status = t`Who do you steal from?`;
  } else if (playing) {
    status = t`Play or draw`;
  } else if (me >= 0 && canAct && !v.alive[me]) {
    status = t`You're out: watch how it ends`;
  }

  const current = v.actor === null ? null : v.players[v.actor];
  const targets = habaneroTargets(v, me);
  const flameTargets = habaneroFlameTargets(v, me);
  const targetsOf = (kind: HabaneroKind) => (kind === 'flame' ? flameTargets : targets);
  /** This card of the hand can be used now (a Spit apart). */
  const usable = (kind: HabaneroKind) =>
    discarding || (flamed && kind === 'flame') || (playing && isHabaneroAction(kind));
  const known = v.top.some(Boolean) || v.traps.length > 0;
  const chance = v.deckCount ? Math.round((v.danger / v.deckCount) * 100) : 0;
  const order3 = v.arrange ? order.map((i) => v.arrange![i]).filter(Boolean) : [];
  const timed = counted !== null && v.phase !== 'pending' && v.phase !== 'over';
  const top = v.discard[v.discard.length - 1];

  /** Plays a card against an opponent, asking what is missing with the popup. */
  function aim(card: HabaneroCard, seat: number | null) {
    const only = flameTargets.length === 1 ? flameTargets[0] : null;
    const target = seat ?? only;
    if (card.kind === 'flame' && target !== null) playFlame(card.id, target);
    else setPicking({ card: card.id, seat });
  }
  const playFlame = (card: number, target: number) => onMove({ type: flamed ? 'raise' : 'play', card, target });

  /** Plays a card of the hand dropped on the table or on an opponent. */
  function dropHand(target: HandTarget, id: number) {
    const card = v.hand.find((c) => c.id === id);
    if (!card) return;
    if (discarding) {
      onMove({ type: 'discard', card: id });
      return;
    }
    if (card.kind === 'spit') {
      onMove({ type: 'spit', card: id });
      return;
    }
    if (card.kind === 'flame' || card.kind === 'hand') {
      aim(card, target.kind === 'seat' ? target.seat : null);
      return;
    }
    if (card.kind === 'steal') {
      const victim = target.kind === 'seat' ? target.seat : targets.length === 1 ? targets[0] : null;
      // More than one opponent to rob: the card opens, to choose whom.
      if (victim === null) setRobbing(id);
      else onMove({ type: 'play', card: id, target: victim });
      return;
    }
    onMove({ type: 'play', card: id });
  }

  const handDrag = useCardDrag<HandTarget>({
    resolve(x, y, id) {
      const card = v.hand.find((c) => c.id === id);
      const el = document.elementFromPoint(x, y);
      if (!card || !el) return null;
      const onTable = !!el.closest('.hb-table');
      if (discarding) return onTable ? { kind: 'table' } : null;
      if (card.kind === 'spit') return canSpit && onTable ? { kind: 'table' } : null;
      if (!usable(card.kind)) return null;
      const seat = el.closest<HTMLElement>('[data-seat]');
      if (isAimed(card.kind) && seat && targetsOf(card.kind).includes(Number(seat.dataset.seat)))
        return { kind: 'seat', seat: Number(seat.dataset.seat) };
      return onTable ? { kind: 'table' } : null;
    },
    drop: dropHand,
  });
  const dragged = handDrag.drag ? v.hand.find((c) => c.id === handDrag.drag!.id) : undefined;
  // Only a card that can be played now lights up the places to drop it.
  const droppable = !!dragged && (usable(dragged.kind) || (dragged.kind === 'spit' && canSpit));

  /** Plating: a card dragged onto another place swaps with it. */
  const arrangeDrag = useCardDrag<number>({
    resolve(x, y) {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-arrange]');
      return el ? Number(el.dataset.arrange) : null;
    },
    drop(to, from) {
      if (to !== from) moveArranged(from, to - from);
    },
  });

  function moveArranged(from: number, by: number) {
    const to = from + by;
    if (to < 0 || to >= order.length) return;
    const next = order.slice();
    [next[from], next[to]] = [next[to], next[from]];
    setOrder(next);
  }

  function playSelected(target?: number) {
    if (!selCard) return;
    onMove(target === undefined ? { type: 'play', card: selCard.id } : { type: 'play', card: selCard.id, target });
    setSelected(null);
  }

  // Card flights: cards come from the seat (or the deck) they were taken from, and go to the seat that took them.
  const seatSpot = (seat: number) => `seat-${seat}`;
  const inHand = (key: string) => v.hand.some((c) => String(c.id) === key);
  const flyFrom = (key: string) => {
    for (const e of v.events) {
      // A card the others played lands on the discards from their seat (yours fly from your hand by themselves).
      if (
        (e.kind === 'play' || e.kind === 'raise' || e.kind === 'discard') &&
        String(e.card.id) === key &&
        e.player !== me
      )
        return seatSpot(e.player);
    }
    // Your cards drawn or stolen are shown in the middle first (reveal), then fly in by themselves.
    if (!inHand(key) && top && String(top.id) === key) {
      const milk = v.events.find((e) => e.kind === 'milk');
      if (milk && milk.player !== me) return seatSpot(milk.player);
    }
    return null;
  };
  // Your cards stolen by someone fly to their seat.
  const flyTo = () => {
    const steal = v.events.find((e) => (e.kind === 'steal' || (e.kind === 'claim' && e.found)) && e.target === me);
    return steal && 'player' in steal ? seatSpot(steal.player) : null;
  };
  const flights = (): ExtraFlight[] => {
    const back = '[data-spot="deck"] .hb-card';
    const out: ExtraFlight[] = [];
    for (const e of v.events) {
      if (e.kind === 'draw' && e.player !== me && e.card?.kind !== 'habanero')
        out.push({ like: back, from: 'deck', to: seatSpot(e.player) });
      if ((e.kind === 'steal' || (e.kind === 'claim' && e.found)) && e.player !== me && e.target !== me)
        out.push({ like: back, from: seatSpot(e.target), to: seatSpot(e.player) });
      // The Habanero goes back into the deck, face down.
      if (e.kind === 'insert') out.push({ like: back, from: seatSpot(e.player), to: 'deck' });
    }
    return out;
  };

  return (
    <CardMotion className="hb-root" trigger={v.seq} reset={me} from={flyFrom} to={flyTo} extra={flights}>
      <Seats
        seats={v.players.map((id, i) => ({
          id,
          color: seatColor(i),
          active: v.discarding.length ? v.discarding.includes(i) : i === (v.actor ?? v.turn) && v.phase !== 'over',
          won: ended && v.winner === i,
          out: !v.alive[i],
          value: v.alive[i] ? (
            <>
              <Layers size={13} /> {v.counts[i]}
            </>
          ) : (
            <Skull size={14} aria-label={t`Out of the game`} />
          ),
          valueLabel: v.alive[i] ? t`Cards in hand` : undefined,
          tag: i === v.turn && v.turnsLeft > 1 && v.phase !== 'over' ? `×${v.turnsLeft}` : undefined,
          spot: seatSpot(i),
          shortTag: true,
          className:
            handDrag.drag?.target?.kind === 'seat' && handDrag.drag.target.seat === i
              ? 'drop'
              : droppable && !discarding && dragged && isAimed(dragged.kind) && targetsOf(dragged.kind).includes(i)
                ? 'can-drop'
                : undefined,
        }))}
        name={name}
        you={you}
        keepGrid
        info={info}
        order={{ turn: v.turn, over: v.phase === 'over' }}
      />

      <CardStatus
        status={status}
        timer={
          timed && (
            <span
              className={`hb-timer ${counted! <= 5 ? 'urgent' : ''}`}
              aria-label={t`Time for the move: ${ph({ n: counted! })}s`}
            >
              <Timer size={15} /> {counted}s
            </span>
          )
        }
        notes={notes}
        seq={v.seq}
        done={ended}
      />

      <div
        className={`hb-table turn-halo ${droppable ? 'dragging' : ''} ${handDrag.drag?.target?.kind === 'table' ? 'drop' : ''}`}
        style={{ ['--turn-color' as string]: current ? seatColor(v.actor!) : undefined }}
      >
        <div className="hb-center">
          <Button
            className="hb-pile hb-deck"
            disabled={!playing}
            onClick={() => onMove({ type: 'draw' })}
            aria-label={plural(v.deckCount, {
              one: 'Draw from the deck (# card)',
              other: 'Draw from the deck (# cards)',
            })}
          >
            <span
              className="hb-stack"
              data-spot="deck"
              style={{ ['--depth' as string]: Math.min(6, Math.ceil(v.deckCount / 5)) }}
            >
              <CardBack />
            </span>
            <span className="hb-label">
              {t`Deck`} · {v.deckCount}
            </span>
            <span className="hb-danger" title={t`Habaneros in the deck: ${ph({ n: v.danger })}`}>
              <Flame size={14} /> {t`Risk ${ph({ n: chance })}%`}
            </span>
          </Button>

          <div
            className={`hb-pile hb-discard ${v.phase === 'pending' ? 'pending' : ''}`}
            data-spot="discard"
            data-zone="discard"
          >
            {top ? (
              <CardFace key={top.id} card={top.id} kind={top.kind} compact className="hb-landed" />
            ) : (
              <span className="hb-card hb-empty" />
            )}
            <span className="hb-label">{t`Discards`}</span>
            {v.phase === 'pending' && v.pending && (
              <>
                <span className="hb-chain">
                  {v.pending.spit.map((p, i) => (
                    <span key={i} className="hb-spit" style={{ ['--seat' as string]: seatColor(p) }} title={who(p)}>
                      <Hand size={13} />
                    </span>
                  ))}
                </span>
                <span className="hb-window" aria-hidden>
                  <span key={v.seq} style={{ animationDuration: `${v.timeLeft ?? HABANERO_SPIT_MS}ms` }} />
                </span>
              </>
            )}
          </div>
        </div>

        {known && mine && (
          <div className="hb-known" key={v.events.some((e) => e.kind === 'peek' && e.cards) ? v.seq : 'known'}>
            <span className="hb-label">{t`On top of the deck (only you know):`}</span>
            <span className="hb-known-cards">
              {v.top.map((c, i) =>
                c ? (
                  <CardFace key={i} kind={c.kind} compact />
                ) : (
                  <span key={i} className="hb-card hb-unknown">
                    ?
                  </span>
                ),
              )}
            </span>
            {v.traps.some((p) => p >= v.top.length) && (
              <span className="hb-label">
                <Flame size={13} />{' '}
                {t`Habanero at card no. ${ph({
                  n: v.traps
                    .filter((p) => p >= v.top.length)
                    .map((p) => p + 1)
                    .join(', '),
                })}`}
              </span>
            )}
          </div>
        )}
      </div>

      {myTurn && v.phase === 'arrange' && v.arrange && (
        <div className="hb-sheet card">
          <div className="hb-row">
            {order3.map((c, i) => (
              <div key={c.id} className={`hb-arrange ${arrangeDrag.drag?.target === i ? 'drop' : ''}`} data-arrange={i}>
                <span className="hb-pos">{i === 0 ? t`On top` : `${i + 1}ª`}</span>
                <span
                  className={`hb-grab ${arrangeDrag.drag?.id === i ? 'dragging' : ''}`}
                  onPointerDown={(e) => arrangeDrag.start(e, i)}
                >
                  <CardFace kind={c.kind} compact />
                </span>
                <span className="row">
                  <Button
                    className="btn icon"
                    disabled={i === 0}
                    onClick={() => moveArranged(i, -1)}
                    aria-label={t`Move left`}
                  >
                    <ArrowLeft size={18} />
                  </Button>
                  <Button
                    className="btn icon"
                    disabled={i === order3.length - 1}
                    onClick={() => moveArranged(i, 1)}
                    aria-label={t`Move right`}
                  >
                    <ArrowRight size={18} />
                  </Button>
                </span>
              </div>
            ))}
          </div>
          <Button className="btn primary" onClick={() => onMove({ type: 'arrange', order })}>
            <Check size={18} /> {t`Confirm the order`}
          </Button>
        </div>
      )}

      {inserting && (
        <div className="hb-sheet card">
          <CardFace kind="habanero" compact />
          <p className="hb-insert-pos">
            {pos === 0
              ? t`On top of the deck`
              : pos === v.deckCount
                ? t`At the bottom of the deck`
                : t`Card no. ${ph({ n: pos + 1 })} from the top`}
          </p>
          <SliderField
            label={t`Position in the deck`}
            className="hb-range"
            max={v.deckCount}
            value={pos}
            onChange={setPos}
          />
          <div className="row">
            <Button className="btn" onClick={() => setPos(0)}>{t`On top`}</Button>
            <Button
              className="btn"
              onClick={() => setPos(Math.floor(Math.random() * (v.deckCount + 1)))}
            >{t`Random`}</Button>
            <Button className="btn" onClick={() => setPos(v.deckCount)}>{t`At the bottom`}</Button>
          </div>
          <Button className="btn primary" onClick={() => onMove({ type: 'insert', pos })}>
            <Check size={18} /> {t`Put back in the deck`}
          </Button>
        </div>
      )}

      {selCard && mine && (
        // Over the table, so nothing below moves; a tap outside closes it.
        <Window
          label={cardName(selCard.kind)}
          className="hb-detail"
          backdropClassName="hb-detail-layer"
          onClose={() => setSelected(null)}
          head={<CloseCard />}
        >
          <CardFace kind={selCard.kind} className="hb-big" />
          <div className="hb-detail-actions">
            {discarding ? (
              <Button
                className="btn primary"
                onClick={() => {
                  onMove({ type: 'discard', card: selCard.id });
                  setSelected(null);
                }}
              >
                {t`Discard`}
              </Button>
            ) : usable(selCard.kind) ? (
              <Button
                className="btn primary"
                disabled={isAimed(selCard.kind) && !targetsOf(selCard.kind).length}
                onClick={() => {
                  if (selCard.kind === 'flame' || selCard.kind === 'hand') {
                    aim(selCard, null);
                    setSelected(null);
                  } else if (selCard.kind !== 'steal') playSelected();
                  else if (targets.length === 1) playSelected(targets[0]);
                  else {
                    // Whom to rob is picked above the hand, with the other buttons.
                    setRobbing(selCard.id);
                    setSelected(null);
                  }
                }}
              >
                {flamed ? t`Roll again` : t`Use card`}
              </Button>
            ) : null}
            {playing && isAimed(selCard.kind) && !targetsOf(selCard.kind).length && (
              <span className="hint">{t`No opponent has cards to steal`}</span>
            )}
            {selCard.kind === 'spit' && !canSpit && !discarding && (
              <span className="hint">{t`Played when an opponent plays a card, even outside your turn`}</span>
            )}
            {selCard.kind === 'taste' && playing && (
              <span className="hint">{t`The turns go to ${ph({ name: name(v.players[habaneroNext(v, me)]) })}, who plays after you`}</span>
            )}
            {selCard.kind === 'milk' && !discarding && (
              <span className="hint">{t`Used automatically if you draw a Habanero`}</span>
            )}
          </div>
        </Window>
      )}

      {picking && pickCard && (pickCard.kind === 'flame' || pickCard.kind === 'hand') && (
        <HabaneroPick
          key={pickCard.id}
          kind={pickCard.kind}
          first={picking.seat}
          draws={flamed ? flameDraws + HABANERO_FLAME_DRAWS : HABANERO_FLAME_DRAWS}
          targets={targetsOf(pickCard.kind).map((i) => ({
            seat: i,
            name: name(v.players[i]),
            color: seatColor(i),
            cards: v.counts[i],
          }))}
          onPick={(target, declared) => {
            if (declared) onMove({ type: 'play', card: pickCard.id, target, declared });
            else playFlame(pickCard.id, target);
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}

      {/* Always there, so the cards below don't move when a button appears. */}
      {me >= 0 && v.alive[me] && canAct && (
        <div className={`hb-bar ${flamed ? 'three' : ''}`}>
          {canPass ? (
            <>
              {v.hand.some((c) => c.kind === 'spit') && (
                <Button
                  disabled={!canSpit}
                  className="btn hb-spit"
                  onClick={() => onMove({ type: 'spit', card: v.hand.find((c) => c.kind === 'spit')!.id })}
                >
                  <Hand size={22} /> {t`Spit!`}
                </Button>
              )}
              <Button className="btn hb-pass" disabled={locked} onClick={() => onMove({ type: 'pass' })}>
                {t`Let it pass`}
              </Button>
            </>
          ) : flamed ? (
            <>
              <Button className="btn primary" onClick={() => onMove({ type: 'take' })}>
                {t`Draw ${ph({ n: flameDraws })} cards`}
              </Button>
              {v.hand.some((c) => c.kind === 'flame') && (
                <Button className="btn" onClick={() => aim(v.hand.find((c) => c.kind === 'flame')!, null)}>
                  <Flame size={18} /> {t`Raise (+${ph({ n: HABANERO_FLAME_DRAWS })})`}
                </Button>
              )}
              {v.hand.some((c) => c.kind === 'spit') && (
                <Button
                  className="btn hb-spit"
                  onClick={() => onMove({ type: 'spit', card: v.hand.find((c) => c.kind === 'spit')!.id })}
                >
                  <Hand size={22} /> {t`Spit!`}
                </Button>
              )}
            </>
          ) : robCard !== null ? (
            <>
              {targets.map((i) => (
                <Button
                  key={i}
                  className="btn primary hb-victim"
                  style={{ ['--seat' as string]: seatColor(i) }}
                  onClick={() => {
                    onMove({ type: 'play', card: robCard, target: i });
                    setRobbing(null);
                  }}
                >
                  {name(v.players[i])}
                </Button>
              ))}
              <Button className="icon-btn" onClick={() => setRobbing(null)} aria-label={t`Cancel`}>
                <X size={20} />
              </Button>
            </>
          ) : playing ? (
            <Button className="btn primary hb-draw" onClick={() => onMove({ type: 'draw' })}>
              {t`Draw and end your turn`}
            </Button>
          ) : null}
        </div>
      )}

      {me >= 0 && v.alive[me] && (
        <div ref={handRef} className="hb-hand" role="group" aria-label={t`Your cards`} data-zone="hand">
          {hand
            .filter((c) => !reveal?.cards.some((r) => r.id === c.id))
            .map((c) => (
              <Button
                key={c.id}
                data-card={c.id}
                onPointerDown={(e) => handDrag.start(e, c.id)}
                className={`hb-slot ${handDrag.drag?.id === c.id ? 'dragging' : ''} ${selected === c.id ? 'picked' : ''} ${usable(c.kind) ? 'playable' : ''} ${canSpit && c.kind === 'spit' ? 'playable' : ''}`}
                onClick={() => {
                  if (handDrag.justDragged()) return;
                  setRobbing(null);
                  // When it can answer, a tap on a Spit plays it, like the Spit button.
                  if (c.kind === 'spit' && canSpit && !discarding) {
                    setSelected(null);
                    onMove({ type: 'spit', card: c.id });
                    return;
                  }
                  setSelected(selected === c.id ? null : c.id);
                }}
                aria-label={cardName(c.kind)}
              >
                <CardFace kind={c.kind} compact />
              </Button>
            ))}
          {v.hand.length === 0 && <p className="hint">{t`You have no cards in hand`}</p>}
        </div>
      )}
      {mine && v.hand.length > 0 && (
        <p className="hint hb-hint">{t`Tap a card to read it, drag it onto the table to play it`}</p>
      )}

      {handDrag.drag && dragged && (
        <div className="hb-ghost" style={{ left: handDrag.drag.x, top: handDrag.drag.y }} aria-hidden>
          <CardFace kind={dragged.kind} compact />
        </div>
      )}
      {arrangeDrag.drag && order3[arrangeDrag.drag.id] && (
        <div className="hb-ghost" style={{ left: arrangeDrag.drag.x, top: arrangeDrag.drag.y }} aria-hidden>
          <CardFace kind={order3[arrangeDrag.drag.id].kind} compact />
        </div>
      )}

      {reveal && (
        <div ref={revealRef} key={reveal.seq} className="hb-reveal" role="status">
          <span className="hb-reveal-label">{reveal.stolen ? t`You stole` : t`You drew`}</span>
          <div className={`hb-reveal-cards ${reveal.cards.length > 1 ? 'many' : ''}`}>
            {reveal.cards.map((c) => (
              <span key={c.id} data-revealed={c.id}>
                <CardFace kind={c.kind} />
              </span>
            ))}
          </div>
        </div>
      )}

      {shout && (
        <div
          className={`hb-shout ${shout.saved ? 'saved' : ''}`}
          key={shout.seq}
          role="status"
          onClick={() => setShout(null)}
        >
          <CardFace kind="habanero" className="hb-big" />
          <span>
            {shout.saved
              ? say(shout.player, msg`The milk saves you!`, msg({ message: '{name} is saved by the milk!' }))
              : say(shout.player, msg`You're out!`, msg({ message: '{name} is out!' }))}
          </span>
        </div>
      )}

      <TurnBanner
        // Throwing a card away is your move too.
        current={discarding ? v.players[me] : current}
        you={you}
        name={(id) => name(id)}
        color={(id) => seatColor(v.players.indexOf(id))}
        icon={() => <Flame size={44} />}
        paused={shout !== null}
      />
    </CardMotion>
  );
}
