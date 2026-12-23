import { t } from '@lingui/core/macro';
import { useEffect, useRef } from 'react';
import { sudokuBox, sudokuCol, sudokuRow, sudokuWrong, type SudokuDuelView, type SudokuState } from '@veroplay/shared';
import { Button } from '../../components/ui/Button';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** What the grid shows, from a game alone or from the viewer's side of a duel. */
export interface SudokuGrid {
  givens: number[];
  /** Numbers in the cells (wrong ones too), 0 = empty. */
  values: number[];
  wrong: boolean[];
  notes: number[];
  /** Duel: seat of who found each cell, -1 for none (givens, empty cells). */
  owners?: number[];
  over: boolean;
}

export const soloGrid = (s: SudokuState): SudokuGrid => ({
  givens: s.givens,
  values: s.values,
  wrong: s.values.map((_, c) => sudokuWrong(s, c)),
  notes: s.notes,
  over: s.over !== null,
});

export const duelGrid = (v: SudokuDuelView): SudokuGrid => ({ ...v, over: v.winners !== null });

/** The cell holds its right number, so it can't change. */
export const gridLocked = (g: SudokuGrid, cell: number) => g.values[cell] !== 0 && !g.wrong[cell];

/** How many times a number is placed right on the grid (9 = all done). */
export const gridPlaced = (g: SudokuGrid, digit: number) =>
  g.values.reduce((n, v, c) => n + (v === digit && !g.wrong[c] ? 1 : 0), 0);

interface Props {
  grid: SudokuGrid;
  selected: number | null;
  onSelect: (cell: number) => void;
  /** Cells that just turned wrong, to shake them. */
  shake?: number | null;
  /** Boxes that were just completed, to make them glow. */
  glow?: number | null;
  /** Duel: cells the opponent just found, to make them glow. */
  flash?: number[];
  /** Duel: the viewer's seat, to name who found each cell. */
  me?: number;
}

function cellLabel(grid: SudokuGrid, cell: number, me: number | undefined) {
  const row = sudokuRow(cell) + 1;
  const col = sudokuCol(cell) + 1;
  const v = grid.values[cell];
  const owner = grid.owners?.[cell] ?? -1;
  if (!v) return t`Riga ${row}, colonna ${col}, vuota`;
  if (grid.wrong[cell]) return t`Riga ${row}, colonna ${col}: ${v}, sbagliato`;
  if (owner >= 0 && owner === me) return t`Riga ${row}, colonna ${col}: ${v}, trovato da te`;
  if (owner >= 0) return t`Riga ${row}, colonna ${col}: ${v}, trovato dall'avversario`;
  return t`Riga ${row}, colonna ${col}: ${v}`;
}

/** The 9×9 grid: highlights the selected cell, its row, column and box, and the same numbers. */
export function SudokuBoard({ grid, selected, onSelect, shake, glow, flash, me }: Props) {
  const focus = selected === null ? 0 : grid.values[selected];
  const board = useRef<HTMLDivElement>(null);
  // Roving focus: one Tab stop for the grid, and the focus follows the
  // selection moved with the arrows (so Enter and screen readers agree).
  useEffect(() => {
    const el = board.current;
    if (selected === null || !el?.contains(document.activeElement)) return;
    (el.children[selected] as HTMLElement | undefined)?.focus();
  }, [selected]);
  return (
    <div
      ref={board}
      className={`sudoku-board${grid.over ? ' over' : ''}`}
      role="group"
      aria-label={t`Griglia del Sudoku`}
    >
      {grid.values.map((v, c) => {
        const classes = ['sudoku-cell'];
        if (sudokuCol(c) % 3 === 2 && sudokuCol(c) < 8) classes.push('edge-r');
        if (sudokuRow(c) % 3 === 2 && sudokuRow(c) < 8) classes.push('edge-b');
        const owner = grid.owners?.[c] ?? -1;
        if (grid.givens[c]) classes.push('given');
        else if (grid.wrong[c]) classes.push('wrong');
        else if (v) classes.push('found');
        if (owner >= 0) classes.push(`own${owner}`);
        if (flash?.includes(c)) classes.push('flash');
        if (selected !== null) {
          if (c === selected) classes.push('selected');
          else if (
            sudokuRow(c) === sudokuRow(selected) ||
            sudokuCol(c) === sudokuCol(selected) ||
            sudokuBox(c) === sudokuBox(selected)
          )
            classes.push('peer');
          if (focus && v === focus && c !== selected) classes.push('same');
        }
        if (c === shake) classes.push('shake');
        if (glow !== null && glow !== undefined && sudokuBox(c) === glow) classes.push('glow');
        const notes = grid.notes[c];
        return (
          <Button
            key={c}
            className={classes.join(' ')}
            aria-label={cellLabel(grid, c, me)}
            aria-pressed={c === selected}
            tabIndex={c === (selected ?? 0) ? 0 : -1}
            data-locked={gridLocked(grid, c) || undefined}
            onClick={() => onSelect(c)}
          >
            {v ? (
              <span className="sudoku-value">{v}</span>
            ) : notes ? (
              <span className="sudoku-notes" aria-hidden>
                {DIGITS.map((d) => (
                  <span key={d} className={focus === d && notes & (1 << d) ? 'same' : ''}>
                    {notes & (1 << d) ? d : ''}
                  </span>
                ))}
              </span>
            ) : null}
          </Button>
        );
      })}
    </div>
  );
}
