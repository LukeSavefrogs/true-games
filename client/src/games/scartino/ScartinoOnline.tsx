import type { ScartinoView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { ScartinoTable } from './ScartinoTable';

export function ScartinoOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as ScartinoView | null;
  if (!view) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area sc-area">
      <ScartinoTable view={view} name={name} canAct={me !== null && view.me >= 0} you={me} onMove={sendMove} />
    </div>
  );
}
