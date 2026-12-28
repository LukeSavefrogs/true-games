import { t } from '@lingui/core/macro';
import type { PlayerId } from '@veroplay/shared';
import { useId, type ReactNode } from 'react';
import { SeatLabel } from './Seats';
import './turnOrder.css';

interface Props {
  players: PlayerId[];
  /** Whose turn it is: the first of the row. */
  turn: number;
  name: (seat: number) => string;
  color: (seat: number) => string;
  /** -1 when the turns go backwards. */
  direction?: 1 | -1;
  /** Players out of the game are left out. */
  alive?: boolean[];
  /** Beside the title. */
  icon?: ReactNode;
  /** The game has ended: the row keeps its place, so the table doesn't move. */
  over?: boolean;
}

/** Who plays after whom, from the player of this turn. With two players there is no order to know. */
export function TurnOrder({ players, turn, name, color, direction = 1, alive, icon, over = false }: Props) {
  const title = useId();
  const n = players.length;
  if (n < 3) return null;
  const order = players.map((_, k) => (turn + direction * k + n) % n).filter((i) => alive?.[i] ?? true);
  return (
    <div className={`turn-order ${over ? 'over' : ''}`}>
      <span className="turn-order-title" id={title}>
        {icon} {t`Turn order`}
      </span>
      <ol aria-labelledby={title}>
        {order.map((i) => (
          <li key={players[i]} aria-current={i === turn || undefined}>
            <SeatLabel id={players[i]} name={name(i)} color={color(i)} />
          </li>
        ))}
      </ol>
    </div>
  );
}
