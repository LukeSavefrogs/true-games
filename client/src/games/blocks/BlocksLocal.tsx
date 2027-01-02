import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  BLOCKS_HIDDEN,
  BLOCKS_KINDS,
  BLOCKS_LEVELS,
  BLOCKS_LINE_POINTS,
  BLOCKS_SOFT_POINTS,
  BLOCKS_START_LEVEL,
  SOLO_MAX_SCORE,
  blocksFall,
  blocksHardDrop,
  blocksHold,
  blocksLock,
  blocksPieceCells,
  blocksRotate,
  blocksSetup,
  blocksShift,
  blocksStepMs,
  type BlocksKind,
  type BlocksLevel,
  type BlocksLock,
  type BlocksState,
} from '@veroplay/shared';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsDown, Pause, Play, RotateCw, Trophy } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Choice } from '../../components/ui/Choice';
import { playSound } from '../../audio';
import { EndScreen } from '../../components/EndScreen';
import { gameCovered } from '../../components/dialogOpen';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { useTableHere } from '../../net/localPlay';
import { SaveScope, useSaved } from '../saveLocal';
import { BlocksBoard, BlocksPieceView } from './BlocksBoard';
import { Button } from '../../components/ui/Button';
import { useOwnClock } from '../matchClock';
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
/** Moves made while full rows flash, kept for the next piece, at most. */
const MAX_WAITING = 10;

const LEVEL_NAMES: Record<BlocksLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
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
  c: 'hold',
};

type Action = 'left' | 'right' | 'down' | 'rotate' | 'rotateBack' | 'drop' | 'hold';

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

  /** Saves a score if it's the best of its level. */
  const saveBest = (lvl: BlocksLevel, score: number) => {
    const before = readBest();
    if (score <= before[lvl]) return;
    const after = { ...before, [lvl]: score };
    localStorage.setItem(BEST_KEY, JSON.stringify(after));
    setBest(after);
  };

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center blocks-setup">
          <h2>{t`Solo game`}</h2>
          <p className="hint">{t`Difficulty`}</p>
          <Choice
            label={t`Difficulty`}
            options={BLOCKS_LEVELS.map((l) => ({ value: l, label: tr(LEVEL_NAMES[l]) }))}
            value={level}
            onChange={setLevel}
          />
          <p className="hint">{t`You start from level ${BLOCKS_START_LEVEL[level]}: pieces fall faster at every level.`}</p>
          {best[level] > 0 && (
            <p className="hint with-icon">
              <Trophy size={16} className="blocks-trophy" aria-hidden /> {t`Record`}: {best[level]}
            </p>
          )}
          <p className="hint">{t`Controls`}</p>
          <ControlsSwitch value={controls} onChange={changeControls} />
          {controls === 'swipe' && (
            <p className="hint blocks-touch-hint">{t`Tap to rotate, drag to move, swipe down quickly to drop`}</p>
          )}
          <p className="hint blocks-keys-hint">{t`Arrows to move and rotate, space bar to drop, C to hold the piece, P to pause`}</p>
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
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
        onControls={changeControls}
        onScore={saveBest}
        onChange={() => setPlaying(false)}
      />
    </SaveScope>
  );
}

function ControlsSwitch({ value, onChange }: { value: Controls; onChange: (c: Controls) => void }) {
  const names: Record<Controls, string> = { swipe: t`Swipe`, buttons: t`Buttons` };
  return (
    <Choice
      inGame
      label={t`Controls`}
      options={(['swipe', 'buttons'] as const).map((c) => ({ value: c, label: names[c] }))}
      value={value}
      onChange={onChange}
    />
  );
}

interface GameProps {
  level: BlocksLevel;
  /** Best score at this level, this game included. */
  record: number;
  controls: Controls;
  onControls: (c: Controls) => void;
  /** Saves a score if it's the best of its level. */
  onScore: (level: BlocksLevel, score: number) => void;
  onChange: () => void;
}

/** The board with the piece fixed where it is, before its full rows go. */
function withPiece(s: BlocksState): BlocksState {
  const board = s.board.map((r) => r.slice());
  const color = BLOCKS_KINDS.indexOf(s.piece.kind) + 1;
  for (const [x, y] of blocksPieceCells(s.piece)) board[y + BLOCKS_HIDDEN][x] = color;
  return { ...s, board };
}

function BlocksGame({ level, record, controls, onControls, onScore, onChange }: GameProps) {
  const [state, setState] = useSaved<BlocksState>('state', () => blocksSetup(level, newSeed()));
  useTableHere(!state.over);
  const current = useRef(state);
  /** Full rows flashing, over the board as it was when the piece locked. */
  const [clearing, setClearing] = useState<{ shown: BlocksState; rows: number[] } | null>(null);
  const clearingRef = useRef(false);
  /** What the last lines gave, shown for a moment over the well (`id` restarts it). */
  const [gain, setGain] = useState<{ id: number; points: number; level: number | null } | null>(null);
  /** Moves made meanwhile, for the next piece. */
  const waiting = useRef<Action[]>([]);
  // A game brought back by a reload (pieces already played) waits paused, for the player to be ready.
  const [paused, setPaused] = useState(() => state.pieces > 0 && !state.over);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [newRecord, setNewRecord] = useSaved('newRecord', false);
  /** The record to beat: the best score before this game. */
  const [toBeat, setToBeat] = useSaved('toBeat', record);

  /** When the piece first rested on something, and how many moves restarted that wait. */
  const resting = useRef<{ since: number; resets: number } | null>(null);
  const clock = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Active play time: the time counted so far (saved), and since when it runs. */
  const [savedPlayed, setSavedPlayed] = useSaved('played', 0);
  const played = useRef(savedPlayed);
  const runningSince = useRef<number | null>(pausedRef.current ? null : performance.now());

  const playedNow = () =>
    played.current + (runningSince.current === null ? 0 : performance.now() - runningSince.current);
  useOwnClock(() => playedNow() / 1000);

  const show = (next: BlocksState) => {
    current.current = next;
    setState(next);
    setSavedPlayed(Math.round(playedNow()));
    // Saved as it grows, so leaving halfway or closing the tab keeps the record.
    onScore(level, next.score);
  };

  const stopTime = () => {
    played.current = playedNow();
    runningSince.current = null;
    setSavedPlayed(Math.round(played.current));
  };

  const report = ({ score }: BlocksState) => {
    const seconds = Math.round(playedNow() / 1000);
    reportSolo({ gameId: 'blocks', level, won: false, score: Math.min(score, SOLO_MAX_SCORE), seconds });
  };

  const end = (final: BlocksState) => {
    stopTime();
    clearTimeout(clock.current);
    report(final);
    setNewRecord(final.score > toBeat);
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
    waiting.current = [];
    setGain({
      id: next.pieces,
      points: BLOCKS_LINE_POINTS[cleared.length] * before.level,
      level: next.level > before.level ? next.level : null,
    });
    current.current = next;
    setClearing({ shown: withPiece(before), rows: cleared });
    clearTimeout(clock.current);
    clock.current = setTimeout(() => {
      clearingRef.current = false;
      setClearing(null);
      show(next);
      const moves = waiting.current.splice(0);
      if (next.over) end(next);
      else {
        schedule();
        for (const a of moves) actRef.current(a);
      }
    }, CLEAR_MS);
  };
  const landedRef = useRef(landed);
  landedRef.current = landed;

  /** One beat of the clock: the piece falls a row, or locks once it has rested long enough. */
  const tick = () => {
    const s = current.current;
    if (s.over || pausedRef.current || clearingRef.current) return;
    // The rules or another tab pause the game.
    if (document.hidden || gameCovered()) {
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
    // Full rows still flashing finish clearing; the next beat then waits.
    if (!clearingRef.current) clearTimeout(clock.current);
    stopTime();
    held.stop();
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

  // Leaving halfway with a new record sends it to the leaderboard too.
  const leaveRef = useRef(() => {});
  leaveRef.current = () => {
    const s = current.current;
    if (!s.over && s.score > toBeat) report(s);
  };
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      // Not if it comes back at once, as React does in development.
      setTimeout(() => {
        if (!here.current) leaveRef.current();
      });
    };
  }, []);

  /** A move of the player (`again`: repeated by a held key); false if it couldn't be made. */
  const act = useCallback((a: Action, again = false): boolean => {
    const s = current.current;
    if (s.over || pausedRef.current) return false;
    if (clearingRef.current) {
      // Falling isn't kept: a drop meant for the last piece would waste the next.
      // Nor are repeats: a key still held goes on by itself with the next piece.
      if (!again && a !== 'down' && a !== 'drop' && waiting.current.length < MAX_WAITING) waiting.current.push(a);
      return false;
    }
    if (a === 'drop') {
      const r = blocksHardDrop(s);
      landedRef.current(r, { ...s, piece: { ...s.piece, y: s.piece.y + r.rows } });
      return true;
    }
    if (a === 'hold') {
      const swapped = blocksHold(s);
      if (!swapped) return false;
      resting.current = null;
      show(swapped);
      playSound('place', 0, 0.3);
      scheduleRef.current();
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
      // A row down by hand: the next one comes a whole beat later, or the
      // wait to lock starts at once if it landed.
      resting.current = blocksFall(next) ? null : { since: performance.now(), resets: 0 };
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
  const actRef = useRef(act);
  actRef.current = act;

  const held = useRepeat(act);
  /** Shift is down, with no key of a shortcut (e.g. Shift+Tab) after it. */
  const shift = useRef(false);

  // Keyboard, with both controls (e.g. on a computer).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const plain = !(e.ctrlKey || e.metaKey || e.altKey || gameCovered());
      if (key === 'Shift') shift.current = plain && (shift.current || !e.repeat);
      else if (!plain || !KEYS[key]) shift.current = false;
      if (!plain) return;
      if (key === 'p' || key === 'Escape') {
        if (pausedRef.current) resume();
        else pauseRef.current();
        e.preventDefault();
        return;
      }
      const a = KEYS[key];
      // While paused the keys go to the buttons on screen.
      if (!a || pausedRef.current) return;
      e.preventDefault();
      // A held key repeats at the pace of the game, not of the computer, and only to move and fall.
      if (e.repeat) return;
      if (a === 'left' || a === 'right' || a === 'down') held.start(a);
      else act(a);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      // On release, when it's sure that Shift was pressed for itself.
      if (e.key === 'Shift') {
        if (shift.current && !gameCovered()) act('hold');
        shift.current = false;
      }
      const a = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (a) held.stop(a);
    };
    const onBlur = () => {
      shift.current = false;
      held.stop();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  const swipe = useSwipe(
    act,
    () => current.current.pieces * 2 + (current.current.swapped ? 1 : 0),
    controls === 'swipe',
  );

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
      // An open dialog (the rules) scrolls as usual.
      inZone = !!box && !gameCovered() && y >= box.top && y <= box.bottom;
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
    waiting.current = [];
    setClearing(null);
    setGain(null);
    played.current = 0;
    setSavedPlayed(0);
    runningSince.current = performance.now();
    pausedRef.current = false;
    setPaused(false);
    setNewRecord(false);
    setToBeat(record);
    show(blocksSetup(level, newSeed()));
    scheduleRef.current();
  }

  const shown = clearing?.shown ?? state;
  const best = Math.max(record, state.score);
  // While a line disappears a tap is kept for the next piece, which can always be swapped.
  const cantHold = (state.swapped && !clearing) || paused || state.over;
  const hold = <HoldButton kind={state.hold} disabled={cantHold} onAct={act} />;
  return (
    <div className={`game-area blocks-area blocks-${controls}`}>
      {/* All in one row, to leave the height to the well. */}
      <div className="card blocks-bar">
        <span>
          <small>{t`Points`}</small> <b>{state.score}</b>
        </span>
        <span>
          <small>{t`Level`}</small> <b>{state.level}</b>
        </span>
        <span>
          <small>{t`Lines`}</small> <b>{state.lines}</b>
        </span>
        <span>
          <Trophy size={16} className="blocks-trophy" role="img" aria-label={t`Record`} /> <b>{best}</b>
        </span>
        <span className="blocks-next">
          <small>{t({ message: 'Next', context: 'next piece' })}</small>
          <BlocksPieceView kind={state.queue[0]} />
        </span>
        <Button
          className="btn blocks-stop"
          aria-label={t`Pause`}
          title={t`Pause`}
          disabled={paused || state.over}
          // Keeps the focus, so P still resumes (Firefox sends no keys from a disabled button).
          focusableWhenDisabled
          onClick={pause}
        >
          <Pause size={18} />
        </Button>
      </div>

      <div ref={zone} className="blocks-zone">
        <div className="blocks-table">
          <div className="blocks-frame" {...swipe}>
            <BlocksBoard state={shown} clearing={clearing?.rows} />
            {gain && (
              <div key={gain.id} className="blocks-gain" aria-hidden onAnimationEnd={() => setGain(null)}>
                <b>+{gain.points}</b>
                {gain.level !== null && <span>{t`Level ${gain.level}!`}</span>}
              </div>
            )}
          </div>
          {/* With swipes only what a gesture can't do, or not as handily. */}
          {controls === 'swipe' && (
            <div className="blocks-foot">
              {hold}
              <PadButton action="down" label={t`Faster`} onAct={act} repeat className="btn blocks-fast" />
              <PadButton action="drop" label={t`Drop`} onAct={act} className="btn blocks-drop" />
            </div>
          )}
          {paused && !state.over && (
            <div className="blocks-pause">
              <div className="card stack center">
                <h3>{t`Paused`}</h3>
                <Button className="btn primary with-icon" onClick={resume}>
                  <Play size={18} aria-hidden /> {t`Resume`}
                </Button>
                <ControlsSwitch value={controls} onChange={onControls} />
              </div>
            </div>
          )}
        </div>

        {controls === 'buttons' && (
          <div className="blocks-pad" role="group" aria-label={t`Controls`}>
            <PadButton action="left" label={t`Left`} onAct={act} repeat />
            <PadButton action="rotate" label={t`Rotate`} onAct={act} />
            <PadButton action="right" label={t`Right`} onAct={act} repeat />
            {hold}
            <PadButton action="down" label={t`Down`} onAct={act} repeat />
            <PadButton action="drop" label={t`Drop`} onAct={act} />
          </div>
        )}
      </div>
      {state.over && (
        <EndScreen
          outcome={newRecord ? 'win' : 'loss'}
          title={newRecord ? t`New record!` : t({ message: 'Game over', context: 'announcement' })}
          detail={`${plural(state.score, { one: '# point', other: '# points' })} · ${plural(state.lines, { one: '# line', other: '# lines' })}`}
          onRematch={restart}
        >
          <Button className="btn" onClick={onChange}>
            {t`Change difficulty`}
          </Button>
        </EndScreen>
      )}
    </div>
  );
}

/** Pixels a quick swipe down must travel, and its speed (px/ms) as the finger lifts, to drop the piece. */
const FLICK_PX = 50;
const FLICK_SPEED = 0.7;
/** The end of a touch its speed is measured on, so a slow drag can end with a flick. */
const FLICK_MS = 100;
/** Movement under which a touch is a tap. */
const TAP_PX = 10;
const TAP_MS = 300;

/**
 * Touch controls on the well: dragging moves the piece a column for every
 * column's width (a row down for every row's height), a tap turns it, a
 * quick swipe down drops it. A touch pushes down only the piece it started
 * on (`piece` tells which one is falling), never the one after.
 */
function useSwipe(act: (a: Action) => boolean, piece: () => number, on: boolean) {
  const start = useRef<{
    x: number;
    y: number;
    t: number;
    dx: number;
    dy: number;
    moved: boolean;
    id: number;
    piece: number;
    /** Where the finger was lately. */
    trail: { x: number; y: number; t: number }[];
  } | null>(null);
  if (!on) return {};
  const cell = (e: ReactPointerEvent) => (e.currentTarget as HTMLElement).getBoundingClientRect().width / 10;
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (!e.isPrimary || (e.target as HTMLElement).closest('button')) return;
      const at = { x: e.clientX, y: e.clientY, t: performance.now() };
      start.current = { ...at, dx: 0, dy: 0, moved: false, id: e.pointerId, piece: piece(), trail: [at] };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const s = start.current;
      if (!s || e.pointerId !== s.id) return;
      const now = performance.now();
      s.trail = [...s.trail.filter((p) => now - p.t <= FLICK_MS), { x: e.clientX, y: e.clientY, t: now }];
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
      if (s.piece === piece() && Math.abs(dy) > Math.abs(dx - s.dx) * 1.5) {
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
      const now = performance.now();
      if (!s.moved && Math.hypot(dx, dy) < TAP_PX && now - s.t < TAP_MS) {
        act('rotate');
        return;
      }
      const from = s.trail.find((p) => now - p.t <= FLICK_MS);
      if (!from || s.piece !== piece() || dy < FLICK_PX) return;
      const down = e.clientY - from.y;
      const fast = down / Math.max(now - from.t, 1) > FLICK_SPEED;
      if (fast && down > TAP_PX && down > Math.abs(e.clientX - from.x) * 2) act('drop');
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
}

/**
 * Moves that repeat while a key or a button is held: `start` makes the move
 * and keeps making it until `stop` (of that move, or of all of them).
 */
function useRepeat(act: (a: Action, again?: boolean) => boolean) {
  const [held] = useState(() => {
    const timers = new Map<Action, ReturnType<typeof setTimeout>>();
    const stop = (a?: Action) => {
      for (const key of a ? [a] : [...timers.keys()]) {
        clearTimeout(timers.get(key));
        timers.delete(key);
      }
    };
    const start = (a: Action) => {
      // Left and right don't fight: the last one pressed wins.
      if (a === 'left') stop('right');
      if (a === 'right') stop('left');
      stop(a);
      act(a);
      const again = (wait: number) => {
        timers.set(
          a,
          setTimeout(() => {
            act(a, true);
            again(REPEAT_MS);
          }, wait),
        );
      };
      again(REPEAT_DELAY_MS);
    };
    return { start, stop };
  });
  useEffect(() => () => held.stop(), [held]);
  return held;
}

/** The piece kept aside: a tap swaps it with the falling one. */
function HoldButton({
  kind,
  disabled,
  onAct,
}: {
  kind: BlocksKind | null;
  disabled: boolean;
  onAct: (a: Action) => boolean;
}) {
  return (
    <Button
      className="blocks-key blocks-hold"
      disabled={disabled}
      // Keeps the focus, like the pause button.
      focusableWhenDisabled
      onPointerDown={(e) => {
        e.preventDefault();
        onAct('hold');
      }}
      // Keyboard (Enter or Space on the button).
      onClick={(e) => e.detail === 0 && onAct('hold')}
    >
      <small>
        {kind
          ? t({ message: 'Swap', context: 'with the piece kept aside' })
          : t({ message: 'Hold', context: 'keep a piece aside' })}
      </small>
      {kind && <BlocksPieceView kind={kind} />}
    </Button>
  );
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
  const held = useRepeat(onAct);
  const stop = () => held.stop();
  const Icon = PAD_ICONS[action];
  return (
    <Button
      className={className || `blocks-key blocks-key-${action}`}
      aria-label={label}
      title={label}
      // On press, not on release: moves must be quick.
      onPointerDown={(e) => {
        e.preventDefault();
        if (repeat) held.start(action);
        else onAct(action);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      // Keyboard (Enter or Space on the button).
      onClick={(e) => e.detail === 0 && onAct(action)}
    >
      <Icon size={className ? 18 : 22} />
    </Button>
  );
}
