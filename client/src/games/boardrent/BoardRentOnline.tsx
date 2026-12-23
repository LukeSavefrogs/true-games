import type { BoardRentView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { BoardRentTable } from './BoardRentTable';

export function BoardRentOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as BoardRentView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area">
      <BoardRentTable view={view} name={name} you={me} onMove={sendMove} tick={view} />
    </div>
  );
}
