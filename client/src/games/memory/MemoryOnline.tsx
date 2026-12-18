import type { MemoryView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { MemoryTable } from './MemoryTable';

export function MemoryOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as MemoryView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const mine = me !== null && view.players[view.turn] === me && view.winners === null;
  return (
    <div className="game-area">
      <MemoryTable
        view={view}
        name={name}
        you={me}
        tagYou
        canPlay={mine}
        onPlay={(cell) => sendMove({ cell })}
        tick={view}
      />
    </div>
  );
}
