import type { CribbageView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { CribbageTable } from './CribbageTable';

export function CribbageOnline({ room, me, sendMove, onBusy }: OnlineGameProps) {
  const view = room.state as CribbageView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area kb-area cb-area">
      <CribbageTable view={view} name={name} you={me} onMove={sendMove} onBusy={onBusy} />
    </div>
  );
}
