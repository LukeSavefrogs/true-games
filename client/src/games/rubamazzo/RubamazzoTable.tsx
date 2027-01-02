import { t, ph, plural } from '@lingui/core/macro';
import {
  rubamazzoOptions,
  rubamazzoViewBoard,
  rubamazzoViewWinners,
  type Card,
  type PlayerId,
  type RubamazzoMove,
  type RubamazzoView,
} from '@veroplay/shared';
import { HandGrab, Layers, PartyPopper } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SeatLabel, Seats } from '../../components/Seats';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { DragGhost, PlayHint, useCardPlay } from '../../components/cards/useCardPlay';
import { CardMotion } from '../../components/cards/CardMotion';
import { TurnBanner } from '../../components/TurnBanner';
import { MatchBar, MatchDialog, type MatchSide } from '../../components/cards/match';
import { cardName, PlayingCard } from './RubamazzoCard';
import { listNames } from '../../i18n';
import { Button } from '../../components/ui/Button';
import './rubamazzo.css';

interface Props {
  view: RubamazzoView;
  name: (id: PlayerId) => string;
  /** The "you" player, for second-person messages and the "Your turn". */
  you?: PlayerId | null;
  /** Whose hand is shown (default: `you`). */
  viewer?: PlayerId | null;
  /** Whether the shown hand can play now. */
  canPlay: boolean;
  onMove: (move: RubamazzoMove) => void;
  /** Shown instead of the hand (e.g. "Passa il dispositivo"). */
  handCover?: ReactNode;
  /** Something covers the table (e.g. the end-of-hand summary): no turn reminder. */
  paused?: boolean;
}

export const seatColor = (i: number) => `var(--rm-${i % 4})`;

/** The players as sides of a "best of 3" match. */
export function rubamazzoSides(
  view: RubamazzoView,
  name: (id: PlayerId) => string,
  you?: PlayerId | null,
): MatchSide[] {
  return view.players.map((id, i) => ({ name: id === you ? t`You` : name(id), color: seatColor(i) }));
}

/** End of a hand of a "best of 3" match. */
export function RubamazzoMatchDialog({
  view,
  name,
  you,
  onClose,
}: {
  view: RubamazzoView;
  name: (id: PlayerId) => string;
  you?: PlayerId | null;
  onClose: () => void;
}) {
  return (
    <MatchDialog
      match={view.match!}
      sides={rubamazzoSides(view, name, you)}
      hint={t`Cards in the pile at the end of the hand: whoever has the most wins the hand.`}
      onClose={onClose}
    />
  );
}

interface Flight {
  key: number;
  from: DOMRect;
  to: DOMRect;
  count: number;
}

/** Table, piles and hand: shared by local and online games. */
export function RubamazzoTable({
  view,
  name,
  you,
  viewer: viewerId = you,
  canPlay: canMove,
  onMove,
  handCover,
  paused = false,
}: Props) {
  // A short pause after each play, before the next player can play.
  const settling = useTurnGap(view.turn);
  const canPlay = canMove && !settling;
  const [flight, setFlight] = useState<Flight | null>(null);
  const pileRefs = useRef<(HTMLElement | null)[]>([]);
  const seenMoves = useRef(view.moves);

  const viewer = viewerId ? view.players.indexOf(viewerId) : -1;
  const hand = view.hand;
  const current = view.finished ? null : view.players[view.turn];
  const isYou = (i: number) => view.players[i] === you;
  const who = (i: number) => (isYou(i) ? t`You` : name(view.players[i]));
  const colorOf = (id: PlayerId) => seatColor(view.players.indexOf(id));

  // Steal: a pile flies from the robbed player to the stealer.
  useLayoutEffect(() => {
    if (view.moves === seenMoves.current) return;
    seenMoves.current = view.moves;
    const last = view.last;
    if (!last || last.action !== 'steal' || last.from === undefined) return;
    const from = pileRefs.current[last.from]?.getBoundingClientRect();
    const to = pileRefs.current[last.player]?.getBoundingClientRect();
    if (from && to) setFlight({ key: view.moves, from, to, count: last.count });
  }, [view.moves, view.last]);

  const board = rubamazzoViewBoard(view);
  const cards = useCardPlay<Card, RubamazzoMove | 'choose'>({
    canPlay: (c) => canPlay && !handCover && !!hand?.includes(c),
    situation: `${view.moves}|${viewer}`,
    play(c) {
      const moves = rubamazzoOptions(board, c);
      // More than one way to play it: choose on the table or with the buttons.
      if (moves.length !== 1) return false;
      onMove(moves[0]);
    },
    resolve(el, c) {
      const moves = rubamazzoOptions(board, c);
      const find = (ok: (m: RubamazzoMove) => boolean) => moves.find(ok) ?? null;
      const pile = el.closest<HTMLElement>('.rm-pile')?.dataset.pile;
      if (pile !== undefined)
        return find((m) =>
          Number(pile) === view.turn ? m.action === 'own' : m.action === 'steal' && m.from === Number(pile),
        );
      if (!el.closest('.rm-felt')) return null;
      const on = el.closest<HTMLElement>('.rm-table [data-card]')?.dataset.card;
      return (
        find((m) => m.action === 'take' && String(m.target) === on) ??
        find((m) => m.action === 'drop') ??
        (moves.length === 1 ? moves[0] : 'choose')
      );
    },
    drop(move, c) {
      // Not on a card it can take: it stays lifted, to choose.
      if (move === 'choose') cards.lift(c);
      else onMove(move);
    },
  });
  const selected = cards.active;
  const target = cards.drag?.target;
  const aimed = target === 'choose' ? null : target;
  const options = canPlay && selected !== null && hand?.includes(selected) ? rubamazzoOptions(board, selected) : [];
  const stealFrom = new Set(options.flatMap((o) => (o.action === 'steal' ? [o.from] : [])));
  const takeTargets = new Set(options.flatMap((o) => (o.action === 'take' ? [o.target] : [])));
  const canDrop = options.some((o) => o.action === 'drop');
  const canOwn = options.some((o) => o.action === 'own');

  const play = (m: RubamazzoMove) => {
    cards.lift(null);
    onMove(m);
  };

  // Messages
  const last = view.last;
  let note: ReactNode = '';
  if (last) {
    // "You steal …" for the viewer, "Anna steals …" for the others.
    const you2 = isYou(last.player);
    const player = name(view.players[last.player]);
    if (last.action === 'steal' && last.from !== undefined) {
      const victim = name(view.players[last.from]);
      const text = isYou(last.from)
        ? t`${ph({ name: player })} steals your pile`
        : you2
          ? t`You steal ${victim}'s pile`
          : t`${ph({ name: player })} steals ${victim}'s pile`;
      note = (
        <>
          <HandGrab size={18} /> {text}: {plural(last.count, { one: '+# card!', other: '+# cards!' })}
        </>
      );
    } else if (last.action === 'take' && last.target !== undefined) {
      const params = { name: player, target: cardName(last.target), card: cardName(last.card) };
      note = you2
        ? t`You take the ${ph({ target: params.target })} with the ${ph({ card: params.card })}`
        : t`${ph({ name: params.name })} takes the ${ph({ target: params.target })} with the ${ph({ card: params.card })}`;
    } else if (last.action === 'own') {
      const params = { name: player, card: cardName(last.card) };
      note = you2
        ? t`You put the ${ph({ card: params.card })} on your pile`
        : t`${ph({ name: params.name })} puts the ${ph({ card: params.card })} on their pile`;
    } else {
      const params = { name: player, card: cardName(last.card) };
      note = you2
        ? t`You leave the ${ph({ card: params.card })} on the table`
        : t`${ph({ name: params.name })} leaves the ${ph({ card: params.card })} on the table`;
    }
  }

  let status: ReactNode;
  const winners = rubamazzoViewWinners(view);
  if (winners) {
    const best = Math.max(...view.piles.map((p) => p.count));
    status =
      winners.length === 0 ? (
        t`It's a draw!`
      ) : // A "best of 3" match is won by whoever wins its last hand.
      winners.length === 1 && view.match ? (
        <>
          {winners[0] === you ? t`You won the best of 3!` : t`${ph({ name: name(winners[0]) })} wins the best of 3!`}{' '}
          <PartyPopper size={20} />
        </>
      ) : winners.length === 1 ? (
        <>
          {winners[0] === you
            ? t`You won with ${ph({ n: best })} cards!`
            : t`${ph({ name: name(winners[0]) })} wins with ${ph({ n: best })} cards!`}{' '}
          <PartyPopper size={20} />
        </>
      ) : (
        t`Tie with ${ph({ n: best })} cards: ${ph({ names: listNames(winners.map((w) => (w === you ? t`you` : name(w)))) })}`
      );
  } else if (canPlay) {
    status =
      selected === null
        ? isYou(view.turn)
          ? t`Your turn: choose a card`
          : t`${ph({ name: who(view.turn) })}: choose a card`
        : t`Where do you play it?`;
  } else {
    status = isYou(view.turn) ? t`Your turn` : t`${ph({ name: name(view.players[view.turn]) })}'s turn…`;
  }

  const optionLabel = (o: RubamazzoMove) =>
    o.action === 'steal'
      ? t`Steal ${ph({ name: who(o.from) })}'s pile (${ph({ n: view.piles[o.from].count })})`
      : o.action === 'take'
        ? t`Take the ${ph({ card: cardName(o.target) })}`
        : o.action === 'own'
          ? t`Put it on your pile`
          : t`Leave it on the table`;

  // Others on top, in turn order starting from the viewer; the viewer at the bottom.
  const n = view.players.length;
  const others =
    viewer >= 0 ? Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n) : view.players.map((_, i) => i);

  const seat = (i: number, mine = false) => {
    const pile = view.piles[i];
    const ownTarget = mine && canOwn;
    const target = stealFrom.has(i) || ownTarget;
    const robbed = last?.action === 'steal' && last.from === i;
    return (
      <div key={i} className="rm-seat">
        <div className="rm-seat-name" data-spot={mine ? undefined : `seat-${i}`}>
          <SeatLabel id={view.players[i]} name={who(i)} color={seatColor(i)} />
        </div>
        {!mine && (
          <span className="rm-hand-count" title={t`Cards in hand`}>
            {Array.from({ length: view.handCounts[i] }, (_, k) => (
              <i key={k} />
            ))}
          </span>
        )}
        <Button
          ref={(el) => {
            pileRefs.current[i] = el;
          }}
          className={`rm-pile ${target ? 'target' : ''} ${(aimed?.action === 'own' && mine) || (aimed?.action === 'steal' && aimed.from === i) ? 'aimed' : ''}`}
          data-pile={i}
          data-spot={`pile-${i}`}
          data-zone={`pile-${i}`}
          disabled={!target}
          onClick={() => {
            if (!target || selected === null) return;
            play(ownTarget ? { card: selected, action: 'own' } : { card: selected, action: 'steal', from: i });
          }}
          title={
            ownTarget
              ? t`Put it on your pile`
              : target
                ? t`Steal this pile`
                : plural(pile.count, { one: 'Pile: # card', other: 'Pile: # cards' })
          }
        >
          {pile.top !== null ? (
            <>
              {pile.count > 1 && <span className="rm-pile-under" />}
              <PlayingCard key={`${pile.count}-${pile.top}`} card={pile.top} className="pop" tracked />
            </>
          ) : (
            <span key={robbed ? view.moves : 'empty'} className={`rm-slot ${robbed ? 'robbed' : ''}`} />
          )}
          <span className="rm-count">{pile.count}</span>
        </Button>
      </div>
    );
  };

  // Animations: new cards come from the deck or from whoever plays them; a card taken goes to the taker's pile.
  const motionFrom = (key: string) =>
    last && key === `${last.card}` && !(hand ?? []).includes(last.card) ? `seat-${last.player}` : 'deck';
  const motionTo = (key: string) =>
    last?.action === 'take' && key === `${last.target}` ? `pile-${last.player}` : null;

  return (
    <CardMotion trigger={view.moves} reset={viewer} from={motionFrom} to={motionTo}>
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: seatColor(i),
          active: i === view.turn && !view.finished,
          value: (
            <>
              <Layers size={13} /> {view.piles[i].count}
            </>
          ),
          valueLabel: plural(view.piles[i].count, { one: 'Pile: # card', other: 'Pile: # cards' }),
        }))}
        name={name}
        you={you}
        onTable
      />
      {view.match && <MatchBar match={view.match} sides={rubamazzoSides(view, name, you)} />}
      <p className={`status with-icon ${view.finished ? 'done' : ''}`}>{status}</p>

      <div className="turn-halo rm-halo" style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}>
        <div className="rm-felt">
          <div className="rm-seats">{others.filter((i) => i !== viewer).map((i) => seat(i))}</div>
          <div className="rm-deck" title={t`Cards in the deck`} data-spot="deck">
            {view.deckCount > 0 ? <PlayingCard card={null} /> : <span className="rm-slot" />}
            <span className="rm-count">{view.deckCount}</span>
          </div>
          <div
            className={`rm-table ${canDrop ? 'target' : ''} ${aimed?.action === 'drop' ? 'aimed' : ''}`}
            data-zone="table"
            role={canDrop ? 'button' : undefined}
            tabIndex={canDrop ? 0 : undefined}
            onClick={() => canDrop && selected !== null && play({ card: selected, action: 'drop' })}
            title={canDrop ? t`Leave the card on the table` : undefined}
          >
            {view.table.length === 0 && <span className="hint">{t`Empty table`}</span>}
            {view.table.map((c) => {
              const isTarget = takeTargets.has(c);
              return (
                <PlayingCard
                  key={c}
                  card={c}
                  tracked
                  className={`pop ${isTarget ? 'target' : ''} ${aimed?.action === 'take' && aimed.target === c ? 'aimed' : ''}`}
                  onClick={
                    isTarget
                      ? () => {
                          if (selected !== null) play({ card: selected, action: 'take', target: c });
                        }
                      : undefined
                  }
                />
              );
            })}
          </div>
        </div>
      </div>

      <p className="rm-note with-icon">{note}</p>

      {viewer >= 0 && (
        <div className="rm-me">
          {seat(viewer, true)}
          <div className="rm-hand-wrap">
            {handCover ?? (
              <>
                <div className="rm-hand" data-zone="hand">
                  {(hand ?? []).map((c) => (
                    <PlayingCard
                      key={c}
                      card={c}
                      tracked
                      className={`${cards.lifted === c ? 'selected' : ''} ${canPlay ? 'playable' : ''} ${cards.cardClass(c)}`}
                      {...(canPlay ? cards.cardEvents(c) : {})}
                      title={cardName(c)}
                    />
                  ))}
                  {hand?.length === 0 && (
                    <span className="hint">
                      {view.finished ? t({ message: 'Game over', context: 'announcement' }) : t`No cards`}
                    </span>
                  )}
                </div>
                <PlayHint show={canPlay && cards.lifted === null} />
                {options.length > 0 && !cards.drag && (
                  <div className="rm-options">
                    {options.map((o) => (
                      <Button
                        key={`${o.action}-${'from' in o ? o.from : ''}-${'target' in o ? o.target : ''}`}
                        className="btn primary"
                        onClick={() => play(o)}
                      >
                        {optionLabel(o)}
                      </Button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {cards.drag && (
        <DragGhost at={cards.drag}>
          <PlayingCard card={cards.drag.item} />
        </DragGhost>
      )}

      {flight && <StealFlight key={flight.key} flight={flight} onDone={() => setFlight(null)} />}

      <TurnBanner
        current={current}
        you={you ?? undefined}
        settling={settling}
        paused={paused}
        name={name}
        color={colorOf}
        icon={() => <HandGrab size={44} />}
      />
    </CardMotion>
  );
}

/** Card pile flying from the robbed pile to the stealer's pile. */
function StealFlight({ flight, onDone }: { flight: Flight; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dx = flight.to.left - flight.from.left;
    const dy = flight.to.top - flight.from.top;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anim = el.animate(
      [
        { transform: 'translate(0, 0) scale(1) rotate(0)', opacity: 1 },
        {
          transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.25) rotate(-8deg)`,
          opacity: 1,
          offset: 0.5,
        },
        { transform: `translate(${dx}px, ${dy}px) scale(1) rotate(0)`, opacity: 0.9 },
      ],
      { duration: reduce ? 1 : 900, easing: 'cubic-bezier(.45,.05,.35,1)' },
    );
    anim.onfinish = onDone;
    return () => anim.cancel();
  }, []);

  const layers = Math.min(flight.count - 1, 4);
  return (
    <div
      ref={ref}
      className="rm-flight"
      style={{ left: flight.from.left, top: flight.from.top, width: flight.from.width }}
    >
      {Array.from({ length: layers }, (_, k) => (
        <PlayingCard
          key={k}
          card={null}
          style={{ transform: `translate(${(layers - k) * 2}px, ${(layers - k) * 2}px)` }}
        />
      ))}
      <PlayingCard card={null} />
      <span className="rm-flight-badge">+{flight.count}</span>
    </div>
  );
}
