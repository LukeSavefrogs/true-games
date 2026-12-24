import type { Line4View } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { Line4Table } from './Line4Table';

export function Line4Online({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as Line4View | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const mine = me !== null && view.players[view.turn] === me && view.winners === null;
  return (
    <div className="game-area">
      <Line4Table
        view={view}
        name={name}
        you={me}
        tagYou
        canPlay={mine}
        onPlay={(col) => sendMove({ col })}
        tick={view}
      />
    </div>
  );
}
