import {
  sameCard,
  SCOPA_TARGET,
  scopaCaptureOptions,
  scopaCountsAsScopa,
  scopaIsAceSweep,
  SCOPA_OPTIONS,
  scopaCurrent,
  scopaSide,
  type ScopaCard,
  type ScopaMove,
  type ScopaSummary,
  type ScopaView,
} from '@veroplay/shared';
import { Brush, Check, Layers, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CardBack, cardKey, cardName, RANK_LABEL, ScopaCardView, SuitIcon } from './ScopaCard';
import './scopa.css';

export const sideColor = (side: number) => (side === 0 ? 'var(--x)' : 'var(--o)');

interface Props {
  view: ScopaView;
  /** Name of the player sitting in seat `seat`. */
  name: (seat: number) => string;
  /** The viewer can play now. */
  canPlay: boolean;
  onMove: (move: ScopaMove) => void;
  /** Content shown instead of the hand (e.g. the "passa il dispositivo" cover). */
  handCover?: ReactNode;
}

/** Name of a team: the player, or the two teammates. */
export function sideName(view: ScopaView, name: (seat: number) => string, side: number) {
  return view.players
    .map((_, i) => i)
    .filter((i) => scopaSide(i) === side)
    .map(name)
    .join(' e ');
}

export function ScopaTable({ view, name, canPlay, onMove, handCover }: Props) {
  const [picked, setPicked] = useState<{ card: ScopaCard; option: number } | null>(null);
  const current = scopaCurrent(view);
  const turnSeat = current ? view.turn : null;

  // A new situation resets the choice.
  const situation = `${view.round}|${view.turn}|${view.table.map(cardKey).join()}|${view.hand?.map(cardKey).join()}`;
  useEffect(() => {
    setPicked(null);
  }, [situation]);

  // The confirm panel appears below the hand: scroll it into view.
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    actions.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [picked?.card]);

  const captures = picked ? scopaCaptureOptions(view.table, picked.card, view.options) : [];
  // With optional capture you can also just lay a card (empty choice).
  const options = view.options.presaFacoltativa && captures.length ? [...captures, []] : captures;
  const take = options[picked?.option ?? 0] ?? [];
  const inTake = (c: ScopaCard) => take.some((t) => sameCard(t, c));
  const lastPlay = view.deckCount === 0 && view.handCounts.reduce((a, b) => a + b, 0) === 1;
  const variants = SCOPA_OPTIONS.filter((o) => view.options[o.id]).map((o) => o.label);

  function pickHand(card: ScopaCard) {
    if (!canPlay) return;
    setPicked(picked && sameCard(picked.card, card) ? null : { card, option: 0 });
  }

  function pickTable(card: ScopaCard) {
    if (!picked || options.length < 2) return;
    // Move to the next combination containing the tapped card.
    for (let k = 1; k <= options.length; k++) {
      const i = (picked.option + k) % options.length;
      if (options[i].some((c) => sameCard(c, card))) return setPicked({ ...picked, option: i });
    }
  }

  function confirm() {
    if (!picked) return;
    onMove({ card: picked.card, take });
    setPicked(null);
  }

  const me = view.seat;
  // The other players, starting from the one who plays after me.
  const start = me ?? 0;
  const others = view.players.map((_, k) => (start + k) % view.players.length).filter((i) => i !== me);
  const teams = view.players.length === 4;

  return (
    <div className="scopa">
      <div className="sp-scores">
        {[0, 1].map((side) => (
          <div key={side} className="sp-score" style={{ ['--side' as string]: sideColor(side) }}>
            <span className="sp-score-name">{sideName(view, name, side)}</span>
            <b>{view.scores[side]}</b>
            <span className="muted">
              prese {view.captureCounts[side]} · scope {view.scope[side]}
            </span>
          </div>
        ))}
        <span className="sp-round muted">
          Smazzata {view.round} · si gioca a {SCOPA_TARGET}
          {variants.length > 0 && <> · {variants.join(', ')}</>}
        </span>
      </div>

      <div className="sp-seats">
        {others.map((seat) => (
          <Seat key={seat} view={view} seat={seat} name={name(seat)} teams={teams} active={seat === turnSeat} />
        ))}
      </div>

      <div className="sp-board turn-halo" style={{ ['--turn-color' as string]: turnSeat !== null ? sideColor(scopaSide(turnSeat)) : undefined }}>
        <div className="sp-deck" title="Carte nel mazzo">
          {view.deckCount > 0 ? <CardBack small /> : <span className="sp-card small sp-empty" />}
          <span className="with-icon muted">
            <Layers size={13} /> {view.deckCount}
          </span>
        </div>
        <div className="sp-table">
          {view.table.length === 0 && <span className="muted sp-empty-table">Tavola vuota</span>}
          {view.table.map((c) => (
            <ScopaCardView
              key={cardKey(c)}
              card={c}
              marked={inTake(c)}
              dim={!!picked && take.length > 0 && !inTake(c)}
              onClick={options.length > 1 ? () => pickTable(c) : undefined}
            />
          ))}
        </div>
      </div>

      <LastMove view={view} name={name} />

      {me !== null && (
        <div className={`sp-me ${me === turnSeat ? 'active' : ''}`} style={{ ['--side' as string]: sideColor(scopaSide(me)) }}>
          <span className="sp-seat-name">
            {name(me)} {teams && <span className="muted">· in coppia con {name((me + 2) % 4)}</span>}
          </span>
          {handCover ?? (
            <div className="sp-hand">
              {view.hand?.map((c) => (
                <ScopaCardView
                  key={cardKey(c)}
                  card={c}
                  selected={!!picked && sameCard(picked.card, c)}
                  onClick={() => pickHand(c)}
                  disabled={!canPlay}
                />
              ))}
              {view.hand?.length === 0 && <span className="muted">Nessuna carta</span>}
            </div>
          )}
          {canPlay && !picked && !handCover && <p className="hint">Tocca una carta da giocare.</p>}
        </div>
      )}
      {picked && (
        <div className="sp-actions card" ref={actions}>
          {options.length > 1 && (
            <div className="sp-options" role="radiogroup" aria-label="Scegli la presa">
              {options.map((o, i) => (
                <button
                  key={i}
                  role="radio"
                  aria-checked={i === picked.option}
                  className={`btn small ${i === picked.option ? 'primary' : ''}`}
                  onClick={() => setPicked({ ...picked, option: i })}
                >
                  {o.length === 0 && 'Cala'}
                  {o.map((c, k) => (
                    <span key={cardKey(c)} className="with-icon sp-chip-card">
                      {k > 0 && '+'} {RANK_LABEL[c.rank]}
                      <SuitIcon suit={c.suit} size={14} />
                    </span>
                  ))}
                </button>
              ))}
            </div>
          )}
          <p className="sp-action-text">
            {take.length
              ? `${options.length > 1 ? 'Scegli la presa e conferma: ' : ''}prendi ${take.map(cardName).join(', ')}${
                  scopaCountsAsScopa(view.options, picked.card, take, view.table.filter((c) => !inTake(c)), lastPlay)
                    ? ' — Scopa!'
                    : scopaIsAceSweep(view.options, picked.card, take)
                      ? ' (asso piglia tutto)'
                      : ''
                }`
              : `${captures.length ? 'Scegli di non prendere: ' : 'Nessuna presa: '}cali ${cardName(picked.card)}`}
          </p>
          <div className="row">
            <button className="btn" onClick={() => setPicked(null)}>
              <X size={16} /> Annulla
            </button>
            <button className="btn primary" onClick={confirm}>
              {take.length ? <Check size={16} /> : <Brush size={16} />} {take.length ? 'Prendi' : 'Cala'}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

function Seat({ view, seat, name, teams, active }: { view: ScopaView; seat: number; name: string; teams: boolean; active: boolean }) {
  const side = scopaSide(seat);
  const partner = teams && view.seat !== null && scopaSide(view.seat) === side;
  return (
    <div className={`sp-seat ${active ? 'active' : ''}`} style={{ ['--side' as string]: sideColor(side) }}>
      <span className="sp-seat-name">{name}</span>
      {partner && <span className="sp-partner muted">compagno</span>}
      <span className="sp-backs">
        {Array.from({ length: view.handCounts[seat] }, (_, i) => (
          <CardBack key={i} small />
        ))}
        {view.handCounts[seat] === 0 && <span className="muted">—</span>}
      </span>
    </div>
  );
}

function LastMove({ view, name }: { view: ScopaView; name: (seat: number) => string }) {
  const last = view.last;
  if (!last) return <p className="sp-last muted">Nuova smazzata: {name(view.turn)} inizia.</p>;
  return (
    <p className="sp-last" key={`${view.round}-${cardKey(last.card)}`}>
      {last.seat === view.seat ? (
        <b>{last.taken.length ? 'Hai preso' : 'Hai calato'}</b>
      ) : (
        <>
          <b>{name(last.seat)}</b> {last.taken.length ? 'prende' : 'cala'}
        </>
      )}
      {last.taken.length > 0 && (
        <span className="sp-mini">
          {last.taken.map((c) => (
            <ScopaCardView key={cardKey(c)} card={c} small />
          ))}
        </span>
      )}
      {last.taken.length ? 'con' : ''}
      <span className="sp-mini">
        <ScopaCardView card={last.card} small />
      </span>
      {last.scopa && <b className="sp-scopa">Scopa!</b>}
    </p>
  );
}

/** Shows the summary when a deal ends; tap to hide it. */
export function useSummary(summary: ScopaSummary | null, showCurrent: boolean) {
  const key = summary ? JSON.stringify(summary) : null;
  const [seen, setSeen] = useState<string | null>(showCurrent ? null : key);
  return { open: key !== null && key !== seen, close: () => setSeen(key) };
}

export function SummaryDialog({ view, name, onClose }: { view: ScopaView; name: (seat: number) => string; onClose: () => void }) {
  const s = view.summary!;
  const award = (k: keyof ScopaSummary['awards'], side: number) => (s.awards[k] === side ? 1 : 0);
  const rows: [string, (side: number) => ReactNode][] = [
    ['Carte', (i) => <>{s.sides[i].cards} <Pt n={award('carte', i)} /></>],
    ['Denari', (i) => <>{s.sides[i].denari} <Pt n={award('denari', i)} /></>],
    ['Settebello', (i) => <>{s.sides[i].settebello ? 'sì' : '—'} <Pt n={award('settebello', i)} /></>],
    ['Primiera', (i) => <>{s.sides[i].primiera || '—'} <Pt n={award('primiera', i)} /></>],
    ['Scope', (i) => <>{s.sides[i].scope} <Pt n={s.sides[i].scope} /></>],
    ...(view.options.napola
      ? [['Napola', (i: number) => <>{s.sides[i].napola ? (s.sides[i].napola === 10 ? 'tutti i denari!' : `fino al ${s.sides[i].napola}`) : '—'} <Pt n={s.sides[i].napola} /></>] as [string, (side: number) => ReactNode]]
      : []),
    ['Punti smazzata', (i) => <b>{s.sides[i].points}</b>],
    ['Totale', (i) => <b className="sp-total">{s.scores[i]}</b>],
  ];
  const done = view.winner !== null;
  return (
    <div className="sp-overlay" role="dialog" aria-modal aria-label={`Fine smazzata ${s.round}`}>
      <div className="card sp-summary stack">
        <h2>{done ? 'Fine partita' : `Fine smazzata ${s.round}`}</h2>
        <table>
          <thead>
            <tr>
              <th />
              {[0, 1].map((side) => (
                <th key={side} style={{ color: sideColor(side) }}>
                  {sideName(view, name, side)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{cell(0)}</td>
                <td>{cell(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint">
          Punti: più di 20 carte, più di 5 denari, settebello, primiera (serve almeno una carta per seme)
          {view.options.napola ? ', napola' : ''} e ogni scopa. Vince chi arriva per primo a {SCOPA_TARGET}; se si è pari si continua.
        </p>
        <button className="btn primary" onClick={onClose} autoFocus>
          {done ? 'Chiudi' : 'Continua'}
        </button>
      </div>
    </div>
  );
}

const Pt = ({ n }: { n: number }) => (n > 0 ? <span className="sp-pt">+{n}</span> : null);
