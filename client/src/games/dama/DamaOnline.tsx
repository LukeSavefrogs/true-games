import type { DamaView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { DamaTable } from './DamaTable';

export function DamaOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as DamaView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const mine = me !== null && view.players[view.turn] === me && view.winners === null;
  return (
    <div className="game-area">
      <DamaTable
        view={view}
        name={name}
        you={me}
        tagYou
        canPlay={mine}
        onPlay={(path) => sendMove({ path })}
        onDraw={me !== null && view.players.includes(me) ? (draw) => sendMove({ draw }) : undefined}
        tick={view}
      />
    </div>
  );
}
