import type { ChessView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { ChessTable } from './ChessTable';

export function ChessOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as ChessView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const seated = me !== null && view.players.includes(me);
  const mine = seated && view.players[view.turn] === me && view.winners === null;
  return (
    <div className="game-area">
      <ChessTable
        view={view}
        name={name}
        you={me}
        tagYou
        canPlay={mine}
        onPlay={(move) => sendMove(move)}
        onDraw={seated ? (draw) => sendMove({ draw }) : undefined}
        onResign={seated ? () => sendMove({ resign: true }) : undefined}
        tick={view}
      />
    </div>
  );
}
