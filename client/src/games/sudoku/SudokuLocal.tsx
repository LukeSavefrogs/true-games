import type { MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import {
  isSudokuLevel,
  SUDOKU_LEVELS,
  SUDOKU_MAX_MISTAKES,
  sudokuCol,
  sudokuErase,
  sudokuGenerate,
  sudokuHint,
  sudokuLocked,
  sudokuPlace,
  sudokuPlaced,
  sudokuRow,
  sudokuStart,
  sudokuToggleNote,
  type SudokuLevel,
  type SudokuState,
} from '@veroplay/shared';
import { Eraser, Lightbulb, Pencil, Play, Timer, Trophy, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { EndScreen } from '../../components/EndScreen';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { SudokuBoard } from './SudokuBoard';
import './sudoku.css';

const RECORDS_KEY = 'veroplay:sudoku-records';
const SAVED_KEY = 'veroplay:sudoku-game';

export const LEVEL_NAMES: Record<SudokuLevel, MessageDescriptor> = {
  easy: msg`Facile`,
  medium: msg`Medio`,
  hard: msg`Difficile`,
  master: msg`Master`,
};

const LEVEL_HINTS: Record<SudokuLevel, MessageDescriptor> = {
  easy: msg`Tanti numeri già scritti, si risolve passo dopo passo. Al 5° errore la partita finisce.`,
  medium: msg`Meno numeri di partenza, serve più attenzione. Al 5° errore la partita finisce.`,
  hard: msg`Servono gli appunti e qualche tecnica in più. Al 3° errore la partita finisce.`,
  master: msg`Schemi per esperti, con tecniche avanzate. Al 3° errore la partita finisce.`,
};

/** A game in progress, kept on the device so it can be resumed. */
interface Saved {
  state: SudokuState;
  seconds: number;
}

type Records = Partial<Record<SudokuLevel, number>>;

/** 81 whole numbers from 0 to `max`. */
const isGrid = (v: unknown, max: number): v is number[] =>
  Array.isArray(v) && v.length === 81 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= max);
const isCount = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;

/** The saved game, if it's still a game that can be played (it may be old or edited by hand). */
function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as Partial<Saved> | null;
    const s = raw?.state;
    if (!s || !isSudokuLevel(s.level) || s.over) return null;
    if (!isGrid(s.givens, 9) || !isGrid(s.solution, 9) || !isGrid(s.values, 9) || !isGrid(s.notes, 1022)) return null;
    if (s.solution.some((d) => d === 0) || s.givens.some((d, i) => d !== 0 && d !== s.solution[i])) return null;
    if (s.values.some((d, i) => s.givens[i] !== 0 && d !== s.givens[i])) return null;
    if (!Array.isArray(s.boxesDone) || s.boxesDone.length !== 9 || !s.boxesDone.every((b) => typeof b === 'boolean')) return null;
    if (!isCount(s.mistakes, SUDOKU_MAX_MISTAKES[s.level]) || !isCount(s.hints, 10)) return null;
    return { state: s, seconds: Math.max(0, Math.floor(Number(raw.seconds) || 0)) };
  } catch {
    return null;
  }
}

/** Writes to the device; a full or blocked storage only loses the save, not the game. */
function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the game goes on without being saved.
  }
}

function readRecords(): Records {
  try {
    const raw = JSON.parse(localStorage.getItem(RECORDS_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).filter(([k, v]) => isSudokuLevel(k) && typeof v === 'number' && v > 0));
  } catch {
    return {};
  }
}

/** 4:05, or 1:02:03 past an hour. */
export function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

export function SudokuLocal() {
  const [level, setLevel] = useState<SudokuLevel>('easy');
  const [game, setGame] = useState<Saved | 'new' | null>(null);
  const saved = readSaved();
  const records = readRecords();

  if (game) {
    return (
      <SudokuGame
        // A new key starts a fresh game (e.g. a rematch).
        key={game === 'new' ? 'new' : 'saved'}
        level={game === 'new' ? level : game.state.level}
        resume={game === 'new' ? null : game}
        onChange={() => setGame(null)}
      />
    );
  }

  return (
    <div className="game-area">
      <div className="card stack center sudoku-setup">
        <h2>{t`Partita in solitaria`}</h2>
        {saved && (
          <button className="btn sudoku-resume" onClick={() => setGame(saved)}>
            <Play size={18} /> {t`Continua la partita`} · {tr(LEVEL_NAMES[saved.state.level])} · {formatTime(saved.seconds)}
          </button>
        )}
        <p className="hint">{t`Difficoltà`}</p>
        <div className="segmented" role="group" aria-label={t`Difficoltà`}>
          {SUDOKU_LEVELS.map((l) => (
            <button key={l} className={l === level ? 'active' : ''} aria-pressed={l === level} onClick={() => setLevel(l)}>
              {tr(LEVEL_NAMES[l])}
            </button>
          ))}
        </div>
        <p className="hint">{tr(LEVEL_HINTS[level])}</p>
        {records[level] !== undefined && (
          <p className="hint with-icon">
            <Trophy size={16} className="sudoku-trophy" aria-hidden /> {t`Record`}: {formatTime(records[level])}
          </p>
        )}
        <button className="btn primary" onClick={() => setGame('new')}>
          {saved ? t`Nuova partita` : t`Inizia`}
        </button>
      </div>
    </div>
  );
}

interface GameProps {
  level: SudokuLevel;
  resume: Saved | null;
  onChange: () => void;
}

function SudokuGame({ level, resume, onChange }: GameProps) {
  const [state, setState] = useState<SudokuState | null>(resume?.state ?? null);
  const [seconds, setSeconds] = useState(resume?.seconds ?? 0);
  const [selected, setSelected] = useState<number | null>(null);
  const [pencil, setPencil] = useState(false);
  const [shake, setShake] = useState<number | null>(null);
  const [glow, setGlow] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [record, setRecord] = useState(() => readRecords()[level]);
  const [round, setRound] = useState(0);

  // A new puzzle, after the first paint so the "preparing" card shows.
  useEffect(() => {
    if (state) return;
    const timer = setTimeout(() => {
      setState(sudokuStart(sudokuGenerate(level)));
      setSeconds(0);
    }, 30);
    return () => clearTimeout(timer);
  }, [state, level, round]);

  // The clock: stands still while the rules are open or the tab is hidden.
  const over = state?.over;
  useEffect(() => {
    if (!state || over) return;
    const timer = setInterval(() => {
      if (!document.hidden && !dialogOpen()) setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [!!state, over]);

  // Keeps the game on the device, to resume it; a finished one is dropped. A
  // new game replaces the saved one only from its first move, so starting one
  // by mistake doesn't lose a game in progress.
  const moved = useRef(!!resume);
  useEffect(() => {
    if (!state || !moved.current) return;
    store(SAVED_KEY, state.over ? null : JSON.stringify({ state, seconds } satisfies Saved));
  }, [state, seconds]);

  const latest = useRef({ state, selected, pencil });
  latest.current = { state, selected, pencil };

  function apply(next: SudokuState, cell: number) {
    const before = latest.current.state!;
    if (next === before) return;
    moved.current = true;
    if (next.mistakes > before.mistakes) {
      setShake(cell);
      setTimeout(() => setShake((c) => (c === cell ? null : c)), 450);
    }
    const box = next.boxesDone.findIndex((done, b) => done && !before.boxesDone[b]);
    // The end jingle comes from the end screen.
    if (!next.over) {
      if (next.mistakes > before.mistakes) playSound('wrong');
      else if (next.hints < before.hints) playSound('right');
      else if (next.values[cell]) playSound('place');
      // Pencil marks and erasing: the same tap, softer.
      else playSound('place', 0, 0.4);
      if (box >= 0) playSound('match', 250);
    }
    if (box >= 0) {
      setGlow(box);
      setTimeout(() => setGlow((b) => (b === box ? null : b)), 900);
    }
    if (next.over) {
      // For the missions: the cells the player found, hints included.
      const found = next.values.filter((v, i) => !next.givens[i] && v === next.solution[i]).length;
      reportSolo({ gameId: 'sudoku', level, won: next.over === 'won', score: found, seconds });
    }
    if (next.over === 'won') {
      const best = readRecords()[level];
      if (best === undefined || seconds < best) {
        store(RECORDS_KEY, JSON.stringify({ ...readRecords(), [level]: seconds }));
        setRecord(seconds);
        setNewRecord(true);
      }
    }
    setState(next);
  }

  function input(digit: number) {
    const { state: s, selected: cell, pencil: notes } = latest.current;
    if (!s || cell === null) return;
    if (!notes) return apply(sudokuPlace(s, cell, digit), cell);
    // The pencil never writes a number: over a wrong one, it clears it first.
    if (sudokuLocked(s, cell)) return;
    apply(sudokuToggleNote(s.values[cell] ? sudokuErase(s, cell) : s, cell, digit), cell);
  }

  function erase() {
    const { state: s, selected: cell } = latest.current;
    if (s && cell !== null) apply(sudokuErase(s, cell), cell);
  }

  function hint() {
    const { state: s, selected: cell } = latest.current;
    if (s && cell !== null) apply(sudokuHint(s, cell), cell);
  }

  // Keyboard: numbers, Backspace to erase, arrows to move, N for the pencil.
  // Bound again at every render, so the handlers see the current clock.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen() || !latest.current.state) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      const cell = latest.current.selected;
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (digit) input(Number(digit));
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.code === 'Digit0' || e.code === 'Numpad0') erase();
      else if (e.key.toLowerCase() === 'n') setPencil((p) => !p);
      else if (moves[e.key]) {
        const [dr, dc] = moves[e.key];
        setSelected(cell === null ? 40 : ((sudokuRow(cell) + dr + 9) % 9) * 9 + ((sudokuCol(cell) + dc + 9) % 9));
      } else if (e.key === 'Escape') setSelected(null);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function restart() {
    setState(null);
    setSelected(null);
    setPencil(false);
    setNewRecord(false);
    setRound((r) => r + 1);
  }

  if (!state) {
    return (
      <div className="game-area">
        <div className="card stack center sudoku-setup" role="status">
          <p>{t`Preparo lo schema…`}</p>
        </div>
      </div>
    );
  }

  const max = SUDOKU_MAX_MISTAKES[level];
  const canHint = state.hints > 0 && selected !== null && !sudokuLocked(state, selected) && !state.over;
  return (
    <div className="game-area sudoku-area">
      <div className="card sudoku-bar">
        <span className="sudoku-level">{tr(LEVEL_NAMES[level])}</span>
        <span className={`with-icon sudoku-mistakes${state.mistakes ? ' some' : ''}`} title={t`Errori`}>
          <X size={16} aria-hidden /> {t`Errori`}: <b>{state.mistakes}/{max}</b>
        </span>
        <span className="with-icon sudoku-time" title={t`Tempo`}>
          <Timer size={16} aria-hidden /> <b>{formatTime(seconds)}</b>
        </span>
        {record !== undefined && (
          <span className="with-icon sudoku-record" title={t`Record`}>
            <Trophy size={16} className="sudoku-trophy" aria-hidden /> {formatTime(record)}
          </span>
        )}
      </div>

      <div className="sudoku-wrap">
        <SudokuBoard state={state} selected={selected} onSelect={setSelected} shake={shake} glow={glow} />
        {state.over && (
          <div className="sudoku-end">
            <EndScreen
              inline
              outcome={state.over === 'won' ? 'win' : 'loss'}
              title={state.over === 'lost' ? t`Partita finita` : newRecord ? t`Nuovo record!` : t`Sudoku risolto!`}
              detail={
                state.over === 'won'
                  ? t`Tempo: ${formatTime(seconds)}`
                  : plural(state.mistakes, { one: 'Hai fatto # errore', other: 'Hai fatto # errori' })
              }
              onRematch={restart}
            >
              <button className="btn" onClick={onChange}>
                {t`Cambia difficoltà`}
              </button>
            </EndScreen>
          </div>
        )}
      </div>

      <div className="sudoku-tools">
        <button className="sudoku-tool" onClick={erase} disabled={!!state.over || selected === null}>
          <Eraser size={22} aria-hidden />
          <span>{t`Cancella`}</span>
        </button>
        <button className={`sudoku-tool${pencil ? ' on' : ''}`} aria-pressed={pencil} onClick={() => setPencil(!pencil)} disabled={!!state.over}>
          <Pencil size={22} aria-hidden />
          <span>{t`Matita`}</span>
          <small className="sudoku-badge">{pencil ? t`ON` : t`OFF`}</small>
        </button>
        <button
          className={`sudoku-tool${state.hints ? ' charged' : ''}`}
          onClick={hint}
          disabled={!canHint}
          title={state.hints ? t`Rivela il numero della casella selezionata` : t`Completa un riquadro 3×3 per sbloccare un aiuto`}
        >
          <Lightbulb size={22} aria-hidden />
          <span>{t`Aiuto`}</span>
          <small className="sudoku-badge" key={state.hints}>
            {state.hints}
          </small>
        </button>
      </div>

      <div className={`sudoku-pad${pencil ? ' pencil' : ''}`} role="group" aria-label={pencil ? t`Appunti` : t`Numeri`}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
          const left = 9 - sudokuPlaced(state, d);
          return (
            <button key={d} onClick={() => input(d)} disabled={!!state.over || left === 0} aria-label={pencil ? t`Appunto ${d}` : String(d)}>
              {d}
              <small aria-hidden>{left || ''}</small>
            </button>
          );
        })}
      </div>

      <p className="hint sudoku-hint">
        {state.over
          ? t`1 giocatore · Punti solo con le missioni`
          : state.hints
          ? plural(state.hints, { one: '# aiuto disponibile: seleziona una casella e premi Aiuto', other: '# aiuti disponibili: seleziona una casella e premi Aiuto' })
          : t`Completa un riquadro 3×3 per sbloccare un aiuto · Punti solo con le missioni`}
      </p>
    </div>
  );
}
