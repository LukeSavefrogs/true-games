import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  BLOCKS_HIDDEN,
  BLOCKS_KINDS,
  BLOCKS_LEVELS,
  BLOCKS_SOFT_POINTS,
  BLOCKS_START_LEVEL,
  blocksFall,
  blocksHardDrop,
  blocksLock,
  blocksPieceCells,
  blocksRotate,
  blocksSetup,
  blocksShift,
  blocksStepMs,
  type BlocksLevel,
  type BlocksLock,
  type BlocksState,
} from '@veroplay/shared';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsDown, Pause, Play, RotateCw, Trophy } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { playSound } from '../../audio';
import { MuteButton } from '../../components/AudioSettings';
import { EndScreen } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { SaveScope, useSaved } from '../saveLocal';
import { BlocksBoard, BlocksPieceView } from './BlocksBoard';
import './blocks.css';

type Controls = 'swipe' | 'buttons';

const CONTROLS_KEY = 'veroplay:blocks-controls';
const BEST_KEY = 'veroplay:blocks-best';

/** How long a piece resting on something can still be moved before it locks. */
const LOCK_MS = 500;
/** Moves that restart that wait, at most, so a piece can't be kept up forever. */
const LOCK_RESETS = 15;
/** How long full rows flash before they go. */
const CLEAR_MS = 280;
/** A held button repeats after this, then at this pace. */
const REPEAT_DELAY_MS = 170;
const REPEAT_MS = 50;

const LEVEL_NAMES: Record<BlocksLevel, MessageDescriptor> = {
  easy: msg`Facile`,
  medium: msg`Medio`,
  hard: msg`Difficile`,
};

const KEYS: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'down',
  ArrowUp: 'rotate',
  x: 'rotate',
  z: 'rotateBack',
  ' ': 'drop',
  a: 'left',
  d: 'right',
  s: 'down',
  w: 'rotate',
};

type Action = 'left' | 'right' | 'down' | 'rotate' | 'rotateBack' | 'drop';

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

const readControls = (): Controls => (localStorage.getItem(CONTROLS_KEY) === 'buttons' ? 'buttons' : 'swipe');

type Best = Record<BlocksLevel, number>;

function readBest(): Best {
  const best: Best = { easy: 0, medium: 0, hard: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as Partial<Best>;
    for (const l of BLOCKS_LEVELS) if (Number.isInteger(saved[l])) best[l] = saved[l] as number;
  } catch {
    // A broken record starts again from zero.
  }
  return best;
}

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

export function BlocksLocal() {
  // A reload brings back the game in progress (see BlocksGame).
  const [level, setLevel] = useSaved<BlocksLevel>('level', 'easy');
  const [controls, setControls] = useState<Controls>(readControls);
  const [playing, setPlaying] = useSaved('playing', false);
  const [best, setBest] = useState(readBest);

  const changeControls = (c: Controls) => {
    localStorage.setItem(CONTROLS_KEY, c);
    setControls(c);
  };

  /** Saves a finished game's score; whether it's a new record. */
  const finish = (lvl: BlocksLevel, score: number) => {
    const before = readBest();
    if (score <= before[lvl]) return false;
    const after = { ...before, [lvl]: score };
    localStorage.setItem(BEST_KEY, JSON.stringify(after));
    setBest(after);
    return true;
  };

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center blocks-setup">
          <h2>{t`Partita in solitaria`}</h2>
          <p className="hint">{t`Difficoltà`}</p>
          <div className="segmented" role="group" aria-label={t`Difficoltà`}>
            {BLOCKS_LEVELS.map((l) => (
              <button
                key={l}
                className={l === level ? 'active' : ''}
                aria-pressed={l === level}
                onClick={() => setLevel(l)}
              >
                {tr(LEVEL_NAMES[l])}
              </button>
            ))}
          </div>
          <p className="hint">{t`Si parte dal livello ${BLOCKS_START_LEVEL[level]}: i pezzi scendono più veloci a ogni livello.`}</p>
          {best[level] > 0 && (
            <p className="hint with-icon">
              <Trophy size={16} className="blocks-trophy" aria-hidden /> {t`Record`}: {best[level]}
            </p>
          )}
          <p className="hint">{t`Comandi`}</p>
          <ControlsSwitch value={controls} onChange={changeControls} />
          <button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <BlocksGame
        level={level}
        record={best[level]}
        controls={controls}
        onFinish={finish}
        onChange={() => setPlaying(false)}
      />
    </SaveScope>
  );
}

function ControlsSwitch({ value, onChange }: { value: Controls; onChange: (c: Controls) => void }) {
  const names: Record<Controls, string> = { swipe: t`Swipe`, buttons: t`Tasti` };
  return (
    <div className="segmented" role="group" aria-label={t`Comandi`}>
      {(['swipe', 'buttons'] as const).map((c) => (
        <button key={c} className={c === value ? 'active' : ''} aria-pressed={c === value} onClick={() => onChange(c)}>
          {names[c]}
        </button>
      ))}
    </div>
  );
}

interface GameProps {
  level: BlocksLevel;
  /** Best score at this level before this game. */
  record: number;
  controls: Controls;
  /** Saves a finished game; whether it's a new record. */
  onFinish: (level: BlocksLevel, score: number) => boolean;
  onChange: () => void;
}

/** The board with the piece fixed where it is, before its full rows go. */
function withPiece(s: BlocksState): BlocksState {
  const board = s.board.map((r) => r.slice());
  const color = BLOCKS_KINDS.indexOf(s.piece.kind) + 1;
  for (const [x, y] of blocksPieceCells(s.piece)) board[y + BLOCKS_HIDDEN][x] = color;
  return { ...s, board };
}

function BlocksGame({ level, record, controls, onFinish, onChange }: GameProps) {
  const [state, setState] = useSaved<BlocksState>('state', () => blocksSetup(level, newSeed()));
  const current = useRef(state);
  /** Full rows flashing, over the board as it was when the piece locked. */
  const [clearing, setClearing] = useState<{ shown: BlocksState; rows: number[] } | null>(null);
  const clearingRef = useRef(false);
  // A game brought back by a reload (pieces already played) waits paused, for the player to be ready.
  const [paused, setPaused] = useState(() => state.pieces > 0 && !state.over);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [newRecord, setNewRecord] = useSaved('newRecord', false);

  /** When the piece first rested on something, and how many moves restarted that wait. */
  const resting = useRef<{ since: number; resets: number } | null>(null);
  const clock = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Active play time: the time counted so far (saved), and since when it runs. */
  const [savedPlayed, setSavedPlayed] = useSaved('played', 0);
  const played = useRef(savedPlayed);
  const runningSince = useRef<number | null>(pausedRef.current ? null : performance.now());

  const playedNow = () =>
    played.current + (runningSince.current === null ? 0 : performance.now() - runningSince.current);

  const show = (next: BlocksState) => {
    current.current = next;
    setState(next);
    setSavedPlayed(Math.round(playedNow()));
  };

  const stopTime = () => {
    played.current = playedNow();
    runningSince.current = null;
    setSavedPlayed(Math.round(played.current));
  };

  const end = (final: BlocksState) => {
    stopTime();
    clearTimeout(clock.current);
    const seconds = Math.round(played.current / 1000);
    reportSolo({ gameId: 'blocks', level, won: false, score: final.score, seconds });
    setNewRecord(onFinish(level, final.score));
    // Then the end screen plays its jingle (a fanfare for a new record).
    playSound('crash');
  };

  /** Shows a locked piece: its full rows flash first, then the next piece comes. */
  const landed = ({ state: next, cleared }: BlocksLock, before: BlocksState) => {
    resting.current = null;
    if (cleared.length === 0) {
      playSound('place', 0, 0.6);
      show(next);
      if (next.over) end(next);
      else schedule();
      return;
    }
    playSound('match', 0, cleared.length === 4 ? 1 : 0.75);
    clearingRef.current = true;
    current.current = next;
    setClearing({ shown: withPiece(before), rows: cleared });
    clearTimeout(clock.current);
    clock.current = setTimeout(() => {
      clearingRef.current = false;
      setClearing(null);
      show(next);
      if (next.over) end(next);
      else schedule();
    }, CLEAR_MS);
  };
  const landedRef = useRef(landed);
  landedRef.current = landed;

  /** One beat of the clock: the piece falls a row, or locks once it has rested long enough. */
  const tick = () => {
    const s = current.current;
    if (s.over || pausedRef.current || clearingRef.current) return;
    // The rules or another tab pause the game.
    if (document.hidden || dialogOpen()) {
      pauseRef.current();
      return;
    }
    const fell = blocksFall(s);
    if (fell) {
      resting.current = null;
      show(fell);
      schedule();
      return;
    }
    const now = performance.now();
    if (!resting.current) resting.current = { since: now, resets: 0 };
    const left = LOCK_MS - (now - resting.current.since);
    if (left > 0) {
      clock.current = setTimeout(() => tickRef.current(), left);
      return;
    }
    landedRef.current(blocksLock(s), s);
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;

  /** The next beat, a row's time from now (or the rest of the lock wait). */
  const schedule = () => {
    clearTimeout(clock.current);
    const s = current.current;
    if (s.over) return;
    const wait = resting.current ? LOCK_MS : blocksStepMs(s.level);
    clock.current = setTimeout(() => tickRef.current(), wait);
  };
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;

  const pause = () => {
    if (current.current.over || pausedRef.current) return;
    clearTimeout(clock.current);
    stopTime();
    pausedRef.current = true;
    setPaused(true);
  };
  const pauseRef = useRef(pause);
  pauseRef.current = pause;

  const resume = () => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    runningSince.current = performance.now();
    if (!clearingRef.current) scheduleRef.current();
  };

  // The clock starts with the game (a game brought back waits for "Resume").
  useEffect(() => {
    if (!pausedRef.current) scheduleRef.current();
    const onHide = () => document.hidden && pauseRef.current();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(clock.current);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  /** A move of the player; false if it couldn't be made. */
  const act = useCallback((a: Action): boolean => {
    const s = current.current;
    if (s.over || pausedRef.current || clearingRef.current) return false;
    if (a === 'drop') {
      const r = blocksHardDrop(s);
      landedRef.current(r, { ...s, piece: { ...s.piece, y: s.piece.y + r.rows } });
      return true;
    }
    const next =
      a === 'left'
        ? blocksShift(s, -1)
        : a === 'right'
          ? blocksShift(s, 1)
          : a === 'rotate'
            ? blocksRotate(s, 1)
            : a === 'rotateBack'
              ? blocksRotate(s, -1)
              : blocksFall(s, BLOCKS_SOFT_POINTS);
    if (!next) return false;
    show(next);
    if (a === 'down') {
      // A row down by hand: the next one comes a whole beat later.
      resting.current = null;
      scheduleRef.current();
    } else if (resting.current) {
      // Moving a resting piece gives it a little more time, a few times.
      if (!blocksFall(next)) {
        if (resting.current.resets < LOCK_RESETS) {
          resting.current = { since: performance.now(), resets: resting.current.resets + 1 };
          scheduleRef.current();
        }
      } else {
        // Moved over a gap: it falls again.
        resting.current = null;
        scheduleRef.current();
      }
    }
    return true;
  }, []);

  // Keyboard, with both controls (e.g. on a computer).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === 'p' || key === 'Escape') {
        if (pausedRef.current) resume();
        else pauseRef.current();
        e.preventDefault();
        return;
      }
      const a = KEYS[key];
      if (!a) return;
      e.preventDefault();
      // A held key repeats only for moving and falling.
      if (e.repeat && (a === 'rotate' || a === 'rotateBack' || a === 'drop')) return;
      act(a);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const swipe = useSwipe(act, controls === 'swipe');

  /** The band of the screen with the well and its controls. */
  const zone = useRef<HTMLDivElement>(null);

  // A swipe that starts in the band of the game, even beside the well, must
  // not pull the page down to reload it (Chrome on phones). Above and below
  // it the page still reloads as usual.
  useEffect(() => {
    let inZone = false;
    const onStart = (e: TouchEvent) => {
      const box = zone.current?.getBoundingClientRect();
      const y = e.touches[0]?.clientY ?? -1;
      inZone = !!box && y >= box.top && y <= box.bottom;
    };
    const onMove = (e: TouchEvent) => {
      if (inZone && e.cancelable) e.preventDefault();
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
    };
  }, []);

  function restart() {
    clearTimeout(clock.current);
    resting.current = null;
    clearingRef.current = false;
    setClearing(null);
    played.current = 0;
    setSavedPlayed(0);
    runningSince.current = performance.now();
    pausedRef.current = false;
    setPaused(false);
    setNewRecord(false);
    show(blocksSetup(level, newSeed()));
    scheduleRef.current();
  }

  /** "New game" from the pause: the game so far counts as finished. */
  function giveUp() {
    const s = current.current;
    if (s.pieces > 0) {
      const seconds = Math.round(playedNow() / 1000);
      reportSolo({ gameId: 'blocks', level, won: false, score: s.score, seconds });
      onFinish(level, s.score);
    }
    restart();
  }

  const shown = clearing?.shown ?? state;
  const best = Math.max(record, state.score);
  return (
    <div className={`game-area blocks-area blocks-${controls}`}>
      <div className="card blocks-bar">
        <span>
          {t`Punti`} <b>{state.score}</b>
        </span>
        <span>
          {t`Livello`} <b>{state.level}</b>
        </span>
        <span>
          {t`Righe`} <b>{state.lines}</b>
        </span>
        <span className="with-icon">
          <Trophy size={16} className="blocks-trophy" aria-hidden /> <b>{best}</b>
        </span>
        <MuteButton className="blocks-mute" />
      </div>

      <div ref={zone} className="blocks-zone">
        <div className="blocks-table">
          <div className="blocks-frame" {...swipe}>
            <BlocksBoard state={shown} clearing={clearing?.rows} />
            {paused && !state.over && (
              <div className="blocks-pause">
                <div className="card stack center">
                  <h3>{t`In pausa`}</h3>
                  <button className="btn primary with-icon" onClick={resume}>
                    <Play size={18} aria-hidden /> {t`Riprendi`}
                  </button>
                  <button className="btn" onClick={giveUp}>
                    {t`Nuova partita`}
                  </button>
                </div>
              </div>
            )}
            {state.over && (
              <div className="blocks-end">
                <EndScreen
                  inline
                  outcome={newRecord ? 'win' : 'loss'}
                  title={newRecord ? t`Nuovo record!` : t`Partita finita`}
                  detail={`${plural(state.score, { one: '# punto', other: '# punti' })} · ${plural(state.lines, { one: '# riga', other: '# righe' })}`}
                  onRematch={restart}
                >
                  <button className="btn" onClick={onChange}>
                    {t`Cambia difficoltà`}
                  </button>
                </EndScreen>
              </div>
            )}
          </div>
          <div className="blocks-side">
            <div className="card blocks-next">
              <span className="hint">{t`Prossimo`}</span>
              <BlocksPieceView kind={state.queue[0]} />
            </div>
            <button
              className="btn blocks-pause-btn"
              onClick={() => (paused ? resume() : pause())}
              disabled={state.over}
              aria-label={paused ? t`Riprendi` : t`Pausa`}
              title={paused ? t`Riprendi` : t`Pausa`}
            >
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
            {/* With swipes, held down it makes the piece fall faster. */}
            {controls === 'swipe' && (
              <PadButton action="down" label={t`Più veloce`} onAct={act} repeat className="btn blocks-pause-btn" />
            )}
          </div>
        </div>

        {controls === 'buttons' ? (
          <div className="blocks-pad" role="group" aria-label={t`Comandi`}>
            <PadButton action="left" label={t`Sinistra`} onAct={act} repeat />
            <PadButton action="rotate" label={t`Ruota`} onAct={act} />
            <PadButton action="right" label={t`Destra`} onAct={act} repeat />
            <PadButton action="down" label={t`Giù`} onAct={act} repeat />
            <PadButton action="drop" label={t`Fai cadere`} onAct={act} />
          </div>
        ) : (
          <>
            <p className="hint blocks-hint blocks-touch-hint">
              {t`Tocca per ruotare, trascina per spostare, scorri in giù di colpo per far cadere`}
            </p>
            <p className="hint blocks-hint blocks-keys-hint">
              {t`Frecce per spostare e ruotare, barra spaziatrice per far cadere, P per la pausa`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Pixels a quick swipe down must travel, and its speed (px/ms), to drop the piece. */
const FLICK_PX = 50;
const FLICK_SPEED = 0.7;
/** Movement under which a touch is a tap. */
const TAP_PX = 10;
const TAP_MS = 300;

/**
 * Touch controls on the well: dragging moves the piece a column for every
 * column's width (a row down for every row's height), a tap turns it, a
 * quick swipe down drops it.
 */
function useSwipe(act: (a: Action) => boolean, on: boolean) {
  const start = useRef<{ x: number; y: number; t: number; dx: number; dy: number; moved: boolean; id: number } | null>(
    null,
  );
  if (!on) return {};
  const cell = (e: ReactPointerEvent) => (e.currentTarget as HTMLElement).getBoundingClientRect().width / 10;
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (!e.isPrimary || (e.target as HTMLElement).closest('button, .blocks-end, .blocks-pause')) return;
      start.current = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0, moved: false, id: e.pointerId };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const s = start.current;
      if (!s || e.pointerId !== s.id) return;
      const size = cell(e);
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      // Sideways, a column for each column's width dragged.
      while (dx - s.dx >= size) {
        s.dx += size;
        s.moved = true;
        act('right');
      }
      while (s.dx - dx >= size) {
        s.dx -= size;
        s.moved = true;
        act('left');
      }
      // Down, slowly: a row for each row's height (only when mostly vertical).
      if (Math.abs(dy) > Math.abs(dx - s.dx) * 1.5) {
        while (dy - s.dy >= size * 1.2) {
          s.dy += size * 1.2;
          s.moved = true;
          act('down');
        }
      }
    },
    onPointerUp: (e: ReactPointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      const ms = performance.now() - s.t;
      if (!s.moved && Math.hypot(dx, dy) < TAP_PX && ms < TAP_MS) act('rotate');
      else if (dy > FLICK_PX && dy / ms > FLICK_SPEED && Math.abs(dy) > Math.abs(dx) * 2) act('drop');
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
}

const PAD_ICONS = { left: ChevronLeft, right: ChevronRight, down: ChevronDown, rotate: RotateCw, drop: ChevronsDown };

function PadButton({
  action,
  label,
  onAct,
  repeat,
  className = '',
}: {
  action: 'left' | 'right' | 'down' | 'rotate' | 'drop';
  label: string;
  onAct: (a: Action) => boolean;
  repeat?: boolean;
  className?: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const Icon = PAD_ICONS[action];
  return (
    <button
      className={className || `blocks-key blocks-key-${action}`}
      aria-label={label}
      title={label}
      // On press, not on release: moves must be quick.
      onPointerDown={(e) => {
        e.preventDefault();
        onAct(action);
        if (!repeat) return;
        const again = (wait: number) => {
          timer.current = setTimeout(() => {
            onAct(action);
            again(REPEAT_MS);
          }, wait);
        };
        again(REPEAT_DELAY_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      // Keyboard (Enter or Space on the button).
      onClick={(e) => e.detail === 0 && onAct(action)}
    >
      <Icon size={className ? 18 : 22} />
    </button>
  );
}
