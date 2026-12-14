import { t } from '@lingui/core/macro';
import { sudokuBox, sudokuCol, sudokuLocked, sudokuRow, sudokuWrong, type SudokuState } from '@veroplay/shared';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

interface Props {
  state: SudokuState;
  selected: number | null;
  onSelect: (cell: number) => void;
  /** Cells that just turned wrong, to shake them. */
  shake?: number | null;
  /** Boxes that were just completed, to make them glow. */
  glow?: number | null;
}

function cellLabel(state: SudokuState, cell: number) {
  const row = sudokuRow(cell) + 1;
  const col = sudokuCol(cell) + 1;
  const v = state.values[cell];
  if (!v) return t`Riga ${row}, colonna ${col}, vuota`;
  if (sudokuWrong(state, cell)) return t`Riga ${row}, colonna ${col}: ${v}, sbagliato`;
  return t`Riga ${row}, colonna ${col}: ${v}`;
}

/** The 9×9 grid: highlights the selected cell, its row, column and box, and the same numbers. */
export function SudokuBoard({ state, selected, onSelect, shake, glow }: Props) {
  const focus = selected === null ? 0 : state.values[selected];
  return (
    <div className={`sudoku-board${state.over ? ' over' : ''}`} role="group" aria-label={t`Griglia del Sudoku`}>
      {state.values.map((v, c) => {
        const classes = ['sudoku-cell'];
        if (sudokuCol(c) % 3 === 2 && sudokuCol(c) < 8) classes.push('edge-r');
        if (sudokuRow(c) % 3 === 2 && sudokuRow(c) < 8) classes.push('edge-b');
        if (state.givens[c]) classes.push('given');
        else if (sudokuWrong(state, c)) classes.push('wrong');
        else if (v) classes.push('found');
        if (selected !== null) {
          if (c === selected) classes.push('selected');
          else if (sudokuRow(c) === sudokuRow(selected) || sudokuCol(c) === sudokuCol(selected) || sudokuBox(c) === sudokuBox(selected)) classes.push('peer');
          if (focus && v === focus && c !== selected) classes.push('same');
        }
        if (c === shake) classes.push('shake');
        if (glow !== null && glow !== undefined && sudokuBox(c) === glow) classes.push('glow');
        const notes = state.notes[c];
        return (
          <button
            key={c}
            type="button"
            className={classes.join(' ')}
            aria-label={cellLabel(state, c)}
            aria-pressed={c === selected}
            data-locked={sudokuLocked(state, c) || undefined}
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
          </button>
        );
      })}
    </div>
  );
}
