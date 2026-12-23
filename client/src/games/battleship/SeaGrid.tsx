import { t, ph } from '@lingui/core/macro';
import { BATTLESHIP_FLEET, BATTLESHIP_SIZE, type BattleshipSea, type BattleshipSeaShip } from '@veroplay/shared';
import { ShipShape } from './ShipShape';
import { Button } from '../../components/ui/Button';

const N = BATTLESHIP_SIZE;
export const COLS = 'ABCDEFGHIJ';
/** Name of a cell, as on the board's edges (e.g. "B7"). */
export const cellName = (cell: number) => `${COLS[cell % N]}${Math.floor(cell / N) + 1}`;

interface Props {
  land: boolean[];
  /** Ships to draw (the sunk ones are marked), with an optional extra class (e.g. "selected"). */
  ships: readonly (Pick<BattleshipSeaShip, 'cells' | 'sunk' | 'index'> & { mark?: string })[];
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
  /** Frame color: rose for the sea being attacked, lavender for one's own fleet. */
  tone?: 'attack' | 'fleet';
}

/** Grid position of a cell: the first row and column hold the letters and numbers. */
const at = (cell: number, span = 1, vertical = false) => ({
  gridRow: `${Math.floor(cell / N) + 2} / span ${vertical ? span : 1}`,
  gridColumn: `${(cell % N) + 2} / span ${vertical ? 1 : span}`,
});

/** Sides of a land cell that face the sea, and a spot for its shrub. */
function landStyle(land: boolean[], cell: number) {
  const r = Math.floor(cell / N);
  const c = cell % N;
  const open = {
    n: r === 0 || !land[cell - N],
    s: r === N - 1 || !land[cell + N],
    w: c === 0 || !land[cell - 1],
    e: c === N - 1 || !land[cell + 1],
  };
  const round = (a: boolean, b: boolean) => (a && b ? '45%' : '0');
  // A fixed pseudo-random spot, so each cell's shrub sits somewhere else.
  const h = (cell * 37 + 11) % 97;
  return {
    sides: Object.entries(open)
      .filter(([, v]) => v)
      .map(([k]) => `shore-${k}`)
      .join(' '),
    style: {
      borderRadius: `${round(open.n, open.w)} ${round(open.n, open.e)} ${round(open.s, open.e)} ${round(open.s, open.w)}`,
      ['--shrub-x' as string]: `${20 + (h % 5) * 15}%`,
      ['--shrub-y' as string]: `${20 + (Math.floor(h / 5) % 5) * 15}%`,
    },
  };
}

/** A coral cross painted over a hit. */
function HitMark({ cell, last }: { cell: number; last: boolean }) {
  return (
    <span className={`bs-mark ${last ? 'last' : ''}`} style={at(cell)} aria-hidden>
      <svg viewBox="0 0 100 100">
        <g>
          <path className="bs-hit-paint" d="M 14 22 Q 18 12 27 16 L 86 74 Q 90 84 79 86 L 18 30 Q 12 27 14 22 Z" />
          <path className="bs-hit-paint" d="M 80 14 Q 89 16 86 26 L 28 84 Q 19 90 15 81 L 74 18 Q 76 14 80 14 Z" />
        </g>
        <path className="bs-hit-ink" d="M 20 20 L 81 80 M 81 20 L 20 80" />
      </svg>
    </span>
  );
}

/** A 10×10 sea with its islands, ships and shots, with letters and numbers on the edges. */
export function SeaGrid({
  land,
  ships,
  shots,
  preview,
  last,
  onCell,
  canTap,
  onHover,
  label,
  halo,
  small,
  tone = 'fleet',
}: Props) {
  const shipAt = new Map(ships.flatMap((s) => s.cells.map((c) => [c, s] as const)));
  const shotAt = new Map(shots.map((s) => [s.cell, s.hit]));
  const previewAt = new Set(preview?.cells ?? []);
  return (
    <div
      className={`bs-grid ${tone} ${small ? 'small' : ''} ${halo ? 'turn-halo' : ''}`}
      style={{ ['--turn-color' as string]: halo }}
      role="group"
      aria-label={label}
      onMouseLeave={() => onHover?.(null)}
    >
      {/* One watercolor wash under all the cells, with the grid lines drawn on it. */}
      <span className="bs-water" aria-hidden />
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
          const shore = land[cell] ? landStyle(land, cell) : null;
          const cls = [
            'bs-cell',
            shore ? `land ${shore.sides}` : 'sea',
            ship ? 'occupied' : '',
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
          const style = { ...at(cell), ...shore?.style };
          if (!onCell) return <span key={cell} className={cls} style={style} role="img" aria-label={aria} />;
          return (
            <Button
              key={cell}
              className={cls}
              style={style}
              aria-label={aria}
              data-cell={cell}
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
          <span
            key={ship.cells[0]}
            className={`bs-ship-wrap ${ship.sunk ? 'sunk' : ''} ${ship.mark ?? ''}`}
            style={at(ship.cells[0], ship.cells.length, vertical)}
          >
            <ShipShape index={ship.index} size={ship.cells.length} vertical={vertical} />
          </span>
        );
      })}
      {shots
        .filter((s) => s.hit)
        .map((s) => (
          <HitMark key={`hit${s.cell}`} cell={s.cell} last={s.cell === last} />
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
          <span key={i} className="bs-afloat-ship" style={{ width: size * 20 }}>
            <ShipShape index={i} size={size} />
          </span>
        ),
      )}
    </div>
  );
}
