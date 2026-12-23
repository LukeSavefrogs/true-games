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
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { SeaGrid } from './SeaGrid';
import { bowAt, rotatedBow } from './placement';
import { ShipShape } from './ShipShape';
import { Button } from '../../components/ui/Button';

/** Two taps on the same ship within this time rotate it. */
const DOUBLE_TAP_MS = 400;
/** A pointer that moves this far (in px) drags the ship instead of tapping it. */
const DRAG_PX = 6;
const N = BATTLESHIP_SIZE;
type Slots = (BattleshipPlacement | null)[];

const shipsOf = (slots: Slots): (BattleshipShip & { index: number })[] =>
  slots.flatMap((p, i) =>
    p
      ? [{ index: i, size: BATTLESHIP_FLEET[i], cells: battleshipShipCells(p.cell, BATTLESHIP_FLEET[i], p.vertical)! }]
      : [],
  );

interface Drag {
  pointerId: number;
  index: number;
  /** Which cell of the ship is under the pointer. */
  grab: number;
  vertical: boolean;
  x: number;
  y: number;
  active: boolean;
  cell: number | null;
}

/**
 * Placement of the fleet before the battle: pick a ship and tap where its bow
 * goes, or drag it onto the sea (also to move it); the orientation button, or
 * a double tap on a ship, rotates it. Or place all of them at random.
 */
export function FleetPlacement({
  land,
  onDone,
}: {
  land: boolean[];
  onDone: (placements: BattleshipPlacement[]) => void;
}) {
  const [slots, setSlots] = useState<Slots>(() => BATTLESHIP_FLEET.map(() => null));
  const [selected, setSelected] = useState<number | null>(0);
  /** Orientation of the selected ship, or of the next one when none is. */
  const [vertical, setVertical] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [shake, setShake] = useState<number | null>(null);
  const [dragging, setDragging] = useState<Pick<Drag, 'index' | 'grab' | 'vertical' | 'x' | 'y' | 'cell'> | null>(null);

  const drag = useRef<Drag | null>(null);
  /**
   * When a press on a ship last ended: taps and drops on ships are handled with
   * pointer events (touch browsers don't always send a click for each tap of a
   * double tap), so the clicks that follow are ignored; keyboard ones remain.
   */
  const pointerAt = useRef(-Infinity);
  const lastTap = useRef<{ index: number; at: number } | null>(null);
  const seaRef = useRef<HTMLDivElement>(null);
  const shakeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stopListening = useRef<() => void>(undefined);
  useEffect(
    () => () => {
      stopListening.current?.();
      clearTimeout(shakeTimer.current);
    },
    [],
  );

  const placed = shipsOf(slots);
  const others = (index: number | null) => placed.filter((s) => s.index !== index);
  const nextFree = (s: Slots) => {
    const i = s.findIndex((p) => p === null);
    return i < 0 ? null : i;
  };
  const cellsFor = (index: number, cell: number, v: boolean, grab = 0) =>
    battleshipShipCells(bowAt(cell, BATTLESHIP_FLEET[index], v, grab), BATTLESHIP_FLEET[index], v);

  function select(i: number) {
    setSelected(i);
    const p = slots[i];
    if (p) setVertical(p.vertical);
  }

  /** Red outline and a wiggle on a ship that can't go where asked. */
  function refuse(i: number) {
    clearTimeout(shakeTimer.current);
    setShake(i);
    shakeTimer.current = setTimeout(() => setShake(null), 450);
    navigator.vibrate?.(60);
  }

  function put(i: number, bow: number, v: boolean) {
    const next = slots.slice();
    next[i] = { cell: bow, vertical: v };
    setSlots(next);
    // On to the next ship to place; once all are placed, the moved one stays selected.
    const free = nextFree(next);
    setSelected(free ?? i);
    if (free === null) setVertical(v);
  }

  /** Turns ship `i` by 90°: on the grid it slides if it must, or wiggles if it can't. */
  function rotate(i: number) {
    const p = slots[i];
    setSelected(i);
    if (!p) {
      setVertical((v) => !v);
      return;
    }
    const v = !p.vertical;
    const blocked = others(i);
    const bow = rotatedBow(p.cell, BATTLESHIP_FLEET[i], v, (cells) => battleshipFits(land, blocked, cells));
    if (bow === null) {
      setVertical(p.vertical);
      refuse(i);
      return;
    }
    const next = slots.slice();
    next[i] = { cell: bow, vertical: v };
    setSlots(next);
    setVertical(v);
  }

  /** Whether this tap on ship `i` is the second one of a double tap. */
  function doubleTap(i: number) {
    const now = performance.now();
    const prev = lastTap.current;
    if (prev && prev.index === i && now - prev.at < DOUBLE_TAP_MS) {
      lastTap.current = null;
      return true;
    }
    lastTap.current = { index: i, at: now };
    return false;
  }

  const byPointer = () => performance.now() - pointerAt.current < 1000;

  function tapShip(i: number) {
    if (doubleTap(i)) rotate(i);
    else select(i);
  }

  function tap(cell: number) {
    if (byPointer()) return;
    const owner = placed.find((s) => s.cells.includes(cell));
    if (owner) {
      tapShip(owner.index);
      return;
    }
    lastTap.current = null;
    if (selected === null) return;
    const cells = cellsFor(selected, cell, vertical);
    if (battleshipFits(land, others(selected), cells)) put(selected, cells[0], vertical);
    else refuse(selected);
  }

  function rotateButton() {
    if (selected === null) setVertical((v) => !v);
    else rotate(selected);
  }

  // Dragging, with pointer events so it works with a mouse, a finger or a pen.
  const handlers = useRef({ move: (_e: PointerEvent) => {}, end: (_e: PointerEvent) => {} });
  handlers.current = {
    move(e) {
      const d = drag.current;
      if (!d) return;
      if (!d.active) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_PX) return;
        d.active = true;
        select(d.index);
      }
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cell]');
      d.cell = el && seaRef.current?.contains(el) ? Number(el.dataset.cell) : null;
      d.x = e.clientX;
      d.y = e.clientY;
      setDragging({ ...d });
    },
    end(e) {
      const d = drag.current;
      drag.current = null;
      setDragging(null);
      if (!d) return;
      pointerAt.current = performance.now();
      if (!d.active) {
        if (e.type === 'pointerup') tapShip(d.index);
        return;
      }
      lastTap.current = null;
      if (e.type !== 'pointerup' || d.cell === null) return;
      const cells = cellsFor(d.index, d.cell, d.vertical, d.grab);
      if (battleshipFits(land, others(d.index), cells)) put(d.index, cells[0], d.vertical);
      else refuse(d.index);
    },
  };

  function startDrag(e: ReactPointerEvent, index: number, grab: number) {
    if (!e.isPrimary || e.button !== 0) return;
    stopListening.current?.();
    drag.current = {
      pointerId: e.pointerId,
      index,
      grab,
      vertical: slots[index]?.vertical ?? vertical,
      x: e.clientX,
      y: e.clientY,
      active: false,
      cell: null,
    };
    // Other fingers on the screen don't move or drop the ship.
    const mine = (ev: PointerEvent) => ev.pointerId === e.pointerId;
    const move = (ev: PointerEvent) => mine(ev) && handlers.current.move(ev);
    const end = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      stop();
      handlers.current.end(ev);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      stopListening.current = undefined;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stopListening.current = stop;
  }

  /** A press on a placed ship may start dragging it, held where it was grabbed. */
  function pressSea(e: ReactPointerEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-cell]');
    if (!el) return;
    const cell = Number(el.dataset.cell);
    const owner = placed.find((s) => s.cells.includes(cell));
    if (owner) startDrag(e, owner.index, owner.cells.indexOf(cell));
    // A tap on the open sea is a click of its own.
    else pointerAt.current = -Infinity;
  }

  /** Keyboard on a placed ship: the arrows move it by one cell, R rotates it. */
  function keySea(e: ReactKeyboardEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-cell]');
    if (!el) return;
    const cell = Number(el.dataset.cell);
    const owner = placed.find((s) => s.cells.includes(cell));
    if (!owner) return;
    const i = owner.index;
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      rotate(i);
      return;
    }
    const step = (
      { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, number[]>
    )[e.key];
    if (!step) return;
    e.preventDefault();
    const p = slots[i]!;
    const row = Math.floor(p.cell / N) + step[0];
    const col = (p.cell % N) + step[1];
    const cells =
      col < 0 || col >= N || row < 0 ? null : battleshipShipCells(row * N + col, BATTLESHIP_FLEET[i], p.vertical);
    if (!battleshipFits(land, others(i), cells)) {
      refuse(i);
      return;
    }
    const next = slots.slice();
    next[i] = { cell: cells[0], vertical: p.vertical };
    setSlots(next);
    setSelected(i);
    setVertical(p.vertical);
    // Focus follows the part of the ship that had it.
    const target = cell + step[0] * N + step[1];
    requestAnimationFrame(() => seaRef.current?.querySelector<HTMLElement>(`[data-cell="${target}"]`)?.focus());
  }

  function shuffle() {
    setSlots(battleshipRandomPlacements(land));
    setSelected(null);
  }

  function clear() {
    setSlots(BATTLESHIP_FLEET.map(() => null));
    setSelected(0);
  }

  // Footprint under the dragged ship, or under the pointer for the selected one.
  let preview: { cells: number[]; ok: boolean } | null = null;
  if (dragging) {
    const cells =
      dragging.cell === null ? null : cellsFor(dragging.index, dragging.cell, dragging.vertical, dragging.grab);
    if (cells) preview = { cells, ok: battleshipFits(land, others(dragging.index), cells) };
  } else if (hover !== null && selected !== null && !placed.some((s) => s.cells.includes(hover))) {
    const cells = cellsFor(selected, hover, vertical);
    if (cells) preview = { cells, ok: battleshipFits(land, others(selected), cells) };
  }
  const complete = slots.every((p) => p !== null);
  const mark = (i: number) =>
    [
      dragging?.index === i ? 'lifted' : '',
      shake === i ? 'shake' : '',
      selected === i && !dragging ? 'selected' : '',
    ].join(' ');
  const ghostSize = dragging ? BATTLESHIP_FLEET[dragging.index] : 0;

  return (
    <div className={`stack center bs-placement ${dragging ? 'dragging' : ''}`}>
      <p className="status">{t`Schiera la tua flotta`}</p>
      <p className="hint">
        {complete
          ? t`Trascina o tocca una nave per spostarla, doppio tocco per ruotarla, poi conferma.`
          : t`Scegli una nave e tocca dove va la prua, oppure trascinala sul mare; doppio tocco per ruotarla. Non si può mettere sulle isole.`}
      </p>
      <div className="bs-fleet" role="group" aria-label={t`Le tue navi`}>
        {BATTLESHIP_FLEET.map((size, i) => (
          <Button
            key={i}
            className={`bs-fleet-ship ${selected === i ? 'active' : ''} ${slots[i] ? 'placed' : ''} ${shake === i ? 'shake' : ''}`}
            onClick={() => !byPointer() && tapShip(i)}
            onPointerDown={(e) => startDrag(e, i, Math.floor((size - 1) / 2))}
            aria-pressed={selected === i}
            aria-label={plural(size, { one: 'Nave da # casella', other: 'Nave da # caselle' })}
          >
            <span className="bs-fleet-shape" style={{ width: size * 18 }}>
              <ShipShape index={i} size={size} />
            </span>
          </Button>
        ))}
      </div>
      <div ref={seaRef} onPointerDown={pressSea} onKeyDown={keySea}>
        <SeaGrid
          land={land}
          ships={placed.map((s) => ({ ...s, sunk: false, mark: mark(s.index) }))}
          shots={[]}
          preview={preview}
          onCell={tap}
          onHover={setHover}
          label={t`Il tuo mare`}
        />
      </div>
      <div className="bs-actions">
        <Button className="btn with-icon" onClick={rotateButton}>
          <RotateCw size={16} />{' '}
          {/* Both labels take up room, so the button keeps its width and the others don't move. */}
          <span className="bs-orient">
            <span aria-hidden={vertical} className={vertical ? 'off' : ''}>{t`Orizzontale`}</span>
            <span aria-hidden={!vertical} className={vertical ? '' : 'off'}>{t`Verticale`}</span>
          </span>
        </Button>
        <Button className="btn with-icon" onClick={shuffle}>
          <Shuffle size={16} /> {t`Posizionamento casuale`}
        </Button>
        <Button className="btn with-icon" onClick={clear} disabled={placed.length === 0}>
          <Eraser size={16} /> {t`Svuota`}
        </Button>
      </div>
      <Button
        className="btn primary with-icon"
        disabled={!complete}
        onClick={() => onDone(slots as BattleshipPlacement[])}
      >
        <Check size={16} /> {t`Conferma la flotta`}
      </Button>
      {/* The ship follows the pointer while it is off the sea. */}
      {dragging && dragging.cell === null && (
        <span
          className="bs-drag-ghost"
          style={{
            left: dragging.x,
            top: dragging.y,
            width: (dragging.vertical ? 1 : ghostSize) * 26,
            height: (dragging.vertical ? ghostSize : 1) * 26,
          }}
          aria-hidden
        >
          <ShipShape index={dragging.index} size={ghostSize} vertical={dragging.vertical} />
        </span>
      )}
    </div>
  );
}
