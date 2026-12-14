import { t, ph } from '@lingui/core/macro';
import { BATTLESHIP_FLEET, BATTLESHIP_SIZE, type BattleshipSea, type BattleshipSeaShip } from '@veroplay/shared';
import { ShipShape } from './ShipShape';

const N = BATTLESHIP_SIZE;
export const COLS = 'ABCDEFGHIJ';
/** Name of a cell, as on the board's edges (e.g. "B7"). */
export const cellName = (cell: number) => `${COLS[cell % N]}${Math.floor(cell / N) + 1}`;

interface Props {
  land: boolean[];
  /** Ships to draw (the sunk ones are marked). */
  ships: readonly Pick<BattleshipSeaShip, 'cells' | 'sunk' | 'index'>[];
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

/** Grid position of a cell: the first row and column hold the letters and numbers. */
const at = (cell: number, span = 1, vertical = false) => ({
  gridRow: `${Math.floor(cell / N) + 2} / span ${vertical ? span : 1}`,
  gridColumn: `${(cell % N) + 2} / span ${vertical ? 1 : span}`,
});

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
      {COLS.split('').map((c, i) => (
        <span key={c} className="bs-edge" style={{ gridRow: 1, gridColumn: i + 2 }} aria-hidden>
          {c}
        </span>
      ))}
      {Array.from({ length: N }, (_, r) => [
        <span key={`r${r}`} className="bs-edge" style={{ gridRow: r + 2, gridColumn: 1 }} aria-hidden>
          {r + 1}
        </span>,
        ...Array.from({ length: N }, (_, c) => {
          const cell = r * N + c;
          const ship = shipAt.get(cell);
          const shot = shotAt.get(cell);
          const cls = [
            'bs-cell',
            land[cell] ? 'land' : 'sea',
            shot === false ? 'miss' : '',
            previewAt.has(cell) ? (preview!.ok ? 'preview' : 'preview bad') : '',
            cell === last && shot === false ? 'last' : '',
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
          if (!onCell) return <span key={cell} className={cls} style={at(cell)} role="img" aria-label={aria} />;
          return (
            <button
              key={cell}
              className={cls}
              style={at(cell)}
              aria-label={aria}
              disabled={canTap ? !canTap(cell) : false}
              onClick={() => onCell(cell)}
              onMouseEnter={() => onHover?.(cell)}
              onFocus={() => onHover?.(cell)}
            />
          );
        }),
      ])}
      {/* Ships and hits are drawn over the cells, which stay tappable underneath. */}
      {ships.map((ship) => {
        const vertical = ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === N;
        return (
          <span key={ship.cells[0]} className={`bs-ship-wrap ${ship.sunk ? 'sunk' : ''}`} style={at(ship.cells[0], ship.cells.length, vertical)}>
            <ShipShape index={ship.index} size={ship.cells.length} vertical={vertical} />
          </span>
        );
      })}
      {shots
        .filter((s) => s.hit)
        .map((s) => (
          <span key={`hit${s.cell}`} className={`bs-mark ${s.cell === last ? 'last' : ''}`} style={at(s.cell)} aria-hidden>
            ✕
          </span>
        ))}
    </div>
  );
}

/** Ships still afloat as small drawings, or just how many when their sizes are hidden. */
export function Afloat({ sea }: { sea: Pick<BattleshipSea, 'ships' | 'afloat' | 'afloatCount'> }) {
  const label = t`Navi rimaste: ${ph({ n: sea.afloatCount })}`;
  if (!sea.afloat) return <p className="hint">{label}</p>;
  // The sunk ships are always shown, so the others are the ones afloat.
  const sunk = new Set(sea.ships.filter((s) => s.sunk).map((s) => s.index));
  return (
    <div className="bs-afloat" aria-label={label}>
      {BATTLESHIP_FLEET.map((size, i) =>
        sunk.has(i) ? null : (
          <span key={i} className="bs-afloat-ship" style={{ width: size * 16 }}>
            <ShipShape index={i} size={size} />
          </span>
        ),
      )}
    </div>
  );
}
