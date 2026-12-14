import { t, ph } from '@lingui/core/macro';
import { BATTLESHIP_SIZE, type BattleshipSeaShip } from '@veroplay/shared';

const N = BATTLESHIP_SIZE;
export const COLS = 'ABCDEFGHIJ';
/** Name of a cell, as on the board's edges (e.g. "B7"). */
export const cellName = (cell: number) => `${COLS[cell % N]}${Math.floor(cell / N) + 1}`;

interface Props {
  land: boolean[];
  /** Ships to draw (the sunk ones are marked). */
  ships: readonly Pick<BattleshipSeaShip, 'cells' | 'sunk'>[];
  shots: readonly { cell: number; hit: boolean }[];
  /** Cells of the ship being placed, valid or not. */
  preview?: { cells: number[]; ok: boolean } | null;
  /** Last cell fired at, highlighted. */
  last?: number | null;
  /** Makes the cells buttons. */
  onCell?: (cell: number) => void;
  /** Only these cells can be tapped (all by default). */
  canTap?: (cell: number) => boolean;
  onHover?: (cell: number | null) => void;
  label: string;
  /** Color of the glow around the grid. */
  halo?: string;
  small?: boolean;
}

/** Which side of a ship a cell is on, to round its ends. */
function shipPart(ship: { cells: number[] }, cell: number) {
  const i = ship.cells.indexOf(cell);
  const vertical = ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === N;
  const end = i === 0 ? 'start' : i === ship.cells.length - 1 ? 'end' : 'mid';
  return `bs-ship ${vertical ? 'v' : 'h'} ${end}`;
}

/** A 10×10 sea with its islands, ships and shots, with letters and numbers on the edges. */
export function SeaGrid({ land, ships, shots, preview, last, onCell, canTap, onHover, label, halo, small }: Props) {
  const shipAt = new Map(ships.flatMap((s) => s.cells.map((c) => [c, s] as const)));
  const shotAt = new Map(shots.map((s) => [s.cell, s.hit]));
  const previewAt = new Set(preview?.cells ?? []);
  return (
    <div
      className={`bs-grid ${small ? 'small' : ''} ${halo ? 'turn-halo' : ''}`}
      style={{ ['--turn-color' as string]: halo }}
      role="group"
      aria-label={label}
      onMouseLeave={() => onHover?.(null)}
    >
      <span />
      {COLS.split('').map((c) => (
        <span key={c} className="bs-edge" aria-hidden>
          {c}
        </span>
      ))}
      {Array.from({ length: N }, (_, r) => [
        <span key={`r${r}`} className="bs-edge" aria-hidden>
          {r + 1}
        </span>,
        ...Array.from({ length: N }, (_, c) => {
          const cell = r * N + c;
          const ship = shipAt.get(cell);
          const shot = shotAt.get(cell);
          const cls = [
            'bs-cell',
            land[cell] ? 'land' : 'sea',
            ship ? shipPart(ship, cell) : '',
            ship?.sunk ? 'sunk' : '',
            shot === true ? 'hit' : shot === false ? 'miss' : '',
            previewAt.has(cell) ? (preview!.ok ? 'preview' : 'preview bad') : '',
            cell === last ? 'last' : '',
          ].join(' ');
          const name = cellName(cell);
          const state = land[cell]
            ? t`terraferma`
            : shot === true
              ? ship?.sunk
                ? t`affondata`
                : t`colpito`
              : shot === false
                ? t`acqua`
                : ship
                  ? t`nave`
                  : '';
          const aria = state ? t`${ph({ name })}: ${ph({ state })}` : name;
          if (!onCell) return <span key={cell} className={cls} role="img" aria-label={aria} />;
          return (
            <button
              key={cell}
              className={cls}
              aria-label={aria}
              disabled={canTap ? !canTap(cell) : false}
              onClick={() => onCell(cell)}
              onMouseEnter={() => onHover?.(cell)}
              onFocus={() => onHover?.(cell)}
            />
          );
        }),
      ])}
    </div>
  );
}

/** Ships still afloat as rows of small squares, or just how many when their sizes are hidden. */
export function Afloat({ afloat, count }: { afloat: number[] | null; count: number }) {
  if (!afloat) return <p className="hint">{t`Navi rimaste: ${ph({ n: count })}`}</p>;
  return (
    <div className="bs-afloat" aria-label={t`Navi rimaste: ${ph({ n: count })}`}>
      {afloat.map((size, i) => (
        <span key={i} className="bs-afloat-ship" aria-hidden>
          {Array.from({ length: size }, (_, k) => (
            <i key={k} />
          ))}
        </span>
      ))}
    </div>
  );
}
