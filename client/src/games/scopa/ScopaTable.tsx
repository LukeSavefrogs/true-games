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
  /** Nome del giocatore seduto al posto `seat`. */
  name: (seat: number) => string;
  /** Chi guarda può giocare adesso. */
  canPlay: boolean;
  onMove: (move: ScopaMove) => void;
  /** Contenuto al posto della mano (es. copertura "passa il dispositivo"). */
  handCover?: ReactNode;
}

/** Nome di una squadra: il giocatore, o i due compagni. */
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

  // Una nuova situazione azzera la scelta.
  const situation = `${view.round}|${view.turn}|${view.table.map(cardKey).join()}|${view.hand?.map(cardKey).join()}`;
  useEffect(() => {
    setPicked(null);
  }, [situation]);

  // Il pannello di conferma compare sotto la mano: lo porta in vista.
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    actions.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [picked?.card]);

  const captures = picked ? scopaCaptureOptions(view.table, picked.card, view.options) : [];
  // Con la presa facoltativa si può anche calare (scelta vuota).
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
    // Passa alla prossima combinazione che contiene la carta toccata.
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
  // Gli altri giocatori, a partire da chi gioca dopo di me.
  const start = me ?? 0;
  const others = view.players.map((_, k) => (start + k) % view.players.length).filter((i) => i !== me);
  const teams = view.players.length === 4;

  return (
    <div className="scopa">
      <div className="sc-scores">
        {[0, 1].map((side) => (
          <div key={side} className="sc-score" style={{ ['--side' as string]: sideColor(side) }}>
            <span className="sc-score-name">{sideName(view, name, side)}</span>
            <b>{view.scores[side]}</b>
            <span className="muted">
              prese {view.captureCounts[side]} · scope {view.scope[side]}
            </span>
          </div>
        ))}
        <span className="sc-round muted">
          Smazzata {view.round} · si gioca a {SCOPA_TARGET}
          {variants.length > 0 && <> · {variants.join(', ')}</>}
        </span>
      </div>

      <div className="sc-seats">
        {others.map((seat) => (
          <Seat key={seat} view={view} seat={seat} name={name(seat)} teams={teams} active={seat === turnSeat} />
        ))}
      </div>

      <div className="sc-board turn-halo" style={{ ['--turn-color' as string]: turnSeat !== null ? sideColor(scopaSide(turnSeat)) : undefined }}>
        <div className="sc-deck" title="Carte nel mazzo">
          {view.deckCount > 0 ? <CardBack small /> : <span className="sc-card small sc-empty" />}
          <span className="with-icon muted">
            <Layers size={13} /> {view.deckCount}
          </span>
        </div>
        <div className="sc-table">
          {view.table.length === 0 && <span className="muted sc-empty-table">Tavola vuota</span>}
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
        <div className={`sc-me ${me === turnSeat ? 'active' : ''}`} style={{ ['--side' as string]: sideColor(scopaSide(me)) }}>
          <span className="sc-seat-name">
            {name(me)} {teams && <span className="muted">· in coppia con {name((me + 2) % 4)}</span>}
          </span>
          {handCover ?? (
            <div className="sc-hand">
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
        <div className="sc-actions card" ref={actions}>
          {options.length > 1 && (
            <div className="sc-options" role="radiogroup" aria-label="Scegli la presa">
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
                    <span key={cardKey(c)} className="with-icon sc-chip-card">
                      {k > 0 && '+'} {RANK_LABEL[c.rank]}
                      <SuitIcon suit={c.suit} size={14} />
                    </span>
                  ))}
                </button>
              ))}
            </div>
          )}
          <p className="sc-action-text">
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
    <div className={`sc-seat ${active ? 'active' : ''}`} style={{ ['--side' as string]: sideColor(side) }}>
      <span className="sc-seat-name">{name}</span>
      {partner && <span className="sc-partner muted">compagno</span>}
      <span className="sc-backs">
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
  if (!last) return <p className="sc-last muted">Nuova smazzata: {name(view.turn)} inizia.</p>;
  return (
    <p className="sc-last" key={`${view.round}-${cardKey(last.card)}`}>
      {last.seat === view.seat ? (
        <b>{last.taken.length ? 'Hai preso' : 'Hai calato'}</b>
      ) : (
        <>
          <b>{name(last.seat)}</b> {last.taken.length ? 'prende' : 'cala'}
        </>
      )}
      {last.taken.length > 0 && (
        <span className="sc-mini">
          {last.taken.map((c) => (
            <ScopaCardView key={cardKey(c)} card={c} small />
          ))}
        </span>
      )}
      {last.taken.length ? 'con' : ''}
      <span className="sc-mini">
        <ScopaCardView card={last.card} small />
      </span>
      {last.scopa && <b className="sc-scopa">Scopa!</b>}
    </p>
  );
}

/** Mostra il riepilogo quando si chiude una smazzata; si nasconde toccando. */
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
    ['Totale', (i) => <b className="sc-total">{s.scores[i]}</b>],
  ];
  const done = view.winner !== null;
  return (
    <div className="sc-overlay" role="dialog" aria-modal aria-label={`Fine smazzata ${s.round}`}>
      <div className="card sc-summary stack">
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

const Pt = ({ n }: { n: number }) => (n > 0 ? <span className="sc-pt">+{n}</span> : null);
