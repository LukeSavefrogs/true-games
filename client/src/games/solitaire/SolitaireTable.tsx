import { ph, plural, t } from '@lingui/core/macro';
import {
  solAutoTarget,
  solCanMove,
  SOL_CARDS,
  type PlayerId,
  type SolBoard,
  type SolCard,
  type SolitaireView,
  type SolMove,
  type SolPile,
} from '@veroplay/shared';
import { Flag, RotateCcw, Undo2, WandSparkles } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { playSound } from '../../audio';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { CardBack, CardFace, SUITS } from './SolitaireCard';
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
  /** Extra buttons next to "Annulla mossa" while playing (e.g. "Abbandona" alone). */
  actions?: ReactNode;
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

/** The pile under the pointer (the dragged cards don't catch it). */
function pileAt(x: number, y: number): SolPile | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const pile = (el as HTMLElement).closest<HTMLElement>('[data-pile]')?.dataset.pile;
    if (pile) return pile;
  }
  return null;
}

/** The race at the top, then your board (spectators see only the race: the boards would give the deal away). */
export function SolitaireTable({ view, name, tagYou = false, disabled, onMove, tick, extra, actions }: Props) {
  const timeLeft = useCountdown(view.timeLeft, tick);
  const me = Math.max(0, view.me);
  const other = 1 - me;
  // Alone (single-player mode) there's no race, only your progress.
  const racers = view.progress.length > 1 ? [me, other] : [me];
  const label = (i: number) => {
    const id = view.players[i];
    return tagYou && i === view.me ? t`${ph({ name: name(id) })} (tu)` : name(id);
  };
  return (
    <div className="sol-area">
      <div className="sol-race" aria-label={t`Avanzamento`}>
        {racers.map((i) => {
          const p = view.progress[i];
          return (
            <div
              key={i}
              className={`sol-racer ${i === me && view.me >= 0 ? 'you' : ''} ${view.winners?.includes(i) ? 'won' : ''}`}
            >
              <span className="sol-racer-name">
                {label(i)}
                {p.stuck && <Flag size={14} aria-label={t`Senza mosse`} />}
              </span>
              <span
                className="sol-bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={SOL_CARDS}
                aria-valuenow={p.foundations}
              >
                <span style={{ width: `${(p.foundations / SOL_CARDS) * 100}%` }} />
              </span>
              <span className="sol-racer-stats">
                <b>{p.foundations}</b>/{SOL_CARDS} · {plural(p.score, { one: '# punto', other: '# punti' })}
              </span>
            </div>
          );
        })}
      </div>
      {extra}
      <p className="status with-icon sol-status">
        {view.draw === 1 ? t`Pescata: 1 carta` : t`Pescata: 3 carte`}
        <TimerChip
          seconds={timeLeft}
          label={view.minutes !== null ? t`Tempo rimasto` : t`Tempo per completare le scale`}
        />
      </p>

      {view.board ? (
        <SolitaireBoard
          view={view}
          board={view.board}
          name={name}
          disabled={disabled}
          onMove={onMove}
          actions={actions}
        />
      ) : (
        <p className="sol-notice">{t`Le carte dei giocatori restano nascoste a chi guarda: segui la gara dalle barre.`}</p>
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
}

/** Your board (stock, waste, foundations, tableau) and the quick commands. */
function SolitaireBoard({ view, board: b, name, disabled, onMove, actions }: BoardProps) {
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
    else if (move.type === 'finish') playSound('match');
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
    if (view.stuck) notice = t`Hai detto di non avere più mosse: se ne trovi una, giocala pure.`;
    else if (view.progress[other]?.stuck)
      notice = t`${ph({ name: name(view.players[other]) })} non ha più mosse: continua a giocare!`;
  }

  return (
    <>
      <div className={`sol-table ${locked ? 'locked' : ''}`}>
        <div className="sol-top">
          <button
            type="button"
            className="sol-slot sol-stock"
            data-pile="s"
            onClick={() => send({ type: 'draw' })}
            disabled={locked || (b.stock.length === 0 && b.waste.length === 0)}
            aria-label={
              b.stock.length > 0 ? t`Pesca dal mazzo (${ph({ n: b.stock.length })} carte)` : t`Rigira gli scarti`
            }
          >
            {b.stock.length > 0 ? <CardBack /> : <RotateCcw className="sol-recycle" aria-hidden />}
            {b.stock.length > 0 && <span className="sol-count">{b.stock.length}</span>}
          </button>
          <div className="sol-slot sol-waste" data-pile="w" style={{ '--fan': wasteShown.length } as CSSProperties}>
            {wasteShown.map((c, i) => {
              const top = i === wasteShown.length - 1;
              return (
                <CardFace
                  key={c}
                  card={c}
                  className={`${top ? 'grab' : ''} ${top && isPicked('w', 0, 1) ? 'picked' : ''} ${top && dragging('w', 0, 1) ? 'lifted' : ''}`}
                  style={{ '--i': i } as CSSProperties}
                  {...(top ? grab('w', 1) : {})}
                />
              );
            })}
          </div>
          {b.foundations.map((n, suit) => {
            const pile = `f${suit}`;
            return (
              <div
                key={suit}
                className="sol-slot sol-foundation"
                data-pile={pile}
                onClick={() => n === 0 && tapPile(pile)}
              >
                {n > 1 && <CardFace card={suit * 13 + n - 2} />}
                {n > 0 ? (
                  <CardFace
                    card={suit * 13 + n - 1}
                    className={`grab ${isPicked(pile, 0, 1) ? 'picked' : ''} ${dragging(pile, 0, 1) ? 'lifted' : ''}`}
                    {...grab(pile, 1)}
                  />
                ) : (
                  <span className="sol-card sol-empty" aria-label={t`Scala vuota`}>
                    {SUITS[suit]}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="sol-tableau">
          {b.tableau.map((col, i) => {
            const pile = `t${i}`;
            const gap = upGap(col.up.length);
            const height = col.down.length * 0.14 + Math.max(0, col.up.length - 1) * gap;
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
          <button className="btn" onClick={() => send({ type: 'undo' })} disabled={locked || !view.canUndo}>
            <Undo2 size={18} /> {t`Annulla mossa`}
          </button>
          {view.canFinish && (
            <button className="btn primary" onClick={() => send({ type: 'finish' })} disabled={locked}>
              <WandSparkles size={18} /> {t`Completamento automatico`}
            </button>
          )}
          {/* Alone, giving up is up to the game (e.g. "Abbandona"). */}
          {view.progress.length > 1 && (
            <button className="btn" onClick={() => send({ type: 'stuck' })} disabled={locked || view.stuck}>
              <Flag size={18} /> {t`Non ho più mosse`}
            </button>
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
