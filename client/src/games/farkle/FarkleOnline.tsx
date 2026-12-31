import type { FarkleView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { FarkleTable } from './FarkleTable';

export function FarkleOnline({ room, me, sendMove, onBusy }: OnlineGameProps) {
  const view = room.state as FarkleView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area">
      <FarkleTable
        view={view}
        name={name}
        you={me}
        tagYou
        controls={(id) => id === me}
        onMove={sendMove}
        onBusy={onBusy}
        tick={view}
      />
    </div>
  );
}
