import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';
import {
  habaneroCanSputa,
  habaneroFlameDraws,
  habaneroFlameTargets,
  habaneroWaitingFor,
  HABANERO_FLAME_DRAWS,
  HABANERO_SPUTA_MS,
  habaneroTargets,
  isHabaneroAction,
  type HabaneroCard,
  type HabaneroEvent,
  type HabaneroKind,
  type HabaneroMove,
  type HabaneroView,
  type PlayerId,
} from '@veroplay/shared';
import { FLIGHT, HABANERO } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { ArrowLeft, ArrowRight, Check, Eye, Flame, Hand, PartyPopper, Shuffle, Skull, Timer, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CardMotion, type ExtraFlight } from '../../components/cards/CardMotion';
import { playSound } from '../../audio';
import { TurnBanner } from '../../components/TurnBanner';
import { useCountdown } from '../../components/TimerChip';
import { listNames, tr } from '../../i18n';
import { CardBack, CardFace, CARDS, cardName } from './HabaneroCard';
import { useCardDrag } from './drag';
import { HabaneroPick } from './HabaneroPick';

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
  /** Changes with every update, to restart the countdown. */
  tick: unknown;
  /** Without a Sputa you let the cards pass by yourself (games against the computer). */
  autoPass?: boolean;
}

/** Where a card of the hand can be dropped: on the table, or on an opponent (cards played against someone). */
type HandTarget = { kind: 'table' } | { kind: 'seat'; seat: number };

/** Cards played against an opponent. */
const isAimed = (kind: HabaneroKind) => kind === 'ruba' || kind === 'fiamma' || kind === 'mano';

/** The cards you drew (more than one after a Fiamma Alta) or stole, shown big in the middle for a moment. */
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
export function HabaneroTable({ view: v, name, canAct, you, onMove, tick, autoPass = false }: Props) {
  const me = v.me;
  const mine = canAct && me >= 0 && v.alive[me];
  const isYou = (i: number) => you != null && v.players[i] === you;
  const who = (i: number) => (isYou(i) ? t`Tu` : name(v.players[i]));
  /** Second-person text for "you", third-person (with `{name}`) for the others. */
  const say = (
    i: number,
    yours: MessageDescriptor,
    theirs: MessageDescriptor,
    params: Record<string, string | number> = {},
  ) => (isYou(i) ? tr(yours, params) : tr(theirs, { name: name(v.players[i]), ...params }));

  const [selected, setSelected] = useState<number | null>(null);
  /** The Ruba card whose details list the opponents to rob. */
  const [robbing, setRobbing] = useState<number | null>(null);
  /** The card in the popup that asks whom it is played against (and the opponent it was dropped on). */
  const [picking, setPicking] = useState<{ card: number; seat: number | null } | null>(null);
  const [shout, setShout] = useState<Shout | null>(null);
  /** Order chosen for Impiattamento (old indices). */
  const [order, setOrder] = useState<number[]>([]);
  /** Place chosen for the Habanero (0 = top). */
  const [pos, setPos] = useState(0);

  // Equal cards side by side, in the order of the rules.
  const hand = v.hand.slice().sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id - b.id);
  const myTurn = mine && v.turn === me;
  // A new turn starts only after a pause, to follow the last move.
  const settling = useTurnGap(v.turn);
  const playing = myTurn && v.phase === 'play' && !settling;
  /** You are the victim of a Fiamma Alta: draw, raise or Sputa. */
  const flamed = mine && v.phase === 'flame' && v.actor === me;
  /** You have to throw a card away. */
  const discarding = mine && v.discarding.includes(me);
  const waiting = habaneroWaitingFor(v);
  const robCard = playing && robbing !== null && v.hand.some((c) => c.id === robbing) ? robbing : null;
  /** You still have to answer the card on the table. */
  const canAnswer = mine && waiting.includes(me);
  // Just after a Sputa no answer is taken for a moment: the buttons wait too.
  const [locked, setLocked] = useState(false);
  useLayoutEffect(() => {
    if (!v.lockLeft) return setLocked(false);
    setLocked(true);
    const timer = setTimeout(() => setLocked(false), v.lockLeft);
    return () => clearTimeout(timer);
  }, [v.seq]);
  const canSputa = mine && habaneroCanSputa(v, me) && !locked && v.hand.some((c) => c.kind === 'sputa');
  const canPass = canAnswer && (v.hand.some((c) => c.kind === 'sputa') || !autoPass);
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
        case 'sputa':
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
  function sentence(e: HabaneroEvent): ReactNode {
    switch (e.kind) {
      case 'play': {
        const card = e.declared ? `${cardName(e.card.kind)} (${cardName(e.declared)})` : cardName(e.card.kind);
        if (e.target === null)
          return say(e.player, msg({ message: 'Tu giochi {card}' }), msg({ message: '{name} gioca {card}' }), { card });
        if (isYou(e.target))
          return tr(msg({ message: '{name} gioca {card} contro di te' }), { name: name(v.players[e.player]), card });
        return say(
          e.player,
          msg({ message: 'Tu giochi {card} contro {target}' }),
          msg({ message: '{name} gioca {card} contro {target}' }),
          {
            card,
            target: name(v.players[e.target]),
          },
        );
      }
      case 'raise':
        if (isYou(e.target))
          return t`${ph({ name: name(v.players[e.player]) })} rilancia la Fiamma Alta contro di te: ${ph({ n: e.draws })} carte`;
        return say(
          e.player,
          msg({ message: 'Tu rilanci la Fiamma Alta contro {target}: {n} carte' }),
          msg({ message: '{name} rilancia la Fiamma Alta contro {target}: {n} carte' }),
          { target: name(v.players[e.target]), n: e.draws },
        );
      case 'claim': {
        const card = cardName(e.declared);
        const target = name(v.players[e.target]);
        if (isYou(e.player))
          return e.found ? t`Rubi ${ph({ card })} a ${ph({ target })}` : t`${ph({ target })} non ha ${ph({ card })}`;
        if (isYou(e.target))
          return e.found
            ? t`${ph({ name: name(v.players[e.player]) })} ti ruba ${ph({ card })}`
            : t`Non hai ${ph({ card })}: non succede nulla`;
        return e.found
          ? t`${ph({ name: name(v.players[e.player]) })} ruba ${ph({ card })} a ${ph({ target })}`
          : t`${ph({ target })} non ha ${ph({ card })}`;
      }
      case 'garlic':
        return e.players.length ? null : t`Nessun avversario ha carte da scartare`;
      case 'discard':
        return say(e.player, msg({ message: 'Tu scarti {card}' }), msg({ message: '{name} scarta {card}' }), {
          card: cardName(e.card.kind),
        });
      case 'sputa':
        return (
          <>
            <Hand size={16} />{' '}
            {e.cancels
              ? say(
                  e.player,
                  msg`Tu sputi: la carta è annullata!`,
                  msg({ message: '{name} sputa: la carta è annullata!' }),
                )
              : say(
                  e.player,
                  msg`Tu sputi sullo Sputa: la carta torna valida!`,
                  msg({ message: '{name} sputa sullo Sputa: la carta torna valida!' }),
                )}
          </>
        );
      case 'resolve':
        return e.cancelled ? (
          <>
            <X size={16} /> {t`${ph({ card: cardName(e.card.kind) })} non ha effetto`}
          </>
        ) : null;
      case 'skip':
        return say(e.player, msg`Tu digiuni: niente pesca`, msg({ message: '{name} digiuna: niente pesca' }));
      case 'attack':
        return isYou(e.target)
          ? t`Assaggia tu! Ora devi giocare ${ph({ n: e.turns })} turni`
          : t`Assaggia tu! ${ph({ name: name(v.players[e.target]) })} deve giocare ${ph({ n: e.turns })} turni`;
      case 'peek':
        return (
          <>
            <Eye size={16} />{' '}
            {e.arrange
              ? say(
                  e.player,
                  msg`Tu guardi le prime carte del mazzo per riordinarle`,
                  msg({ message: '{name} guarda le prime carte del mazzo per riordinarle' }),
                )
              : say(
                  e.player,
                  msg`Tu sbirci le prime 3 carte del mazzo`,
                  msg({ message: '{name} sbircia le prime 3 carte del mazzo' }),
                )}
          </>
        );
      case 'arranged':
        return say(
          e.player,
          msg`Tu riordini le prime carte del mazzo`,
          msg({ message: '{name} riordina le prime carte del mazzo' }),
        );
      case 'steal':
        if (e.card && isYou(e.player))
          return t`Rubi ${ph({ card: cardName(e.card.kind) })} a ${ph({ target: name(v.players[e.target]) })}`;
        if (e.card && isYou(e.target))
          return t`${ph({ name: name(v.players[e.player]) })} ti ruba ${ph({ card: cardName(e.card.kind) })}`;
        return t`${ph({ name: name(v.players[e.player]) })} ruba una carta a ${ph({ target: name(v.players[e.target]) })}`;
      case 'stealFail':
        return t`${ph({ target: who(e.target) })}: nessuna carta da rubare`;
      case 'shuffle':
        return (
          <>
            <Shuffle size={16} />{' '}
            {say(e.player, msg`Tu rimescoli il mazzo`, msg({ message: '{name} rimescola il mazzo' }))}
          </>
        );
      case 'draw':
        if (e.card?.kind === 'habanero') {
          return (
            <>
              <Flame size={16} />{' '}
              {say(e.player, msg`Tu peschi un Habanero!`, msg({ message: '{name} pesca un Habanero!' }))}
            </>
          );
        }
        if (e.bottom) {
          return e.card && isYou(e.player)
            ? t`Peschi dal fondo: ${ph({ card: cardName(e.card.kind) })}`
            : t`${ph({ name: name(v.players[e.player]) })} pesca dal fondo del mazzo`;
        }
        // The cards drawn because of a Fiamma Alta share one sentence, on the first.
        if (draws[0] !== e) return null;
        if (isYou(e.player) && e.card) {
          const names = draws.flatMap((d) => (d.card ? [cardName(d.card.kind)] : []));
          return t`Peschi: ${ph({ card: listNames(names) })}`;
        }
        return draws.length > 1
          ? t`${ph({ name: name(v.players[e.player]) })} pesca ${ph({ n: draws.length })} carte`
          : t`${ph({ name: name(v.players[e.player]) })} pesca una carta`;
      case 'milk':
        return say(e.player, msg`Tu bevi il latte e ti salvi!`, msg({ message: '{name} beve il latte e si salva!' }));
      case 'insert':
        return e.pos !== null
          ? t`Hai rimesso l’Habanero nel mazzo: è la carta n. ${ph({ n: e.pos + 1 })}`
          : t`${ph({ name: name(v.players[e.player]) })} rimette l’Habanero nel mazzo, di nascosto`;
      case 'out':
        return (
          <>
            <Skull size={16} />{' '}
            {say(e.player, msg`Sei fuori dalla partita!`, msg({ message: '{name} è fuori dalla partita!' }))}
          </>
        );
      case 'timeout':
        return (
          <>
            <Timer size={16} /> {say(e.player, msg`Tempo scaduto`, msg({ message: 'Tempo scaduto per {name}' }))}
          </>
        );
    }
  }
  const notes = v.events.map(sentence).filter(Boolean).slice(-3);
  /** Cards to draw for the Fiamma Alta on the table. */
  const flameDraws = v.pending?.card.kind === 'fiamma' ? habaneroFlameDraws(v.pending) : 0;

  const turnsNote = v.turnsLeft > 1 ? t`(turni da giocare: ${ph({ n: v.turnsLeft })})` : '';
  const inserting = mine && v.phase === 'insert' && v.actor === me;
  let status: ReactNode;
  if (v.phase === 'over') {
    status =
      v.winner !== null && isYou(v.winner) ? (
        <>
          {t`Hai vinto!`} <PartyPopper size={20} />
        </>
      ) : (
        <>
          {t`Vince ${ph({ name: v.winner !== null ? name(v.players[v.winner]) : '?' })}!`} <PartyPopper size={20} />
        </>
      );
  } else if (v.phase === 'pending' && v.pending) {
    const card = cardName(v.pending.card.kind);
    const by = who(v.pending.sputa.length ? v.pending.sputa[v.pending.sputa.length - 1] : v.pending.player);
    const last = v.pending.sputa.length ? cardName('sputa') : card;
    if (canAnswer && v.hand.some((c) => c.kind === 'sputa'))
      status = t`${ph({ name: by })}: ${ph({ card: last })}. Vuoi annullarla con uno Sputa?`;
    else if (canPass) status = t`${ph({ name: by })}: ${ph({ card: last })}. Non hai uno Sputa: lasciala passare`;
    else
      status = t`${ph({ card })} sta per fare effetto: aspetta ${ph({ names: listNames(waiting.map((i) => who(i))) })}`;
  } else if (flamed) {
    status = (
      <>
        <Flame size={18} /> {t`Fiamma Alta! Devi pescare ${ph({ n: flameDraws })} carte, se non rispondi`}
      </>
    );
  } else if (v.phase === 'flame') {
    status = t`Fiamma Alta: ${ph({ name: who(v.actor!) })} deve pescare ${ph({ n: flameDraws })} carte o rispondere…`;
  } else if (discarding) {
    status = t`Spicchio d’Aglio! Scegli una carta da scartare: non avrà effetto`;
  } else if (v.phase === 'discard') {
    status = t`Spicchio d’Aglio: devono ancora scartare ${ph({ names: listNames(v.discarding.map(who)) })}`;
  } else if (myTurn && v.phase === 'arrange') {
    status = t`Riordina le prime carte del mazzo: la prima a sinistra è quella in cima`;
  } else if (inserting) {
    status = t`Scegli dove rimettere l’Habanero nel mazzo`;
  } else if (robCard !== null) {
    status = t`Da chi rubi?`;
  } else if (playing) {
    status = `${t`Gioca le carte che vuoi, poi pesca`} ${turnsNote}`;
  } else if (me >= 0 && canAct && !v.alive[me]) {
    status = t`Sei fuori: guarda come va a finire`;
  } else {
    status = `${t`Tocca a ${ph({ name: who(v.actor ?? v.turn) })}…`} ${turnsNote}`;
  }

  const current = v.actor === null ? null : v.players[v.actor];
  const targets = habaneroTargets(v, me);
  const flameTargets = habaneroFlameTargets(v, me);
  const targetsOf = (kind: HabaneroKind) => (kind === 'fiamma' ? flameTargets : targets);
  /** This card of the hand can be used now (a Sputa apart). */
  const usable = (kind: HabaneroKind) =>
    discarding || (flamed && kind === 'fiamma') || (playing && isHabaneroAction(kind));
  const known = v.top.some(Boolean) || v.traps.length > 0;
  const chance = v.deckCount ? Math.round((v.danger / v.deckCount) * 100) : 0;
  const order3 = v.arrange ? order.map((i) => v.arrange![i]).filter(Boolean) : [];
  const timed = counted !== null && v.phase !== 'pending' && v.phase !== 'over';
  const top = v.discard[v.discard.length - 1];

  /** Plays a card against an opponent, asking what is missing with the popup. */
  function aim(card: HabaneroCard, seat: number | null) {
    const only = flameTargets.length === 1 ? flameTargets[0] : null;
    const target = seat ?? only;
    if (card.kind === 'fiamma' && target !== null) playFlame(card.id, target);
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
    if (card.kind === 'sputa') {
      onMove({ type: 'sputa', card: id });
      return;
    }
    if (card.kind === 'fiamma' || card.kind === 'mano') {
      aim(card, target.kind === 'seat' ? target.seat : null);
      return;
    }
    if (card.kind === 'ruba') {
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
      if (card.kind === 'sputa') return canSputa && onTable ? { kind: 'table' } : null;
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
  const droppable = !!dragged && (usable(dragged.kind) || (dragged.kind === 'sputa' && canSputa));

  /** Impiattamento: a card dragged onto another place swaps with it. */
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
      <div className={`hb-seats ${v.players.length > 4 ? 'many' : ''}`}>
        {v.players.map((id, i) => (
          <span
            key={id}
            data-seat={i}
            data-spot={seatSpot(i)}
            className={`hb-seat ${(v.discarding.length ? v.discarding.includes(i) : i === (v.actor ?? v.turn) && v.phase !== 'over') ? 'active' : ''} ${v.alive[i] ? '' : 'out'} ${v.winner === i ? 'won' : ''} ${handDrag.drag?.target?.kind === 'seat' && handDrag.drag.target.seat === i ? 'drop' : ''} ${droppable && !discarding && dragged && isAimed(dragged.kind) && targetsOf(dragged.kind).includes(i) ? 'can-drop' : ''}`}
            style={{ ['--seat' as string]: seatColor(i) }}
          >
            {v.alive[i] ? null : <Skull size={14} aria-label={t`Fuori dalla partita`} />}
            {name(id)}
            {id === you && name(id) !== t`Tu` && <small>{t`(tu)`}</small>}
            {v.alive[i] && (
              <b className="hb-count" title={t`Carte in mano`}>
                <CardBack className="hb-mini" /> {v.counts[i]}
              </b>
            )}
            {i === v.turn && v.turnsLeft > 1 && v.phase !== 'over' && <em className="hb-turns">×{v.turnsLeft}</em>}
          </span>
        ))}
      </div>

      <p className={`status with-icon steady ${v.phase === 'over' ? 'done' : ''}`}>
        {status}
        {timed && (
          <span
            className={`hb-timer ${counted! <= 5 ? 'urgent' : ''}`}
            aria-label={t`Tempo per la mossa: ${ph({ n: counted! })}s`}
          >
            <Timer size={15} /> {counted}s
          </span>
        )}
      </p>

      <div
        className={`hb-table turn-halo ${droppable ? 'dragging' : ''} ${handDrag.drag?.target?.kind === 'table' ? 'drop' : ''}`}
        style={{ ['--turn-color' as string]: current ? seatColor(v.actor!) : undefined }}
      >
        <div className="hb-center">
          <button
            type="button"
            className="hb-pile hb-deck"
            disabled={!playing}
            onClick={() => onMove({ type: 'draw' })}
            aria-label={plural(v.deckCount, { one: `Pesca dal mazzo (# carta)`, other: `Pesca dal mazzo (# carte)` })}
          >
            <span
              className="hb-stack"
              data-spot="deck"
              style={{ ['--depth' as string]: Math.min(6, Math.ceil(v.deckCount / 5)) }}
            >
              <CardBack />
            </span>
            <span className="hb-label">
              {t`Mazzo`} · {v.deckCount}
            </span>
            <span className="hb-danger" title={t`Habanero nel mazzo: ${ph({ n: v.danger })}`}>
              <Flame size={14} /> {t`Rischio ${ph({ n: chance })}%`}
            </span>
          </button>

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
            <span className="hb-label">{t`Scarti`}</span>
            {v.phase === 'pending' && v.pending && (
              <>
                <span className="hb-chain">
                  {v.pending.sputa.map((p, i) => (
                    <span key={i} className="hb-spit" style={{ ['--seat' as string]: seatColor(p) }} title={who(p)}>
                      <Hand size={13} />
                    </span>
                  ))}
                </span>
                <span className="hb-window" aria-hidden>
                  <span key={v.seq} style={{ animationDuration: `${v.timeLeft ?? HABANERO_SPUTA_MS}ms` }} />
                </span>
              </>
            )}
          </div>
        </div>

        {known && mine && (
          <div className="hb-known" key={v.events.some((e) => e.kind === 'peek' && e.cards) ? v.seq : 'known'}>
            <span className="hb-label">{t`In cima al mazzo (lo sai solo tu):`}</span>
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
                {t`Habanero alla carta n. ${ph({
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

      <div className="hb-notes" aria-live="polite">
        {notes.map((n, i) => (
          <p key={`${v.seq}-${i}`} className="with-icon">
            {n}
          </p>
        ))}
      </div>

      {myTurn && v.phase === 'arrange' && v.arrange && (
        <div className="hb-sheet card">
          <div className="hb-row">
            {order3.map((c, i) => (
              <div key={c.id} className={`hb-arrange ${arrangeDrag.drag?.target === i ? 'drop' : ''}`} data-arrange={i}>
                <span className="hb-pos">{i === 0 ? t`In cima` : `${i + 1}ª`}</span>
                <span
                  className={`hb-grab ${arrangeDrag.drag?.id === i ? 'dragging' : ''}`}
                  onPointerDown={(e) => arrangeDrag.start(e, i)}
                >
                  <CardFace kind={c.kind} compact />
                </span>
                <span className="row">
                  <button
                    type="button"
                    className="btn icon"
                    disabled={i === 0}
                    onClick={() => moveArranged(i, -1)}
                    aria-label={t`Sposta a sinistra`}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className="btn icon"
                    disabled={i === order3.length - 1}
                    onClick={() => moveArranged(i, 1)}
                    aria-label={t`Sposta a destra`}
                  >
                    <ArrowRight size={18} />
                  </button>
                </span>
              </div>
            ))}
          </div>
          <button type="button" className="btn primary" onClick={() => onMove({ type: 'arrange', order })}>
            <Check size={18} /> {t`Conferma l’ordine`}
          </button>
        </div>
      )}

      {inserting && (
        <div className="hb-sheet card">
          <CardFace kind="habanero" compact />
          <p className="hb-insert-pos">
            {pos === 0
              ? t`In cima al mazzo`
              : pos === v.deckCount
                ? t`In fondo al mazzo`
                : t`Carta n. ${ph({ n: pos + 1 })} dall’alto`}
          </p>
          <input
            type="range"
            className="hb-range"
            min={0}
            max={v.deckCount}
            value={pos}
            onChange={(e) => setPos(Number(e.target.value))}
            aria-label={t`Posizione nel mazzo`}
          />
          <div className="row">
            <button type="button" className="btn" onClick={() => setPos(0)}>{t`In cima`}</button>
            <button
              type="button"
              className="btn"
              onClick={() => setPos(Math.floor(Math.random() * (v.deckCount + 1)))}
            >{t`A caso`}</button>
            <button type="button" className="btn" onClick={() => setPos(v.deckCount)}>{t`In fondo`}</button>
          </div>
          <button type="button" className="btn primary" onClick={() => onMove({ type: 'insert', pos })}>
            <Check size={18} /> {t`Rimetti nel mazzo`}
          </button>
        </div>
      )}

      {selCard && mine && (
        // Over the table, so nothing below moves; a tap outside closes it.
        <div className="hb-detail-layer" onClick={() => setSelected(null)}>
          <div
            className="hb-detail"
            role="dialog"
            aria-label={cardName(selCard.kind)}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="icon-btn hb-detail-close"
              onClick={() => setSelected(null)}
              aria-label={t`Chiudi`}
            >
              <X size={20} />
            </button>
            <CardFace kind={selCard.kind} className="hb-big" />
            <div className="hb-detail-actions">
              {discarding ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    onMove({ type: 'discard', card: selCard.id });
                    setSelected(null);
                  }}
                >
                  {t`Scarta`}
                </button>
              ) : usable(selCard.kind) ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={isAimed(selCard.kind) && !targetsOf(selCard.kind).length}
                  onClick={() => {
                    if (selCard.kind === 'fiamma' || selCard.kind === 'mano') {
                      aim(selCard, null);
                      setSelected(null);
                    } else if (selCard.kind !== 'ruba') playSelected();
                    else if (targets.length === 1) playSelected(targets[0]);
                    else {
                      // Whom to rob is picked above the hand, with the other buttons.
                      setRobbing(selCard.id);
                      setSelected(null);
                    }
                  }}
                >
                  {flamed ? t`Rilancia` : t`Usa carta`}
                </button>
              ) : null}
              {playing && isAimed(selCard.kind) && !targetsOf(selCard.kind).length && (
                <span className="hint">{t`Nessun avversario ha carte da rubare`}</span>
              )}
              {selCard.kind === 'sputa' && !canSputa && !discarding && (
                <span className="hint">{t`Si gioca quando un avversario gioca una carta, anche fuori dal tuo turno`}</span>
              )}
              {selCard.kind === 'latte' && !discarding && (
                <span className="hint">{t`Si usa da sola se peschi un Habanero`}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {picking && pickCard && (pickCard.kind === 'fiamma' || pickCard.kind === 'mano') && (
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
              {v.hand.some((c) => c.kind === 'sputa') && (
                <button
                  type="button"
                  disabled={!canSputa}
                  className="btn hb-sputa"
                  onClick={() => onMove({ type: 'sputa', card: v.hand.find((c) => c.kind === 'sputa')!.id })}
                >
                  <Hand size={22} /> {t`Sputa!`}
                </button>
              )}
              <button type="button" className="btn hb-pass" disabled={locked} onClick={() => onMove({ type: 'pass' })}>
                {t`Lascia passare`}
              </button>
            </>
          ) : flamed ? (
            <>
              <button type="button" className="btn primary" onClick={() => onMove({ type: 'take' })}>
                {t`Pesca ${ph({ n: flameDraws })} carte`}
              </button>
              {v.hand.some((c) => c.kind === 'fiamma') && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => aim(v.hand.find((c) => c.kind === 'fiamma')!, null)}
                >
                  <Flame size={18} /> {t`Rilancia (+${ph({ n: HABANERO_FLAME_DRAWS })})`}
                </button>
              )}
              {v.hand.some((c) => c.kind === 'sputa') && (
                <button
                  type="button"
                  className="btn hb-sputa"
                  onClick={() => onMove({ type: 'sputa', card: v.hand.find((c) => c.kind === 'sputa')!.id })}
                >
                  <Hand size={22} /> {t`Sputa!`}
                </button>
              )}
            </>
          ) : robCard !== null ? (
            <>
              {targets.map((i) => (
                <button
                  key={i}
                  type="button"
                  className="btn primary hb-victim"
                  style={{ ['--seat' as string]: seatColor(i) }}
                  onClick={() => {
                    onMove({ type: 'play', card: robCard, target: i });
                    setRobbing(null);
                  }}
                >
                  {name(v.players[i])}
                </button>
              ))}
              <button type="button" className="icon-btn" onClick={() => setRobbing(null)} aria-label={t`Annulla`}>
                <X size={20} />
              </button>
            </>
          ) : playing ? (
            <button type="button" className="btn primary hb-draw" onClick={() => onMove({ type: 'draw' })}>
              {t`Pesca e chiudi il turno`}
            </button>
          ) : null}
        </div>
      )}

      {me >= 0 && v.alive[me] && (
        <div ref={handRef} className="hb-hand" role="group" aria-label={t`Le tue carte`} data-zone="hand">
          {hand
            .filter((c) => !reveal?.cards.some((r) => r.id === c.id))
            .map((c) => (
              <button
                key={c.id}
                type="button"
                data-card={c.id}
                onPointerDown={(e) => handDrag.start(e, c.id)}
                className={`hb-slot ${handDrag.drag?.id === c.id ? 'dragging' : ''} ${selected === c.id ? 'picked' : ''} ${usable(c.kind) ? 'playable' : ''} ${canSputa && c.kind === 'sputa' ? 'playable' : ''}`}
                onClick={() => {
                  if (handDrag.justDragged()) return;
                  setRobbing(null);
                  // When it can answer, a tap on a Sputa plays it, like the Sputa button.
                  if (c.kind === 'sputa' && canSputa && !discarding) {
                    setSelected(null);
                    onMove({ type: 'sputa', card: c.id });
                    return;
                  }
                  setSelected(selected === c.id ? null : c.id);
                }}
                aria-label={cardName(c.kind)}
              >
                <CardFace kind={c.kind} compact />
              </button>
            ))}
          {v.hand.length === 0 && <p className="hint">{t`Non hai carte in mano`}</p>}
        </div>
      )}
      {mine && v.hand.length > 0 && (
        <p className="hint hb-hint">{t`Tocca una carta per leggerla, trascinala sul tavolo per giocarla`}</p>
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
          <span className="hb-reveal-label">{reveal.stolen ? t`Hai rubato` : t`Hai pescato`}</span>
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
              ? say(shout.player, msg`Il latte ti salva!`, msg({ message: '{name} si salva col latte!' }))
              : say(shout.player, msg`Sei fuori!`, msg({ message: '{name} è fuori!' }))}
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
