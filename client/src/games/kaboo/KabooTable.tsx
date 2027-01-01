import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';
import {
  KABOO_PEEKS,
  kabooTarget,
  type KabooCard,
  type KabooMove,
  type KabooPower,
  type KabooSlotRef,
  type KabooView,
  type PlayerId,
} from '@veroplay/shared';
import { Eye, Megaphone, PartyPopper, Repeat2, Timer, Zap } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SeatMark, Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';
import { listNames, tr } from '../../i18n';
import { useCountdown } from '../../components/TimerChip';
import { CardBack, CardFace, cardName } from './KabooCard';
import { DragGhost } from '../../components/cards/useCardPlay';
import { usePointerDrag } from '../../components/usePointerDrag';
import { KABOO } from '../../components/cards/timing';
import { Flights, slotKey, useFlights } from './KabooFlights';
import { Button } from '../../components/ui/Button';

/** Color of each seat at the table. */
const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)'];
export const seatColor = (i: number) => SEAT_COLORS[i % SEAT_COLORS.length];

const POWERS: Record<KabooPower, MessageDescriptor> = {
  own: msg`looks at one of their own cards`,
  other: msg`looks at an opponent's card`,
  swap: msg`swaps two cards`,
  look: msg`looks at a card and may swap two`,
};

interface Props {
  view: KabooView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: KabooMove) => void;
  /** Changes with every update, to restart the countdown. */
  tick: unknown;
}

interface Flash extends KabooSlotRef {
  card: KabooCard;
  seq: number;
}

/** Kaboo table: shared by online games and games against the computer. */
export function KabooTable({ view: v, name, canAct, you, onMove, tick }: Props) {
  const [flash, setFlash] = useState<Flash | null>(null);
  const [shout, setShout] = useState<number | null>(null);
  /** First card chosen for a J/Q swap. */
  const [sel, setSel] = useState<KabooSlotRef | null>(null);
  const counted = useCountdown(v.timeLeft, tick);
  // The time limit of a turn includes the pause before it: never show more than the limit.
  const left = counted !== null && v.phase === 'play' && v.rules.timer ? Math.min(counted, v.rules.timer) : counted;
  const root = useRef<HTMLDivElement>(null);
  const { flights, hidden, touched, landed } = useFlights(root, v);
  /** Classes of a place while a card flies to it, or after a move touched it. */
  const fx = (key: string) => `${hidden.has(key) ? 'kb-hidden' : ''} ${touched?.keys.includes(key) ? 'kb-touch' : ''}`;

  // A new turn starts only after a pause, to follow the last move.
  const [settling, setSettling] = useState(false);
  const turnRef = useRef({ turn: v.turn, hand: v.hand });
  // A layout effect: the table must not look playable for a frame when the turn changes.
  useLayoutEffect(() => {
    const was = turnRef.current;
    turnRef.current = { turn: v.turn, hand: v.hand };
    if (v.phase !== 'play' || (was.turn === v.turn && was.hand === v.hand)) return;
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), KABOO.turnGapMs);
    return () => {
      clearTimeout(timer);
      setSettling(false);
    };
  }, [v.turn, v.hand]);

  const me = v.me;
  const mine = canAct && me >= 0;
  const myTurn = mine && v.phase === 'play' && v.turn === me && !settling;
  const idle = myTurn && !v.holding && !v.power;
  /** The card drawn from the deck can go straight to the discards. */
  const canDiscard = myTurn && v.holding && v.drawnFrom === 'deck';
  const current = v.phase === 'play' ? v.players[v.turn] : null;
  const isYou = (i: number) => you != null && v.players[i] === you;
  const who = (i: number) => (isYou(i) ? t`You` : name(v.players[i]));
  /** Second-person text for "you", third-person (with `{name}`) for the others. */
  const say = (
    i: number,
    yours: MessageDescriptor,
    theirs: MessageDescriptor,
    params: Record<string, string | number> = {},
  ) => (isYou(i) ? tr(yours, params) : tr(theirs, { name: name(v.players[i]), ...params }));

  // Cards seen for a moment, and the "Kaboo!" shout.
  const l = v.last;
  // A layout effect: the card looked at must not show face down for a frame first.
  useLayoutEffect(() => {
    if (l?.kind === 'peek' && l.card) setFlash({ owner: l.owner, slot: l.slot, card: l.card, seq: v.seq });
    else if (l?.kind === 'snap' && !l.ok) setFlash({ owner: l.player, slot: l.slot, card: l.card, seq: v.seq });
    // Any other move (e.g. the exchange after a black King) may move the card shown.
    else setFlash(null);
    if (l?.kind === 'kaboo') setShout(v.seq);
  }, [v.seq]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), KABOO.peekFaceUpMs);
    return () => clearTimeout(timer);
  }, [flash]);
  useEffect(() => {
    if (shout === null) return;
    const timer = setTimeout(() => setShout(null), KABOO.shoutMs);
    return () => clearTimeout(timer);
  }, [shout]);
  useEffect(() => {
    if (v.power !== 'swap') setSel(null);
  }, [v.power, v.seq]);

  /** What touching a card does now, if anything. */
  function action(owner: number, slot: number): (() => void) | null {
    const sv = v.slots[owner][slot];
    if (!mine || sv === null) return null;
    if (v.phase === 'peek') {
      return owner === me && sv === 'back' && v.peeked.length < KABOO_PEEKS
        ? () => onMove({ type: 'look', slot })
        : null;
    }
    if (v.phase !== 'play') return null;
    if (myTurn && v.holding) return owner === me ? () => onMove({ type: 'swap', slot }) : null;
    if (myTurn && (v.power === 'own' || v.power === 'other' || v.power === 'look')) {
      const ok = v.power === 'look' || (v.power === 'own' ? owner === me : owner !== me);
      return ok ? () => onMove({ type: 'peek', owner, slot }) : null;
    }
    if (myTurn && v.power === 'swap') {
      if (owner === v.caller) return null;
      return () => {
        if (!sel) setSel({ owner, slot });
        else if (sel.owner === owner && sel.slot === slot) setSel(null);
        else {
          onMove({ type: 'exchange', a: sel, b: { owner, slot } });
          setSel(null);
        }
      };
    }
    if (v.snapOpen && owner === me && v.caller !== me) return () => onMove({ type: 'snap', slot });
    return null;
  }

  // The card in hand can be dragged onto one of your cards, or onto the discards.
  const { drag, start } = usePointerDrag<'held', 'held', number | 'discard'>({
    pick: (held) => held,
    resolve(x, y) {
      const place = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-kb]')?.dataset.kb;
      if (place === 'discard') return canDiscard ? 'discard' : null;
      const slot = v.slots[me]?.findIndex((sv, i) => sv !== null && slotKey(me, i) === place) ?? -1;
      return myTurn && v.holding && slot >= 0 ? slot : null;
    },
    drop(target) {
      // The time may have run out while dragging.
      if (!myTurn || !v.holding || (target === 'discard' && !canDiscard)) return;
      onMove(target === 'discard' ? { type: 'discard' } : { type: 'swap', slot: target });
    },
  });
  const grab = myTurn && v.holding && v.drawn !== null;

  // Message about the last move.
  let note: ReactNode = '';
  if (l) {
    switch (l.kind) {
      case 'draw':
        note = say(l.player, msg`You draw from the deck`, msg({ message: '{name} draws from the deck' }));
        break;
      case 'take':
        note = say(
          l.player,
          msg({ message: 'You take the {card} from the discards' }),
          msg({ message: '{name} takes the {card} from the discards' }),
          { card: cardName(l.card) },
        );
        break;
      case 'swap':
        note = say(
          l.player,
          msg({ message: 'You keep the card and discard the {card}' }),
          msg({ message: '{name} keeps the card and discards the {card}' }),
          { card: cardName(l.card) },
        );
        break;
      case 'discard': {
        const text = say(
          l.player,
          msg({ message: 'You discard the {card}' }),
          msg({ message: '{name} discards the {card}' }),
          {
            card: cardName(l.card),
          },
        );
        note = l.power ? (
          <>
            {text} <Zap size={16} /> {tr(POWERS[l.power])}
          </>
        ) : (
          text
        );
        break;
      }
      case 'peek':
        note = (
          <>
            <Eye size={16} />{' '}
            {l.owner === l.player
              ? say(
                  l.player,
                  msg`You look at one of your cards`,
                  msg({ message: '{name} looks at one of their cards' }),
                )
              : isYou(l.owner)
                ? t`${ph({ name: name(v.players[l.player]) })} looks at one of your cards`
                : say(
                    l.player,
                    msg({ message: "You look at one of {target}'s cards" }),
                    msg({ message: "{name} looks at one of {target}'s cards" }),
                    { target: name(v.players[l.owner]) },
                  )}
          </>
        );
        break;
      case 'exchange':
        note = (
          <>
            <Repeat2 size={16} /> {say(l.player, msg`You swap two cards`, msg({ message: '{name} swaps two cards' }))}
          </>
        );
        break;
      case 'skip':
        note = say(l.player, msg`You don't use the power`, msg({ message: "{name} doesn't use the power" }));
        break;
      case 'snap':
        note = l.ok ? (
          <>
            <Zap size={16} />{' '}
            {say(
              l.player,
              msg({ message: 'Quick discard! You discard the {card}' }),
              msg({ message: 'Quick discard! {name} discards the {card}' }),
              { card: cardName(l.card) },
            )}
          </>
        ) : (
          say(
            l.player,
            msg({ message: "The {card} doesn't match: you draw a penalty card" }),
            msg({ message: "The {card} doesn't match: {name} draws a penalty card" }),
            { card: cardName(l.card) },
          )
        );
        break;
      case 'kaboo':
        note = (
          <>
            <Megaphone size={16} /> {say(l.player, msg`You call “Change!”`, msg({ message: '{name} calls “Change!”' }))}
          </>
        );
        break;
      case 'timeout':
        note = (
          <>
            <Timer size={16} />{' '}
            {say(l.player, msg`Time's up: you pass the turn`, msg({ message: "Time's up: {name} passes the turn" }))}
          </>
        );
        break;
    }
  }

  const heldBy = !v.holding
    ? undefined
    : isYou(v.turn)
      ? t`In your hand`
      : t`In ${ph({ name: name(v.players[v.turn]) })}'s hand`;

  let status: ReactNode;
  if (v.phase === 'peek') {
    status = !mine
      ? t`Everyone is looking at 2 cards…`
      : v.peeked.length < KABOO_PEEKS
        ? t`Tap 2 of your cards to look at them`
        : t`Remember your cards!`;
  } else if (v.phase === 'scored') {
    status = t`Hand over: here are the points`;
  } else if (v.phase === 'over') {
    const w = v.winners ?? [];
    status =
      w.length === 0 ? (
        t`Draw!`
      ) : (
        <>
          {w.some(isYou) ? t`You won!` : t`${ph({ names: listNames(w.map((i) => name(v.players[i]))) })} wins!`}{' '}
          <PartyPopper size={20} />
        </>
      );
  } else if (myTurn) {
    if (v.holding)
      status =
        v.drawnFrom === 'deck'
          ? t`Swap it with one of your cards or discard it`
          : t`Tap one of your cards to replace it`;
    else if (v.power === 'own') status = t`Power: look at one of your cards`;
    else if (v.power === 'other') status = t`Power: look at an opponent's card`;
    else if (v.power === 'look') status = t`Black King power: look at any card`;
    else if (v.power === 'swap') status = sel ? t`Choose the second card to swap` : t`Power: choose two cards to swap`;
    else
      status =
        v.caller !== null ? t`Last turn: draw a card` : t`Draw from the deck, take from the discards or call “Change!”`;
  } else if (!(mine && v.turn === me)) {
    status = t`${ph({ name: who(v.turn) })}'s turn…`;
  } else {
    status = t`Your turn!`;
  }

  const target = kabooTarget(v.rules.length);
  const snapHint = mine && v.phase === 'play' && v.snapOpen && v.caller !== me && !(myTurn && (v.holding || v.power));
  const order = me >= 0 ? [...v.players.keys()].filter((i) => i !== me).concat(me) : [...v.players.keys()];
  const timerLabel =
    v.phase === 'peek' ? t`Time to look` : v.phase === 'scored' ? t`Next hand in` : t`Time for the move`;

  function grid(owner: number) {
    const cards = v.slots[owner];
    const isMe = owner === me;
    return (
      <div
        key={owner}
        className={`kb-player ${isMe ? 'me' : ''} ${owner === v.turn && v.phase === 'play' ? 'active' : ''} ${owner === v.caller ? 'locked' : ''}`}
        style={{ ['--seat' as string]: seatColor(owner) }}
      >
        {/* Not over the right corner of a card: the eye of who looks at it goes there. */}
        <SeatMark id={v.players[owner]} name={name(v.players[owner])} size={19} />
        <div className="kb-grid" style={{ ['--cols' as string]: Math.max(2, Math.ceil(cards.length / 2)) }}>
          {cards.map((sv, slot) => {
            const shown =
              flash && flash.owner === owner && flash.slot === slot ? flash.card : sv !== 'back' ? sv : null;
            const act = action(owner, slot);
            const picked = sel?.owner === owner && sel.slot === slot;
            const key = slotKey(owner, slot);
            if (sv === null) return <span key={slot} data-kb={key} className="kb-card kb-empty" aria-hidden />;
            // biome-ignore-start lint/correctness/useJsxKeyInIterable: a single child of the keyed slot below, not a list item
            const face = shown ? (
              <CardFace card={shown} className={flash?.slot === slot && flash.owner === owner ? 'kb-flash' : ''} />
            ) : (
              <CardBack />
            );
            // biome-ignore-end lint/correctness/useJsxKeyInIterable: see above
            const label = shown
              ? cardName(shown)
              : t`Face-down card ${ph({ n: slot + 1 })} of ${ph({ name: who(owner) })}`;
            const eye = touched?.peek && touched.keys.includes(key) && <Eye className="kb-eye" size={18} aria-hidden />;
            const style = touched?.keys.includes(key) ? { ['--touch' as string]: seatColor(touched.seat) } : undefined;
            return act ? (
              <Button
                key={slot}
                data-kb={key}
                className={`kb-slot playable ${picked ? 'picked' : ''} ${isMe && drag?.target === slot ? 'picked' : ''} ${fx(key)}`}
                style={style}
                onClick={act}
                aria-label={label}
              >
                {face}
                {eye}
              </Button>
            ) : (
              <span key={slot} data-kb={key} className={`kb-slot ${fx(key)}`} style={style} aria-label={label}>
                {face}
                {eye}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={root} className="kb-root">
      <Seats
        seats={v.players.map((id, i) => ({
          id,
          color: seatColor(i),
          active: i === v.turn && v.phase === 'play',
          won: v.winners?.includes(i),
          value: target !== null ? v.totals[i] : undefined,
          valueLabel: t`Points`,
          tag: i === v.caller ? 'Change!' : undefined,
        }))}
        name={name}
        you={you}
      />

      {(target !== null || v.rules.timer > 0) && (
        <p className="kb-rules">
          {[
            target !== null && t`To ${ph({ target })} points · hand ${ph({ n: v.hand + 1 })}`,
            v.rules.timer > 0 && t`${ph({ n: v.rules.timer })} seconds per move`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}

      <p className={`status with-icon steady ${v.phase === 'over' ? 'done' : ''}`}>
        {status}
        {left !== null && v.phase !== 'over' && (
          <span
            className={`kb-timer ${left <= 3 ? 'urgent' : ''}`}
            title={timerLabel}
            aria-label={`${timerLabel}: ${left}s`}
          >
            <Timer size={15} /> {left}s
          </span>
        )}
      </p>

      <div
        className="kb-table turn-halo"
        style={{ ['--turn-color' as string]: current ? seatColor(v.turn) : undefined }}
      >
        <div className="kb-others">{order.filter((i) => i !== me).map(grid)}</div>

        <div className="kb-center">
          <Button
            data-kb="deck"
            className="kb-pile"
            disabled={!idle}
            onClick={() => onMove({ type: 'draw' })}
            aria-label={plural(v.deckCount, {
              one: 'Draw from the deck (# card)',
              other: 'Draw from the deck (# cards)',
            })}
          >
            <CardBack />
            <span className="kb-label">
              {t`Deck`} · {v.deckCount}
            </span>
          </Button>
          <Button
            data-kb="discard"
            className={`kb-pile ${fx('discard')} ${drag && canDiscard ? 'card-drop' : ''} ${drag?.target === 'discard' ? 'over' : ''}`}
            disabled={!canDiscard && (!idle || !v.top || !v.slots[me]?.some(Boolean))}
            onClick={() => onMove(canDiscard ? { type: 'discard' } : { type: 'take' })}
            aria-label={
              canDiscard
                ? t`Discard the drawn card`
                : v.top
                  ? t`Take the ${ph({ card: cardName(v.top) })} from the discards`
                  : t`Discards`
            }
          >
            {v.top ? (
              <CardFace key={v.top.id} card={v.top} className={`kb-landed ${v.snapOpen ? 'snap' : ''}`} />
            ) : (
              <span className={`kb-card kb-empty ${canDiscard ? 'target' : ''}`} />
            )}
            <span className="kb-label">{t`Discards`}</span>
          </Button>
          {/* Always there (empty when nobody holds a card): cards fly to and from it. */}
          <div
            data-kb="held"
            className={`kb-held ${v.holding ? '' : 'empty'} ${fx('held')} ${grab ? 'card-grab' : ''} ${drag ? 'card-dragged' : ''}`}
            onPointerDown={grab ? (e) => start(e, 'held') : undefined}
            style={{ ['--seat' as string]: seatColor(v.turn) }}
          >
            {v.drawn ? <CardFace card={v.drawn} /> : <CardBack />}
            {/* The column is narrow: a long name is cut, the full text is in the title. */}
            <span className="kb-label" title={heldBy}>
              {heldBy ?? ' '}
            </span>
          </div>
        </div>

        {me >= 0 && grid(me)}
      </div>

      <p className="kb-note with-icon">{note}</p>
      {/* Always there, so the page doesn't change height when it comes and goes. */}
      <p className={`hint kb-snap-hint ${snapHint ? '' : 'off'}`} aria-hidden={!snapHint}>
        <Zap size={15} />{' '}
        {t`Quick discard: tap one of your cards matching the top of the discards (if you're wrong, you draw a card)`}
      </p>

      <div className="kb-actions">
        {idle && v.caller === null && (
          <Button className="btn kb-kaboo" onClick={() => onMove({ type: 'kaboo' })}>
            <Megaphone size={22} /> Change!
          </Button>
        )}
        {myTurn && v.power && (
          <Button className="btn" onClick={() => onMove({ type: 'skip' })}>
            {t`Don't use the power`}
          </Button>
        )}
        {v.phase === 'scored' && mine && (
          <Button className="btn primary" onClick={() => onMove({ type: 'next' })}>
            {t`Next hand`}
          </Button>
        )}
      </div>

      {v.scores && (
        <table className="kb-scores">
          <thead>
            <tr>
              <th>{t`Player`}</th>
              <th>{t`Hand`}</th>
              {target !== null && <th>{t`Total`}</th>}
            </tr>
          </thead>
          <tbody>
            {v.players.map((id, i) => (
              <tr key={id} className={v.winners?.includes(i) ? 'won' : ''}>
                <td style={{ ['--seat' as string]: seatColor(i) }} className="kb-who">
                  {name(id)} {i === v.caller && <em className="kb-called">Change!</em>}
                </td>
                <td>{v.scores![i]}</td>
                {target !== null && (
                  <td>
                    <b>{v.totals[i]}</b>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {shout !== null && (
        <div className="kb-shout" key={shout} role="status" onClick={() => setShout(null)}>
          <span>Change!</span>
        </div>
      )}

      <TurnBanner
        current={current}
        you={you}
        name={(id) => name(id)}
        color={(id) => seatColor(v.players.indexOf(id))}
        icon={() => <Repeat2 size={44} />}
        paused={shout !== null}
        settling={settling}
      />
      {drag && v.drawn && (
        <DragGhost at={drag}>
          <CardFace card={v.drawn} />
        </DragGhost>
      )}
      <Flights flights={flights} onDone={landed} />
    </div>
  );
}
