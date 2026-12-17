import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  MOLE_DIZZY_MS,
  MOLE_GAME_MS,
  MOLE_LIVES,
  moleAdvance,
  moleCombo,
  moleSecondsLeft,
  moleStart,
  moleWhack,
  type MoleEvent,
  type MoleLevel,
  type MoleState,
} from '@veroplay/shared';
import { Heart, Star, Timer, Trophy, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { MuteButton } from '../../components/AudioSettings';
import { EndScreen } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { formatClock } from '../soloRecords';
import { MoleBoard, type MoleFloat } from './MoleBoard';
import { Legend } from './Legend';
import './mole.css';

type Mode = 'time' | 'lives';
type Difficulty = Exclude<MoleLevel, 'lives'>;

const BEST_KEY = 'veroplay:mole-best';
const CHOICE_KEY = 'veroplay:mole-level';

/** From the last hit to the end screen, so that tap can't press its buttons. */
const END_DELAY_MS = 700;

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

const DIFFICULTY_NAMES: Record<Difficulty, MessageDescriptor> = {
  easy: msg`Facile`,
  medium: msg`Medio`,
  hard: msg`Difficile`,
};

const LEVEL_HINTS: Record<MoleLevel, MessageDescriptor> = {
  lives: msg`Nessun limite di tempo: ogni talpa che scappa costa una vita, e ogni 10 talpe si va più veloci. Ne hai 3.`,
  easy: msg`60 secondi. Le talpe restano fuori a lungo, una alla volta.`,
  medium: msg`60 secondi. Le talpe sono più svelte, fino a 2 alla volta.`,
  hard: msg`60 secondi. Le talpe spariscono in un attimo, fino a 3 alla volta.`,
};

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

function readBest(): Partial<Record<MoleLevel, number>> {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}');
    return typeof v === 'object' && v ? v : {};
  } catch {
    return {};
  }
}

function readChoice(): MoleLevel {
  const v = localStorage.getItem(CHOICE_KEY);
  return v === 'lives' || v === 'easy' || v === 'medium' || v === 'hard' ? v : 'medium';
}

/** Keys 1–9 hit the holes as on a numeric keypad (7 8 9 on top). */
const KEY_HOLES: Record<string, number> = {
  Numpad7: 0,
  Numpad8: 1,
  Numpad9: 2,
  Numpad4: 3,
  Numpad5: 4,
  Numpad6: 5,
  Numpad1: 6,
  Numpad2: 7,
  Numpad3: 8,
  Digit7: 0,
  Digit8: 1,
  Digit9: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Digit1: 6,
  Digit2: 7,
  Digit3: 8,
};

export function LocalMole() {
  const [level, setLevel] = useState<MoleLevel>(readChoice);
  const [lastTimed, setLastTimed] = useState<Difficulty>(level === 'lives' ? 'medium' : level);
  const [playing, setPlaying] = useState(false);
  const [best, setBest] = useState(readBest);

  const choose = (l: MoleLevel) => {
    setLevel(l);
    if (l !== 'lives') setLastTimed(l);
    localStorage.setItem(CHOICE_KEY, l);
  };
  const mode: Mode = level === 'lives' ? 'lives' : 'time';

  if (playing) {
    return (
      <MoleGame
        key={level}
        level={level}
        record={best[level] ?? 0}
        onRecord={(score) => {
          const next = { ...readBest(), [level]: score };
          localStorage.setItem(BEST_KEY, JSON.stringify(next));
          setBest(next);
        }}
        onChange={() => setPlaying(false)}
      />
    );
  }

  const names: Record<Mode, string> = { time: t`A tempo`, lives: t`Tre vite` };
  return (
    <div className="game-area">
      <div className="card stack center mole-setup">
        <h2>{t`Partita in solitaria`}</h2>
        <p className="hint">{t`Modalità`}</p>
        <div className="segmented" role="group" aria-label={t`Modalità`}>
          {(['time', 'lives'] as const).map((m) => (
            <button
              key={m}
              className={m === mode ? 'active' : ''}
              aria-pressed={m === mode}
              onClick={() => choose(m === 'lives' ? 'lives' : lastTimed)}
            >
              {names[m]}
            </button>
          ))}
        </div>
        {/* Always there, so the card doesn't jump when the mode changes. */}
        <p className="hint">{t`Difficoltà`}</p>
        <div className="segmented" role="group" aria-label={t`Difficoltà`}>
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              className={d === level ? 'active' : ''}
              aria-pressed={d === level}
              disabled={mode === 'lives'}
              onClick={() => choose(d)}
            >
              {tr(DIFFICULTY_NAMES[d])}
            </button>
          ))}
        </div>
        <p className="hint mole-level-hint">{tr(LEVEL_HINTS[level])}</p>
        <p className="hint with-icon mole-record">
          <Trophy size={16} className="mole-trophy" aria-hidden />{' '}
          {best[level]
            ? plural(best[level], { one: 'Record: # punto', other: 'Record: # punti' })
            : t`Ancora nessun record`}
        </p>
        <Legend />
        <button className="btn primary mole-start" onClick={() => setPlaying(true)}>
          {t`Inizia`}
        </button>
      </div>
    </div>
  );
}

interface GameProps {
  level: MoleLevel;
  record: number;
  onRecord: (score: number) => void;
  onChange: () => void;
}

function MoleGame({ level, record, onRecord, onChange }: GameProps) {
  const [state, setState] = useState<MoleState>(() => moleStart(level));
  const current = useRef(state);
  const [floats, setFloats] = useState<MoleFloat[]>([]);
  const floatId = useRef(0);
  const [showEnd, setShowEnd] = useState(false);
  const [newRecord, setNewRecord] = useState(false);
  const recordRef = useRef(record);
  const onRecordRef = useRef(onRecord);
  onRecordRef.current = onRecord;

  const show = (next: MoleState) => {
    current.current = next;
    setState(next);
  };

  const float = (hole: number, text: string, bad: boolean) => {
    const id = ++floatId.current;
    setFloats((f) => [...f, { id, hole, text, bad }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 800);
  };

  /** Sounds and floating points for what just happened. */
  const react = (e: MoleEvent) => {
    switch (e.type) {
      case 'hit':
        playSound('whack');
        if (e.kind === 'gold') playSound('match', 0, 0.6);
        float(e.hole, `+${e.points}`, false);
        break;
      case 'bonk':
        playSound('knock');
        break;
      case 'bunny':
        playSound('wrong');
        float(e.hole, level === 'lives' ? t`-1 vita` : `${e.points}`, true);
        break;
      case 'escape':
        if (e.lifeLost) {
          playSound('wrong', 0, 0.6);
          float(e.hole, t`-1 vita`, true);
        }
        break;
      case 'miss':
        break;
    }
  };
  const reactRef = useRef(react);
  reactRef.current = react;

  const finish = (s: MoleState) => {
    reportSolo({ gameId: 'mole', level, won: false, score: s.score, seconds: Math.round(s.ms / 1000) });
    if (s.score > recordRef.current) {
      recordRef.current = s.score;
      onRecordRef.current(s.score);
      setNewRecord(true);
    }
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // The clock: a step every frame, standing still while the rules are open or the tab is hidden.
  useEffect(() => {
    if (state.over) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      // A long frame (or a pause) counts as one short step: time away isn't play.
      const dt = Math.min(now - last, 50);
      last = now;
      const s = current.current;
      if (s.over) return;
      if (!document.hidden && !dialogOpen()) {
        const { state: next, events } = moleAdvance(s, dt);
        for (const e of events) reactRef.current(e);
        show(next);
        if (next.over) {
          finishRef.current(next);
          return;
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [state.over]);

  useEffect(() => {
    if (!state.over) return setShowEnd(false);
    const timer = setTimeout(() => setShowEnd(true), level === 'lives' ? END_DELAY_MS : MOLE_DIZZY_MS);
    return () => clearTimeout(timer);
  }, [state.over, level]);

  const whack = (hole: number) => {
    const s = current.current;
    if (s.over || document.hidden || dialogOpen()) return;
    const { state: next, event } = moleWhack(s, hole);
    if (!event) return;
    reactRef.current(event);
    show(next);
    if (next.over) finishRef.current(next);
  };
  const whackRef = useRef(whack);
  whackRef.current = whack;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || dialogOpen()) return;
      const hole = KEY_HOLES[e.code];
      if (hole === undefined) return;
      e.preventDefault();
      whackRef.current(hole);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function restart() {
    setNewRecord(false);
    setFloats([]);
    show(moleStart(level));
  }

  const left = moleSecondsLeft(state);
  const combo = moleCombo(state.streak);
  const timed = level !== 'lives';
  return (
    <div className="game-area mole-area">
      <div className="mole-bar">
        <div className="mole-chip" aria-label={t`Punti: ${state.score}`}>
          <Star size={17} aria-hidden />
          <span>{t`Punti`}</span>
          <b>{state.score}</b>
        </div>
        {timed ? (
          <div className="mole-chip" aria-label={t`Tempo: ${formatClock(left ?? 0)}`}>
            <Timer size={17} aria-hidden />
            <b>{formatClock(left ?? 0)}</b>
          </div>
        ) : (
          <div
            className="mole-chip mole-hearts"
            aria-label={plural(state.lives, { one: '# vita rimasta', other: '# vite rimaste' })}
          >
            {Array.from({ length: MOLE_LIVES }, (_, i) => (
              <Heart key={i} size={18} aria-hidden className={i < state.lives ? 'on' : 'off'} />
            ))}
          </div>
        )}
        {/* Always there, faded at ×1, so the bar never changes width. */}
        <div className={combo > 1 ? 'mole-chip mole-combo on' : 'mole-chip mole-combo'} aria-label={t`Combo ×${combo}`}>
          <Zap size={17} aria-hidden />
          <b>×{combo}</b>
        </div>
        <MuteButton className="mole-mute" />
      </div>
      {timed && (
        <div className="mole-timebar" aria-hidden>
          <i style={{ transform: `scaleX(${Math.max(0, 1 - state.ms / MOLE_GAME_MS)})` }} />
        </div>
      )}

      <div className="mole-wrap">
        <MoleBoard holes={state.holes} floats={floats} onWhack={whack} idle={state.over} />
        {showEnd && (
          <div className="mole-end">
            <EndScreen
              inline
              outcome={newRecord ? 'win' : timed ? 'draw' : 'loss'}
              title={newRecord ? t`Nuovo record!` : timed ? t`Tempo scaduto!` : t`Partita finita`}
              detail={plural(state.score, { one: 'Hai fatto # punto', other: 'Hai fatto # punti' })}
              onRematch={restart}
            >
              <button className="btn" onClick={onChange}>
                {t`Cambia modalità`}
              </button>
            </EndScreen>
          </div>
        )}
      </div>

      <div className="card mole-foot">
        <p className="hint mole-hint">
          {timed
            ? t`Tocca le talpe prima che si nascondano, ma non il coniglio!`
            : t`Ogni talpa che scappa costa una vita: non farle scappare!`}
        </p>
        <p className="hint with-icon mole-record">
          <Trophy size={15} className="mole-trophy" aria-hidden /> {t`Record`}: {Math.max(record, state.score)}
        </p>
      </div>
      <p className="hint">{t`1 giocatore · Punti solo con le missioni`}</p>
    </div>
  );
}
