import { ph, plural, t } from '@lingui/core/macro';
import {
  SUDOKU_DUEL_MAX_MISTAKES,
  sudokuCol,
  sudokuRow,
  type PlayerId,
  type SudokuDuelMove,
  type SudokuDuelView,
} from '@veroplay/shared';
import { Eraser, Pencil, Timer, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { OnlineGameProps } from '..';
import { playSound, useOnIncrease } from '../../audio';
import { tr } from '../../i18n';
import { duelGrid, gridLocked, gridPlaced, SudokuBoard } from './SudokuBoard';
import { formatTime, LEVEL_NAMES } from './SudokuLocal';
import './sudoku.css';

export function SudokuOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as SudokuDuelView | null;
  if (!view) return null;
  const name = (id: PlayerId) => room.players.find((p) => p.id === id)?.name ?? '?';
  return <SudokuDuel view={view} name={name} canPlay={me !== null && view.me >= 0} onMove={sendMove} />;
}

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

interface DuelProps {
  view: SudokuDuelView;
  name: (id: PlayerId) => string;
  /** False for spectators. */
  canPlay: boolean;
  onMove: (move: SudokuDuelMove) => void;
}

/** Seconds since `startedAt`, ticking until the game is over. */
function useElapsed(startedAt: number, over: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [over]);
  // The server's clock may be a little ahead of this device's.
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

/** The 1 vs 1: one shared grid, both players writing at the same time. */
export function SudokuDuel({ view, name, canPlay, onMove }: DuelProps) {
  const grid = duelGrid(view);
  const over = view.winners !== null;
  const active = canPlay && !over;
  const [selected, setSelected] = useState<number | null>(null);
  const [pencil, setPencil] = useState(false);
  const [shake, setShake] = useState<number | null>(null);
  const [flash, setFlash] = useState<number[]>([]);
  const seconds = useElapsed(view.startedAt, over);
  const mine = view.me >= 0 ? view.progress[view.me] : null;

  // The last cell written in, to shake it if the number was wrong.
  const lastCell = useRef<number | null>(null);
  useOnIncrease(mine?.mistakes ?? 0, () => {
    playSound('wrong');
    const cell = lastCell.current;
    setShake(cell);
    setTimeout(() => setShake((c) => (c === cell ? null : c)), 450);
  });
  useOnIncrease(mine?.found ?? 0, () => playSound('place'));

  // Cells the opponent just found glow for a moment, with a softer tap.
  const owners = useRef(view.owners);
  useEffect(() => {
    const before = owners.current;
    owners.current = view.owners;
    const theirs = view.owners.flatMap((o, c) => (o >= 0 && o !== view.me && before[c] !== o ? [c] : []));
    if (theirs.length === 0 || before === view.owners) return;
    playSound('place', 0, 0.35);
    setFlash(theirs);
    const timer = setTimeout(() => setFlash([]), 900);
    return () => clearTimeout(timer);
  }, [view.owners, view.me]);

  const latest = useRef({ grid, selected, pencil, active });
  latest.current = { grid, selected, pencil, active };

  function input(digit: number) {
    const { grid: g, selected: cell, pencil: notes, active: on } = latest.current;
    if (!on || cell === null || gridLocked(g, cell)) return;
    if (notes) return onMove({ type: 'note', cell, digit });
    // The same wrong number again would only be refused.
    if (g.values[cell] === digit) return;
    lastCell.current = cell;
    onMove({ type: 'place', cell, digit });
  }

  function erase() {
    const { grid: g, selected: cell, active: on } = latest.current;
    if (!on || cell === null || gridLocked(g, cell)) return;
    if (g.wrong[cell] || g.notes[cell]) onMove({ type: 'erase', cell });
  }

  // Keyboard: numbers, Backspace to erase, arrows to move, N for the pencil.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      const cell = latest.current.selected;
      const moves: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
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

  const label = (id: PlayerId, i: number) => (i === view.me ? t`${ph({ name: name(id) })} (tu)` : name(id));

  return (
    <div className="game-area sudoku-area">
      <div className="card sudoku-bar">
        <span className="sudoku-level">{tr(LEVEL_NAMES[view.level])}</span>
        <span className="with-icon sudoku-time" title={t`Tempo`}>
          <Timer size={16} aria-hidden /> <b>{formatTime(seconds)}</b>
        </span>
      </div>

      <div className="sudoku-duel-players">
        {view.players.map((id, i) => {
          const prog = view.progress[i];
          return (
            <div key={id} className={`sudoku-duel-player s${i}`}>
              <span className="with-icon sudoku-duel-name">
                <i className={`sudoku-dot s${i}`} aria-hidden /> {label(id, i)}
              </span>
              <span className="sudoku-duel-found" title={t`Caselle trovate`}>
                {plural(prog.found, { one: '# casella', other: '# caselle' })}
              </span>
              <span className={`with-icon sudoku-mistakes${prog.mistakes ? ' some' : ''}`} title={t`Errori`}>
                <X size={14} aria-hidden /> {prog.mistakes}/{SUDOKU_DUEL_MAX_MISTAKES}
              </span>
            </div>
          );
        })}
      </div>

      <div className="sudoku-wrap">
        <SudokuBoard grid={grid} selected={selected} onSelect={setSelected} shake={shake} flash={flash} me={view.me} />
      </div>

      {canPlay && (
        <>
          <div className="sudoku-tools">
            <button className="sudoku-tool" onClick={erase} disabled={!active || selected === null}>
              <Eraser size={22} aria-hidden />
              <span>{t`Cancella`}</span>
            </button>
            <button
              className={`sudoku-tool${pencil ? ' on' : ''}`}
              aria-pressed={pencil}
              onClick={() => setPencil(!pencil)}
              disabled={!active}
            >
              <Pencil size={22} aria-hidden />
              <span>{t`Matita`}</span>
              <small className="sudoku-badge">{pencil ? t`ON` : t`OFF`}</small>
            </button>
          </div>

          <div
            className={`sudoku-pad${pencil ? ' pencil' : ''}`}
            role="group"
            aria-label={pencil ? t`Appunti` : t`Numeri`}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
              const left = 9 - gridPlaced(grid, d);
              return (
                <button
                  key={d}
                  onClick={() => input(d)}
                  disabled={!active || left === 0}
                  aria-label={pencil ? t`Appunto ${d}` : String(d)}
                >
                  {d}
                  <small aria-hidden>{left || ''}</small>
                </button>
              );
            })}
          </div>
        </>
      )}

      <p className="hint sudoku-hint">
        {view.reason === 'mistakes'
          ? t`Partita finita: troppi errori`
          : t`Vince chi trova più caselle · Al ${ph({ max: SUDOKU_DUEL_MAX_MISTAKES })}° errore si perde`}
      </p>
    </div>
  );
}
