import { t, ph } from '@lingui/core/macro';
import {
  dominoCurrent,
  dominoEnds,
  dominoPlayable,
  dominoSide,
  dominoSideCount,
  dominoTarget,
  dominoTileEnds,
  handPips,
  sameTile,
  tileKey,
  type DominoEnd,
  type DominoMove,
  type DominoSummary,
  type DominoTile,
  type DominoView,
} from '@veroplay/shared';
import { Layers } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { playSound, useOnIncrease } from '../../audio';
import { Seats, useSeatsInBar } from '../../components/Seats';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { useEndDetails } from '../../components/endDetails';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { usePointerDrag } from '../../components/usePointerDrag';
import { listNames } from '../../i18n';
import { TileBack, TileShape, TileSvg, tileName } from './DominoTile';
import { bounds, ghostAt, layLine, type Placed } from './layout';
import { useSaved } from '../saveLocal';
import './domino.css';

const COLORS = ['var(--x)', 'var(--o)', 'var(--gold)', 'var(--accent)'];
export const sideColor = (side: number) => COLORS[side % COLORS.length];

/** Name of a side: the player, or the two partners. */
export function sideName(view: DominoView, name: (seat: number) => string, side: number) {
  return listNames(
    view.players
      .map((_, i) => i)
      .filter((i) => dominoSide(view, i) === side)
      .map(name),
  );
}

interface Props {
  view: DominoView;
  /** Name of the player sitting in seat `seat`. */
  name: (seat: number) => string;
  /** The viewer can play now. */
  canPlay: boolean;
  onMove: (move: DominoMove) => void;
  /** Changes when the clock restarts without a move (the local game after a summary). */
  clock?: number;
}

/** Room for the line on each side of the center (half tiles), from the board's width. */
function useHalfWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [half, setHalf] = useState(5);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setHalf(Math.max(3, Math.min(8, Math.floor(el.clientWidth / 80))));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, half };
}

export function DominoTable({ view, name, canPlay: canMove, onMove, clock = 0 }: Props) {
  // A short pause after each move, before the next player can play.
  const settling = useTurnGap(view.turn);
  const canPlay = canMove && !settling;
  const [picked, setPicked] = useState<DominoTile | null>(null);
  const { ref, half } = useHalfWidth();
  const current = dominoCurrent(view);
  const turnSeat = current ? view.turn : null;
  const me = view.seat;
  const hand = view.hand ?? [];
  const playable = canPlay ? dominoPlayable(view, hand) : [];
  const mustDraw = canPlay && !playable.length && view.stockCount > 0;
  const ends = dominoEnds(view);
  const lineLength = (view.center ? 1 : 0) + view.left.length + view.right.length;

  const situation = `${view.round}|${view.turn}|${lineLength}|${hand.length}`;
  useEffect(() => setPicked(null), [situation]);

  useOnIncrease(lineLength, () => playSound('place'));
  useOnIncrease(-view.stockCount, () => playSound('card'));
  const seconds = useCountdown(view.timeLeft, `${situation}|${view.stockCount}|${clock}`);

  function play(tile: DominoTile, end: DominoEnd) {
    setPicked(null);
    onMove({ type: 'play', tile, end });
  }

  // Dragging a tile: over the board, the nearest free end takes it.
  const { drag, start, justDragged } = usePointerDrag<DominoTile, DominoTile, DominoEnd>({
    pick: (tile) => {
      setPicked(null);
      return tile;
    },
    resolve(x, y) {
      const board = ref.current?.getBoundingClientRect();
      if (!board || x < board.left || x > board.right || y < board.top || y > board.bottom) return null;
      let best: DominoEnd | null = null;
      let bestDist = Infinity;
      for (const el of ref.current!.querySelectorAll<SVGElement>('[data-end]')) {
        const r = el.getBoundingClientRect();
        const dist = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
        if (dist < bestDist) {
          best = el.dataset.end as DominoEnd;
          bestDist = dist;
        }
      }
      return best;
    },
    drop(end, tile) {
      if (!canPlay || !hand.some((h) => sameTile(h, tile))) return;
      if (dominoTileEnds(view, tile).includes(end)) play(tile, end);
    },
  });
  // The tile whose ends are shown: the one dragged, or else the one tapped.
  const shown = drag?.item ?? picked;

  function pick(tile: DominoTile) {
    if (!canPlay || justDragged()) return;
    const fits = dominoTileEnds(view, tile);
    if (!fits.length) return;
    if (fits.length === 1) return play(tile, fits[0]);
    setPicked(picked && sameTile(picked, tile) ? null : tile);
  }

  // The line, and the free spots where a tile can go.
  const tiles = layLine(view, half);
  const ghosts: { end: DominoEnd; place: Placed; tile: DominoTile | null }[] = [];
  if (canPlay && shown) {
    for (const end of dominoTileEnds(view, shown))
      ghosts.push({ end, place: ghostAt(view, half, shown, end, ends), tile: shown });
  } else if (canPlay && ends) {
    for (const end of ['left', 'right'] as const) {
      const value = end === 'left' ? ends[0] : ends[1];
      if (!playable.some((p) => p.includes(value))) continue;
      // Same end on both sides (e.g. the first double): one spot is enough.
      if (end === 'right' && ends[0] === ends[1] && ghosts.length) continue;
      ghosts.push({ end, place: ghostAt(view, half, [value, value === 0 ? 1 : 0], end, ends), tile: null });
    }
  }
  const [bx, by, bw, bh] = bounds([...tiles, ...ghosts.map((g) => g.place)]);
  const pad = 0.4;
  const lastKey = view.last?.kind === 'play' && view.last.tile ? tileKey(view.last.tile) : null;

  const others = view.players.map((_, k) => ((me ?? 0) + k) % view.players.length).filter((i) => i !== me);
  const sides = Array.from({ length: dominoSideCount(view) }, (_, i) => i);
  const target = dominoTarget(view.options);
  // The points are in the bar of the room, when it has space for them.
  const inBar = useSeatsInBar(view.players.length);

  return (
    <div className="domino">
      <Seats
        seats={view.players.map((id, i) => ({
          id,
          color: sideColor(dominoSide(view, i)),
          active: i === turnSeat,
          value: view.scores[dominoSide(view, i)],
          valueLabel: t`Punti`,
        }))}
        name={(id) => name(view.players.indexOf(id))}
        you={me === null ? null : view.players[me]}
        onTable
      />
      <div className="dm-scores" style={{ ['--sides' as string]: sides.length }}>
        {!inBar &&
          sides.map((side) => (
            <div key={side} className="dm-score" style={{ ['--side' as string]: sideColor(side) }}>
              <span className="dm-score-name">{sideName(view, name, side)}</span>
              <b>{view.scores[side]}</b>
            </div>
          ))}
        <span className="dm-round muted">
          {target === null ? t`Mano secca` : t`Mano ${ph({ round: view.round })} · si gioca a ${ph({ target })}`}
          {view.pairs && <> · {t`a coppie`}</>}
        </span>
        {turnSeat !== null && seconds !== null && (
          <span className="dm-timer">
            <TimerChip seconds={seconds} label={t`Tempo per la mossa`} active={turnSeat === me} />
          </span>
        )}
      </div>

      <div className="dm-seats">
        {others.map((seat) => (
          <div
            key={seat}
            className={`dm-seat ${seat === turnSeat ? 'active' : ''}`}
            style={{ ['--side' as string]: sideColor(dominoSide(view, seat)) }}
          >
            <span className="dm-seat-name">{name(seat)}</span>
            {view.pairs && me !== null && dominoSide(view, me) === dominoSide(view, seat) && (
              <span className="dm-partner muted">{t`compagno`}</span>
            )}
            <span className="dm-backs" aria-label={t`${ph({ n: view.handCounts[seat] })} tessere`}>
              {Array.from({ length: view.handCounts[seat] }, (_, i) => (
                <TileBack key={i} />
              ))}
              {view.handCounts[seat] === 0 && <span className="muted">—</span>}
            </span>
          </div>
        ))}
      </div>

      <div
        className="dm-board turn-halo"
        ref={ref}
        style={{ ['--turn-color' as string]: turnSeat !== null ? sideColor(dominoSide(view, turnSeat)) : undefined }}
      >
        {(view.stockCount > 0 || view.players.length === 2) && (
          <button
            className={`dm-stock ${mustDraw ? 'ready' : ''}`}
            disabled={!mustDraw}
            onClick={() => onMove({ type: 'draw' })}
            title={t`Pozzo`}
          >
            {view.stockCount > 0 ? <TileBack horizontal /> : <span className="dm-stock-empty" />}
            <span className="with-icon">
              <Layers size={13} /> {view.stockCount}
            </span>
            {mustDraw && <b>{t`Pesca`}</b>}
          </button>
        )}
        <div className="dm-line">
          {!view.center && !ghosts.length && (
            <span className="muted dm-empty">
              {view.opener ? t`Si apre con il ${ph({ tile: tileName(view.opener) })}` : t`Tavolo vuoto`}
            </span>
          )}
          {(view.center || ghosts.length > 0) && (
            <svg
              className="dm-line-svg"
              viewBox={`${bx - pad} ${by - pad} ${bw + pad * 2} ${bh + pad * 2}`}
              style={{ maxWidth: `${(bw + pad * 2) * 46}px` }}
              role="img"
              aria-label={t`Tessere in tavola`}
            >
              {tiles.map((p) => (
                <TileShape key={tileKey(p.values)} {...p} className={tileKey(p.values) === lastKey ? 'dm-new' : ''} />
              ))}
              {ghosts.map((g) =>
                g.tile ? (
                  <g
                    key={g.end}
                    className={`dm-ghost ${drag?.target === g.end ? 'over' : ''}`}
                    data-end={g.end}
                    role="button"
                    aria-label={g.end === 'left' ? t`Attacca a sinistra` : t`Attacca a destra`}
                    onClick={() => play(g.tile!, g.end)}
                  >
                    <TileShape {...g.place} />
                  </g>
                ) : (
                  <rect
                    key={g.end}
                    className="dm-spot"
                    x={g.place.x + 0.06}
                    y={g.place.y + 0.06}
                    width={(g.place.vertical ? 1 : 2) - 0.12}
                    height={(g.place.vertical ? 2 : 1) - 0.12}
                    rx={0.14}
                  />
                ),
              )}
            </svg>
          )}
        </div>
      </div>

      <LastMove view={view} name={name} />

      {me !== null && (
        <div
          className={`dm-me ${me === turnSeat ? 'active' : ''}`}
          style={{ ['--side' as string]: sideColor(dominoSide(view, me)) }}
        >
          <span className="dm-seat-name">
            {name(me)}
            {view.pairs && <span className="muted"> · {t`in coppia con ${ph({ name: name((me + 2) % 4) })}`}</span>}
          </span>
          <div className="dm-hand">
            {hand.map((tile) => {
              const ok = playable.some((p) => sameTile(p, tile));
              return (
                <button
                  key={tileKey(tile)}
                  className={`dm-hand-tile ${ok ? 'playable' : ''} ${picked && sameTile(picked, tile) ? 'picked' : ''} ${canPlay && !ok ? 'dim' : ''} ${drag && sameTile(drag.item, tile) ? 'lifted' : ''}`}
                  disabled={!ok}
                  onPointerDown={ok ? (e) => start(e, tile) : undefined}
                  onClick={() => pick(tile)}
                  aria-label={tileName(tile)}
                >
                  <TileSvg tile={tile} />
                </button>
              );
            })}
            {hand.length === 0 && <span className="muted">{t`Nessuna tessera`}</span>}
          </div>
          {canPlay && (
            <p className="hint">
              {picked
                ? t`Scegli su quale lato attaccarla: tocca lo spazio evidenziato.`
                : mustDraw
                  ? t`Nessuna tessera si attacca: pesca dal pozzo.`
                  : !view.center
                    ? t`Apri con la tessera evidenziata.`
                    : t`Tocca o trascina una tessera evidenziata.`}
            </p>
          )}
        </div>
      )}
      {drag && (
        <div className="dm-dragged" style={{ left: drag.x, top: drag.y }} aria-hidden>
          <TileSvg tile={drag.item} />
        </div>
      )}
    </div>
  );
}

function LastMove({ view, name }: { view: DominoView; name: (seat: number) => string }) {
  const last = view.last;
  const passed = view.passed.map(name);
  let text: string;
  const mine = view.turn === view.seat;
  if (!last && view.round > 1)
    text = mine ? t`Nuova mano: inizi tu.` : t`Nuova mano: inizia ${ph({ name: name(view.turn) })}.`;
  else if (!last)
    text = mine
      ? t`Inizi tu, che hai la tessera più alta.`
      : t`Inizia ${ph({ name: name(view.turn) })}, che ha la tessera più alta.`;
  else if (last.kind === 'draw')
    text = last.seat === view.seat ? t`Hai pescato dal pozzo.` : t`${ph({ name: name(last.seat) })} pesca dal pozzo.`;
  else
    text =
      last.seat === view.seat
        ? t`Hai giocato il ${ph({ tile: tileName(last.tile!) })}.`
        : t`${ph({ name: name(last.seat) })} gioca il ${ph({ tile: tileName(last.tile!) })}.`;
  return (
    <p
      className="dm-last"
      key={`${view.round}|${view.stockCount}|${view.left.length}|${view.right.length}|${view.turn}`}
    >
      {text}
      {last?.auto && <span className="muted"> {t`(tempo scaduto)`}</span>}
      {passed.length > 0 && <span className="dm-passed"> {t`Passa: ${ph({ names: listNames(passed) })}.`}</span>}
    </p>
  );
}

/**
 * Shows the summary when a hand ends; tap to hide it. When the game is over the
 * result comes first, and its "Dettagli" button opens the last summary.
 */
export function useSummary(summary: DominoSummary | null, showCurrent: boolean, over: boolean) {
  const key = summary ? `${summary.round}|${summary.scores.join()}|${summary.pips.join()}` : null;
  // Saved, so a reload doesn't show again a summary already closed.
  const [seen, setSeen] = useSaved<string | null>('summary-seen', showCurrent ? null : key);
  const [details, setDetails] = useState(false);
  useEffect(() => {
    if (!over) setDetails(false);
  }, [over]);
  useEndDetails(over && key !== null ? () => setDetails(true) : null);
  return {
    open: over ? details : key !== null && key !== seen,
    close: () => {
      setSeen(key);
      setDetails(false);
    },
  };
}

export function SummaryDialog({
  view,
  name,
  onClose,
}: {
  view: DominoView;
  name: (seat: number) => string;
  onClose: () => void;
}) {
  const s = view.summary!;
  const done = view.winners !== null;
  const sides = Array.from({ length: dominoSideCount(view) }, (_, i) => i);
  let headline: string;
  if (s.kind === 'domino') headline = t`Domino! ${ph({ name: name(s.seat!) })} ha finito le tessere.`;
  else
    headline =
      s.side === null
        ? t`Chiusura: nessuno può giocare e i pallini sono pari.`
        : t`Chiusura: nessuno può giocare, vince chi ha meno pallini.`;
  return (
    <div className="dm-overlay" role="dialog" aria-modal aria-label={t`Fine mano ${ph({ round: s.round })}`}>
      <div className="card dm-summary stack">
        <h2>{done ? t`Fine partita` : t`Fine mano ${ph({ round: s.round })}`}</h2>
        <p className="dm-headline">{headline}</p>
        <ul className="dm-left-hands">
          {s.hands.map((h, seat) => (
            <li key={seat} style={{ ['--side' as string]: sideColor(dominoSide(view, seat)) }}>
              <span className="dm-seat-name">{name(seat)}</span>
              <span className="dm-mini">
                {h.map((tile) => (
                  <TileSvg key={tileKey(tile)} tile={tile} />
                ))}
                {h.length === 0 && <span className="muted">—</span>}
              </span>
              <span className="muted">{t`${ph({ n: handPips(h) })} pallini`}</span>
            </li>
          ))}
        </ul>
        <table>
          <tbody>
            {sides.map((side) => (
              <tr key={side} className={s.side === side ? 'dm-won' : ''}>
                <th scope="row" style={{ color: sideColor(side) }}>
                  {sideName(view, name, side)}
                </th>
                <td>{s.side === side ? <span className="dm-pt">+{s.points}</span> : '—'}</td>
                <td>
                  <b>{s.scores[side]}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint">{t`Chi vince la mano prende i pallini rimasti agli avversari.`}</p>
        <button className="btn primary" onClick={onClose} autoFocus>
          {done ? t`Chiudi` : t`Continua`}
        </button>
      </div>
    </div>
  );
}
