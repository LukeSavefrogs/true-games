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
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Hand,
  Layers,
  Megaphone,
  PartyPopper,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FLIGHT, SCARTINO, TURN_GAP_MS } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { CardMotion, type ExtraFlight } from '../../components/cards/CardMotion';
import { TurnBanner } from '../../components/TurnBanner';
import { tr } from '../../i18n';
import { CardBack, CardFace, cardName, COLOR_NAMES, ColorShape } from './ScartinoCard';

/** Color of each seat at the table (for turn, glow and messages). */
const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)', 'var(--accent-2)', 'var(--accent)'];
export const seatColor = (i: number) => SEAT_COLORS[i % SEAT_COLORS.length];

const ORDER: Record<string, number> = { salta: 10, inverti: 11, pesca2: 12, cambia: 13, cambia4: 14 };
const sortKey = (c: ScartinoCard) => (c.color ?? 4) * 100 + (typeof c.face === 'number' ? c.face : ORDER[c.face]);

interface Props {
  view: ScartinoView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators and CPU). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: ScartinoMove) => void;
}

/** Scartino table: shared by local and online games. */
export function ScartinoTable({ view: v, name, canAct, you, onMove }: Props) {
  // Cambia colore card waiting for a color (normal or twin play).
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
  const who = (i: number) => (isYou(i) ? t`Tu` : name(v.players[i]));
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

  // Message about the last move.
  let note: ReactNode = '';
  const l = v.last;
  if (l) {
    switch (l.kind) {
      case 'play': {
        let text = say(l.player, msg({ message: 'Tu scarti {card}' }), msg({ message: '{name} scarta {card}' }), {
          card: cardName(l.card),
        });
        if (l.twin) text = `${t`Gemella!`} ${text}`;
        if (l.card.color === null) text = `${text}: ${t`si gioca ${ph({ color: tr(COLOR_NAMES[v.color]) })}`}`;
        if (l.victim !== undefined) {
          const skip =
            l.drew !== undefined
              ? say(
                  l.victim,
                  msg({ message: 'Tu peschi {n} e salti il turno' }),
                  msg({ message: '{name} pesca {n} e salta il turno' }),
                  { n: l.drew },
                )
              : say(l.victim, msg`Tu salti il turno`, msg({ message: '{name} salta il turno' }));
          text = `${text}. ${skip}`;
        }
        if (v.pending > 0 && (l.card.face === 'pesca2' || l.card.face === 'cambia4')) {
          text = `${text}. ${t`Accumulo: +${ph({ n: v.pending })}`}`;
        }
        note = text;
        break;
      }
      case 'draw':
        note = l.penalty
          ? say(
              l.player,
              msg({ message: 'Tu peschi {n} carte e salti il turno' }),
              msg({ message: '{name} pesca {n} carte e salta il turno' }),
              { n: l.count },
            )
          : l.count
            ? `${say(l.player, msg`Tu peschi una carta`, msg({ message: '{name} pesca una carta' }))}${l.reshuffled ? ` ${t`(scarti rimescolati)`}` : ''}`
            : t`Non ci sono più carte da pescare`;
        break;
      case 'pass':
        note = say(l.player, msg`Tu passi`, msg({ message: '{name} passa' }));
        break;
      case 'call':
        note = (
          <>
            {say(l.player, msg`Tu dici Scartino!`, msg({ message: '{name} dice Scartino!' }))} <Megaphone size={16} />
          </>
        );
        break;
      case 'catch': {
        const params = { n: l.count, target: name(v.players[l.target]) };
        const text = isYou(l.target)
          ? t`${ph({ name: name(v.players[l.player]) })} ti coglie: +${ph({ n: params.n })} carte!`
          : say(
              l.player,
              msg({ message: 'Tu cogli {target}: +{n} carte!' }),
              msg({ message: '{name} coglie {target}: +{n} carte!' }),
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

  let status: ReactNode;
  if (v.winner !== null) {
    status = (
      <>
        {isYou(v.winner) ? t`Hai vinto!` : t`Vince ${ph({ name: name(v.players[v.winner]) })}!`}{' '}
        <PartyPopper size={20} />
      </>
    );
  } else if (myTurn) {
    const lead = isYou(me) ? t`Tocca a te` : name(v.players[me]);
    const card = v.top.face === 'pesca2' ? t`un Pesca 2` : t`un +4`;
    status =
      v.pending > 0
        ? t`${lead}: rispondi con ${card} o pesca ${ph({ n: v.pending })}`
        : v.drawn !== null
          ? t`${lead}: gioca la carta pescata o passa`
          : playable.length
            ? t`${lead}: scarta una carta`
            : t`${lead}: pesca una carta`;
  } else {
    // Also your own turn during the pause before it.
    status = isYou(v.turn) ? t`Tocca a te` : t`Tocca a ${ph({ name: who(v.turn) })}…`;
  }

  const hand = [...shownHand].sort((a, b) => sortKey(a) - sortKey(b));
  const canCall =
    mine &&
    v.winner === null &&
    !v.called[me] &&
    (v.hand.length === 1 || (v.hand.length === 2 && myTurn && playable.length > 0));
  const rules = [
    v.rules.freeDraw && t`Pesca libera`,
    v.rules.stacking && t`Accumulo`,
    v.rules.twinCard && t`Carta gemella`,
    v.rules.specialFinish && t`Chiusura speciale`,
  ].filter(Boolean);
  const catchable = mine && v.winner === null ? v.exposed.flatMap((e, i) => (e && i !== me ? [i] : [])) : [];
  const Arrow = v.direction === 1 ? ChevronRight : ChevronLeft;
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
      <div className="sc-seats">
        {v.players.map((id, i) => (
          <span key={id} className="sc-seat-wrap">
            {i > 0 && <Arrow size={14} className="sc-flow" aria-hidden />}
            <span
              className={`sc-seat ${i === v.turn && v.winner === null ? 'active' : ''} ${i === v.winner ? 'won' : ''}`}
              style={{ ['--seat' as string]: seatColor(i) }}
              data-spot={`seat-${i}`}
            >
              {name(id)}
              {id === you && name(id) !== t`Tu` && <small>{t`(tu)`}</small>}
              <b className="sc-count">
                <Layers size={13} /> {v.counts[i]}
              </b>
              {v.called[i] && v.counts[i] === 1 && <em className="sc-called">Scartino!</em>}
            </span>
          </span>
        ))}
      </div>

      {rules.length > 0 && <p className="sc-rules">{t`Regole: ${ph({ rules: rules.join(' · ') })}`}</p>}

      <p className={`status with-icon steady ${v.winner !== null ? 'done' : ''}`}>{status}</p>

      <div
        className="sc-table turn-halo"
        style={{ ['--turn-color' as string]: current ? seatColor(v.turn) : undefined }}
      >
        <button
          type="button"
          className="sc-deck"
          data-spot="deck"
          disabled={!canDraw}
          onClick={() => onMove({ type: 'draw' })}
          aria-label={plural(v.deckCount, { one: `Pesca (# carta nel mazzo)`, other: `Pesca (# carte nel mazzo)` })}
        >
          <CardBack />
          <span className="sc-pile-label">
            {v.pending > 0 ? t`Pesca ${ph({ n: v.pending })}` : t`Pesca`} · {v.deckCount}
          </span>
        </button>
        <div className="sc-discard" data-zone="discard">
          <CardFace key={v.top.id} card={v.top} chosen={v.color} className="sc-landed" tracked />
          {v.pending > 0 && (
            <span className="sc-pending" aria-label={t`Accumulo: ${ph({ n: v.pending })} carte`}>
              +{v.pending}
            </span>
          )}
          <span className={`sc-pile-label sc-active k${v.color}`}>
            <ColorShape color={v.color} /> {tr(COLOR_NAMES[v.color])}
          </span>
        </div>
        <div className={`sc-direction ${v.direction === 1 ? 'cw' : 'ccw'}`} title={t`Verso di gioco`}>
          <Spin size={22} />
          <span>{v.direction === 1 ? t`orario` : t`antiorario`}</span>
        </div>
      </div>

      <p className="sc-note with-icon">{note}</p>

      <div className="sc-actions">
        {canCall && (
          <button type="button" className="btn sc-call" onClick={() => onMove({ type: 'call' })}>
            <Megaphone size={22} /> Scartino!
          </button>
        )}
        {twins.length > 0 && (
          <button type="button" className="btn sc-twin" onClick={() => play(v.hand.find((c) => c.id === twins[0])!)}>
            <Copy size={18} /> {t`Gemella!`}
          </button>
        )}
        {catchable.map((i) => (
          <button key={i} type="button" className="btn sc-catch" onClick={() => onMove({ type: 'catch', target: i })}>
            <Hand size={18} /> {t`Cogli ${ph({ name: name(v.players[i]) })}!`}
          </button>
        ))}
        {myTurn && v.drawn !== null && (
          <button type="button" className="btn" onClick={() => onMove({ type: 'pass' })}>
            {t`Tieni la carta e passa`}
          </button>
        )}
      </div>

      {me >= 0 && (
        <div className="sc-hand" aria-label={t`La tua mano`}>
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
                  onClick={mine ? () => play(c) : undefined}
                  className={`${c.id === v.drawn ? 'drawn' : ''} ${twin ? 'twin' : ''}`}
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

      {picking !== null && (
        <div className="sc-picker-bg" onClick={() => setPicking(null)}>
          <div className="card stack center sc-picker" onClick={(e) => e.stopPropagation()}>
            <h2>{t`Scegli il colore`}</h2>
            <div className="sc-picker-grid">
              {COLOR_NAMES.map((n, color) => (
                <button
                  key={color}
                  type="button"
                  className={`sc-color k${color}`}
                  onClick={() => {
                    const { id, twin } = picking;
                    setPicking(null);
                    onMove({ type: twin ? 'twin' : 'play', card: id, color });
                  }}
                >
                  <ColorShape color={color} size={20} /> {tr(n)}
                </button>
              ))}
            </div>
            <button type="button" className="btn" onClick={() => setPicking(null)}>{t`Annulla`}</button>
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
