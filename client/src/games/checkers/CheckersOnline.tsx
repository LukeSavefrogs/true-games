import type { CheckersView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { CheckersTable } from './CheckersTable';

export function CheckersOnline({ room, me, sendMove, onBusy }: OnlineGameProps) {
  const view = room.state as CheckersView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const seated = me !== null && view.players.includes(me);
  const mine = me !== null && view.players[view.turn] === me && view.winners === null;
  return (
    <div className="game-area">
      <CheckersTable
        view={view}
        name={name}
        you={me}
        tagYou
        canPlay={mine}
        onPlay={(path) => sendMove({ path })}
        onDraw={seated ? (draw) => sendMove({ draw }) : undefined}
        onResign={seated ? () => sendMove({ resign: true }) : undefined}
        tick={view}
        onBusy={onBusy}
      />
    </div>
  );
}
