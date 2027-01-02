import { t, ph } from '@lingui/core/macro';
import {
  CRIBBAGE_MAX_COUNT,
  cribbageCount,
  cribbageCurrent,
  cribbagePlayable,
  cribbageTarget,
  type CribbageCard,
  type CribbageCount,
  type CribbageEvent,
  type CribbageMove,
  type CribbageView,
  type PlayerId,
} from '@veroplay/shared';
import { Layers } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CardMotion } from '../../components/cards/CardMotion';
import { CardStatus } from '../../components/cards/CardStatus';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { SeatLabel, Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { TurnBanner } from '../../components/TurnBanner';
import { Button } from '../../components/ui/Button';
import { useReportBusy } from '../../components/useEndShown';
import { CardFace, cardName } from '../kaboo/KabooCard';
import { comboName } from './combos';
import { CribbageBoard, usePegs } from './CribbageBoard';
import './cribbage.css';

const COLORS = ['var(--x)', 'var(--o)'];

/** Card back, with the "C" monogram. */
function CardBack({ spot }: { spot?: string }) {
  return (
    <span className="kb-card kb-back" aria-hidden data-spot={spot}>
      <span className="kb-mono">C</span>
    </span>
  );
}

const sorted = (cards: readonly CribbageCard[]) => [...cards].sort((a, b) => a.rank - b.rank || a.suit - b.suit);

interface Props {
  view: CribbageView;
  name: (id: PlayerId) => string;
  /** The player using this device; null for a spectator. */
  you: PlayerId | null;
  onMove: (move: CribbageMove) => void;
  onBusy?: (busy: boolean) => void;
  /** Against the CPU the counts have no time limit. */
  local?: boolean;
}

/** Pegboard, table and hand: shared by local and online games. */
export function CribbageTable({ view, name, you, onMove, onBusy, local = false }: Props) {
  const me = view.seat;
  const base = me ?? 0;
  const other = 1 - base;
  const target = cribbageTarget(view.options);
  const over = view.phase === 'over';
  const { shown, walking } = usePegs(view.scores);
  useReportBusy(walking, onBusy);

  // A short pause after each card, before the other player can play.
  const settling = useTurnGap(`${view.round}|${view.turn}`);
  const current = cribbageCurrent(view);
  const canPlay = me !== null && view.phase === 'play' && view.turn === me && !settling;
  const choosing = me !== null && view.phase === 'discard' && !view.discarded[me];
  const hand = sorted(view.hand ?? []);
  const playable = canPlay ? cribbagePlayable(view, hand) : [];

  /** The cards picked for the crib, in this hand. */
  const [picked, setPicked] = useState<{ round: number; ids: number[] }>({ round: 0, ids: [] });
  const ids = choosing && picked.round === view.round ? picked.ids : [];
  function tap(card: CribbageCard) {
    if (canPlay) onMove({ type: 'play', card: card.id });
    // A third card takes the place of the first one picked.
    else
      setPicked({
        round: view.round,
        ids: ids.includes(card.id) ? ids.filter((id) => id !== card.id) : [...ids, card.id].slice(-2),
      });
  }

  const seconds = useCountdown(local && view.phase === 'show' ? null : view.timeLeft, view.seq);
  const who = (seat: number) => name(view.players[seat]);
  const mine = (seat: number) => view.players[seat] === you;
  const counted = view.counts.at(-1);
  const count = cribbageCount(view);

  let status: ReactNode;
  if (over) status = mine(view.winner!) ? t`You won!` : t`${ph({ name: who(view.winner!) })} wins!`;
  else if (choosing)
    status = view.dealer === me ? t`Choose 2 cards for your crib` : t`Choose 2 cards for the other player's crib`;
  else if (view.phase === 'discard') {
    const waiting = view.discarded.indexOf(false);
    status =
      me === null ? t`Choosing the cards for the crib…` : t`${ph({ name: who(waiting) })} is choosing the cards…`;
  } else if (view.phase === 'play')
    status = mine(view.turn) ? t`Your turn` : t`${ph({ name: who(view.turn) })}'s turn…`;
  else if (view.phase === 'show' && me !== null && view.ready[me]) status = t`Waiting for ${ph({ name: who(other) })}…`;
  else if (view.phase === 'show') status = t`The points are counted`;

  // The point for the last card already says that the other player couldn't go on.
  const events = view.events.filter((e) => e.kind !== 'go' || !view.events.some((x) => x.kind === 'last'));

  const spot = (seat: number) => `seat-${seat}`;
  const owner = (id: number) => [...view.played, ...view.pile].find((p) => p.card.id === id)?.seat;

  return (
    <div className="cb-game">
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: COLORS[i],
          active: id === current || (view.phase === 'discard' && !view.discarded[i]),
          value: shown[i],
          valueLabel: t`Points`,
          tag: i === view.dealer ? t`Dealer` : undefined,
          won: view.winner === i,
        }))}
        name={name}
        you={you}
        info={t`Hand ${ph({ round: view.round })} · playing to ${ph({ target })}`}
      />
      <CribbageBoard
        target={target}
        shown={shown}
        previous={view.previous}
        names={view.players.map(name)}
        colors={COLORS}
      />
      <CardStatus
        status={status}
        timer={seconds !== null && !over && <TimerChip seconds={seconds} label={t`Time left`} />}
        notes={events.map((e, i) => <EventText key={i} event={e} name={who} mine={mine} />)}
        seq={view.seq}
        done={over}
      />
      <CardMotion
        trigger={view.seq}
        reset={me}
        from={(key) => {
          const id = Number(key);
          if (key === 'starter') return 'deck';
          const seat = owner(id);
          if (view.phase === 'discard') return 'deck';
          return seat !== undefined ? spot(seat) : null;
        }}
        // The cards chosen for the crib.
        to={() => (view.phase === 'play' && !view.pile.length ? 'crib' : null)}
      >
        <div
          className="cb-table turn-halo"
          style={{ ['--turn-color' as string]: current ? COLORS[view.turn] : undefined }}
        >
          {!counted && (
            <div className="cb-other" data-spot={spot(other)}>
              <SeatLabel id={view.players[other]} name={who(other)} color={COLORS[other]} />
              <span className="cb-backs" role="img" aria-label={t`${ph({ n: view.handCounts[other] })} cards in hand`}>
                {Array.from({ length: view.handCounts[other] }, (_, i) => (
                  <CardBack key={i} />
                ))}
              </span>
            </div>
          )}

          {counted ? (
            <CountPanel view={view} counted={counted} name={who} mine={mine} />
          ) : (
            <div className="cb-middle">
              <div className="cb-slot">
                <span className="cb-stack">
                  <CardBack spot="deck" />
                  {view.starter && <CardFace card={view.starter} data-card="starter" />}
                </span>
                <small>{t`Starter`}</small>
              </div>
              <div className="cb-pile-area">
                <div className={`cb-pile ${view.closed ? 'closed' : ''}`} data-zone="pile">
                  {view.pile.map((p) => (
                    <span key={p.card.id} className="cb-played" style={{ ['--seat' as string]: COLORS[p.seat] }}>
                      <CardFace card={p.card} data-card={String(p.card.id)} />
                    </span>
                  ))}
                </div>
                {view.phase !== 'discard' && (
                  <span className="cb-count" aria-live="polite">
                    {t`Count:`} <b>{count}</b>
                    <small> / {CRIBBAGE_MAX_COUNT}</small>
                  </span>
                )}
              </div>
              <div className="cb-slot" style={{ ['--seat' as string]: COLORS[view.dealer] }}>
                <span className="cb-stack" data-spot="crib">
                  {view.cribCount > 0 ? <CardBack /> : <span className="kb-card kb-empty" />}
                </span>
                <small className="cb-crib-of">
                  {mine(view.dealer) ? t`Your crib` : t`${ph({ name: who(view.dealer) })}'s crib`}
                </small>
              </div>
            </div>
          )}
        </div>

        {me !== null && !counted && (
          <div className="cb-hand" aria-label={t`Your hand`} data-spot={spot(me)} data-zone="hand" role="group">
            {hand.map((card) => {
              const ok = choosing || playable.includes(card);
              return (
                <Button
                  key={card.id}
                  className={`cb-hand-card ${ok ? 'playable' : ''} ${ids.includes(card.id) ? 'picked' : ''} ${canPlay && !ok ? 'dim' : ''}`}
                  disabled={!ok}
                  aria-label={cardName(card)}
                  aria-pressed={choosing ? ids.includes(card.id) : undefined}
                  data-card={String(card.id)}
                  onClick={() => tap(card)}
                >
                  <CardFace card={card} />
                </Button>
              );
            })}
            {!hand.length && <span className="muted">{t`No cards left`}</span>}
          </div>
        )}
      </CardMotion>

      {choosing && (
        <Button
          className="btn primary"
          disabled={ids.length !== 2}
          onClick={() => onMove({ type: 'discard', cards: ids })}
        >
          <Layers size={18} /> {t`Put in the crib`}
        </Button>
      )}
      {view.phase === 'show' && me !== null && (
        <Button className="btn primary" disabled={view.ready[me]} onClick={() => onMove({ type: 'ready' })}>
          {view.counts.length === 3 ? t`Next hand` : t`Continue`}
        </Button>
      )}
      <TurnBanner
        current={current}
        you={you}
        settling={settling}
        name={name}
        color={(id) => COLORS[view.players.indexOf(id)]}
      />
    </div>
  );
}

/** What a move gave, e.g. "Anna plays the 5 of hearts: Fifteen +2". */
function EventText({
  event: e,
  name,
  mine,
}: {
  event: CribbageEvent;
  name: (seat: number) => string;
  mine: (seat: number) => boolean;
}) {
  const who = name(e.seat);
  let text: string;
  if (e.kind === 'heels')
    text = mine(e.seat)
      ? t`The starter is a Jack: His Heels, 2 points to you!`
      : t`The starter is a Jack: His Heels, 2 points to ${ph({ name: who })}!`;
  else if (e.kind === 'go')
    text = mine(e.seat) ? t`You can't play without going over 31: Go!` : t`${ph({ name: who })} can't play: Go!`;
  else if (e.kind === 'last')
    text = mine(e.seat) ? t`1 point to you for the last card` : t`1 point to ${ph({ name: who })} for the last card`;
  else {
    const card = cardName(e.card);
    text = mine(e.seat) ? t`You played the ${ph({ card })}` : t`${ph({ name: who })} plays the ${ph({ card })}`;
    if (e.auto) text += ` ${t`(time ran out)`}`;
    return (
      <p>
        {text}
        {e.combos.map((c) => (
          <b key={c.kind} className="cb-gain">
            {comboName(c)} +{c.points}
          </b>
        ))}
      </p>
    );
  }
  return <p>{text}</p>;
}

/** The count of a hand or of the crib: every combination with its cards. */
function CountPanel({
  view,
  counted,
  name,
  mine,
}: {
  view: CribbageView;
  counted: CribbageCount;
  name: (seat: number) => string;
  mine: (seat: number) => boolean;
}) {
  const who = name(counted.seat);
  const yours = mine(counted.seat);
  const title = counted.crib
    ? yours
      ? t`Your crib`
      : t`${ph({ name: who })}'s crib`
    : yours
      ? t`Your hand`
      : t`${ph({ name: who })}'s hand`;
  return (
    <section
      key={view.counts.length}
      className="cb-show"
      style={{ ['--seat' as string]: COLORS[counted.seat] }}
      aria-label={title}
      aria-live="polite"
    >
      <h3>{title}</h3>
      <div className="cb-show-cards">
        {sorted(counted.cards).map((c) => (
          <CardFace key={c.id} card={c} />
        ))}
        <span className="cb-show-starter">
          <CardFace card={view.starter!} />
          <small>{t`Starter`}</small>
        </span>
      </div>
      {counted.combos.length > 0 ? (
        <ul className="cb-combos">
          {counted.combos.map((c, i) => (
            <li key={i}>
              <span className="cb-combo-name">{comboName(c)}</span>
              <span className="cb-combo-cards">
                {c.cards.map((card) => (
                  <MiniCard key={card.id} card={card} />
                ))}
              </span>
              <b>+{c.points}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t`No combinations`}</p>
      )}
      <p className="cb-total">
        {t`Total`} <b>{counted.points}</b>
      </p>
    </section>
  );
}

const MINI_SUITS = ['♥', '♦', '♠', '♣'];
const MINI_RANKS: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };

/** A card as small as a word. */
export function MiniCard({ card }: { card: CribbageCard }) {
  return (
    <span className={`cb-mini ${card.suit < 2 ? 'red' : ''}`} role="img" aria-label={cardName(card)}>
      {MINI_RANKS[card.rank] ?? card.rank}
      {MINI_SUITS[card.suit]}
    </span>
  );
}
