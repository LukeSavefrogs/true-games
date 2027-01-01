import type { MessageDescriptor } from '@lingui/core';
import { t, ph, plural, msg } from '@lingui/core/macro';
import {
  scartinoCanDraw,
  scartinoPlayable,
  scartinoTwins,
  type PlayerId,
  type ScartinoCard,
  type ScartinoMove,
  type ScartinoView,
} from '@veroplay/shared';
import { Copy, Hand, Layers, Megaphone, PartyPopper, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Seats } from '../../components/Seats';
import { FLIGHT, SCARTINO, TURN_GAP_MS } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { CardStatus } from '../../components/cards/CardStatus';
import { DragGhost, PlayHint, useCardPlay } from '../../components/cards/useCardPlay';
import { CardMotion, type ExtraFlight } from '../../components/cards/CardMotion';
import { TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { CardBack, CardFace, cardName, COLOR_NAMES, ColorShape } from './ScartinoCard';
import { Button } from '../../components/ui/Button';

/** Color of each seat at the table (for turn, glow and messages). */
const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)', 'var(--accent-2)', 'var(--accent)'];
export const seatColor = (i: number) => SEAT_COLORS[i % SEAT_COLORS.length];

const ORDER: Record<string, number> = { skip: 10, reverse: 11, draw2: 12, wild: 13, wild4: 14 };
const sortKey = (c: ScartinoCard) => (c.color ?? 4) * 100 + (typeof c.face === 'number' ? c.face : ORDER[c.face]);

interface Props {
  view: ScartinoView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators and CPU). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: ScartinoMove) => void;
  /** About the match, for the list of the players. */
  info?: ReactNode;
}

/** Scartino table: shared by local and online games. */
export function ScartinoTable({ view: v, name, canAct, you, onMove, info }: Props) {
  // Wild card waiting for a color (normal or twin play).
  const [picking, setPicking] = useState<{ id: number; twin: boolean } | null>(null);
  const me = v.me;
  const mine = canAct && me >= 0;
  // A short pause when the turn passes, before the next player can play.
  // After a +2/+4 the next player also waits for the drawn cards to land.
  const drawn = v.last?.kind === 'play' && v.last.drew ? Math.min(v.last.drew, 8) : 0;
  const penaltyLandMs = drawn
    ? SCARTINO.penaltyDrawDelayMs + (drawn - 1) * SCARTINO.drawStaggerMs + FLIGHT.durationMs
    : 0;
  const settling = useTurnGap(v.turn, Math.max(TURN_GAP_MS, penaltyLandMs));
  // Cards you draw because of a +2/+4 join the hand only when they leave the deck,
  // so the hand doesn't open gaps for them while the card played is still flying.
  const [released, setReleased] = useState(v.seq);
  const holding = drawn > 0 && v.last?.kind === 'play' && v.last.victim === me && released !== v.seq;
  const shownIds = useRef(v.hand.map((c) => c.id));
  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => setReleased(v.seq), SCARTINO.penaltyDrawDelayMs);
    return () => clearTimeout(timer);
  }, [holding, v.seq]);
  useEffect(() => {
    if (!holding) shownIds.current = v.hand.map((c) => c.id);
  });
  const shownHand = holding ? v.hand.filter((c) => shownIds.current.includes(c.id)) : v.hand;
  const myTurn = mine && v.turn === me && v.winner === null && !settling;
  const playable = mine && !settling ? scartinoPlayable(v) : [];
  const twins = mine ? scartinoTwins(v) : [];
  const canDraw = mine && !settling && scartinoCanDraw(v);
  const current = v.winner === null ? v.players[v.turn] : null;
  const isYou = (i: number) => you != null && v.players[i] === you;
  /** Second-person text for "you", third-person (with `{name}`) for the others. */
  const say = (
    i: number,
    yours: MessageDescriptor,
    theirs: MessageDescriptor,
    params: Record<string, string | number> = {},
  ) => (isYou(i) ? tr(yours, params) : tr(theirs, { name: name(v.players[i]), ...params }));

  function play(card: ScartinoCard) {
    // Out of turn (or if it can't be discarded normally) it counts as a twin.
    const twin = !playable.includes(card.id);
    if (twin && !twins.includes(card.id)) return;
    if (card.color === null) setPicking({ id: card.id, twin });
    else onMove({ type: twin ? 'twin' : 'play', card: card.id });
  }

  const playId = (id: number) => {
    const card = v.hand.find((c) => c.id === id);
    if (card) play(card);
  };
  const cards = useCardPlay<number, 'table'>({
    canPlay: (id) => playable.includes(id) || twins.includes(id),
    situation: `${v.turn}|${v.top.id}|${v.drawn}|${me}`,
    play: playId,
    resolve: (el) => (el.closest('.sc-table') ? 'table' : null),
    drop: (_, id) => playId(id),
  });
  const dragged = cards.drag && v.hand.find((c) => c.id === cards.drag?.item);

  // Message about the last move.
  let note: ReactNode = '';
  const l = v.last;
  if (l) {
    switch (l.kind) {
      case 'play': {
        let text = say(
          l.player,
          msg({ message: 'You discard the {card}' }),
          msg({ message: '{name} discards the {card}' }),
          {
            card: cardName(l.card),
          },
        );
        if (l.twin) text = `${t`Twin!`} ${text}`;
        if (l.card.color === null) text = `${text}: ${t`the colour is ${ph({ color: tr(COLOR_NAMES[v.color]) })}`}`;
        if (l.victim !== undefined) {
          const skip =
            l.drew !== undefined
              ? say(
                  l.victim,
                  msg({ message: 'You draw {n} and miss your turn' }),
                  msg({ message: '{name} draws {n} and misses a turn' }),
                  { n: l.drew },
                )
              : say(l.victim, msg`You miss your turn`, msg({ message: '{name} misses a turn' }));
          text = `${text}. ${skip}`;
        }
        if (v.pending > 0 && (l.card.face === 'draw2' || l.card.face === 'wild4')) {
          text = `${text}. ${t`Stacking: +${ph({ n: v.pending })}`}`;
        }
        note = text;
        break;
      }
      case 'draw':
        note = l.penalty
          ? say(
              l.player,
              msg({ message: 'You draw {n} cards and miss your turn' }),
              msg({ message: '{name} draws {n} cards and misses a turn' }),
              { n: l.count },
            )
          : l.count
            ? `${say(l.player, msg`You draw a card`, msg({ message: '{name} draws a card' }))}${l.reshuffled ? ` ${t`(discards reshuffled)`}` : ''}`
            : t`There are no cards left to draw`;
        break;
      case 'pass':
        note = say(l.player, msg`You pass`, msg({ message: '{name} passes' }));
        break;
      case 'call':
        note = (
          <>
            {say(l.player, msg`You call Scartino!`, msg({ message: '{name} calls Scartino!' }))} <Megaphone size={16} />
          </>
        );
        break;
      case 'catch': {
        const params = { n: l.count, target: name(v.players[l.target]) };
        const text = isYou(l.target)
          ? t`${ph({ name: name(v.players[l.player]) })} catches you: +${ph({ n: params.n })} cards!`
          : say(
              l.player,
              msg({ message: 'You catch {target}: +{n} cards!' }),
              msg({ message: '{name} catches {target}: +{n} cards!' }),
              params,
            );
        note = (
          <>
            {text} <Hand size={16} />
          </>
        );
        break;
      }
    }
  }

  // Whose turn it is, the players say: here only what you can do.
  let status: ReactNode = null;
  if (v.winner !== null) {
    status = (
      <>
        {isYou(v.winner) ? t`You won!` : t`${ph({ name: name(v.players[v.winner]) })} wins!`} <PartyPopper size={20} />
      </>
    );
  } else if (myTurn) {
    const card = v.top.face === 'draw2' ? t`a Draw 2` : t`a +4`;
    status =
      v.pending > 0
        ? t`Answer with ${ph({ card })} or draw ${ph({ n: v.pending })}`
        : v.drawn !== null
          ? t`Play the card you drew or pass`
          : playable.length
            ? t`Discard a card`
            : t`Draw a card`;
  }

  const hand = [...shownHand].sort((a, b) => sortKey(a) - sortKey(b));
  const canCall =
    mine &&
    v.winner === null &&
    !v.called[me] &&
    (v.hand.length === 1 || (v.hand.length === 2 && myTurn && playable.length > 0));
  const rules = [
    v.rules.freeDraw && t`Free draw`,
    v.rules.stacking && t`Stacking`,
    v.rules.twinCard && t`Twin card`,
    v.rules.specialFinish && t`Special finish`,
  ].filter(Boolean);
  const catchable = mine && v.winner === null ? v.exposed.flatMap((e, i) => (e && i !== me ? [i] : [])) : [];
  const Spin = v.direction === 1 ? RotateCw : RotateCcw;
  // Animations: a card played comes from whoever plays it, cards drawn by the others fly to them face down.
  // Cards drawn by the others because of a +2/+4 wait for the card played to land (yours wait in `holding`).
  const penalty = l?.kind === 'play' && l.drew ? SCARTINO.penaltyDrawDelayMs : 0;
  const motionFrom = (key: string) => (l?.kind === 'play' && key === `${l.card.id}` ? `seat-${l.player}` : 'deck');
  const motionExtra = () => {
    const drew: [number, number][] =
      l?.kind === 'draw'
        ? [[l.player, l.count]]
        : l?.kind === 'catch'
          ? [[l.target, l.count]]
          : l?.kind === 'play' && l.victim !== undefined && l.drew
            ? [[l.victim, l.drew]]
            : [];
    return drew.flatMap(([p, n]): ExtraFlight[] =>
      p === me
        ? []
        : Array.from({ length: Math.min(n, 8) }, (_, k) => ({
            like: '[data-spot="deck"] .sc-card',
            from: 'deck',
            to: `seat-${p}`,
            delay: penalty + k * SCARTINO.drawStaggerMs,
          })),
    );
  };
  const mid = (hand.length - 1) / 2;
  const tilt = Math.min(4, 40 / Math.max(hand.length, 1));

  return (
    <CardMotion trigger={`${v.seq}-${holding}`} reset={me} from={motionFrom} extra={motionExtra}>
      <Seats
        seats={v.players.map((id, i) => ({
          id,
          color: seatColor(i),
          active: i === v.turn && v.winner === null,
          won: i === v.winner,
          value: (
            <>
              <Layers size={13} /> {v.counts[i]}
            </>
          ),
          valueLabel: t`Cards in hand`,
          tag: v.called[i] && v.counts[i] === 1 ? 'Scartino!' : undefined,
          alert: v.counts[i] === 1 && v.winner === null,
          spot: `seat-${i}`,
        }))}
        name={name}
        you={you}
        info={info}
        order={{ turn: v.turn, direction: v.direction, over: v.winner !== null }}
      />

      {rules.length > 0 && <p className="sc-rules">{t`Rules: ${ph({ rules: rules.join(' · ') })}`}</p>}

      <CardStatus status={status} notes={note ? [note] : []} seq={v.seq} done={v.winner !== null} />

      <div
        className={`sc-table turn-halo ${cards.tableClass}`}
        {...cards.tableEvents}
        style={{ ['--turn-color' as string]: current ? seatColor(v.turn) : undefined }}
      >
        <Button
          className="sc-deck"
          data-spot="deck"
          disabled={!canDraw}
          onClick={() => onMove({ type: 'draw' })}
          aria-label={plural(v.deckCount, { one: 'Draw (# card in the deck)', other: 'Draw (# cards in the deck)' })}
        >
          <CardBack />
          <span className="sc-pile-label">
            {v.pending > 0 ? t`Draw ${ph({ n: v.pending })}` : t({ message: 'Draw', context: 'cards' })} · {v.deckCount}
          </span>
        </Button>
        <div className="sc-discard" data-zone="discard">
          <CardFace key={v.top.id} card={v.top} chosen={v.color} className="sc-landed" tracked />
          {v.pending > 0 && (
            <span className="sc-pending" aria-label={t`Stacking: ${ph({ n: v.pending })} cards`}>
              +{v.pending}
            </span>
          )}
          <span className={`sc-pile-label sc-active k${v.color}`}>
            <ColorShape color={v.color} /> {tr(COLOR_NAMES[v.color])}
          </span>
        </div>
      </div>

      <div className="sc-actions">
        {canCall && (
          <Button className="btn sc-call" onClick={() => onMove({ type: 'call' })}>
            <Megaphone size={22} /> Scartino!
          </Button>
        )}
        {twins.length > 0 && (
          <Button className="btn sc-twin" onClick={() => play(v.hand.find((c) => c.id === twins[0])!)}>
            <Copy size={18} /> {t`Twin!`}
          </Button>
        )}
        {catchable.map((i) => (
          <Button key={i} className="btn sc-catch" onClick={() => onMove({ type: 'catch', target: i })}>
            <Hand size={18} /> {t`Catch ${ph({ name: name(v.players[i]) })}!`}
          </Button>
        ))}
        {myTurn && v.drawn !== null && (
          <Button className="btn" onClick={() => onMove({ type: 'pass' })}>
            {t`Keep the card and pass`}
          </Button>
        )}
      </div>

      {me >= 0 && (
        <div className="sc-hand" aria-label={t`Your hand`}>
          <div className="sc-fan" data-zone="hand">
            {hand.map((c, i) => {
              const ok = playable.includes(c.id);
              const twin = twins.includes(c.id);
              return (
                <CardFace
                  key={c.id}
                  card={c}
                  tracked
                  playable={ok || twin}
                  dim={myTurn && !ok && !twin}
                  {...(mine ? cards.cardEvents(c.id) : {})}
                  className={`${c.id === v.drawn ? 'drawn' : ''} ${twin ? 'twin' : ''} ${cards.cardClass(c.id)}`}
                  style={{
                    ['--r' as string]: `${(i - mid) * tilt}deg`,
                    ['--y' as string]: `${Math.abs(i - mid) * tilt * 1.2}px`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {me >= 0 && v.winner === null && (
        <PlayHint show={cards.lifted === null && (playable.length > 0 || twins.length > 0)} />
      )}
      {cards.drag && dragged && (
        <DragGhost at={cards.drag}>
          <CardFace card={dragged} />
        </DragGhost>
      )}

      {picking !== null && (
        <div className="sc-picker-bg" onClick={() => setPicking(null)}>
          <div className="card stack center sc-picker" onClick={(e) => e.stopPropagation()}>
            <h2>{t`Choose the colour`}</h2>
            <div className="sc-picker-grid">
              {COLOR_NAMES.map((n, color) => (
                <Button
                  key={color}
                  className={`sc-color k${color}`}
                  onClick={() => {
                    const { id, twin } = picking;
                    setPicking(null);
                    onMove({ type: twin ? 'twin' : 'play', card: id, color });
                  }}
                >
                  <ColorShape color={color} size={20} /> {tr(n)}
                </Button>
              ))}
            </div>
            <Button className="btn" onClick={() => setPicking(null)}>{t`Cancel`}</Button>
          </div>
        </div>
      )}

      <TurnBanner
        current={current}
        you={you}
        settling={settling}
        name={(id) => name(id)}
        color={(id) => seatColor(v.players.indexOf(id))}
        icon={() => <Spin size={44} />}
      />
    </CardMotion>
  );
}
