import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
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
import { Brush, Check, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Window } from '../../components/Dialog';
import { SeatLabel, SeatMark, Seats } from '../../components/Seats';
import { SCOPA } from '../../components/cards/timing';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { useHandSummary } from '../../components/cards/match';
import { CardMotion } from '../../components/cards/CardMotion';
import { CardBack, cardKey, cardName, RANK_LABEL, ScopaCardView, SuitIcon } from './ScopaCard';
import { listNames, tr } from '../../i18n';
import { Button } from '../../components/ui/Button';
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
  /** The player using this device, if it's always the same one. */
  you?: string | null;
}

/** Name of a team: the player, or the two teammates. */
export function sideName(view: ScopaView, name: (seat: number) => string, side: number) {
  const names = view.players
    .map((_, i) => i)
    .filter((i) => scopaSide(i) === side)
    .map(name);
  return listNames(names);
}

export function ScopaTable({ view, name, canPlay: canMove, onMove, handCover, you }: Props) {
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
  const options = view.options.optionalCapture && captures.length ? [...captures, []] : captures;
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
      return captures.length ? t`You choose not to capture: you lay ${card}` : t`No capture: you lay ${card}`;
    }
    const cards = listNames(take.map(cardName));
    const text = options.length > 1 ? t`Choose the capture and confirm: you take ${cards}` : t`You take ${cards}`;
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
    return scopaIsAceSweep(view.options, picked.card, take) ? `${text} ${t`(ace takes all)`}` : text;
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
  const status = !current ? t`Game over` : current === you ? t`Your turn` : t`${ph({ name: name(view.turn) })}'s turn…`;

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
            valueLabel: mode === 'best3' ? t`hands won` : t`Points`,
          }))}
          name={(id) => name(view.players.indexOf(id))}
          you={me === null ? null : view.players[me]}
          info={
            <>
              {mode === 'single'
                ? t`Single game: whoever scores more points in this hand wins`
                : mode === 'best3'
                  ? t`Hand ${ph({ round: view.round })} · best of 3, first to win ${ph({ wins: MATCH_WINS })} wins`
                  : t({
                      message: `Hand ${ph({ round: view.round })} · playing to ${ph({ target: SCOPA_TARGET })}`,
                      context: 'deal',
                    })}
              {variants.length > 0 && <> · {variants.join(', ')}</>}
              {teams && me !== null && <> · {t`teamed with ${ph({ name: name((me + 2) % 4) })}`}</>}
            </>
          }
        />
        <p className={`status with-icon ${current ? '' : 'done'}`}>{status}</p>

        <div
          className="sp-board turn-halo"
          style={{ ['--turn-color' as string]: turnSeat !== null ? sideColor(scopaSide(turnSeat)) : undefined }}
        >
          <div className="sp-seats">
            {others.map((seat) => (
              <Seat key={seat} view={view} seat={seat} name={name(seat)} />
            ))}
          </div>
          <div className="sp-deck" title={t`Cards in the deck`} data-spot="deck">
            {view.deckCount > 0 ? <CardBack small /> : <span className="sp-card small sp-empty" />}
            <span className="sp-count">{view.deckCount}</span>
          </div>
          <div className="sp-table" data-zone="table" data-spot="table">
            {view.table.length === 0 && (
              <span className="muted sp-empty-table">{t({ message: 'Empty table', context: 'scopa' })}</span>
            )}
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

        <div className="sp-taken hint">
          {[0, 1].map((side) => (
            <span key={side} title={sideName(view, name, side)} style={{ ['--seat' as string]: sideColor(side) }}>
              {view.players.map((id, i) =>
                scopaSide(i) === side ? <SeatMark key={id} id={id} name={name(i)} size={18} /> : null,
              )}
              {t`captures ${ph({ captures: view.captureCounts[side] })} · sweeps ${ph({ sweeps: view.scope[side] })}`}
            </span>
          ))}
        </div>

        <LastMove view={view} name={name} />

        {me !== null && (
          <div className="sp-me" data-spot={`seat-${me}`}>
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
                {view.hand?.length === 0 && <span className="muted">{t`No cards`}</span>}
              </div>
            )}
            {/* Always there, so the hand doesn't move when it comes and goes. */}
            {!handCover && (
              <p className={`hint ${canPlay && !picked ? '' : 'off'}`} aria-hidden={!canPlay || !!picked}>
                {t`Tap a card to play.`}
              </p>
            )}
          </div>
        )}
        {picked && (
          <div className="sp-actions card" ref={actions}>
            {options.length > 1 && (
              <RadioGroup
                className="sp-options"
                aria-label={t`Choose the capture`}
                value={picked.option}
                onValueChange={(option) => setPicked({ ...picked, option })}
              >
                {options.map((o, i) => (
                  <Radio.Root
                    key={i}
                    value={i}
                    nativeButton
                    // biome-ignore lint/correctness/noRestrictedElements: Radio takes care of it
                    render={<button type="button" />}
                    className={`btn small ${i === picked.option ? 'primary' : ''}`}
                  >
                    {o.length === 0 && t`Lay`}
                    {o.map((c, k) => (
                      <span key={cardKey(c)} className="with-icon sp-chip-card">
                        {k > 0 && '+'} {tr(RANK_LABEL[c.rank])}
                        <SuitIcon suit={c.suit} size={14} />
                      </span>
                    ))}
                  </Radio.Root>
                ))}
              </RadioGroup>
            )}
            <p className="sp-action-text">{actionText()}</p>
            <div className="row">
              <Button className="btn" onClick={() => setPicked(null)}>
                <X size={16} /> {t`Cancel`}
              </Button>
              <Button className="btn primary" onClick={confirm}>
                {take.length ? <Check size={16} /> : <Brush size={16} />} {take.length ? t`Take` : t`Lay`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </CardMotion>
  );
}

function Seat({ view, seat, name }: { view: ScopaView; seat: number; name: string }) {
  return (
    <div className="sp-seat" data-spot={`seat-${seat}`}>
      <SeatLabel id={view.players[seat]} name={name} color={sideColor(scopaSide(seat))} />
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
  if (!last)
    return (
      <p className="sp-last muted">
        {t({ message: `New hand: ${ph({ name: name(view.turn) })} starts.`, context: 'deal' })}
      </p>
    );
  return (
    <p className="sp-last" key={`${view.round}-${cardKey(last.card)}`}>
      {last.seat === view.seat ? (
        <b>{last.taken.length ? t`You took` : t`You laid`}</b>
      ) : (
        <>
          <b>{name(last.seat)}</b> {last.taken.length ? t`takes` : t`lays`}
        </>
      )}
      {last.taken.length > 0 && (
        <span className="sp-mini">
          {last.taken.map((c) => (
            <ScopaCardView key={cardKey(c)} card={c} small />
          ))}
        </span>
      )}
      {last.taken.length ? t`with` : ''}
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
      t`Cards`,
      (i) => (
        <>
          {s.sides[i].cards} <Pt n={award('cards', i)} />
        </>
      ),
    ],
    [
      t`Coins`,
      (i) => (
        <>
          {s.sides[i].coins} <Pt n={award('coins', i)} />
        </>
      ),
    ],
    [
      t`Settebello`,
      (i) => (
        <>
          {s.sides[i].settebello ? t`yes` : '—'} <Pt n={award('settebello', i)} />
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
      t`Sweeps`,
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
                    ? t`all the coins!`
                    : t`up to ${ph({ n: s.sides[i].napola })}`
                  : '—'}{' '}
                <Pt n={s.sides[i].napola} />
              </>
            ),
          ] as [string, (side: number) => ReactNode],
        ]
      : []),
    [t`Hand points`, (i) => <b className={mode === 'single' ? 'sp-total' : undefined}>{s.sides[i].points}</b>],
    ...(mode === 'best3'
      ? [
          [
            t({ message: 'Hands won', context: 'deal' }),
            (i: number) => <b className="sp-total">{s.handsWon?.[i] ?? 0}</b>,
          ] as [string, (side: number) => ReactNode],
        ]
      : mode === 'single'
        ? []
        : [
            [t`Total`, (i: number) => <b className="sp-total">{s.scores[i]}</b>] as [
              string,
              (side: number) => ReactNode,
            ],
          ]),
  ];
  const done = scopaOver(view);
  const tiedHand = mode === 'best3' && s.handWinner === null;
  return (
    <Window
      label={t({ message: `End of hand ${ph({ round: s.round })}`, context: 'deal' })}
      className="card sp-summary stack"
      keepOnTapOutside
      onClose={onClose}
    >
      <h2>{done ? t`Game over` : t({ message: `End of hand ${ph({ round: s.round })}`, context: 'deal' })}</h2>
      {tiedHand && <p className="sp-hand-result">{t`Tied hand: nobody wins it, another one is played.`}</p>}
      {mode === 'best3' && !done && s.handWinner != null && (
        <p className="sp-hand-result" style={{ color: sideColor(s.handWinner) }}>
          {t`Hand won by ${ph({ side: sideName(view, name, s.handWinner) })}`}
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
          ? t`Points: more than 20 cards, more than 5 coins, settebello, primiera (at least one card per suit needed), napola and each sweep.`
          : t`Points: more than 20 cards, more than 5 coins, settebello, primiera (at least one card per suit needed) and each sweep.`}{' '}
        {mode === 'single'
          ? t`Whoever scores more points wins; with equal points the game is a draw.`
          : mode === 'best3'
            ? t`Whoever scores more points wins the hand; the first to win ${ph({ wins: MATCH_WINS })} hands wins the game. A tied hand doesn't count.`
            : t`The first to reach ${ph({ target: SCOPA_TARGET })} wins; if tied, play goes on.`}
      </p>
      <Button className="btn primary" onClick={onClose}>
        {done ? t`Close` : t`Continue`}
      </Button>
    </Window>
  );
}

const Pt = ({ n }: { n: number }) => (n > 0 ? <span className="sp-pt">+{n}</span> : null);
