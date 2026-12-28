import type { GooseState } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { GooseTable } from './GooseTable';

export function GooseOnline({ room, me, sendMove, onBusy }: OnlineGameProps) {
  const state = room.state as GooseState | null;
  if (!state) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area goose-area">
      <GooseTable
        state={state}
        name={name}
        controls={(id) => id === me}
        you={me ?? undefined}
        onMove={sendMove}
        onBusy={onBusy}
      />
    </div>
  );
}
