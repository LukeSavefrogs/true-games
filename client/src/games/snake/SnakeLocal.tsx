import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  isSnakeDir,
  SNAKE_COLS,
  SNAKE_SPEEDS,
  snakeCanTurn,
  snakeRows,
  snakeSetup,
  snakeStep,
  snakeStepMs,
  type SnakeDir,
  type SnakeSpeed,
  type SnakeState,
} from '@veroplay/shared';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Trophy, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type TouchEvent } from 'react';
import { EndScreen } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { FRUIT_ICONS, SnakeBoard } from './SnakeBoard';
import { playSnakeSound, unlockSnakeSound } from './sound';
import './snake.css';

type Controls = 'swipe' | 'buttons';

const RECORD_KEY = 'veroplay:snake-record';
const MUTED_KEY = 'veroplay:snake-muted';
const CONTROLS_KEY = 'veroplay:snake-controls';

const SPEED_NAMES: Record<SnakeSpeed, MessageDescriptor> = {
  classic: msg`Classica`,
  easy: msg`Facile`,
  medium: msg`Medio`,
  hard: msg`Difficile`,
};

const SPEED_HINTS: Record<SnakeSpeed, MessageDescriptor> = {
  classic: msg`Si parte piano e il serpente accelera a ogni frutto.`,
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
const SWIPE_PX = 24;

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

const readNumber = (key: string) => Number(localStorage.getItem(key)) || 0;
const readControls = (): Controls => (localStorage.getItem(CONTROLS_KEY) === 'buttons' ? 'buttons' : 'swipe');

export function SnakeLocal() {
  const [speed, setSpeed] = useState<SnakeSpeed>('classic');
  const [controls, setControls] = useState<Controls>(readControls);
  const [playing, setPlaying] = useState(false);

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
              <button key={s} className={s === speed ? 'active' : ''} aria-pressed={s === speed} onClick={() => setSpeed(s)}>
                {tr(SPEED_NAMES[s])}
              </button>
            ))}
          </div>
          <p className="hint">{tr(SPEED_HINTS[speed])}</p>
          <p className="hint">{t`Comandi`}</p>
          <ControlsSwitch value={controls} onChange={changeControls} />
          <button
            className="btn primary"
            onClick={() => {
              unlockSnakeSound();
              setPlaying(true);
            }}
          >
            {t`Inizia`}
          </button>
        </div>
      </div>
    );
  }
  return <SnakeGame speed={speed} controls={controls} onControls={changeControls} onChange={() => setPlaying(false)} />;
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
  controls: Controls;
  onControls: (c: Controls) => void;
  onChange: () => void;
}

function SnakeGame({ speed, controls, onControls, onChange }: GameProps) {
  const [state, setState] = useState<SnakeState>(() => snakeSetup(SNAKE_COLS));
  const current = useRef(state);
  /** Turns asked but not made yet, so quick double turns aren't lost. */
  const queue = useRef<SnakeDir[]>([]);
  /** Active play time, in milliseconds: the steps made, without pauses. */
  const played = useRef(0);
  const [started, setStarted] = useState(false);
  const startedRef = useRef(started);
  startedRef.current = started;
  const [record, setRecord] = useState(() => readNumber(RECORD_KEY));
  const [newRecord, setNewRecord] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTED_KEY) === '1');
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const arena = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const show = (next: SnakeState) => {
    current.current = next;
    setState(next);
  };
  const sound = (s: Parameters<typeof playSnakeSound>[0]) => !mutedRef.current && playSnakeSound(s);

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
      unlockSnakeSound();
      turn(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn]);

  // The game clock: one step every few milliseconds, faster as it eats in "Classica".
  const stepMs = snakeStepMs(speed, state.eaten);
  useEffect(() => {
    if (!started || state.over) return;
    const timer = setInterval(() => {
      // Stands still while the rules are open or the tab is hidden.
      if (document.hidden || dialogOpen()) return;
      const before = current.current;
      const next = snakeStep(before, queue.current.shift());
      played.current += stepMs;
      show(next);
      if (next.over) {
        reportSolo({ gameId: 'snake', level: speed, won: false, score: next.eaten, seconds: Math.round(played.current / 1000) });
        const best = readNumber(RECORD_KEY);
        if (next.eaten > best) {
          localStorage.setItem(RECORD_KEY, String(next.eaten));
          setRecord(next.eaten);
          setNewRecord(true);
          sound('record');
        } else {
          sound('crash');
        }
      } else if (next.eaten > before.eaten) {
        sound('eat');
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [started, state.over, stepMs]);

  function restart() {
    queue.current = [];
    played.current = 0;
    setNewRecord(false);
    startedRef.current = false;
    setStarted(false);
    show(snakeSetup(current.current.rows));
  }

  function toggleMute() {
    localStorage.setItem(MUTED_KEY, muted ? '0' : '1');
    setMuted(!muted);
  }

  function onTouchStart(e: TouchEvent) {
    unlockSnakeSound();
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
        <button className="icon-btn snake-mute" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? t`Attiva l'audio` : t`Disattiva l'audio`} title={muted ? t`Attiva l'audio` : t`Disattiva l'audio`}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <div
        ref={arena}
        className="snake-arena"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={() => (touch.current = null)}
      >
        <SnakeBoard state={state} glideMs={started && !state.over ? stepMs : 0} />
        {state.over && (
          <div className="snake-end">
            <EndScreen
              outcome={newRecord ? 'win' : 'loss'}
              title={newRecord ? t`Nuovo record!` : t`Partita finita`}
              detail={plural(state.eaten, { one: 'Hai mangiato # frutto', other: 'Hai mangiato # frutti' })}
              onRematch={restart}
            >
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
        unlockSnakeSound();
        onTurn(dir);
      }}
      // Keyboard (Enter or Space on the button).
      onClick={(e) => e.detail === 0 && onTurn(dir)}
    >
      <Icon size={20} />
    </button>
  );
}
