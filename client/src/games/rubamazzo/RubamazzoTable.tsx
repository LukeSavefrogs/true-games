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
import { CardMotion } from '../../components/cards/CardMotion';
import { TurnBanner } from '../../components/TurnBanner';
import { MatchBar, MatchDialog, type MatchSide } from '../../components/cards/match';
import { cardName, PlayingCard } from './RubamazzoCard';
import { listNames } from '../../i18n';
import './rubamazzo.css';

interface Props {
  view: RubamazzoView;
  name: (id: PlayerId) => string;
  /** The "you" player, for second-person messages and the "Tocca a te". */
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
  return view.players.map((id, i) => ({ name: id === you ? t`Tu` : name(id), color: seatColor(i) }));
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
      hint={t`Carte nel mazzetto a fine mano: vince la mano chi ne ha di più.`}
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
  const [selected, setSelected] = useState<Card | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const pileRefs = useRef<(HTMLElement | null)[]>([]);
  const seenMoves = useRef(view.moves);

  const viewer = viewerId ? view.players.indexOf(viewerId) : -1;
  const hand = view.hand;
  const current = view.finished ? null : view.players[view.turn];
  const isYou = (i: number) => view.players[i] === you;
  const who = (i: number) => (isYou(i) ? t`Tu` : name(view.players[i]));
  const colorOf = (id: PlayerId) => seatColor(view.players.indexOf(id));

  // The selection only applies to the current play.
  useEffect(() => setSelected(null), [view.moves, canPlay]);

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
  const options = canPlay && selected !== null && hand?.includes(selected) ? rubamazzoOptions(board, selected) : [];
  const stealFrom = new Set(options.flatMap((o) => (o.action === 'steal' ? [o.from] : [])));
  const takeTargets = new Set(options.flatMap((o) => (o.action === 'take' ? [o.target] : [])));
  const canDrop = options.some((o) => o.action === 'drop');
  const canOwn = options.some((o) => o.action === 'own');

  const play = (m: RubamazzoMove) => {
    setSelected(null);
    onMove(m);
  };

  // Messages
  const last = view.last;
  let note: ReactNode = '';
  if (last) {
    // "Rubi …" for the viewer, "Anna ruba …" for the others.
    const you2 = isYou(last.player);
    const player = name(view.players[last.player]);
    if (last.action === 'steal' && last.from !== undefined) {
      const victim = name(view.players[last.from]);
      const text = isYou(last.from)
        ? t`${ph({ name: player })} ti ruba il mazzetto`
        : you2
          ? t`Rubi il mazzetto di ${victim}`
          : t`${ph({ name: player })} ruba il mazzetto di ${victim}`;
      note = (
        <>
          <HandGrab size={18} /> {text}: {plural(last.count, { one: `+# carta!`, other: `+# carte!` })}
        </>
      );
    } else if (last.action === 'take' && last.target !== undefined) {
      const params = { name: player, target: cardName(last.target), card: cardName(last.card) };
      note = you2
        ? t`Prendi ${ph({ target: params.target })} con ${ph({ card: params.card })}`
        : t`${ph({ name: params.name })} prende ${ph({ target: params.target })} con ${ph({ card: params.card })}`;
    } else if (last.action === 'own') {
      const params = { name: player, card: cardName(last.card) };
      note = you2
        ? t`Metti ${ph({ card: params.card })} sul tuo mazzetto`
        : t`${ph({ name: params.name })} mette ${ph({ card: params.card })} sul suo mazzetto`;
    } else {
      const params = { name: player, card: cardName(last.card) };
      note = you2
        ? t`Lasci ${ph({ card: params.card })} in tavola`
        : t`${ph({ name: params.name })} lascia ${ph({ card: params.card })} in tavola`;
    }
  }

  let status: ReactNode;
  const winners = rubamazzoViewWinners(view);
  if (winners) {
    const best = Math.max(...view.piles.map((p) => p.count));
    status =
      winners.length === 0 ? (
        t`Pareggio!`
      ) : // A "best of 3" match is won by whoever wins its last hand.
      winners.length === 1 && view.match ? (
        <>
          {winners[0] === you
            ? t`Hai vinto la partita al meglio di 3!`
            : t`Vince ${ph({ name: name(winners[0]) })} al meglio di 3!`}{' '}
          <PartyPopper size={20} />
        </>
      ) : winners.length === 1 ? (
        <>
          {winners[0] === you
            ? t`Hai vinto con ${ph({ n: best })} carte!`
            : t`Vince ${ph({ name: name(winners[0]) })} con ${ph({ n: best })} carte!`}{' '}
          <PartyPopper size={20} />
        </>
      ) : (
        t`Pari merito con ${ph({ n: best })} carte: ${ph({ names: listNames(winners.map((w) => (w === you ? t`tu` : name(w)))) })}`
      );
  } else if (canPlay) {
    status =
      selected === null
        ? isYou(view.turn)
          ? t`Tocca a te: scegli una carta`
          : t`${ph({ name: who(view.turn) })}: scegli una carta`
        : t`Dove la giochi?`;
  } else {
    status = isYou(view.turn) ? t`Tocca a te` : t`Tocca a ${ph({ name: name(view.players[view.turn]) })}…`;
  }

  const optionLabel = (o: RubamazzoMove) =>
    o.action === 'steal'
      ? t`Ruba il mazzetto di ${ph({ name: who(o.from) })} (${ph({ n: view.piles[o.from].count })})`
      : o.action === 'take'
        ? t`Prendi ${ph({ card: cardName(o.target) })}`
        : o.action === 'own'
          ? t`Mettila sul tuo mazzetto`
          : t`Lascia in tavola`;

  // Others on top, in turn order starting from the viewer; the viewer at the bottom.
  const n = view.players.length;
  const others =
    viewer >= 0 ? Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n) : view.players.map((_, i) => i);

  const seat = (i: number, mine = false) => {
    const pile = view.piles[i];
    const ownTarget = mine && canOwn;
    const target = stealFrom.has(i) || ownTarget;
    const robbed = last?.action === 'steal' && last.from === i;
    const active = i === view.turn && !view.finished;
    return (
      <div
        key={i}
        className={`rm-seat ${mine ? 'mine' : ''} ${active ? 'active' : ''}`}
        style={{ ['--c' as string]: seatColor(i) }}
      >
        <div className="rm-seat-name" data-spot={mine ? undefined : `seat-${i}`}>
          <SeatLabel id={view.players[i]} name={who(i)} color={seatColor(i)} />
          {!mine && (
            <span className="rm-hand-count" title={t`Carte in mano`}>
              {Array.from({ length: view.handCounts[i] }, (_, k) => (
                <i key={k} />
              ))}
            </span>
          )}
        </div>
        <button
          type="button"
          ref={(el) => {
            pileRefs.current[i] = el;
          }}
          className={`rm-pile ${target ? 'target' : ''}`}
          data-spot={`pile-${i}`}
          data-zone={`pile-${i}`}
          disabled={!target}
          onClick={() => {
            if (!target || selected === null) return;
            play(ownTarget ? { card: selected, action: 'own' } : { card: selected, action: 'steal', from: i });
          }}
          title={
            ownTarget
              ? t`Mettila sul tuo mazzetto`
              : target
                ? t`Ruba questo mazzetto`
                : plural(pile.count, { one: `Mazzetto: # carta`, other: `Mazzetto: # carte` })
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
        </button>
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
          valueLabel: plural(view.piles[i].count, { one: `Mazzetto: # carta`, other: `Mazzetto: # carte` }),
        }))}
        name={name}
        you={you}
        onTable
      />
      <div className="rm-seats">{others.filter((i) => i !== viewer).map((i) => seat(i))}</div>
      {view.match && <MatchBar match={view.match} sides={rubamazzoSides(view, name, you)} />}
      <p className={`status with-icon ${view.finished ? 'done' : ''}`}>{status}</p>

      <div className="turn-halo rm-halo" style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}>
        <div className="rm-felt">
          <div className="rm-deck" title={t`Carte nel mazzo`} data-spot="deck">
            {view.deckCount > 0 ? <PlayingCard card={null} /> : <span className="rm-slot" />}
            <span className="rm-count">{view.deckCount}</span>
          </div>
          <div
            className={`rm-table ${canDrop ? 'target' : ''}`}
            data-zone="table"
            role={canDrop ? 'button' : undefined}
            tabIndex={canDrop ? 0 : undefined}
            onClick={() => canDrop && selected !== null && play({ card: selected, action: 'drop' })}
            title={canDrop ? t`Lascia la carta in tavola` : undefined}
          >
            {view.table.length === 0 && <span className="hint">{t`Tavolo vuoto`}</span>}
            {view.table.map((c) => {
              const isTarget = takeTargets.has(c);
              return (
                <PlayingCard
                  key={c}
                  card={c}
                  tracked
                  className={`pop ${isTarget ? 'target' : ''}`}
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
                      className={`${selected === c ? 'selected' : ''} ${canPlay ? 'playable' : ''}`}
                      onClick={canPlay ? () => setSelected(selected === c ? null : c) : undefined}
                      title={cardName(c)}
                    />
                  ))}
                  {hand?.length === 0 && (
                    <span className="hint">{view.finished ? t`Partita finita` : t`Nessuna carta`}</span>
                  )}
                </div>
                {options.length > 0 && (
                  <div className="rm-options">
                    {options.map((o) => (
                      <button
                        key={`${o.action}-${'from' in o ? o.from : ''}-${'target' in o ? o.target : ''}`}
                        className="btn primary"
                        onClick={() => play(o)}
                      >
                        {optionLabel(o)}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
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
