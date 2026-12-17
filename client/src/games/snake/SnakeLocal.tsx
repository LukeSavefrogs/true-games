import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  isSnakeDir,
  SNAKE_COLS,
  SNAKE_SPEEDS,
  SNAKE_TURN_GRACE,
  snakeCanTurn,
  snakeRetakeStep,
  snakeRows,
  snakeSetup,
  snakeStep,
  snakeStepMs,
  snakeWraps,
  type SnakeDir,
  type SnakeSpeed,
  type SnakeState,
} from '@veroplay/shared';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Palette, Trophy } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type TouchEvent } from 'react';
import { playSound } from '../../audio';
import { MuteButton } from '../../components/AudioSettings';
import { EndScreen } from '../../components/EndScreen';
import { listNames, tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { addSnakeGame, newlyDone, parseSnakeStats, unlockedSkins, type SnakeStats } from './missions';
import { FRUIT_ICONS, SnakeBoard } from './SnakeBoard';
import { SnakeCollection } from './SnakeCollection';
import { DEFAULT_SNAKE_SKIN, findSnakeSkin, SNAKE_SKINS, type SnakeSkinId } from './skins';
import './snake.css';

type Controls = 'swipe' | 'buttons';

/** The single record kept before each speed had its own (now Classica's). */
const RECORD_KEY = 'veroplay:snake-record';
const CONTROLS_KEY = 'veroplay:snake-controls';
const STATS_KEY = 'veroplay:snake-stats';
const SKIN_KEY = 'veroplay:snake-skin';

const SPEED_NAMES: Record<SnakeSpeed, MessageDescriptor> = {
  classic: msg`Classica`,
  easy: msg`Facile`,
  medium: msg`Medio`,
  hard: msg`Difficile`,
};

const SPEED_HINTS: Record<SnakeSpeed, MessageDescriptor> = {
  classic: msg`Si parte piano e il serpente accelera a ogni frutto, fino alla velocità di Difficile.`,
  easy: msg`Velocità lenta e costante per tutta la partita.`,
  medium: msg`Velocità media e costante per tutta la partita.`,
  hard: msg`Velocità alta e costante per tutta la partita.`,
};

const KEYS: Record<string, SnakeDir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

/** Swipe length (px) that counts as a direction. */
const SWIPE_PX = 16;

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

const readNumber = (key: string) => Number(localStorage.getItem(key)) || 0;
const readControls = (): Controls => (localStorage.getItem(CONTROLS_KEY) === 'buttons' ? 'buttons' : 'swipe');

/** The game's mission stats; the first time, the record kept before missions existed counts as a best score. */
function readStats(): SnakeStats {
  const raw = localStorage.getItem(STATS_KEY);
  const stats = parseSnakeStats(raw);
  if (raw === null) stats.best.classic = readNumber(RECORD_KEY);
  return stats;
}

/** The chosen skin, if it's still unlocked. */
function readSkin(stats: SnakeStats): SnakeSkinId {
  const saved = localStorage.getItem(SKIN_KEY);
  const skin = SNAKE_SKINS.find((s) => s.id === saved)?.id;
  return skin && unlockedSkins(stats).has(skin) ? skin : DEFAULT_SNAKE_SKIN;
}

export function SnakeLocal() {
  const [speed, setSpeed] = useState<SnakeSpeed>('classic');
  const [controls, setControls] = useState<Controls>(readControls);
  const [playing, setPlaying] = useState(false);
  const [stats, setStats] = useState(readStats);
  const [skin, setSkin] = useState(() => readSkin(stats));

  const changeSkin = (s: SnakeSkinId) => {
    localStorage.setItem(SKIN_KEY, s);
    setSkin(s);
  };

  /** Saves a finished game; returns the skins it unlocked. */
  const finish = (game: { speed: SnakeSpeed; eaten: number; seconds: number }) => {
    const before = readStats();
    const after = addSnakeGame(before, game);
    localStorage.setItem(STATS_KEY, JSON.stringify(after));
    setStats(after);
    return newlyDone(before, after).map((m) => m.skin);
  };

  const changeControls = (c: Controls) => {
    localStorage.setItem(CONTROLS_KEY, c);
    setControls(c);
  };

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center snake-setup">
          <h2>{t`Partita in solitaria`}</h2>
          <p className="hint">{t`Velocità`}</p>
          <div className="segmented" role="group" aria-label={t`Velocità`}>
            {SNAKE_SPEEDS.map((s) => (
              <button
                key={s}
                className={s === speed ? 'active' : ''}
                aria-pressed={s === speed}
                onClick={() => setSpeed(s)}
              >
                {tr(SPEED_NAMES[s])}
              </button>
            ))}
          </div>
          <p className="hint">{tr(SPEED_HINTS[speed])}</p>
          {stats.best[speed] > 0 && (
            <p className="hint with-icon">
              <Trophy size={16} className="snake-trophy" aria-hidden /> {t`Record`}: {stats.best[speed]}
            </p>
          )}
          <p className="hint">{t`Comandi`}</p>
          <ControlsSwitch value={controls} onChange={changeControls} />
          <SnakeCollection stats={stats} skin={skin} onSkin={changeSkin} />
          <button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  return (
    <SnakeGame
      speed={speed}
      record={stats.best[speed]}
      controls={controls}
      skin={skin}
      onControls={changeControls}
      onFinish={finish}
      onChange={() => setPlaying(false)}
    />
  );
}

function ControlsSwitch({ value, onChange }: { value: Controls; onChange: (c: Controls) => void }) {
  const names: Record<Controls, string> = { swipe: t`Swipe`, buttons: t`Tasti` };
  return (
    <div className="segmented snake-controls" role="group" aria-label={t`Comandi`}>
      {(['swipe', 'buttons'] as const).map((c) => (
        <button key={c} className={c === value ? 'active' : ''} aria-pressed={c === value} onClick={() => onChange(c)}>
          {names[c]}
        </button>
      ))}
    </div>
  );
}

interface GameProps {
  speed: SnakeSpeed;
  /** Best score at this speed before this game. */
  record: number;
  controls: Controls;
  skin: SnakeSkinId;
  onControls: (c: Controls) => void;
  /** Saves a finished game for the missions; returns the skins it unlocked. */
  onFinish: (game: { speed: SnakeSpeed; eaten: number; seconds: number }) => SnakeSkinId[];
  onChange: () => void;
}

function SnakeGame({ speed, record: initialRecord, controls, skin, onControls, onFinish, onChange }: GameProps) {
  const [state, setState] = useState<SnakeState>(() => snakeSetup(SNAKE_COLS));
  const current = useRef(state);
  /** Turns asked but not made yet, so quick double turns aren't lost. */
  const queue = useRef<SnakeDir[]>([]);
  /** The state before the last step of the clock, and when that step was made. */
  const lastStep = useRef<{ before: SnakeState; at: number } | null>(null);
  /** Active play time, in milliseconds: the steps made, without pauses. */
  const played = useRef(0);
  const [started, setStarted] = useState(false);
  const startedRef = useRef(started);
  startedRef.current = started;
  // Each speed has its own record: a fast game never beats a slow one's.
  const [record, setRecord] = useState(initialRecord);
  const recordRef = useRef(record);
  const [newRecord, setNewRecord] = useState(false);
  /** Skins unlocked by the game just ended. */
  const [newSkins, setNewSkins] = useState<SnakeSkinId[]>([]);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const arena = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const show = (next: SnakeState) => {
    current.current = next;
    setState(next);
  };

  /**
   * Rows of the grid: square with the buttons; with swipes the arena takes
   * all the height left on screen. Only before the first move.
   */
  const fit = useCallback(() => {
    if (started || !arena.current) return;
    let rows = SNAKE_COLS;
    if (controls === 'swipe') {
      const box = arena.current.getBoundingClientRect();
      const cell = box.width / SNAKE_COLS;
      const top = box.top + window.scrollY;
      const room = window.innerHeight - top - (foot.current?.offsetHeight ?? 0) - 24;
      rows = snakeRows(room / cell);
    }
    if (rows !== current.current.rows) show(snakeSetup(rows));
  }, [started, controls]);

  useLayoutEffect(() => {
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [fit]);

  const turn = useCallback((dir: SnakeDir) => {
    const s = current.current;
    if (s.over) return;
    if (!startedRef.current) {
      // Any arrow starts the game; backwards, the snake turns around first.
      if (!snakeCanTurn(s.dir, dir)) show({ ...s, body: [...s.body].reverse(), dir });
      else if (dir !== s.dir) queue.current = [dir];
      startedRef.current = true;
      setStarted(true);
      return;
    }
    const step = lastStep.current;
    if (step && queue.current.length === 0) {
      const elapsed = performance.now() - step.at;
      if (elapsed < stepMsRef.current * SNAKE_TURN_GRACE) {
        // Early in a step the head still looks like it's in the cell it
        // left: the snake turns from there, as the player sees it.
        const again = snakeRetakeStep(step.before, s, dir);
        if (again) {
          lastStep.current = null;
          landRef.current(s.eaten, again);
          return;
        }
      } else if (dir !== s.dir && snakeCanTurn(s.dir, dir)) {
        // Late in a step it looks almost in the next cell: the turning
        // step starts now, instead of at the next beat of the clock.
        stepNowRef.current(dir, Math.min(elapsed, stepMsRef.current));
        return;
      }
    }
    const last = queue.current.at(-1) ?? s.dir;
    if (dir === last || !snakeCanTurn(last, dir) || queue.current.length >= 3) return;
    queue.current.push(dir);
  }, []);

  // Arrows (and WASD) work with both controls, e.g. on a computer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!isSnakeDir(dir) || e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      e.preventDefault();
      turn(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn]);

  // The game clock: one step every few milliseconds, faster as it eats in "Classica".
  const stepMs = snakeStepMs(speed, state.eaten);
  const stepMsRef = useRef(stepMs);
  stepMsRef.current = stepMs;

  /** Shows a new state after a step, with its sounds and, if over, the end of the game. */
  const land = (eatenBefore: number, next: SnakeState) => {
    show(next);
    if (next.over) {
      const seconds = Math.round(played.current / 1000);
      reportSolo({ gameId: 'snake', level: speed, won: false, score: next.eaten, seconds });
      setNewSkins(finishRef.current({ speed, eaten: next.eaten, seconds }));
      if (next.eaten > recordRef.current) {
        recordRef.current = next.eaten;
        setRecord(next.eaten);
        setNewRecord(true);
      }
      // Then the end screen plays its jingle (a fanfare for a new record).
      playSound('crash');
    } else if (next.eaten > eatenBefore) {
      playSound('eat');
    }
  };
  const landRef = useRef(land);
  landRef.current = land;

  const clock = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Makes a step now, towards `dir`, after `ms` of play; the next one comes a whole step later. */
  const stepNow = (dir: SnakeDir | undefined, ms: number) => {
    clearTimeout(clock.current);
    const before = current.current;
    if (before.over) return;
    lastStep.current = { before, at: performance.now() };
    played.current += ms;
    const next = snakeStep(before, dir);
    land(before.eaten, next);
    if (!next.over) clock.current = setTimeout(() => tickRef.current(), snakeStepMs(speed, next.eaten));
  };
  const stepNowRef = useRef(stepNow);
  stepNowRef.current = stepNow;

  const tick = () => {
    // Stands still while the rules are open or the tab is hidden.
    if (document.hidden || dialogOpen()) {
      // A turn right after the pause waits for the clock: the pause isn't play time.
      lastStep.current = null;
      clock.current = setTimeout(() => tickRef.current(), stepMsRef.current);
      return;
    }
    stepNowRef.current(queue.current.shift(), stepMsRef.current);
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;

  useEffect(() => {
    if (!started || state.over) return;
    // The clock goes on by itself: it only starts and stops here.
    clock.current = setTimeout(() => tickRef.current(), stepMsRef.current);
    return () => clearTimeout(clock.current);
  }, [started, state.over]);

  function restart() {
    queue.current = [];
    lastStep.current = null;
    played.current = 0;
    setNewRecord(false);
    setNewSkins([]);
    startedRef.current = false;
    setStarted(false);
    show(snakeSetup(current.current.rows));
  }

  function onTouchStart(e: TouchEvent) {
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY };
  }

  function onTouchMove(e: TouchEvent) {
    const from = touch.current;
    if (!from || controls !== 'swipe') return;
    const p = e.touches[0];
    const dx = p.clientX - from.x;
    const dy = p.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    // A new swipe can start from here, without lifting the finger.
    touch.current = { x: p.clientX, y: p.clientY };
  }

  const best = Math.max(record, state.eaten);
  const Strawberry = FRUIT_ICONS.strawberry;
  return (
    <div className={`game-area snake-area snake-${controls}`}>
      <div className="card snake-bar">
        <span className="with-icon">
          <Strawberry width={18} height={18} aria-hidden /> {t`Frutta`}: <b>{state.eaten}</b>
        </span>
        <span className="with-icon">
          <Trophy size={18} className="snake-trophy" aria-hidden /> {t`Record`}: <b>{best}</b>
        </span>
        <MuteButton className="snake-mute" />
      </div>

      <div
        ref={arena}
        className={snakeWraps(state) ? 'snake-arena wraps' : 'snake-arena'}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={() => (touch.current = null)}
      >
        <SnakeBoard state={state} glideMs={started && !state.over ? stepMs : 0} skin={skin} />
        {state.over && (
          <div className="snake-end">
            <EndScreen
              inline
              outcome={newRecord ? 'win' : 'loss'}
              title={newRecord ? t`Nuovo record!` : t`Partita finita`}
              detail={plural(state.eaten, { one: 'Hai mangiato # frutto', other: 'Hai mangiato # frutti' })}
              onRematch={restart}
            >
              {newSkins.length > 0 && (
                <p className="snake-unlocked">
                  <Palette size={16} aria-hidden />{' '}
                  {plural(newSkins.length, { one: 'Nuova skin sbloccata', other: 'Nuove skin sbloccate' })}:{' '}
                  <b>{listNames(newSkins.map((id) => tr(findSnakeSkin(id).name)))}</b>
                </p>
              )}
              <button className="btn" onClick={onChange}>
                {t`Cambia velocità`}
              </button>
            </EndScreen>
          </div>
        )}
      </div>

      <div ref={foot} className="snake-foot">
        {controls === 'buttons' && (
          <div className="snake-pad" role="group" aria-label={t`Direzione`}>
            <PadButton dir="up" label={t`Su`} onTurn={turn} />
            <PadButton dir="left" label={t`Sinistra`} onTurn={turn} />
            <PadButton dir="right" label={t`Destra`} onTurn={turn} />
            <PadButton dir="down" label={t`Giù`} onTurn={turn} />
          </div>
        )}
        {/* The arena is sized for the controls before the first move: they can't change mid-game. */}
        {(!started || state.over) && <ControlsSwitch value={controls} onChange={onControls} />}
        <p className="hint snake-hint">
          {started
            ? t`1 giocatore · Punti solo con le missioni`
            : controls === 'swipe'
              ? t`Scorri sull'arena o usa le frecce per partire`
              : t`Premi una freccia per partire`}
        </p>
      </div>
    </div>
  );
}

const PAD_ICONS = { up: ChevronUp, down: ChevronDown, left: ChevronLeft, right: ChevronRight };

function PadButton({ dir, label, onTurn }: { dir: SnakeDir; label: string; onTurn: (d: SnakeDir) => void }) {
  const Icon = PAD_ICONS[dir];
  return (
    <button
      className={`snake-key snake-key-${dir}`}
      aria-label={label}
      // On press, not on release: a turn must be quick.
      onPointerDown={(e) => {
        e.preventDefault();
        onTurn(dir);
      }}
      // Keyboard (Enter or Space on the button).
      onClick={(e) => e.detail === 0 && onTurn(dir)}
    >
      <Icon size={20} />
    </button>
  );
}
