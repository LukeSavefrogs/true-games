import type { KabooView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { KabooTable } from './KabooTable';

export function KabooOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as KabooView | null;
  if (!view) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area kb-area">
      <KabooTable view={view} name={name} canAct={me !== null && view.me >= 0} you={me} onMove={sendMove} tick={view} />
    </div>
  );
}
