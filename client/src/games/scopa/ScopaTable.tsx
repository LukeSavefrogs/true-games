import { t, ph } from '@lingui/core/macro';
import {
  sameCard,
  MATCH_WINS,
  SCOPA_TARGET,
  scopaOver,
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
import { Seats, useSeatsInBar } from '../../components/Seats';
import { SCOPA } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { useHandSummary } from '../../components/cards/match';
import { CardMotion } from '../../components/cards/CardMotion';
import { CardBack, cardKey, cardName, RANK_LABEL, ScopaCardView, SuitIcon } from './ScopaCard';
import { listNames, tr } from '../../i18n';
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
  const names = view.players
    .map((_, i) => i)
    .filter((i) => scopaSide(i) === side)
    .map(name);
  return listNames(names);
}

export function ScopaTable({ view, name, canPlay: canMove, onMove, handCover }: Props) {
  // A short pause after each play, before the next player can play.
  const settling = useTurnGap(view.turn);
  const canPlay = canMove && !settling;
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
  const variants = SCOPA_OPTIONS.filter((o) => o.id !== 'mode' && view.options[o.id]).map((o) => tr(o.label));
  const mode = view.options.mode;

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

  function actionText() {
    if (!picked) return '';
    if (!take.length) {
      const card = cardName(picked.card);
      return captures.length ? t`Scegli di non prendere: cali ${card}` : t`Nessuna presa: cali ${card}`;
    }
    const cards = listNames(take.map(cardName));
    const text = options.length > 1 ? t`Scegli la presa e conferma: prendi ${cards}` : t`Prendi ${cards}`;
    if (
      scopaCountsAsScopa(
        view.options,
        picked.card,
        take,
        view.table.filter((c) => !inTake(c)),
        lastPlay,
      )
    ) {
      return `${text} — ${t`Scopa!`}`;
    }
    return scopaIsAceSweep(view.options, picked.card, take) ? `${text} ${t`(asso piglia tutto)`}` : text;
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
  // The points are in the bar of the room, when it has space for them.
  const inBar = useSeatsInBar(view.players.length);

  // Animations: cards come from the deck or from whoever plays them, captures go to the taker.
  const last = view.last;
  const byOther = last !== null && last.seat !== me;
  const motionFrom = (key: string) =>
    last && key === cardKey(last.card) && view.table.some((c) => cardKey(c) === key) ? `seat-${last.seat}` : 'deck';
  const motionTo = (key: string) =>
    last && last.taken.length && (key === cardKey(last.card) || last.taken.some((c) => cardKey(c) === key))
      ? { spot: `seat-${last.seat}`, delay: byOther ? SCOPA.captureFlightDelayMs : 0 }
      : null;
  // A capture by someone else: their card first flies to the table.
  const motionExtra = () =>
    last && byOther && last.taken.length
      ? [{ like: '[data-ghost="played"]', from: `seat-${last.seat}`, to: 'table' }]
      : [];

  return (
    <CardMotion
      trigger={`${view.round}|${view.table.length}|${view.deckCount}|${view.handCounts.join()}`}
      reset={me}
      from={motionFrom}
      to={motionTo}
      extra={motionExtra}
    >
      <div className="scopa">
        <Seats
          seats={view.players.map((id, i) => ({
            id,
            color: sideColor(scopaSide(i)),
            active: i === turnSeat,
            value: mode === 'best3' ? (view.match?.wins[scopaSide(i)] ?? 0) : view.scores[scopaSide(i)],
            valueLabel: mode === 'best3' ? t`smazzate vinte` : t`Punti`,
          }))}
          name={(id) => name(view.players.indexOf(id))}
          you={me === null ? null : view.players[me]}
          onTable
        />
        <div className="sp-scores">
          {[0, 1].map((side) => (
            <div
              key={side}
              className={inBar ? 'sp-score slim' : 'sp-score'}
              style={{ ['--side' as string]: sideColor(side) }}
            >
              {!inBar && (
                <>
                  <span className="sp-score-name">{sideName(view, name, side)}</span>
                  {mode === 'best3' ? (
                    <>
                      <b>{view.match?.wins[side] ?? 0}</b>
                      <span className="muted">{t`smazzate vinte`}</span>
                    </>
                  ) : (
                    <b>{view.scores[side]}</b>
                  )}
                </>
              )}
              <span className="muted">
                {t`prese ${ph({ captures: view.captureCounts[side] })} · scope ${ph({ sweeps: view.scope[side] })}`}
              </span>
            </div>
          ))}
          <span className="sp-round muted">
            {mode === 'single'
              ? t`Partita secca: vince chi fa più punti in questa smazzata`
              : mode === 'best3'
                ? t`Smazzata ${ph({ round: view.round })} · al meglio di 3, vince chi ne vince ${ph({ wins: MATCH_WINS })}`
                : t`Smazzata ${ph({ round: view.round })} · si gioca a ${ph({ target: SCOPA_TARGET })}`}
            {variants.length > 0 && <> · {variants.join(', ')}</>}
          </span>
        </div>

        <div className="sp-seats">
          {others.map((seat) => (
            <Seat key={seat} view={view} seat={seat} name={name(seat)} teams={teams} active={seat === turnSeat} />
          ))}
        </div>

        <div
          className="sp-board turn-halo"
          style={{ ['--turn-color' as string]: turnSeat !== null ? sideColor(scopaSide(turnSeat)) : undefined }}
        >
          <div className="sp-deck" title={t`Carte nel mazzo`} data-spot="deck">
            {view.deckCount > 0 ? <CardBack small /> : <span className="sp-card small sp-empty" />}
            <span className="with-icon muted">
              <Layers size={13} /> {view.deckCount}
            </span>
          </div>
          <div className="sp-table" data-zone="table" data-spot="table">
            {view.table.length === 0 && <span className="muted sp-empty-table">{t`Tavola vuota`}</span>}
            {view.table.map((c) => (
              <ScopaCardView
                key={cardKey(c)}
                card={c}
                tracked
                marked={inTake(c)}
                dim={!!picked && take.length > 0 && !inTake(c)}
                onClick={options.length > 1 ? () => pickTable(c) : undefined}
              />
            ))}
          </div>
        </div>

        <LastMove view={view} name={name} />

        {me !== null && (
          <div
            className={`sp-me ${me === turnSeat ? 'active' : ''}`}
            style={{ ['--side' as string]: sideColor(scopaSide(me)) }}
            data-spot={`seat-${me}`}
          >
            <span className="sp-seat-name">
              {name(me)}{' '}
              {teams && <span className="muted">· {t`in coppia con ${ph({ name: name((me + 2) % 4) })}`}</span>}
            </span>
            {handCover ?? (
              <div className="sp-hand" data-zone="hand">
                {view.hand?.map((c) => (
                  <ScopaCardView
                    key={cardKey(c)}
                    card={c}
                    tracked
                    selected={!!picked && sameCard(picked.card, c)}
                    onClick={() => pickHand(c)}
                    disabled={!canPlay}
                  />
                ))}
                {view.hand?.length === 0 && <span className="muted">{t`Nessuna carta`}</span>}
              </div>
            )}
            {/* Always there, so the hand doesn't move when it comes and goes. */}
            {!handCover && (
              <p className={`hint ${canPlay && !picked ? '' : 'off'}`} aria-hidden={!canPlay || !!picked}>
                {t`Tocca una carta da giocare.`}
              </p>
            )}
          </div>
        )}
        {picked && (
          <div className="sp-actions card" ref={actions}>
            {options.length > 1 && (
              <div className="sp-options" role="radiogroup" aria-label={t`Scegli la presa`}>
                {options.map((o, i) => (
                  <button
                    key={i}
                    role="radio"
                    aria-checked={i === picked.option}
                    className={`btn small ${i === picked.option ? 'primary' : ''}`}
                    onClick={() => setPicked({ ...picked, option: i })}
                  >
                    {o.length === 0 && t`Cala`}
                    {o.map((c, k) => (
                      <span key={cardKey(c)} className="with-icon sp-chip-card">
                        {k > 0 && '+'} {tr(RANK_LABEL[c.rank])}
                        <SuitIcon suit={c.suit} size={14} />
                      </span>
                    ))}
                  </button>
                ))}
              </div>
            )}
            <p className="sp-action-text">{actionText()}</p>
            <div className="row">
              <button className="btn" onClick={() => setPicked(null)}>
                <X size={16} /> {t`Annulla`}
              </button>
              <button className="btn primary" onClick={confirm}>
                {take.length ? <Check size={16} /> : <Brush size={16} />} {take.length ? t`Prendi` : t`Cala`}
              </button>
            </div>
          </div>
        )}
      </div>
    </CardMotion>
  );
}

function Seat({
  view,
  seat,
  name,
  teams,
  active,
}: {
  view: ScopaView;
  seat: number;
  name: string;
  teams: boolean;
  active: boolean;
}) {
  const side = scopaSide(seat);
  const partner = teams && view.seat !== null && scopaSide(view.seat) === side;
  return (
    <div
      className={`sp-seat ${active ? 'active' : ''}`}
      style={{ ['--side' as string]: sideColor(side) }}
      data-spot={`seat-${seat}`}
    >
      <span className="sp-seat-name">{name}</span>
      {partner && <span className="sp-partner muted">{t`compagno`}</span>}
      <span className="sp-backs" data-zone={`backs-${seat}`}>
        {Array.from({ length: view.handCounts[seat] }, (_, i) => (
          <CardBack key={i} small card={`b${seat}-${i}`} />
        ))}
        {view.handCounts[seat] === 0 && <span className="muted">—</span>}
      </span>
    </div>
  );
}

function LastMove({ view, name }: { view: ScopaView; name: (seat: number) => string }) {
  const last = view.last;
  if (!last) return <p className="sp-last muted">{t`Nuova smazzata: inizia ${ph({ name: name(view.turn) })}.`}</p>;
  return (
    <p className="sp-last" key={`${view.round}-${cardKey(last.card)}`}>
      {last.seat === view.seat ? (
        <b>{last.taken.length ? t`Hai preso` : t`Hai calato`}</b>
      ) : (
        <>
          <b>{name(last.seat)}</b> {last.taken.length ? t`prende` : t`cala`}
        </>
      )}
      {last.taken.length > 0 && (
        <span className="sp-mini">
          {last.taken.map((c) => (
            <ScopaCardView key={cardKey(c)} card={c} small />
          ))}
        </span>
      )}
      {last.taken.length ? t`con` : ''}
      <span className="sp-mini" data-ghost="played">
        <ScopaCardView card={last.card} small />
      </span>
      {last.scopa && <b className="sp-scopa">{t`Scopa!`}</b>}
    </p>
  );
}

/** Shows the summary when a deal ends (see `useHandSummary`). */
export const useSummary = (summary: ScopaSummary | null, showCurrent: boolean, over: boolean) =>
  useHandSummary(summary ? JSON.stringify(summary) : null, showCurrent, over);

export function SummaryDialog({
  view,
  name,
  onClose,
}: {
  view: ScopaView;
  name: (seat: number) => string;
  onClose: () => void;
}) {
  const s = view.summary!;
  const mode = view.options.mode;
  const award = (k: keyof ScopaSummary['awards'], side: number) => (s.awards[k] === side ? 1 : 0);
  const rows: [string, (side: number) => ReactNode][] = [
    [
      t`Carte`,
      (i) => (
        <>
          {s.sides[i].cards} <Pt n={award('carte', i)} />
        </>
      ),
    ],
    [
      t`Denari`,
      (i) => (
        <>
          {s.sides[i].denari} <Pt n={award('denari', i)} />
        </>
      ),
    ],
    [
      t`Settebello`,
      (i) => (
        <>
          {s.sides[i].settebello ? t`sì` : '—'} <Pt n={award('settebello', i)} />
        </>
      ),
    ],
    [
      t`Primiera`,
      (i) => (
        <>
          {s.sides[i].primiera || '—'} <Pt n={award('primiera', i)} />
        </>
      ),
    ],
    [
      t`Scope`,
      (i) => (
        <>
          {s.sides[i].scope} <Pt n={s.sides[i].scope} />
        </>
      ),
    ],
    ...(view.options.napola
      ? [
          [
            t`Napola`,
            (i: number) => (
              <>
                {s.sides[i].napola
                  ? s.sides[i].napola === 10
                    ? t`tutti i denari!`
                    : t`fino al ${ph({ n: s.sides[i].napola })}`
                  : '—'}{' '}
                <Pt n={s.sides[i].napola} />
              </>
            ),
          ] as [string, (side: number) => ReactNode],
        ]
      : []),
    [t`Punti smazzata`, (i) => <b className={mode === 'single' ? 'sp-total' : undefined}>{s.sides[i].points}</b>],
    ...(mode === 'best3'
      ? [
          [t`Smazzate vinte`, (i: number) => <b className="sp-total">{s.handsWon?.[i] ?? 0}</b>] as [
            string,
            (side: number) => ReactNode,
          ],
        ]
      : mode === 'single'
        ? []
        : [
            [t`Totale`, (i: number) => <b className="sp-total">{s.scores[i]}</b>] as [
              string,
              (side: number) => ReactNode,
            ],
          ]),
  ];
  const done = scopaOver(view);
  const tiedHand = mode === 'best3' && s.handWinner === null;
  return (
    <div className="sp-overlay" role="dialog" aria-modal aria-label={t`Fine smazzata ${ph({ round: s.round })}`}>
      <div className="card sp-summary stack">
        <h2>{done ? t`Fine partita` : t`Fine smazzata ${ph({ round: s.round })}`}</h2>
        {tiedHand && <p className="sp-hand-result">{t`Smazzata pari: non la vince nessuno, se ne gioca un'altra.`}</p>}
        {mode === 'best3' && !done && s.handWinner != null && (
          <p className="sp-hand-result" style={{ color: sideColor(s.handWinner) }}>
            {t`Smazzata vinta da ${ph({ side: sideName(view, name, s.handWinner) })}`}
          </p>
        )}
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
          {view.options.napola
            ? t`Punti: più di 20 carte, più di 5 denari, settebello, primiera (serve almeno una carta per seme), napola e ogni scopa.`
            : t`Punti: più di 20 carte, più di 5 denari, settebello, primiera (serve almeno una carta per seme) e ogni scopa.`}{' '}
          {mode === 'single'
            ? t`Vince chi fa più punti; a pari punti la partita finisce pari.`
            : mode === 'best3'
              ? t`Vince la smazzata chi fa più punti; vince la partita chi ne vince ${ph({ wins: MATCH_WINS })}. Una smazzata pari non conta.`
              : t`Vince chi arriva per primo a ${ph({ target: SCOPA_TARGET })}; se si è pari si continua.`}
        </p>
        <button className="btn primary" onClick={onClose} autoFocus>
          {done ? t`Chiudi` : t`Continua`}
        </button>
      </div>
    </div>
  );
}

const Pt = ({ n }: { n: number }) => (n > 0 ? <span className="sp-pt">+{n}</span> : null);
