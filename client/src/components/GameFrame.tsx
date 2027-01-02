import type { ReactNode } from 'react';
import { LocalClock } from './GameClock';
import { GameBar } from './GameBar';
import { SeatsProvider } from './Seats';

interface Props {
  /** Name of the game. */
  title: string;
  /** Opens the rules of the game. */
  rules: ReactNode;
  onExit: () => void;
  /** The table shows the time already: not in the bar too. */
  ownClock?: boolean;
  children: ReactNode;
}

/** A game on one device (alone, against the CPU or with friends), with the same bar as online. */
export function GameFrame({ title, rules, onExit, ownClock, children }: Props) {
  return (
    <SeatsProvider>
      <div className="room playing">
        <GameBar title={title} onExit={onExit} rules={rules} clock={!ownClock && <LocalClock />} />
        <div className="room-main">{children}</div>
      </div>
    </SeatsProvider>
  );
}
