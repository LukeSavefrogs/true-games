import { plural, t } from '@lingui/core/macro';
import {
  BLOCK_PUZZLE_PIECES,
  BLOCK_PUZZLE_SIZES,
  blockPuzzleCanPlace,
  blockPuzzleFits,
  blockPuzzleHasBoxes,
  blockPuzzlePlace,
  blockPuzzleStart,
  type BlockPuzzleSize,
  type BlockPuzzleState,
} from '@veroplay/shared';
import { RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate } from 'react-router';
import { Choice } from '../../components/ui/Choice';
import { playSound, reducedMotion } from '../../audio';
import { EndScreen } from '../../components/EndScreen';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { SuspendedGuard } from '../../components/SuspendedGuard';
import { usePointerDrag } from '../../components/usePointerDrag';
import { gameCovered } from '../../components/dialogOpen';
import { locale } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { BlockPuzzleBoard, PieceView } from './BlockPuzzleBoard';
import {
  blockPuzzleResult,
  readBest,
  readSaved,
  readSize,
  SAVED_KEY,
  saveBest,
  saveSize,
  store,
  type Saved,
} from './saved';
import { Button } from '../../components/ui/Button';
import { useEndShown } from '../../components/useEndShown';
import { useOwnClock } from '../matchClock';
import './blockpuzzle.css';

/** Play time counts only this long after a move: a game left open isn't played. */
const IDLE_MS = 30_000;
/** How long the cleared blocks take to fade away. */
const CLEAR_MS = 520;
/** The board stays in sight for a moment before the end screen comes. */
const END_DELAY_MS = 900;
/** With a finger, a dragged piece floats this far above it (px), so the finger doesn't hide it. */
const TOUCH_LIFT = 56;

const formatScore = (n: number) => new Intl.NumberFormat(locale()).format(n);

export function BlockPuzzleLocal() {
  const navigate = useNavigate();
  return (
    // Playing ends the games left halfway in other games, once confirmed; its own stays.
    <SuspendedGuard gameId="blockpuzzle" onCancel={() => navigate('/game/blockpuzzle')}>
      <BlockPuzzleApp />
    </SuspendedGuard>
  );
}

function BlockPuzzleApp() {
  // A game left halfway starts again at once; otherwise the board is chosen first.
  const [game, setGame] = useState<{ saved: Saved | null; size: BlockPuzzleSize; key: number } | null>(() => {
    const saved = readSaved();
    return saved ? { saved, size: saved.state.size, key: 0 } : null;
  });
  const [size, setSize] = useState(readSize);
  const [best, setBest] = useState(readBest);

  if (!game) {
    const choose = (s: BlockPuzzleSize) => {
      setSize(s);
      saveSize(s);
    };
    return (
      <div className="game-area">
        <div className="card stack center bp-setup">
          <h2>{t`Solo game`}</h2>
          <p className="hint">{t({ message: 'Board', context: 'block puzzle' })}</p>
          <Choice
            label={t({ message: 'Board', context: 'block puzzle' })}
            options={BLOCK_PUZZLE_SIZES.map((s) => ({
              value: s,
              label: (
                <>
                  {s}×{s}
                </>
              ),
            }))}
            value={size}
            onChange={choose}
          />
          <p className="hint">
            {blockPuzzleHasBoxes(size)
              ? t`Full rows, columns and 3×3 boxes are cleared.`
              : t`Full rows and columns are cleared.`}
          </p>
          {best[size] > 0 && (
            <p className="hint with-icon">
              <Trophy size={16} className="bp-trophy" aria-hidden /> {t`Record`}: {formatScore(best[size])}
            </p>
          )}
          <Button className="btn primary" onClick={() => setGame({ saved: null, size, key: Date.now() })}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <BlockPuzzleGame
      key={game.key}
      saved={game.saved}
      size={game.size}
      onAgain={() => setGame({ saved: null, size: game.size, key: Date.now() })}
      onSetup={() => {
        setBest(readBest());
        setGame(null);
      }}
    />
  );
}

/** Where a dragged piece is aimed: its top-left corner on the board. */
interface Aim {
  x: number;
  y: number;
}

interface GameProps {
  saved: Saved | null;
  size: BlockPuzzleSize;
  /** A new game on the same board. */
  onAgain: () => void;
  /** Back to the choice of the board. */
  onSetup: () => void;
}

function BlockPuzzleGame({ saved, size, onAgain, onSetup }: GameProps) {
  const [state, setState] = useState<BlockPuzzleState>(() => saved?.state ?? blockPuzzleStart(size));
  const [record] = useState(() => readBest()[size]);
  const [newRecord, setNewRecord] = useState(false);
  const { shown: showEnd } = useEndShown(state.over, END_DELAY_MS);
  /** The tray piece picked with a tap, to place with a tap on the board. */
  const [selected, setSelected] = useState<number | null>(null);
  /** The cell under the mouse, while a piece is picked. */
  const [hover, setHover] = useState<number | null>(null);
  const [clearing, setClearing] = useState<{ cells: number[]; key: number } | null>(null);
  const [placed, setPlaced] = useState<{ cells: number[]; key: number } | null>(null);
  const [gain, setGain] = useState<{ points: number; lines: number; streak: number; key: number } | null>(null);
  const [shake, setShake] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const seconds = useRef(saved?.seconds ?? 0);
  useOwnClock(() => seconds.current);
  const lastMove = useRef(0);
  // A new game replaces the saved one only from its first move, so opening
  // the page by mistake never loses anything.
  const moved = useRef(!!saved);
  const latest = useRef(state);
  latest.current = state;
  /** How the current drag started: a finger lifts the piece above it. */
  const touch = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  function save(s: BlockPuzzleState) {
    if (!moved.current) return;
    store(SAVED_KEY, s.over ? null : JSON.stringify({ state: s, seconds: seconds.current } satisfies Saved));
  }

  // The clock: one second at a time while playing, kept with the game.
  useEffect(() => {
    const timer = setInterval(() => {
      const s = latest.current;
      if (s.over || document.hidden || gameCovered() || Date.now() - lastMove.current > IDLE_MS) return;
      seconds.current++;
      if (seconds.current % 5 === 0) save(s);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Ended from another tab (playing another game there): no more saves or reports.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_KEY && e.newValue === null && moved.current && !latest.current.over) {
        moved.current = false;
        onSetup();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /** Reports a game that ended (or was left) and keeps its record. */
  function finish(s: BlockPuzzleState) {
    if (!moved.current) return false;
    reportSolo(blockPuzzleResult(s, seconds.current));
    // The first game on a board sets its record without celebrating it.
    const before = readBest()[s.size];
    return saveBest(s.size, s.score) && before > 0;
  }

  /** Places the piece of tray slot `slot` at column x, row y; false if it doesn't fit. */
  function place(slot: number, x: number, y: number) {
    const s = latest.current;
    const move = blockPuzzlePlace(s, slot, x, y);
    if (!move) return false;
    const next = move.state;
    moved.current = true;
    lastMove.current = Date.now();
    setSelected(null);
    setHover(null);
    const key = Date.now();
    setPlaced({ cells: move.placed, key });
    const lines = next.lines - s.lines;
    playSound('wood');
    if (lines) {
      playSound('match', 90, lines > 1 || next.streak > 1 ? 0.8 : 0.6);
      setClearing({ cells: move.cleared.cells, key });
      later(() => setClearing((c) => (c?.key === key ? null : c)), reducedMotion() ? 0 : CLEAR_MS);
    }
    setGain({ points: move.points, lines, streak: next.streak, key });
    latest.current = next;
    setState(next);
    save(next);
    if (next.over) setNewRecord(finish(next));
    return true;
  }

  const { drag, start, justDragged } = usePointerDrag<number, number, Aim>({
    pick: (slot) => slot,
    resolve: (px, py, slot) => aimAt(px, py, slot),
    drop: (aim, slot) => place(slot, aim.x, aim.y),
  });

  /** Where the dragged piece's top-left corner lands (in px on the screen), from the pointer. */
  function floatAt(px: number, py: number, piece: number) {
    const rect = board.current?.getBoundingClientRect();
    const cell = rect ? rect.width / size : 32;
    const p = BLOCK_PUZZLE_PIECES[piece];
    return {
      left: px - (p.w * cell) / 2,
      top: touch.current ? py - p.h * cell - TOUCH_LIFT : py - (p.h * cell) / 2,
      cell,
    };
  }

  /** The cell a dragged piece would go to, if it fits there. */
  function aimAt(px: number, py: number, slot: number): Aim | null {
    const s = latest.current;
    const piece = s.tray[slot];
    const rect = board.current?.getBoundingClientRect();
    if (piece == null || !rect) return null;
    const { left, top, cell } = floatAt(px, py, piece);
    const x = Math.round((left - rect.left) / cell);
    const y = Math.round((top - rect.top) / cell);
    return blockPuzzleFits(s, piece, x, y) ? { x, y } : null;
  }

  /** The top-left corner that puts a piece's middle on a cell, kept inside the board. */
  function anchorOn(cell: number, piece: number): Aim {
    const p = BLOCK_PUZZLE_PIECES[piece];
    const cx = cell % size;
    const cy = Math.floor(cell / size);
    return {
      x: Math.min(Math.max(cx - Math.floor((p.w - 1) / 2), 0), size - p.w),
      y: Math.min(Math.max(cy - Math.floor((p.h - 1) / 2), 0), size - p.h),
    };
  }

  function tapCell(cell: number) {
    if (selected === null || state.tray[selected] == null) return;
    const { x, y } = anchorOn(cell, state.tray[selected]);
    if (!place(selected, x, y)) {
      setShake(true);
      later(() => setShake(false), 400);
    }
  }

  // Keyboard: 1, 2, 3 pick a piece, the arrows move it on the board, Enter or Space puts it there, Esc lets it go.
  const keys = useRef({ selected, hover, state, tapCell });
  keys.current = { selected, hover, state, tapCell };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || gameCovered()) return;
      const { selected: sel, hover: at, state: s, tapCell: put } = keys.current;
      if (s.over) return;
      const slot = ['1', '2', '3'].indexOf(e.key);
      if (slot >= 0) {
        if (s.tray[slot] == null) return;
        setSelected((cur) => (cur === slot ? null : slot));
        setHover((h) => h ?? Math.floor((s.size * s.size) / 2));
      } else if (e.key === 'Escape' && sel !== null) {
        setSelected(null);
      } else if (sel !== null && e.key.startsWith('Arrow')) {
        const c = at ?? Math.floor((s.size * s.size) / 2);
        const x = c % s.size;
        const y = Math.floor(c / s.size);
        const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const nx = Math.min(Math.max(x + dx, 0), s.size - 1);
        const ny = Math.min(Math.max(y + dy, 0), s.size - 1);
        setHover(ny * s.size + nx);
      } else if (sel !== null && (e.key === 'Enter' || e.key === ' ')) {
        // A focused tray button would also take Enter as a click.
        if ((e.target as HTMLElement).closest?.('.bp-slot')) return;
        put(at ?? Math.floor((s.size * s.size) / 2));
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function tapPiece(slot: number) {
    if (justDragged() || state.over) return;
    setSelected((s) => (s === slot ? null : slot));
  }

  // The preview: the dragged piece where it would land, or the picked one under the mouse.
  let aimed: { piece: number; at: Aim; fits: boolean } | null = null;
  if (drag?.target && state.tray[drag.item] != null) {
    aimed = { piece: state.tray[drag.item]!, at: drag.target, fits: true };
  } else if (!drag && selected !== null && hover !== null && state.tray[selected] != null) {
    const piece = state.tray[selected]!;
    const at = anchorOn(hover, piece);
    aimed = { piece, at, fits: blockPuzzleFits(state, piece, at.x, at.y) };
  }
  let ghost: { cells: number[]; fits: boolean } | null = null;
  let willClear: number[] = [];
  if (aimed) {
    const p = BLOCK_PUZZLE_PIECES[aimed.piece];
    ghost = { cells: p.cells.map(([dx, dy]) => (aimed.at.y + dy) * size + aimed.at.x + dx), fits: aimed.fits };
    if (aimed.fits) {
      const slot = drag ? drag.item : selected!;
      willClear = blockPuzzlePlace(state, slot, aimed.at.x, aimed.at.y)?.cleared.cells ?? [];
    }
  }

  /** A new game: the one in progress ends, counting for the missions. */
  function newGame() {
    setConfirmNew(false);
    const s = latest.current;
    if (moved.current && !s.over) {
      finish(s);
      store(SAVED_KEY, null);
    }
    onSetup();
  }

  const best = Math.max(record, state.score);
  const floating = drag && state.tray[drag.item] != null ? floatAt(drag.x, drag.y, state.tray[drag.item]!) : null;
  return (
    <div className="game-area bp-area">
      <div className="card bp-bar">
        <span className="bp-score">
          {t`Points`} <b>{formatScore(state.score)}</b>
          {gain && gain.points > 0 && (
            <span key={gain.key} className="bp-gain" aria-hidden>
              +{formatScore(gain.points)}
            </span>
          )}
        </span>
        <span className="with-icon">
          <Trophy size={16} className="bp-trophy" aria-hidden /> {t`Record`} <b>{formatScore(best)}</b>
        </span>
      </div>

      <div className="bp-board-wrap">
        <BlockPuzzleBoard
          state={state}
          ghost={ghost}
          willClear={willClear}
          clearing={clearing}
          placed={placed}
          boardRef={board}
          onHover={selected !== null ? setHover : undefined}
          onCell={tapCell}
          label={t`${size}×${size} board: ${formatScore(state.score)} points`}
        />
        {gain && gain.lines > 0 && (
          <div key={gain.key} className="bp-combo" aria-live="polite">
            {gain.lines > 1 && <span>{t`Combo ×${gain.lines}`}</span>}
            {gain.streak > 1 && <span>{t`Streak ${gain.streak}`}</span>}
            {gain.lines === 1 && gain.streak <= 1 && <span>{t`Great!`}</span>}
          </div>
        )}
      </div>

      <div className="card bp-tray" role="group" aria-label={t`Pieces to place`}>
        {state.tray.map((piece, slot) => {
          if (piece == null) return <span key={slot} className="bp-slot" />;
          const fits = blockPuzzleCanPlace(state, piece);
          const dragging = drag?.item === slot;
          return (
            <Button
              key={slot}
              className={`bp-slot${selected === slot ? ' bp-selected' : ''}${fits ? '' : ' bp-no-room'}${dragging ? ' bp-dragging' : ''}${selected === slot && shake ? ' bp-shake' : ''}`}
              aria-pressed={selected === slot}
              aria-label={plural(BLOCK_PUZZLE_PIECES[piece].cells.length, {
                one: 'Piece of # block',
                other: 'Piece of # blocks',
              })}
              disabled={state.over}
              onPointerDown={(e: ReactPointerEvent) => {
                touch.current = e.pointerType !== 'mouse';
                start(e, slot);
              }}
              onClick={() => tapPiece(slot)}
            >
              <PieceView piece={piece} />
            </Button>
          );
        })}
      </div>
      <p className="hint bp-hint">
        {t`Drag a piece onto the board, or tap it and then tap where to put it. Fill rows and columns to clear them!`}
      </p>
      <div className="bp-actions">
        <Button
          className="btn"
          onClick={() => (moved.current && !state.over ? setConfirmNew(true) : newGame())}
          disabled={state.over}
        >
          <RotateCcw size={18} /> {t`New game`}
        </Button>
      </div>

      {floating && drag && (
        <PieceView
          piece={state.tray[drag.item]!}
          className={`bp-floating${drag.target ? '' : ' bp-floating-off'}`}
          style={
            {
              left: floating.left,
              top: floating.top,
              '--bp-cell': `${floating.cell}px`,
            } as CSSProperties
          }
        />
      )}

      {showEnd && (
        <EndScreen
          outcome={newRecord ? 'win' : 'loss'}
          title={newRecord ? t`New record!` : t`No room left`}
          detail={`${plural(state.score, { one: '# point', other: '# points' })} · ${plural(state.lines, { one: '# line cleared', other: '# lines cleared' })}`}
          rematch={
            <Button className="btn primary" onClick={onAgain}>
              <RotateCcw size={18} /> {t`New game`}
            </Button>
          }
        >
          <Button className="btn" onClick={onSetup}>
            {t`Change board`}
          </Button>
        </EndScreen>
      )}

      <LeaveGameDialog
        open={confirmNew}
        onLeave={newGame}
        onStay={() => setConfirmNew(false)}
        title={t`Start a new game?`}
        message={t`The game in progress ends and counts for the missions with the points you made (${formatScore(state.score)}).`}
        hint={null}
        leaveLabel={t`New game`}
      />
    </div>
  );
}
