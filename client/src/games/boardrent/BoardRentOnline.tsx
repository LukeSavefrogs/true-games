import type { BoardRentView } from '@veroplay/shared';
import { useMemo } from 'react';
import type { OnlineGameProps } from '..';
import { BoardRentTable } from './BoardRentTable';

export function BoardRentOnline({ room, me, sendMove, streamMove, onBusy }: OnlineGameProps) {
  const state = room.state as BoardRentView | null;
  const { players } = room;
  // Who has lost the connection isn't preparing anything.
  const view = useMemo(
    () =>
      state && {
        ...state,
        writing: state.writing?.filter((i) => players.some((p) => p.id === state.players[i] && p.connected)),
      },
    [state, players],
  );
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area">
      <BoardRentTable
        view={view}
        name={name}
        you={me}
        onMove={sendMove}
        // Without waiting for a reply, which would hide the error of a real move.
        onWriting={(on) => streamMove?.({ type: 'writing', on })}
        tick={view}
        onBusy={onBusy}
      />
    </div>
  );
}
