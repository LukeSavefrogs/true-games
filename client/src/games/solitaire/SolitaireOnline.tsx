import type { SolitaireView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { SolitaireTable } from './SolitaireTable';

export function SolitaireOnline({ room, me, sendMove, onBusy }: OnlineGameProps) {
  const view = room.state as SolitaireView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area">
      <SolitaireTable
        view={view}
        name={name}
        tagYou
        disabled={me === null || view.me < 0 || view.winners !== null}
        onMove={sendMove}
        tick={view}
        onBusy={onBusy}
      />
    </div>
  );
}
