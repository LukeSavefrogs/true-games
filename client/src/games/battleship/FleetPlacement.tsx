import { plural, t } from '@lingui/core/macro';
import {
  BATTLESHIP_FLEET,
  BATTLESHIP_SIZE,
  battleshipFits,
  battleshipRandomPlacements,
  battleshipShipCells,
  type BattleshipPlacement,
  type BattleshipShip,
} from '@veroplay/shared';
import { Check, Eraser, RotateCw, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { SeaGrid } from './SeaGrid';

const N = BATTLESHIP_SIZE;
type Slots = (BattleshipPlacement | null)[];

/** Bow of a ship tapped on `cell`: moved back if it would stick out of the grid. */
function bowAt(cell: number, size: number, vertical: boolean) {
  const row = Math.floor(cell / N);
  const col = cell % N;
  return vertical ? Math.min(row, N - size) * N + col : row * N + Math.min(col, N - size);
}

const shipsOf = (slots: Slots, except?: number): BattleshipShip[] =>
  slots.flatMap((p, i) =>
    p && i !== except ? [{ size: BATTLESHIP_FLEET[i], cells: battleshipShipCells(p.cell, BATTLESHIP_FLEET[i], p.vertical)! }] : [],
  );

/**
 * Placement of the fleet before the battle: pick a ship, tap where its bow
 * goes (tapping a placed ship picks it up again), rotate it, or place all of
 * them at random.
 */
export function FleetPlacement({ land, onDone }: { land: boolean[]; onDone: (placements: BattleshipPlacement[]) => void }) {
  const [slots, setSlots] = useState<Slots>(() => BATTLESHIP_FLEET.map(() => null));
  const [selected, setSelected] = useState<number | null>(0);
  const [vertical, setVertical] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const placed = shipsOf(slots);
  const nextFree = (s: Slots) => {
    const i = s.findIndex((p) => p === null);
    return i < 0 ? null : i;
  };
  const cellsAt = (cell: number) =>
    selected === null ? null : battleshipShipCells(bowAt(cell, BATTLESHIP_FLEET[selected], vertical), BATTLESHIP_FLEET[selected], vertical);

  function pickUp(i: number) {
    const p = slots[i];
    const next = slots.slice();
    next[i] = null;
    setSlots(next);
    setSelected(i);
    if (p) setVertical(p.vertical);
  }

  function tap(cell: number) {
    const owner = placed.findIndex((s) => s.cells.includes(cell));
    if (owner >= 0) {
      pickUp(slots.findIndex((p, i) => p && battleshipShipCells(p.cell, BATTLESHIP_FLEET[i], p.vertical)!.includes(cell)));
      return;
    }
    if (selected === null) return;
    const cells = cellsAt(cell);
    if (!battleshipFits(land, placed, cells)) return;
    const next = slots.slice();
    next[selected] = { cell: cells[0], vertical };
    setSlots(next);
    setSelected(nextFree(next));
  }

  function shuffle() {
    setSlots(battleshipRandomPlacements(land));
    setSelected(null);
  }

  function clear() {
    setSlots(BATTLESHIP_FLEET.map(() => null));
    setSelected(0);
  }

  const previewCells = hover === null ? null : cellsAt(hover);
  const preview = previewCells && !placed.some((s) => s.cells.includes(hover!)) ? { cells: previewCells, ok: battleshipFits(land, placed, previewCells) } : null;
  const complete = slots.every((p) => p !== null);

  return (
    <div className="stack center bs-placement">
      <p className="status">{t`Schiera la tua flotta`}</p>
      <p className="hint">
        {complete
          ? t`Tocca una nave per spostarla, poi conferma.`
          : t`Scegli una nave e tocca la casella dove va la prua. Non si può mettere sulle isole.`}
      </p>
      <div className="bs-fleet" role="group" aria-label={t`Le tue navi`}>
        {BATTLESHIP_FLEET.map((size, i) => (
          <button
            key={i}
            className={`bs-fleet-ship ${selected === i ? 'active' : ''} ${slots[i] ? 'placed' : ''}`}
            onClick={() => (slots[i] ? pickUp(i) : setSelected(i))}
            aria-pressed={selected === i}
            aria-label={plural(size, { one: 'Nave da # casella', other: 'Nave da # caselle' })}
          >
            {Array.from({ length: size }, (_, k) => (
              <i key={k} />
            ))}
          </button>
        ))}
      </div>
      <SeaGrid
        land={land}
        ships={placed.map((s) => ({ ...s, sunk: false }))}
        shots={[]}
        preview={preview}
        onCell={tap}
        onHover={setHover}
        label={t`Il tuo mare`}
      />
      <div className="bs-actions">
        <button className="btn with-icon" onClick={() => setVertical((v) => !v)} disabled={selected === null}>
          <RotateCw size={16} /> {vertical ? t`Verticale` : t`Orizzontale`}
        </button>
        <button className="btn with-icon" onClick={shuffle}>
          <Shuffle size={16} /> {t`Posizionamento casuale`}
        </button>
        <button className="btn with-icon" onClick={clear} disabled={placed.length === 0}>
          <Eraser size={16} /> {t`Svuota`}
        </button>
      </div>
      <button className="btn primary with-icon" disabled={!complete} onClick={() => onDone(slots as BattleshipPlacement[])}>
        <Check size={16} /> {t`Conferma la flotta`}
      </button>
    </div>
  );
}
