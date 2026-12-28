import { ph, plural, t } from '@lingui/core/macro';
import {
  solAutoTarget,
  solCanMove,
  solFinishSteps,
  SOL_CARDS,
  type PlayerId,
  type SolBoard,
  type SolCard,
  type SolFinishStep,
  type SolitaireView,
  type SolMove,
  type SolPile,
} from '@veroplay/shared';
import { Flag, RotateCcw, Undo2, WandSparkles } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { playSound, reducedMotion } from '../../audio';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { useEndShown, useHeld, useReportBusy } from '../../components/useEndShown';
import { CardBack, CardFace, SUITS } from './SolitaireCard';
import { Button } from '../../components/ui/Button';
import './solitaire.css';

interface Props {
  view: SolitaireView;
  name: (id: PlayerId) => string;
  /** Adds "(tu)" next to your name (online, where everyone has a real name). */
  tagYou?: boolean;
  /** No moves (spectators, or the game is over). */
  disabled: boolean;
  onMove: (move: SolMove) => void;
  /** Changes with every new state, to restart the countdown. */
  tick: unknown;
  /** Extra line under the progress bars (e.g. the score of local games). */
  extra?: ReactNode;
  /** Extra buttons next to "Undo move" while playing (e.g. "Give up" alone). */
  actions?: ReactNode;
  /** Called with true while auto-complete sends the cards to the foundations. */
  onBusy?: (busy: boolean) => void;
}

/** Cards picked up: `count` cards from the top of `from`. */
interface Pick {
  from: SolPile;
  count: number;
}

interface Drag extends Pick {
  cards: SolCard[];
  x: number;
  y: number;
  /** Where the card was grabbed, from its top left corner. */
  offX: number;
  offY: number;
}

/** Two taps on the same cards within this time are a double tap. */
const DOUBLE_TAP_MS = 350;
/** A press that moves farther than this (px) is a drag, not a tap. */
const DRAG_SLOP = 6;

const cardsOf = (b: SolBoard, { from, count }: Pick): SolCard[] => {
  if (from === 'w') return b.waste.slice(-1);
  if (from.startsWith('t')) return b.tableau[Number(from[1])].up.slice(-count);
  const suit = Number(from[1]);
  return [suit * 13 + b.foundations[suit] - 1];
};

/** Auto-complete: how long a card takes to fly to its foundation. */
const FINISH_FLIGHT_MS = 350;
/** Auto-complete: the pause between two cards, shorter when they are many. */
const finishStaggerMs = (cards: number) => Math.min(110, 3000 / cards);

/** Auto-complete being shown, one card at a time. */
interface Finish {
  start: SolBoard;
  steps: SolFinishStep[];
  /** Cards already sent to the foundations. */
  done: number;
}

/** Cards drawn on each foundation while auto-complete runs: those still flying must not disappear. */
const FLYING_CARDS = 8;

/**
 * Shows auto-complete: the board it leaves comes at once, already complete,
 * so its cards are played again from the board before.
 */
function useFinish(board: SolBoard) {
  const table = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(board);
  const [finish, setFinish] = useState<Finish | null>(null);
  // While rendering, not in an effect: the complete board must never flash.
  if (board !== seen) {
    setSeen(board);
    if (!board.autoPlayed) setFinish(null);
    else if (!seen.autoPlayed && !reducedMotion()) setFinish({ start: seen, steps: solFinishSteps(seen), done: 0 });
  }

  const startedAt = useRef(0);
  /** Where the card leaving now was. */
  const origin = useRef<DOMRect | null>(null);
  useEffect(() => {
    if (!finish) return;
    const { steps, done } = finish;
    if (done === 0) startedAt.current = performance.now();
    if (done === steps.length) {
      const timer = setTimeout(() => setFinish(null), FINISH_FLIGHT_MS);
      return () => clearTimeout(timer);
    }
    // From the start, so that the delays of the timers don't add up.
    const at = startedAt.current + (done + 1) * finishStaggerMs(steps.length);
    const timer = setTimeout(() => {
      const { card, from } = steps[done];
      const el =
        table.current?.querySelector(`[data-card="${card}"]`) ?? table.current?.querySelector(`[data-pile="${from}"]`);
      origin.current = el?.getBoundingClientRect() ?? null;
      playSound('card', 0, 0.5);
      setFinish({ ...finish, done: done + 1 });
    }, at - performance.now());
    return () => clearTimeout(timer);
  }, [finish]);

  useLayoutEffect(() => {
    if (!finish?.done || !origin.current) return;
    const el = table.current?.querySelector(`[data-card="${finish.steps[finish.done - 1].card}"]`);
    if (!el) return;
    const to = el.getBoundingClientRect();
    const { left, top } = origin.current;
    origin.current = null;
    el.animate([{ transform: `translate(${left - to.left}px, ${top - to.top}px)` }, { transform: 'none' }], {
      duration: FINISH_FLIGHT_MS,
      easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
    });
  }, [finish]);

  const shown = !finish ? board : finish.done === 0 ? finish.start : finish.steps[finish.done - 1].board;
  return { table, finish, shown };
}

/** The pile under the pointer (the dragged cards don't catch it). */
function pileAt(x: number, y: number): SolPile | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const pile = (el as HTMLElement).closest<HTMLElement>('[data-pile]')?.dataset.pile;
    if (pile) return pile;
  }
  return null;
}

/** The race at the top, then your board (spectators see only the race: the boards would give the deal away). */
export function SolitaireTable({ view, name, tagYou = false, disabled, onMove, tick, extra, actions, onBusy }: Props) {
  const timeLeft = useCountdown(view.timeLeft, tick);
  const me = Math.max(0, view.me);
  const other = 1 - me;
  // Alone (single-player mode) there's no race, only your progress.
  const alone = view.progress.length === 1;
  // The race waits for the cards of auto-complete, like the end screen.
  const { shown: ended, onBusy: onBoardBusy } = useEndShown(view.winners !== null);
  const progress = useHeld(view.progress, view.winners !== null && !ended);
  // Passed on at once, not from a state: the end screen would show before.
  const reportBusy = useCallback(
    (busy: boolean) => {
      onBoardBusy(busy);
      onBusy?.(busy);
    },
    [onBoardBusy, onBusy],
  );
  const mine = progress[me];
  return (
    <div className="sol-area">
      {!alone && (
        <Seats
          seats={[me, other].map((i) => {
            const p = progress[i];
            return {
              id: view.players[i],
              color: i === 0 ? 'var(--x)' : 'var(--o)',
              won: ended && view.winners?.includes(i),
              value: (
                <>
                  {p.stuck && <Flag size={14} aria-label={t`No moves`} />}
                  {p.foundations}/{SOL_CARDS}
                </>
              ),
              valueLabel: t`Progress`,
              tag: <span className="muted">{plural(p.score, { one: '# point', other: '# points' })}</span>,
              progress: p.foundations / SOL_CARDS,
            };
          })}
          name={name}
          you={tagYou ? view.players[view.me] : null}
        />
      )}
      {extra}
      <p className="status with-icon sol-status">
        {view.draw === 1 ? t`Draw: 1 card` : t`Draw: 3 cards`}
        <TimerChip
          seconds={timeLeft}
          label={view.minutes !== null ? t`Time left` : t`Time to complete the foundations`}
        />
      </p>
      {alone && (
        <p className="hint">
          <span title={t`Progress`}>
            {mine.foundations}/{SOL_CARDS}
          </span>{' '}
          · {plural(mine.score, { one: '# point', other: '# points' })}
        </p>
      )}

      {view.board ? (
        <SolitaireBoard
          view={view}
          board={view.board}
          name={name}
          disabled={disabled}
          onMove={onMove}
          actions={actions}
          onBusy={reportBusy}
        />
      ) : (
        <p className="sol-notice">{t`Players' cards stay hidden from spectators: follow the race with the bars.`}</p>
      )}
    </div>
  );
}

interface BoardProps {
  view: SolitaireView;
  board: SolBoard;
  name: (id: PlayerId) => string;
  disabled: boolean;
  onMove: (move: SolMove) => void;
  actions?: ReactNode;
  onBusy?: (busy: boolean) => void;
}

/** Your board (stock, waste, foundations, tableau) and the quick commands. */
function SolitaireBoard({ view, board, name, disabled, onMove, actions, onBusy }: BoardProps) {
  const { table, finish, shown: b } = useFinish(board);
  const busy = finish !== null;
  useReportBusy(busy, onBusy);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<
    (Pick & { x: number; y: number; id: number; offX: number; offY: number; moved: boolean }) | null
  >(null);
  const lastTap = useRef<{ key: string; at: number } | null>(null);
  const over = view.winners !== null;
  const locked = disabled || over;

  // A move on your board: what was picked up may not be there any more
  // (the opponent's moves, which also send a new view, leave it alone).
  useEffect(() => setPicked(null), [b.moves]);

  function send(move: SolMove) {
    if (locked) return;
    if (move.type === 'draw') playSound('flip');
    else if (move.type === 'finish' && reducedMotion()) playSound('match');
    else if (move.type === 'move' || move.type === 'undo') playSound('card');
    setPicked(null);
    lastTap.current = null;
    onMove(move);
  }

  /** Moves the picked cards onto `to`, if they fit. */
  function moveTo(p: Pick, to: SolPile): boolean {
    const target = to.startsWith('f') ? 'f' : to;
    if (!solCanMove(b, p.from, target, p.count)) return false;
    send({ type: 'move', from: p.from, to: target, count: p.count });
    return true;
  }

  /** A double tap: the cards go to their foundation, or to the first column they fit. */
  function auto(p: Pick) {
    const to = solAutoTarget(b, p.from, p.count);
    if (to) send({ type: 'move', from: p.from, to, count: p.count });
    else setPicked(null);
  }

  /** A tap on cards that can be picked up. */
  function tapCards(p: Pick) {
    const key = `${p.from}:${p.count}`;
    const now = Date.now();
    if (lastTap.current?.key === key && now - lastTap.current.at < DOUBLE_TAP_MS) {
      lastTap.current = null;
      auto(p);
      return;
    }
    lastTap.current = { key, at: now };
    if (picked) {
      if (picked.from === p.from && picked.count === p.count) return setPicked(null);
      if (picked.from !== p.from && moveTo(picked, p.from)) return;
    }
    setPicked(p);
  }

  /** A tap on a pile with nothing to pick up there (an empty column or foundation). */
  function tapPile(pile: SolPile) {
    if (locked || !picked) return;
    if (!moveTo(picked, pile)) setPicked(null);
  }

  function down(e: ReactPointerEvent<HTMLElement>, p: Pick) {
    if (locked || e.button !== 0) return;
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = {
      ...p,
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      offX: e.clientX - r.left,
      offY: e.clientY - r.top,
      moved: false,
    };
  }

  function move(e: ReactPointerEvent<HTMLElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_SLOP) return;
    p.moved = true;
    setDrag({
      from: p.from,
      count: p.count,
      cards: cardsOf(b, p),
      x: e.clientX,
      y: e.clientY,
      offX: p.offX,
      offY: p.offY,
    });
  }

  // Taps are handled on pointerup: a double tap may come as a single click on touch screens.
  function up(e: ReactPointerEvent<HTMLElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    setDrag(null);
    if (!p.moved) return tapCards(p);
    const to = pileAt(e.clientX, e.clientY);
    if (to && to !== p.from && moveTo(p, to)) return;
    setPicked(null);
  }

  function cancel() {
    press.current = null;
    setDrag(null);
  }

  /** Pointer handlers of cards that can be picked up (`count` from the top of `from`). */
  const grab = (from: SolPile, count: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => down(e, { from, count }),
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: cancel,
  });

  const isPicked = (from: SolPile, index: number, length: number) => {
    const p = drag ?? picked;
    return p !== null && p.from === from && index >= length - p.count;
  };
  const dragging = (from: SolPile, index: number, length: number) =>
    drag !== null && drag.from === from && index >= length - drag.count;

  const other = 1 - Math.max(0, view.me);
  const wasteShown = b.waste.slice(-view.draw);
  const upGap = (n: number) => (n > 9 ? 0.22 : 0.3);

  let notice: string | null = null;
  if (!over && view.me >= 0) {
    if (view.stuck) notice = t`You said you have no more moves: if you find one, go ahead and play it.`;
    else if (view.progress[other]?.stuck)
      notice = t`${ph({ name: name(view.players[other]) })} has no more moves: keep playing!`;
  }

  return (
    <>
      <div ref={table} className={`sol-table ${locked ? 'locked' : ''} ${finish ? 'finishing' : ''}`}>
        <div className="sol-top">
          <Button
            className="sol-slot sol-stock"
            data-pile="s"
            onClick={() => send({ type: 'draw' })}
            disabled={locked || (b.stock.length === 0 && b.waste.length === 0)}
            aria-label={
              b.stock.length > 0 ? t`Draw from the deck (${ph({ n: b.stock.length })} cards)` : t`Turn the waste over`
            }
          >
            {b.stock.length > 0 ? <CardBack /> : <RotateCcw className="sol-recycle" aria-hidden />}
            {b.stock.length > 0 && <span className="sol-count">{b.stock.length}</span>}
          </Button>
          <div className="sol-slot sol-waste" data-pile="w" style={{ '--fan': wasteShown.length } as CSSProperties}>
            {wasteShown.map((c, i) => {
              const top = i === wasteShown.length - 1;
              return (
                <CardFace
                  key={c}
                  card={c}
                  data-card={c}
                  className={`${top ? 'grab' : ''} ${top && isPicked('w', 0, 1) ? 'picked' : ''} ${top && dragging('w', 0, 1) ? 'lifted' : ''}`}
                  style={{ '--i': i } as CSSProperties}
                  {...(top ? grab('w', 1) : {})}
                />
              );
            })}
          </div>
          {b.foundations.map((n, suit) => {
            const pile = `f${suit}`;
            const drawn = Math.min(n, finish ? FLYING_CARDS : 2);
            return (
              <div
                key={suit}
                className="sol-slot sol-foundation"
                data-pile={pile}
                onClick={() => n === 0 && tapPile(pile)}
              >
                {n === 0 && (
                  <span className="sol-card sol-empty" aria-label={t`Empty foundation`}>
                    {SUITS[suit]}
                  </span>
                )}
                {Array.from({ length: drawn }, (_, i) => {
                  const rank = n - drawn + i;
                  const c = suit * 13 + rank;
                  // Above the other piles while it flies, and the last to leave above the others.
                  const style = finish ? { zIndex: rank + 1 } : undefined;
                  if (rank < n - 1) return <CardFace key={c} card={c} data-card={c} style={style} />;
                  return (
                    <CardFace
                      key={c}
                      card={c}
                      data-card={c}
                      className={`grab ${isPicked(pile, 0, 1) ? 'picked' : ''} ${dragging(pile, 0, 1) ? 'lifted' : ''}`}
                      style={style}
                      {...grab(pile, 1)}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="sol-tableau">
          {b.tableau.map((col, i) => {
            const pile = `t${i}`;
            const gap = upGap(col.up.length);
            // Auto-complete empties the columns, but the table keeps its height until the end.
            const tall = finish?.start.tableau[i] ?? col;
            const height = tall.down.length * 0.14 + Math.max(0, tall.up.length - 1) * upGap(tall.up.length);
            return (
              <div
                key={i}
                className="sol-column"
                data-pile={pile}
                style={{ '--h': height } as CSSProperties}
                onClick={() => col.up.length === 0 && tapPile(pile)}
              >
                {col.down.length + col.up.length === 0 && <span className="sol-card sol-empty">K</span>}
                {col.down.map((_, j) => (
                  <CardBack key={`d${j}`} style={{ '--y': j * 0.14 } as CSSProperties} />
                ))}
                {col.up.map((c, j) => {
                  const count = col.up.length - j;
                  return (
                    <CardFace
                      key={c}
                      card={c}
                      data-card={c}
                      className={`grab ${isPicked(pile, j, col.up.length) ? 'picked' : ''} ${dragging(pile, j, col.up.length) ? 'lifted' : ''}`}
                      style={{ '--y': col.down.length * 0.14 + j * gap } as CSSProperties}
                      {...grab(pile, count)}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {view.me >= 0 && !over && (
        <div className="sol-actions">
          <Button className="btn" onClick={() => send({ type: 'undo' })} disabled={locked || !view.canUndo}>
            <Undo2 size={18} /> {t`Undo move`}
          </Button>
          {view.canFinish && (
            <Button className="btn primary" onClick={() => send({ type: 'finish' })} disabled={locked}>
              <WandSparkles size={18} /> {t`Auto-complete`}
            </Button>
          )}
          {/* Alone, giving up is up to the game (e.g. "Give up"). */}
          {view.progress.length > 1 && (
            <Button className="btn" onClick={() => send({ type: 'stuck' })} disabled={locked || view.stuck}>
              <Flag size={18} /> {t`No more moves`}
            </Button>
          )}
          {actions}
        </div>
      )}
      <p className="sol-notice" aria-live="polite">
        {notice}
      </p>

      {drag && (
        <div className="sol-ghost" style={{ left: drag.x - drag.offX, top: drag.y - drag.offY }} aria-hidden>
          {drag.cards.map((c, j) => (
            <CardFace key={c} card={c} style={{ '--y': j * upGap(drag.count) } as CSSProperties} />
          ))}
        </div>
      )}
    </>
  );
}
