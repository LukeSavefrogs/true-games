import type { BurracoView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { BurracoTable } from './BurracoTable';
import { cpuName } from './names';

export function BurracoOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as BurracoView | null;
  if (!view) return null;

  const name = (id: string) => {
    const seat = view.seats.indexOf(id);
    if (seat >= 0 && view.cpu[seat]) return cpuName(view, id);
    return room.players.find((p) => p.id === id)?.name ?? '?';
  };
  return (
    <div className="game-area bu-area kb-area">
      <BurracoTable
        view={view}
        name={name}
        canAct={me !== null && view.me >= 0}
        you={me}
        onMove={sendMove}
        tick={view}
      />
    </div>
  );
}
