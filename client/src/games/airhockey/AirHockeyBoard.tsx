import { AH_H, AH_W, type AirHockeyState, type AirHockeyTable } from '@veroplay/shared';
import { useEffect, useRef, type PointerEvent } from 'react';
import { createTable } from './AirHockeyScene';

interface Props {
  /** Called every animation frame: advances the game and returns what to draw. */
  frame: (now: number) => AirHockeyState;
  /** Seat drawn at the bottom: the viewer's (the first one for spectators). */
  seat: number;
  table: AirHockeyTable;
  /** Points the viewer's mallet, in table units; missing for spectators. */
  onAim?: (x: number, y: number) => void;
  label: string;
}

/**
 * The table, drawn by Phaser at every frame. Whoever plays sees their own
 * goal at the bottom; the mallet follows the mouse or the finger.
 */
export function AirHockeyBoard({ frame, seat, table, onAim, label }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const latest = useRef({ frame, seat, table });
  latest.current = { frame, seat, table };

  useEffect(
    () =>
      createTable(holder.current!, {
        frame: (now) => latest.current.frame(now),
        seat: () => latest.current.seat,
        table: () => latest.current.table,
      }),
    [],
  );

  function aim(e: PointerEvent<HTMLDivElement>) {
    if (!onAim) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * AH_W;
    const y = ((e.clientY - rect.top) / rect.height) * AH_H;
    // Seat 1 sees the table turned round.
    if (seat === 1) onAim(AH_W - x, AH_H - y);
    else onAim(x, y);
  }

  return (
    <div className={`ah-board ah-${table}${onAim ? ' playable' : ''}`}>
      <div
        ref={holder}
        className="ah-field"
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          // Keeps following the finger (or the mouse) even outside the table.
          e.currentTarget.setPointerCapture(e.pointerId);
          aim(e);
        }}
        onPointerMove={aim}
      />
    </div>
  );
}
