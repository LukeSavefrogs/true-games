import {
  joinNames,
  rubamazzoOptions,
  rubamazzoViewBoard,
  rubamazzoViewWinners,
  type Card,
  type PlayerId,
  type RubamazzoMove,
  type RubamazzoView,
} from '@veroplay/shared';
import { HandGrab, PartyPopper } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { TurnBanner } from '../../components/TurnBanner';
import { cardName, PlayingCard } from './RubamazzoCard';
import './rubamazzo.css';

interface Props {
  view: RubamazzoView;
  name: (id: PlayerId) => string;
  /** Il giocatore "tu", per i messaggi in seconda persona e il "Tocca a te". */
  you?: PlayerId | null;
  /** Di chi è la mano mostrata (predefinito: `you`). */
  viewer?: PlayerId | null;
  /** Se la mano mostrata può giocare adesso. */
  canPlay: boolean;
  onMove: (move: RubamazzoMove) => void;
  /** Al posto della mano (es. "Passa il dispositivo"). */
  handCover?: ReactNode;
}

export const seatColor = (i: number) => `var(--rm-${i % 4})`;

interface Flight {
  key: number;
  from: DOMRect;
  to: DOMRect;
  count: number;
}

/** Tavolo, mazzetti e mano: comune a partite locali e online. */
export function RubamazzoTable({ view, name, you, viewer: viewerId = you, canPlay, onMove, handCover }: Props) {
  const [selected, setSelected] = useState<Card | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const pileRefs = useRef<(HTMLElement | null)[]>([]);
  const seenMoves = useRef(view.moves);

  const viewer = viewerId ? view.players.indexOf(viewerId) : -1;
  const hand = view.hand;
  const current = view.finished ? null : view.players[view.turn];
  const isYou = (i: number) => view.players[i] === you;
  const who = (i: number) => (isYou(i) ? 'Tu' : name(view.players[i]));
  const colorOf = (id: PlayerId) => seatColor(view.players.indexOf(id));

  // La selezione vale solo per la giocata in corso.
  useEffect(() => setSelected(null), [view.moves, canPlay]);

  // Furto: un mazzetto vola da chi è stato derubato a chi ha rubato.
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

  // Messaggi
  const last = view.last;
  let note: ReactNode = '';
  if (last) {
    // "Rubi …" per chi guarda, "Anna ruba …" per gli altri.
    const you2 = isYou(last.player);
    const verb = (yours: string, theirs: string) => (you2 ? yours : `${name(view.players[last.player])} ${theirs.toLowerCase()}`);
    if (last.action === 'steal' && last.from !== undefined) {
      const text = isYou(last.from)
        ? `${name(view.players[last.player])} ti ruba il mazzetto`
        : `${verb('Rubi', 'ruba')} il mazzetto di ${name(view.players[last.from])}`;
      note = (
        <>
          <HandGrab size={18} /> {text}: +{last.count} carte!
        </>
      );
    } else if (last.action === 'take' && last.target !== undefined) {
      note = `${verb('Prendi', 'prende')} ${cardName(last.target)} con ${cardName(last.card)}`;
    } else if (last.action === 'own') {
      note = `${verb('Metti', 'mette')} ${cardName(last.card)} sul ${you2 ? 'tuo' : 'suo'} mazzetto`;
    } else {
      note = `${verb('Lasci', 'lascia')} ${cardName(last.card)} in tavola`;
    }
  }

  let status: ReactNode;
  const winners = rubamazzoViewWinners(view);
  if (winners) {
    const best = Math.max(...view.piles.map((p) => p.count));
    status =
      winners.length === 0 ? 'Pareggio!' :
      winners.length === 1 ? (
        <>{winners[0] === you ? 'Hai vinto' : `Vince ${name(winners[0])}`} con {best} carte! <PartyPopper size={20} /></>
      ) : (
        `Pari merito con ${best} carte: ${joinNames(winners.map((w) => (w === you ? 'tu' : name(w))))}`
      );
  } else if (canPlay) {
    status = selected === null ? (isYou(view.turn) ? 'Tocca a te: scegli una carta' : `${who(view.turn)}: scegli una carta`) : 'Dove la giochi?';
  } else {
    status = isYou(view.turn) ? 'Tocca a te' : `Tocca a ${name(view.players[view.turn])}…`;
  }

  const optionLabel = (o: RubamazzoMove) =>
    o.action === 'steal'
      ? `Ruba il mazzetto di ${who(o.from)} (${view.piles[o.from].count})`
      : o.action === 'take'
        ? `Prendi ${cardName(o.target)}`
        : o.action === 'own'
          ? 'Mettila sul tuo mazzetto'
          : 'Lascia in tavola';

  // Gli altri sopra, in ordine di turno a partire da chi guarda; chi guarda sotto.
  const n = view.players.length;
  const others = viewer >= 0 ? Array.from({ length: n - 1 }, (_, k) => (viewer + 1 + k) % n) : view.players.map((_, i) => i);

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
        <div className="rm-seat-name">
          {who(i)}
          {!mine && <span className="rm-hand-count" title="Carte in mano">{Array.from({ length: view.handCounts[i] }, (_, k) => <i key={k} />)}</span>}
        </div>
        <button
          type="button"
          ref={(el) => {
            pileRefs.current[i] = el;
          }}
          className={`rm-pile ${target ? 'target' : ''}`}
          disabled={!target}
          onClick={() => {
            if (!target || selected === null) return;
            play(ownTarget ? { card: selected, action: 'own' } : { card: selected, action: 'steal', from: i });
          }}
          title={ownTarget ? 'Mettila sul tuo mazzetto' : target ? 'Ruba questo mazzetto' : `Mazzetto: ${pile.count} carte`}
        >
          {pile.top !== null ? (
            <>
              {pile.count > 1 && <span className="rm-pile-under" />}
              <PlayingCard key={`${pile.count}-${pile.top}`} card={pile.top} className="pop" />
            </>
          ) : (
            <span key={robbed ? view.moves : 'empty'} className={`rm-slot ${robbed ? 'robbed' : ''}`} />
          )}
          <span className="rm-count">{pile.count}</span>
        </button>
      </div>
    );
  };

  return (
    <>
      <div className="rm-seats">{others.filter((i) => i !== viewer).map((i) => seat(i))}</div>
      <p className={`status with-icon ${view.finished ? 'done' : ''}`}>{status}</p>

      <div className="turn-halo rm-halo" style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}>
        <div className="rm-felt">
          <div className="rm-deck" title="Carte nel mazzo">
            {view.deckCount > 0 ? <PlayingCard card={null} /> : <span className="rm-slot" />}
            <span className="rm-count">{view.deckCount}</span>
          </div>
          <div
            className={`rm-table ${canDrop ? 'target' : ''}`}
            role={canDrop ? 'button' : undefined}
            tabIndex={canDrop ? 0 : undefined}
            onClick={() => canDrop && selected !== null && play({ card: selected, action: 'drop' })}
            title={canDrop ? 'Lascia la carta in tavola' : undefined}
          >
            {view.table.length === 0 && <span className="hint">Tavolo vuoto</span>}
            {view.table.map((c) => {
              const t = takeTargets.has(c);
              return (
                <PlayingCard
                  key={c}
                  card={c}
                  className={`pop ${t ? 'target' : ''}`}
                  onClick={
                    t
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
                <div className="rm-hand">
                  {(hand ?? []).map((c) => (
                    <PlayingCard
                      key={c}
                      card={c}
                      className={`${selected === c ? 'selected' : ''} ${canPlay ? 'playable' : ''}`}
                      onClick={canPlay ? () => setSelected(selected === c ? null : c) : undefined}
                      title={cardName(c)}
                    />
                  ))}
                  {hand?.length === 0 && <span className="hint">{view.finished ? 'Partita finita' : 'Nessuna carta'}</span>}
                </div>
                {options.length > 0 && (
                  <div className="rm-options">
                    {options.map((o) => (
                      <button key={`${o.action}-${'from' in o ? o.from : ''}-${'target' in o ? o.target : ''}`} className="btn primary" onClick={() => play(o)}>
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

      <TurnBanner current={current} you={you ?? undefined} name={name} color={colorOf} icon={() => <HandGrab size={44} />} />
    </>
  );
}

/** Pila di carte che vola dal mazzetto derubato a quello di chi ha rubato. */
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
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.25) rotate(-8deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(1) rotate(0)`, opacity: 0.9 },
      ],
      { duration: reduce ? 1 : 900, easing: 'cubic-bezier(.45,.05,.35,1)' },
    );
    anim.onfinish = onDone;
    return () => anim.cancel();
  }, []);

  const layers = Math.min(flight.count - 1, 4);
  return (
    <div ref={ref} className="rm-flight" style={{ left: flight.from.left, top: flight.from.top, width: flight.from.width }}>
      {Array.from({ length: layers }, (_, k) => (
        <PlayingCard key={k} card={null} style={{ transform: `translate(${(layers - k) * 2}px, ${(layers - k) * 2}px)` }} />
      ))}
      <PlayingCard card={null} />
      <span className="rm-flight-badge">+{flight.count}</span>
    </div>
  );
}
