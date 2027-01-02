import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  BB_DIFFICULTIES,
  BB_H,
  BB_LIVES,
  BB_W,
  SOLO_MAX_SCORE,
  bbSetup,
  type BrickBreakerState,
  type BrickDifficulty,
} from '@veroplay/shared';
import { Heart, Pause, Play, Trophy } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { playSound } from '../../audio';
import { EndScreen } from '../../components/EndScreen';
import { gameCovered } from '../../components/dialogOpen';
import { Button } from '../../components/ui/Button';
import { Choice } from '../../components/ui/Choice';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { useTableHere } from '../../net/localPlay';
import { SaveScope, useSaved } from '../saveLocal';
import { createField, type BrickField } from './BrickScene';
import { Drawing } from './Drawing';
import { BRICK_THEMES, type BrickTheme, LOOKS } from './look';
import { readTheme, saveTheme, THEME_NAMES } from './theme';
import { ThemePreview } from './ThemePreview';
import { useOwnClock } from '../matchClock';
import './brickbreaker.css';

const BEST_KEY = 'veroplay:brickbreaker-best';

const DIFFICULTY_NAMES: Record<BrickDifficulty, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg`Medium`,
  hard: msg`Hard`,
};

/** Movement under which a touch is a tap. */
const TAP_PX = 10;

type Best = Record<BrickDifficulty, number>;

function readBest(): Best {
  const best: Best = { easy: 0, medium: 0, hard: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as Partial<Best>;
    for (const d of BB_DIFFICULTIES) if (Number.isInteger(saved[d])) best[d] = saved[d] as number;
  } catch {
    // A broken record starts again from zero.
  }
  return best;
}

export function BrickBreakerLocal() {
  // A reload brings back the game in progress (see BrickBreakerGame).
  const [difficulty, setDifficulty] = useSaved<BrickDifficulty>('difficulty', 'easy');
  const [playing, setPlaying] = useSaved('playing', false);
  const [best, setBest] = useState(readBest);
  const [theme, setTheme] = useState(readTheme);

  /** Saves a score if it's the best of its difficulty. */
  const saveBest = (score: number) => {
    const before = readBest();
    if (score <= before[difficulty]) return;
    const after = { ...before, [difficulty]: score };
    localStorage.setItem(BEST_KEY, JSON.stringify(after));
    setBest(after);
  };

  if (!playing) {
    return (
      <div className="game-area">
        <div className="card stack center bb-setup">
          <h2>{t`Solo game`}</h2>
          <p className="hint">{t`Difficulty`}</p>
          <Choice
            label={t`Difficulty`}
            options={BB_DIFFICULTIES.map((d) => ({ value: d, label: tr(DIFFICULTY_NAMES[d]) }))}
            value={difficulty}
            onChange={setDifficulty}
          />
          <p className="hint">{t`The harder it is, the faster the ball and the shorter the paddle.`}</p>
          <p className="hint">{t`Theme`}</p>
          <Choice
            label={t`Theme`}
            className="segmented bb-themes"
            options={BRICK_THEMES.map((id) => ({ value: id, label: tr(THEME_NAMES[id]) }))}
            value={theme}
            onChange={(id) => {
              saveTheme(id);
              setTheme(id);
            }}
          />
          <ThemePreview theme={theme} />
          {best[difficulty] > 0 && (
            <p className="hint with-icon">
              <Trophy size={16} className="bb-trophy" aria-hidden /> {t`Record`}: {best[difficulty]}
            </p>
          )}
          <p className="hint bb-touch-hint">{t`Drag to move the paddle, tap to launch the ball`}</p>
          <p className="hint bb-keys-hint">{t`Mouse or arrows to move the paddle, click or space bar to launch the ball, P to pause`}</p>
          <Button className="btn primary" onClick={() => setPlaying(true)}>
            {t`Start`}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <SaveScope name="game">
      <BrickBreakerGame
        difficulty={difficulty}
        theme={theme}
        record={best[difficulty]}
        onScore={saveBest}
        onChange={() => setPlaying(false)}
      />
    </SaveScope>
  );
}

interface GameProps {
  difficulty: BrickDifficulty;
  theme: BrickTheme;
  /** Best score at this difficulty, this game included. */
  record: number;
  /** Saves a score if it's the best of its difficulty. */
  onScore: (score: number) => void;
  onChange: () => void;
}

function BrickBreakerGame({ difficulty, theme, record, onScore, onChange }: GameProps) {
  const [state, setState] = useSaved<BrickBreakerState>('state', () => bbSetup(difficulty));
  useTableHere(!state.over);
  const current = useRef(state);
  const [waiting, setWaiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [newRecord, setNewRecord] = useSaved('newRecord', false);
  /** The record to beat: the best score before this game. */
  const [toBeat, setToBeat] = useSaved('toBeat', record);
  /** Active play time: the time counted so far (saved), and since when it runs. */
  const [savedPlayed, setSavedPlayed] = useSaved('played', 0);
  const played = useRef(savedPlayed);
  const runningSince = useRef<number | null>(state.over ? null : performance.now());

  const holder = useRef<HTMLDivElement>(null);
  const field = useRef<BrickField | null>(null);

  const playedNow = () =>
    played.current + (runningSince.current === null ? 0 : performance.now() - runningSince.current);
  useOwnClock(() => playedNow() / 1000);

  const stopTime = () => {
    played.current = playedNow();
    runningSince.current = null;
    setSavedPlayed(Math.round(played.current));
  };

  const report = ({ score, level }: BrickBreakerState) => {
    const seconds = Math.round(playedNow() / 1000);
    reportSolo({
      gameId: 'brickbreaker',
      level: difficulty,
      won: false,
      score: Math.min(score, SOLO_MAX_SCORE),
      seconds,
      cleared: level - 1,
    });
  };

  const show = (next: BrickBreakerState) => {
    current.current = next;
    setState(next);
    setSavedPlayed(Math.round(playedNow()));
    // Saved as it grows, so leaving halfway or closing the tab keeps the record.
    onScore(next.score);
    if (!next.over) return;
    stopTime();
    report(next);
    setNewRecord(next.score > toBeat);
    // Then the end screen plays its jingle (a fanfare for a new record).
    playSound('crash');
  };
  const showRef = useRef(show);
  showRef.current = show;

  const pause = () => {
    if (current.current.over || pausedRef.current) return;
    stopTime();
    pausedRef.current = true;
    setPaused(true);
    field.current?.setPaused(true);
  };
  const pauseRef = useRef(pause);
  pauseRef.current = pause;

  const resume = () => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    runningSince.current = performance.now();
    field.current?.setPaused(false);
  };
  const resumeRef = useRef(resume);
  resumeRef.current = resume;

  useEffect(() => {
    const events = { onState: (s: BrickBreakerState) => showRef.current(s), onWaiting: setWaiting };
    const f = createField(holder.current!, current.current, events, LOOKS[theme]);
    field.current = f;
    f.setPaused(pausedRef.current);
    const onHide = () => document.hidden && pauseRef.current();
    document.addEventListener('visibilitychange', onHide);
    // Opening the rules (or any window) pauses the game.
    const watch = setInterval(() => gameCovered() && pauseRef.current(), 100);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      clearInterval(watch);
      field.current = null;
      f.destroy();
    };
  }, [theme]);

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

  useEffect(() => {
    /** The arrows held down, the last one pressed first. */
    let held: number[] = [];
    const steer = () => field.current?.steer(held[0] ?? 0);
    const side = (key: string) =>
      key === 'ArrowLeft' || key === 'a' ? -1 : key === 'ArrowRight' || key === 'd' ? 1 : 0;
    const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || gameCovered()) return;
      const key = name(e);
      if (key === 'p' || key === 'Escape') {
        if (pausedRef.current) resumeRef.current();
        else pauseRef.current();
        e.preventDefault();
        return;
      }
      // While paused, or at the end, the keys go to the buttons on screen.
      if (pausedRef.current || current.current.over) return;
      const dir = side(key);
      if (dir) {
        held = [dir, ...held.filter((d) => d !== dir)];
        steer();
      } else if (key === ' ' || key === 'ArrowUp') {
        // On the pause button, the space bar presses it.
        if (key === ' ' && e.target instanceof HTMLButtonElement) return;
        if (!e.repeat) field.current?.launch();
      } else return;
      e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const dir = side(name(e));
      if (!dir) return;
      held = held.filter((d) => d !== dir);
      steer();
    };
    const onBlur = () => {
      held = [];
      steer();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const back = LOOKS[theme].field;
  const drag = useDrag(field, holder);

  function restart() {
    const fresh = bbSetup(difficulty);
    played.current = 0;
    setSavedPlayed(0);
    runningSince.current = performance.now();
    setNewRecord(false);
    setToBeat(record);
    current.current = fresh;
    setState(fresh);
    field.current?.restart(fresh);
  }

  return (
    <div className="game-area bb-area">
      <div className="card bb-bar">
        <span>
          <small>{t`Points`}</small> <b>{state.score}</b>
        </span>
        <span>
          <small>{t`Level`}</small> <b>{state.level}</b>
        </span>
        <span role="img" aria-label={plural(state.lives, { one: '# life', other: '# lives' })} className="bb-lives">
          {Array.from({ length: Math.max(BB_LIVES, state.lives) }, (_, i) => (
            <Heart key={i} size={16} className={i < state.lives ? 'on' : ''} />
          ))}
        </span>
        <span>
          <Trophy size={16} className="bb-trophy" role="img" aria-label={t`Record`} />{' '}
          <b>{Math.max(record, state.score)}</b>
        </span>
        <Button
          className="btn bb-stop"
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

      <div className="bb-table">
        <div className="bb-frame" data-look={theme} {...drag}>
          {back && <Drawing w={BB_W} h={BB_H} paint={back} className="bb-back" fluid />}
          <div ref={holder} className="bb-field" role="img" aria-label={t`Game field`} />
          {!state.over && (
            <div key={state.level} className="bb-level" aria-hidden>
              {t`Level ${state.level}`}
            </div>
          )}
          {waiting && !paused && !state.over && (
            <p className="bb-launch">
              <span className="bb-touch-hint">{t`Tap to launch`}</span>
              <span className="bb-keys-hint">{t`Click or press the space bar to launch`}</span>
            </p>
          )}
        </div>
        {paused && !state.over && (
          <div className="bb-pause">
            <div className="card stack center">
              <h3>{t`Paused`}</h3>
              <Button className="btn primary with-icon" onClick={resume}>
                <Play size={18} aria-hidden /> {t`Resume`}
              </Button>
            </div>
          </div>
        )}
      </div>

      {state.over && (
        <EndScreen
          outcome={newRecord ? 'win' : 'loss'}
          title={newRecord ? t`New record!` : t({ message: 'Game over', context: 'announcement' })}
          detail={`${plural(state.score, { one: '# point', other: '# points' })} · ${t`Level ${state.level}`}`}
          onRematch={restart}
        >
          <Button className="btn" onClick={onChange}>
            {t`Change options`}
          </Button>
        </EndScreen>
      )}
    </div>
  );
}

/**
 * The middle of the paddle is always where the mouse or the finger is, on
 * any screen. A click or a tap launches the ball.
 */
function useDrag(field: { current: BrickField | null }, holder: { current: HTMLElement | null }) {
  const touch = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const follow = (e: { clientX: number }) => {
    if (!holder.current) return;
    const { left, width } = holder.current.getBoundingClientRect();
    field.current?.aim(((e.clientX - left) / width) * BB_W);
  };
  const followRef = useRef(follow);
  followRef.current = follow;

  // On the whole page: a fast mouse leaves the field before the paddle gets to the wall.
  useEffect(() => {
    const onMove = (e: PointerEvent) => e.pointerType === 'mouse' && followRef.current(e);
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (!e.isPrimary || !field.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') {
        if (e.button !== 0) return;
        follow(e);
        field.current.launch();
        return;
      }
      follow(e);
      touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const s = touch.current;
      if (!s || s.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > TAP_PX) s.moved = true;
      follow(e);
    },
    onPointerUp: (e: ReactPointerEvent) => {
      const s = touch.current;
      if (!s || s.id !== e.pointerId) return;
      touch.current = null;
      if (!s.moved) field.current?.launch();
    },
    onPointerCancel: () => {
      touch.current = null;
    },
  };
}
