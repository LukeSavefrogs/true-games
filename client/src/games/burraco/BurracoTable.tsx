import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';
import {
  BURRACO_ALL_ALONE,
  burracoArrange,
  burracoIsBurraco,
  burracoSides,
  burracoIsClean,
  burracoTeamOf,
  burracoTeams,
  burracoValue,
  type BurracoCard,
  type BurracoMeld,
  type BurracoMove,
  type BurracoView,
  type PlayerId,
} from '@veroplay/shared';
import { ArrowDownUp, Bot, Hourglass, Layers, PackageOpen, Sparkles, Timer, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dock, useDocked } from '../../components/Dock';
import { Seats } from '../../components/Seats';
import { CardMotion, type ExtraFlight } from '../../components/cards/CardMotion';
import { useEndDetails } from '../../components/endDetails';
import { SLOW_IDLE, TurnBanner } from '../../components/TurnBanner';
import { useCountdown } from '../../components/TimerChip';
import { listNames, tr } from '../../i18n';
import { CardBack, CardFace, cardName } from './BurracoCard';
import { usePointerDrag } from '../../components/usePointerDrag';
import { handSlot, type DropTarget } from './drag';
import { BURRACO } from '../../components/cards/timing';

import { arrangeHand, moveCards } from './hand';
import './burraco.css';

/** Color of each team at the table (in 3, of each player). */
const TEAM_COLORS = ['var(--x)', 'var(--o)', 'var(--accent)'];
const teamColor = (team: number) => TEAM_COLORS[team % TEAM_COLORS.length];

interface Props {
  view: BurracoView;
  name: (id: PlayerId) => string;
  /** The viewer can make moves (false for spectators). */
  canAct: boolean;
  /** The "you" player, for second-person messages and the banner. */
  you?: PlayerId | null;
  onMove: (move: BurracoMove) => void;
  /** Error of the last move, if the table shows it (local games). */
  error?: string | null;
  /** Changes with every update, to restart the countdowns. */
  tick: unknown;
}

/** Suit order for sorting: hearts, spades, diamonds, clubs (colors alternate). */
const SUIT_ORDER = [0, 2, 1, 3];
const bySuit = (a: BurracoCard, b: BurracoCard) =>
  (a.suit === null ? 9 : SUIT_ORDER[a.suit]) - (b.suit === null ? 9 : SUIT_ORDER[b.suit]) || a.rank - b.rank;
const byRank = (a: BurracoCard, b: BurracoCard) =>
  (a.rank === 0 ? 99 : a.rank) - (b.rank === 0 ? 99 : b.rank) || (a.suit ?? 9) - (b.suit ?? 9);

/** Burraco table: shared by online games and games against the computer. */
export function BurracoTable({ view: v, name, canAct, you, onMove, error, tick }: Props) {
  const [selected, setSelected] = useState<number[]>([]);
  const [sort, setSort] = useState<'suit' | 'rank'>('suit');
  /** The player's own order of the hand, once they move a card. */
  const [order, setOrder] = useState<number[] | null>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const [details, setDetails] = useState(false);
  const left = useCountdown(v.timeLeft, tick);
  const nextIn = useCountdown(v.summaryLeft, tick);
  const teams = burracoTeams(v);
  const me = v.me;
  const myTeam = me >= 0 ? burracoTeamOf(v, me) : 0;
  const mine = canAct && me >= 0;
  const playing = v.phase === 'draw' || v.phase === 'play';
  const docked = useDocked();
  const myTurn = mine && playing && v.turn === me;
  const current = playing ? v.seats[v.turn] : null;
  const over = v.phase === 'over';
  useEffect(() => {
    if (!over) setDetails(false);
  }, [over]);
  useEndDetails(over && v.lastHand ? () => setDetails(true) : null);

  // Every hand is dealt sorted: card ids repeat from hand to hand.
  useEffect(() => setOrder(null), [v.round]);

  // Cards no longer in hand can't stay selected.
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => v.hand.some((c) => c.id === id)));
  }, [v.seq, v.round]);

  // The card drawn from the deck is shown big in the middle for a moment, then it flies into the hand.
  const [reveal, setReveal] = useState<{ card: BurracoCard; seq: number } | null>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  // Keep this effect above the `fresh` one: it reads handBefore before that effect updates it.
  // A layout effect: the drawn card must not show in the hand for a frame before the reveal.
  useLayoutEffect(() => {
    const l = v.last;
    const card =
      l && l.kind === 'draw' && l.seat === me ? v.hand.find((c) => !handBefore.current.includes(c.id)) : undefined;
    // Any other move ends the reveal at once, so the drawn card is never held back.
    setReveal(card ? { card, seq: v.seq } : null);
  }, [v.seq]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!reveal) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const from = revealRef.current?.querySelector('.kb-card')?.getBoundingClientRect();
      const to = handRef.current?.querySelector<HTMLElement>(`[data-card="${reveal.card.id}"]`);
      setReveal(null);
      if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const r = to.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (r.left + r.width / 2);
      const dy = from.top + from.height / 2 - (r.top + r.height / 2);
      to.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / r.width})` }, { transform: 'none' }], {
        duration: 450,
        easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
      });
    };
    const timer = setTimeout(finish, BURRACO.drawnCardRevealMs);
    // The first touch anywhere sends the card to the hand, so the turn timer is never wasted.
    addEventListener('pointerdown', finish, { capture: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('pointerdown', finish, { capture: true });
    };
  }, [reveal]);

  // Cards just drawn or taken from the discards stand out until the turn ends.
  const [fresh, setFresh] = useState<number[]>([]);
  const handBefore = useRef<number[]>(v.hand.map((c) => c.id));
  useEffect(() => {
    const before = handBefore.current;
    handBefore.current = v.hand.map((c) => c.id);
    const l = v.last;
    if (l && (l.kind === 'draw' || l.kind === 'pickup') && l.seat === me) {
      setFresh(v.hand.filter((c) => !before.includes(c.id)).map((c) => c.id));
    } else if (!(v.turn === me && v.phase === 'play')) setFresh([]);
  }, [v.seq, v.round]); // eslint-disable-line react-hooks/exhaustive-deps

  const hand = useMemo(() => arrangeHand(v.hand, order, sort === 'suit' ? bySuit : byRank), [v.hand, order, sort]);
  const chosen = hand.filter((c) => selected.includes(c.id));
  const canMeld = myTurn && v.phase === 'play' && chosen.length >= 3 && burracoArrange(chosen) !== null;
  const canDiscard = myTurn && v.phase === 'play' && chosen.length === 1;
  const fits = (m: BurracoMeld, cards: BurracoCard[]) =>
    myTurn &&
    v.phase === 'play' &&
    cards.length > 0 &&
    m.team === myTeam &&
    burracoArrange([...m.cards, ...cards], m.kind) !== null;
  const attachable = (m: BurracoMeld) => fits(m, chosen);
  const cardsOf = (ids: number[]) => hand.filter((c) => ids.includes(c.id));

  // Dragging cards: to reorder the hand, meld, attach or discard.
  const { drag, start, justDragged } = usePointerDrag<number, number[], DropTarget>({
    // A selected card brings the other selected ones along.
    pick: (id) => (selected.includes(id) ? hand.filter((c) => selected.includes(c.id)).map((c) => c.id) : [id]),
    resolve(x, y, ids) {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
      const cards = cardsOf(ids);
      const act = myTurn && v.phase === 'play';
      switch (el?.dataset.drop) {
        case 'hand':
          return { kind: 'hand', before: handSlot(handRef.current!, x, y, ids) };
        case 'discard':
          return act && ids.length === 1 ? { kind: 'discard' } : null;
        // biome-ignore lint/suspicious/noFallthroughSwitchClause: a card not fitting the meld may start a new one
        case 'meld': {
          const meld = v.melds.find((m) => m.id === Number(el.dataset.meld));
          if (meld && fits(meld, cards)) return { kind: 'meld', meld: meld.id };
        }
        // Not onto that meld: maybe a new one, on the team's area.
        // falls through
        case 'table':
          return act && cards.length >= 3 && burracoArrange(cards) !== null ? { kind: 'table' } : null;
        default:
          return null;
      }
    },
    drop(target, ids) {
      if (!ids.every((id) => v.hand.some((c) => c.id === id))) return;
      if (target.kind === 'hand')
        setOrder(
          moveCards(
            hand.map((c) => c.id),
            ids,
            target.before,
          ),
        );
      else if (target.kind === 'discard') send({ type: 'discard', card: ids[0] });
      else if (target.kind === 'meld') send({ type: 'attach', meld: target.meld, cards: ids });
      else send({ type: 'meld', cards: ids });
    },
  });
  const dropOn = (t: DropTarget['kind'], meld?: number) =>
    drag?.target?.kind === t && (t !== 'meld' || (drag.target.kind === 'meld' && drag.target.meld === meld))
      ? 'bu-drop'
      : '';

  const isYou = (seat: number) => you != null && v.seats[seat] === you;
  const who = (seat: number) => (isYou(seat) ? t`Tu` : name(v.seats[seat]));
  const say = (
    seat: number,
    yours: MessageDescriptor,
    theirs: MessageDescriptor,
    params: Record<string, string | number> = {},
  ) => (isYou(seat) ? tr(yours, params) : tr(theirs, { name: name(v.seats[seat]), ...params }));
  const three = v.seats.length === 3;
  const teamSeats = (team: number) => v.seats.flatMap((_, i) => (burracoTeamOf(v, i) === team ? [i] : []));
  const seatsName = (seats: number[]) => {
    if (v.seats.length === 4 && me >= 0) return seats.includes(me) ? t`Noi` : t`Loro`;
    return listNames(seats.map(who));
  };
  const teamName = (team: number) => seatsName(teamSeats(team));
  /** Total points of a team's players: in 3 the two of a pair have their own. */
  const pointsOf = (seats: number[]) => {
    const keys = [...new Set(seats.map((seat) => seat % teams))];
    if (keys.length === 1) return plural(v.scores[keys[0]], { one: '# punto', other: '# punti' });
    return seats.map((seat) => `${who(seat)} ${v.scores[seat % teams]}`).join(' · ');
  };

  function toggle(id: number) {
    if (justDragged() || !myTurn || v.phase !== 'play') return;
    setSelected((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]));
  }

  function send(move: BurracoMove) {
    onMove(move);
    setSelected([]);
  }

  // Message about the last move.
  const l = v.last;
  let note: ReactNode = '';
  if (l) {
    switch (l.kind) {
      case 'deal':
        note = !three
          ? t`Smazzata ${ph({ n: v.round })}: carte distribuite`
          : v.allAlone
            ? t`Smazzata ${ph({ n: v.round })}: tre pozzetti da 11, tutti contro tutti`
            : t`Smazzata ${ph({ n: v.round })}: pozzetti da 18 e 11 carte`;
        break;
      case 'draw':
        note = say(l.seat, msg`Tu peschi dal mazzo`, msg({ message: '{name} pesca dal mazzo' }));
        break;
      case 'pickup':
        note = say(
          l.seat,
          msg({ message: 'Tu prendi gli scarti ({count})' }),
          msg({ message: '{name} prende gli scarti ({count})' }),
          { count: l.count },
        );
        break;
      case 'meld':
        note = say(l.seat, msg`Tu cali una combinazione`, msg({ message: '{name} cala una combinazione' }));
        break;
      case 'attach':
        note = say(l.seat, msg`Tu attacchi a una combinazione`, msg({ message: '{name} attacca a una combinazione' }));
        break;
      case 'discard':
        note =
          l.pozzetto && l.alone ? (
            <>
              <PackageOpen size={16} />{' '}
              {say(
                l.seat,
                msg({ message: 'Tu scarti {card} e prendi il pozzetto da 18: giochi da solo!' }),
                msg({ message: '{name} scarta {card} e prende il pozzetto da 18: gioca da solo!' }),
                { card: cardName(l.card) },
              )}
            </>
          ) : l.pozzetto ? (
            <>
              <PackageOpen size={16} />{' '}
              {say(
                l.seat,
                msg({ message: 'Tu scarti {card} e prendi il pozzetto' }),
                msg({ message: '{name} scarta {card} e prende il pozzetto' }),
                { card: cardName(l.card) },
              )}
            </>
          ) : (
            say(l.seat, msg({ message: 'Tu scarti {card}' }), msg({ message: '{name} scarta {card}' }), {
              card: cardName(l.card),
            })
          );
        break;
      case 'pozzetto':
        note = l.alone ? (
          <>
            <PackageOpen size={16} />{' '}
            {say(
              l.seat,
              msg`Tu prendi al volo il pozzetto da 18: giochi da solo!`,
              msg({ message: '{name} prende al volo il pozzetto da 18: gioca da solo!' }),
            )}
          </>
        ) : (
          <>
            <PackageOpen size={16} />{' '}
            {say(l.seat, msg`Tu prendi il pozzetto al volo!`, msg({ message: '{name} prende il pozzetto al volo!' }))}
          </>
        );
        break;
      case 'close':
        note = (
          <>
            <Sparkles size={16} />{' '}
            {say(l.seat, msg`Tu chiudi la smazzata!`, msg({ message: '{name} chiude la smazzata!' }))}
          </>
        );
        break;
      case 'deckEnd':
        note = t`Il mazzo è finito: smazzata chiusa senza bonus`;
        break;
    }
  }

  let status: ReactNode;
  if (v.phase === 'over') status = t`Partita finita`;
  else if (v.phase === 'summary') status = t`Smazzata finita: ecco i punti`;
  else if (myTurn && v.phase === 'draw') status = t`Pesca dal mazzo o prendi tutti gli scarti`;
  else if (myTurn) status = t`Cala, attacca o scarta una carta per finire il turno`;
  else status = t`Tocca a ${ph({ name: who(v.turn) })}…`;

  function meldView(m: BurracoMeld) {
    const can = attachable(m);
    const badge = burracoIsBurraco(m) ? (burracoIsClean(m) ? t`Burraco pulito` : t`Burraco sporco`) : null;
    const touched = l && (l.kind === 'meld' || l.kind === 'attach') && l.meld === m.id;
    const label = `${m.cards.map(cardName).join(', ')}${badge ? ` · ${badge}` : ''}`;
    const body = (
      <>
        <span className="bu-fan" data-zone={`meld-${m.id}`}>
          {m.cards.map((c) => (
            <CardFace key={c.id} card={c} className={c.id === m.wild ? 'bu-wild' : ''} motion />
          ))}
        </span>
        {badge && <em className={`bu-badge ${burracoIsClean(m) ? 'clean' : 'dirty'}`}>{badge}</em>}
      </>
    );
    return can ? (
      <button
        key={m.id}
        type="button"
        className={`bu-meld can ${touched ? 'touched' : ''} ${dropOn('meld', m.id)}`}
        data-drop="meld"
        data-meld={m.id}
        onClick={() => send({ type: 'attach', meld: m.id, cards: selected })}
        aria-label={t`Attacca a: ${ph({ label })}`}
      >
        {body}
      </button>
    ) : (
      <span
        key={m.id}
        className={`bu-meld ${touched ? 'touched' : ''} ${dropOn('meld', m.id)}`}
        data-drop={m.team === myTeam ? 'meld' : undefined}
        data-meld={m.id}
        aria-label={label}
        role="img"
      >
        {body}
      </span>
    );
  }

  function teamArea(team: number) {
    const melds = v.melds.filter((m) => m.team === team);
    // The board of whoever is playing lights up in their color.
    const inTurn = playing && burracoTeamOf(v, v.turn) === team;
    const meldHere = canMeld && team === myTeam;
    return (
      <section
        key={team}
        className={`bu-team ${team === myTeam && me >= 0 ? 'mine' : ''} ${inTurn ? 'turn' : ''} ${meldHere ? 'can-meld' : ''} ${team === myTeam ? dropOn('table') : ''}`}
        aria-current={inTurn ? 'true' : undefined}
        // With cards chosen for a new meld, a tap on the own board lays them down (like the "Cala" button).
        onClick={
          meldHere
            ? (e) => !(e.target as HTMLElement).closest('button') && send({ type: 'meld', cards: selected })
            : undefined
        }
        data-drop={team === myTeam && me >= 0 ? 'table' : undefined}
        style={{ ['--team' as string]: teamColor(team) }}
      >
        <header className="bu-team-head">
          <b>{teamName(team)}</b>
          <span>{pointsOf(teamSeats(team))}</span>
          {teamSeats(team).map((seat, _, all) => (
            <span key={seat} className="bu-count" title={t`Carte in mano di ${ph({ name: who(seat) })}`}>
              {all.length > 1
                ? t`${ph({ name: who(seat) })}: ${ph({ n: v.handCounts[seat] })}`
                : plural(v.handCounts[seat], { one: '# carta', other: '# carte' })}
            </span>
          ))}
          {/* Always there (hidden off turn), so the header doesn't wrap and unwrap. */}
          <span className={`bu-turn-pill ${inTurn ? '' : 'off'}`} aria-hidden={!inTurn}>
            <Hourglass size={13} />{' '}
            {isYou(v.turn)
              ? t`Tocca a te`
              : teamSeats(team).length > 1
                ? t`Tocca a ${ph({ name: who(v.turn) })}`
                : t`Di turno`}
          </span>
          {v.took[team] && (
            <span className="bu-took" title={t`Ha preso il pozzetto`}>
              <PackageOpen size={14} /> {t`Pozzetto`}
            </span>
          )}
        </header>
        <div className="bu-melds">
          {melds.length ? melds.map(meldView) : <span className="hint">{t`Nessuna combinazione`}</span>}
        </div>
      </section>
    );
  }

  // Points of the last hand: between hands on the table, at the end behind the result's "Dettagli".
  const summary = v.lastHand && (
    <>
      <table className="kb-scores">
        <thead>
          <tr>
            <th />
            {v.lastHand.map((h) => (
              <th key={h.seats[0]} style={{ color: teamColor(burracoTeamOf(v, h.seats[0])) }}>
                {seatsName(h.seats)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Row label={t`Carte calate`} values={v.lastHand.map((h) => h.table)} />
          <Row
            label={t`Burraco`}
            values={v.lastHand.map((h) => h.burracos)}
            hint={v.lastHand.map((h) => t`${ph({ clean: h.clean })} puliti, ${ph({ dirty: h.dirty })} sporchi`)}
          />
          <Row label={t`Chiusura`} values={v.lastHand.map((h) => h.close)} />
          <Row label={t`Carte in mano`} values={v.lastHand.map((h) => h.hand)} />
          <Row label={t`Pozzetto non preso`} values={v.lastHand.map((h) => h.pozzetto)} />
          <Row label={t`Smazzata`} values={v.lastHand.map((h) => h.total)} strong />
          {v.lastHand.some((h) => h.each !== h.total) && (
            <Row
              label={t`A testa`}
              values={v.lastHand.map((h) => h.each)}
              hint={v.lastHand.map(() => t`La coppia divide i punti a metà, arrotondati per eccesso alla decina`)}
            />
          )}
          <Row label={t`Totale`} values={v.lastHand.map((h) => pointsOf(h.seats))} strong />
        </tbody>
      </table>
      {v.phase === 'summary' && (
        <div className="kb-actions">
          {mine && (
            <button type="button" className="btn primary" onClick={() => send({ type: 'next' })}>
              {t`Prossima smazzata`}
            </button>
          )}
          {nextIn !== null && <span className="hint">{t`Si riparte da sola tra ${ph({ n: nextIn })}s`}</span>}
        </div>
      )}
    </>
  );

  // Card flights: new cards come from where they were taken, those of the others go to their seat.
  const inHand = (key: string) => v.hand.some((c) => String(c.id) === key);
  const seatSpot = (seat: number) => `seat-${seat}`;
  const flyFrom = (key: string) => {
    if (!l || !('seat' in l)) return null;
    if (!inHand(key)) return seatSpot(l.seat);
    // The card drawn by the player is shown in the middle first (reveal), then flies in by itself.
    if (l.kind === 'draw') return null;
    if (l.kind === 'pozzetto' || (l.kind === 'discard' && l.pozzetto)) return 'pozzetti';
    return null;
  };
  const flyTo = () => (l && 'seat' in l && l.seat !== me ? seatSpot(l.seat) : null);
  const flights = (): ExtraFlight[] => {
    if (!l || !('seat' in l) || l.seat === me) return [];
    if (l.kind === 'draw') return [{ like: '[data-spot="deck"] .kb-card', from: 'deck', to: seatSpot(l.seat) }];
    if (l.kind === 'pozzetto' || (l.kind === 'discard' && l.pozzetto)) {
      return [
        {
          like: '[data-spot="deck"] .kb-card',
          from: 'pozzetti',
          to: seatSpot(l.seat),
          delay: BURRACO.pozzettoFlightDelayMs,
        },
      ];
    }
    return [];
  };

  const others = burracoSides(v).filter((team) => me < 0 || team !== myTeam);
  const alone =
    three && !v.allAlone && v.took.some(Boolean)
      ? v.seats.findIndex((_, i) => !v.sides.some((x, j) => j !== i && x === v.sides[i]))
      : -1;
  let threeNote = '';
  if (three && v.allAlone) threeNote = t`da ${ph({ n: BURRACO_ALL_ALONE })} punti tutti contro tutti`;
  else if (three && alone >= 0) threeNote = t`${ph({ name: who(alone) })} da solo contro la coppia`;
  else if (three) threeNote = t`chi prende per primo il pozzetto da 18 gioca da solo`;
  const timerLabel = t`Tempo per il turno`;

  const picking = myTurn && v.phase === 'play';
  const howTo = picking && chosen.length === 0 && (
    <p className="hint">
      {t`Tocca le carte per sceglierle: 3 o più per calare, una per scartare (anche toccando gli scarti), o tocca una tua combinazione per attaccarle. Puoi anche trascinarle.`}
    </p>
  );
  const chosenText = `${plural(chosen.length, { one: '# carta scelta', other: '# carte scelte' })} · ${chosen.reduce((a, c) => a + burracoValue(c), 0)} ${t`punti`}`;

  return (
    <CardMotion
      className="bu-root"
      trigger={v.seq}
      reset={`${me}-${v.round}`}
      from={flyFrom}
      to={flyTo}
      extra={flights}
    >
      <Seats
        seats={v.seats.map((id, i) => ({
          id,
          color: teamColor(burracoTeamOf(v, i)),
          active: i === v.turn && playing,
          won: v.winners?.includes(id),
          value: (
            <>
              <Layers size={13} /> {v.handCounts[i]}
            </>
          ),
          valueLabel: t`Carte in mano`,
          icon: v.cpu[i] ? <Bot size={16} aria-label={t`Computer`} /> : undefined,
          alert: v.handCounts[i] === 1 && playing,
          spot: seatSpot(i),
        }))}
        name={name}
        you={you}
      />
      <p className="kb-rules">
        {t`Traguardo ${ph({ target: v.target })} punti · smazzata ${ph({ n: v.round })}`}
        {threeNote && <> · {threeNote}</>}
        {v.cpu.some(Boolean) && <> · {t`con il computer: nessun punto in classifica`}</>}
      </p>

      <p className={`status with-icon steady ${v.phase === 'over' ? 'done' : ''}`}>
        {status}
        {left !== null && playing && (
          <span
            className={`kb-timer ${left <= 5 ? 'urgent' : ''}`}
            title={timerLabel}
            aria-label={`${timerLabel}: ${left}s`}
          >
            <Timer size={15} /> {left}s
          </span>
        )}
      </p>

      {v.lastHand && v.phase === 'summary' && <div className="bu-summary card">{summary}</div>}
      {v.lastHand && v.phase === 'over' && details && (
        <div className="bu-overlay" role="dialog" aria-modal aria-label={t`Fine partita`}>
          <div className="bu-summary card">
            <h2>{t`Fine partita`}</h2>
            {summary}
            <button type="button" className="btn primary" onClick={() => setDetails(false)} autoFocus>
              {t`Chiudi`}
            </button>
          </div>
        </div>
      )}

      <div className="bu-table">
        {others.map(teamArea)}

        <div className="bu-center">
          <button
            type="button"
            className="kb-pile"
            data-spot="deck"
            disabled={!(myTurn && v.phase === 'draw')}
            onClick={() => send({ type: 'draw' })}
            aria-label={t`Pesca dal mazzo`}
          >
            <CardBack />
            <span className="kb-label">
              {t`Mazzo`} · {v.deckCount}
            </span>
          </button>
          <button
            type="button"
            className={`bu-discards ${dropOn('discard')}`}
            data-drop="discard"
            data-spot="discard"
            disabled={!(myTurn && v.phase === 'draw' && v.discard.length > 0) && !canDiscard}
            // Taking the pile when drawing, discarding the chosen card afterwards.
            onClick={() => send(v.phase === 'draw' ? { type: 'pickup' } : { type: 'discard', card: selected[0] })}
            aria-label={
              v.phase === 'play' && canDiscard
                ? t`Scarta ${ph({ card: cardName(chosen[0]) })}`
                : plural(v.discard.length, { one: 'Prendi gli scarti (# carta)', other: 'Prendi gli scarti (# carte)' })
            }
          >
            <span className="bu-fan" data-zone="discard">
              {v.discard.length ? (
                v.discard.map((c) => <CardFace key={c.id} card={c} motion />)
              ) : (
                <span className="kb-card kb-empty" />
              )}
            </span>
            <span className="kb-label">
              {t`Scarti`} · {v.discard.length}
            </span>
          </button>
          <span className="bu-pozzetti" data-spot="pozzetti" title={t`Pozzetti ancora da prendere`}>
            <span className="bu-stack">
              {Array.from({ length: Math.max(v.pozzetti, 1) }, (_, i) =>
                v.pozzetti ? <CardBack key={i} /> : <span key={i} className="kb-card kb-empty" />,
              )}
            </span>
            <span className="kb-label">
              {three && v.pozzetti ? (
                t`Pozzetti · ${ph({ sizes: v.pozzettoSizes.join(' + ') })} carte`
              ) : (
                <>
                  {t`Pozzetti`} · {v.pozzetti}
                </>
              )}
            </span>
          </span>
        </div>

        {me >= 0 ? teamArea(myTeam) : null}
      </div>

      <p className="kb-note with-icon">{note}</p>

      {docked && howTo}

      {me >= 0 && (
        <Dock
          name={t`Le tue carte`}
          label={
            <>
              {t`Le tue carte`} · {hand.length}
            </>
          }
          info={picking && chosen.length > 0 && chosenText}
          target=".bu-center"
          need={myTurn ? v.phase : null}
        >
          <div className="bu-hand-area">
            <div
              ref={handRef}
              className={`bu-hand ${drag ? 'dragging' : ''}`}
              data-drop="hand"
              data-zone="hand"
              role="group"
              aria-label={t`Le tue carte`}
            >
              {hand.map((c) => {
                const on = selected.includes(c.id);
                const slot = drag?.target?.kind === 'hand' && drag.target.before === c.id && !drag.item.includes(c.id);
                const slotAfter =
                  drag?.target?.kind === 'hand' &&
                  drag.target.before === null &&
                  c.id === hand.filter((h) => !drag.item.includes(h.id)).at(-1)?.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`bu-card ${on ? 'on' : ''} ${myTurn && v.phase === 'play' ? 'can' : ''} ${c.id === v.pickedSingle ? 'picked' : ''} ${fresh.includes(c.id) ? 'fresh' : ''} ${reveal?.card.id === c.id ? 'arriving' : ''} ${drag?.item.includes(c.id) ? 'lifted' : ''} ${slot ? 'slot' : ''} ${slotAfter ? 'slot-after' : ''}`}
                    data-card={c.id}
                    aria-disabled={!myTurn || v.phase !== 'play'}
                    onPointerDown={(e) => start(e, c.id)}
                    onClick={() => toggle(c.id)}
                    aria-pressed={on}
                    aria-label={cardName(c)}
                  >
                    <CardFace card={c} />
                  </button>
                );
              })}
            </div>
            <div className="kb-actions">
              <button
                type="button"
                className="btn primary"
                disabled={!canMeld}
                onClick={() => send({ type: 'meld', cards: selected })}
              >
                <Layers size={18} /> {t`Cala`}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!canDiscard}
                onClick={() => send({ type: 'discard', card: selected[0] })}
              >
                <Trash2 size={18} /> {t`Scarta`}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setOrder(null);
                  setSort(sort === 'suit' ? 'rank' : 'suit');
                }}
                title={t`Ordina le carte`}
              >
                <ArrowDownUp size={18} /> {sort === 'suit' ? t`Per valore` : t`Per seme`}
              </button>
            </div>
            {!docked && (howTo || (picking && <p className="hint">{chosenText}</p>))}
            {error && <p className="error">{error}</p>}
          </div>
        </Dock>
      )}

      {reveal && (
        <div ref={revealRef} key={reveal.seq} className="bu-reveal" role="status">
          <span className="bu-reveal-label">{t`Hai pescato`}</span>
          <CardFace card={reveal.card} />
          <span className="bu-reveal-name">{cardName(reveal.card)}</span>
        </div>
      )}

      {drag && (
        <div className="bu-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden>
          <span className="bu-fan">
            {cardsOf(drag.item).map((c) => (
              <CardFace key={c.id} card={c} />
            ))}
          </span>
        </div>
      )}

      <TurnBanner
        current={current}
        you={you}
        idle={SLOW_IDLE}
        name={(id) => name(id)}
        color={(id) => teamColor(burracoTeamOf(v, v.seats.indexOf(id)))}
        icon={() => <Layers size={44} />}
      />
    </CardMotion>
  );
}

function Row({
  label,
  values,
  hint,
  strong,
}: {
  label: string;
  values: (number | string)[];
  hint?: string[];
  strong?: boolean;
}) {
  return (
    <tr className={strong ? 'bu-strong' : ''}>
      <th scope="row">{label}</th>
      {values.map((value, i) => (
        <td key={i} title={hint?.[i]}>
          {typeof value === 'number' && value > 0 && !strong ? `+${value}` : value}
        </td>
      ))}
    </tr>
  );
}
