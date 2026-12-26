import type { LudoState } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { LudoTable } from './LudoTable';

export function LudoOnline({ room, me, sendMove, onBusy }: OnlineGameProps) {
  const state = room.state as LudoState | null;
  if (!state) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area ludo-area">
      <LudoTable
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
