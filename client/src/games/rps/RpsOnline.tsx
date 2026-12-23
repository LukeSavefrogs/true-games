import type { RpsView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { RpsTable } from './RpsTable';
import { useReveal } from './signs';
import './rps.css';

export function RpsOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as RpsView | null;
  const reveal = useReveal(view?.history.length ?? 0);
  if (!view) return null;
  const name = (i: number) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
  return (
    <div className="game-area">
      <RpsTable
        view={view}
        names={[name(0), name(1)]}
        players={[view.players[0], view.players[1]]}
        onPick={me ? (sign) => sendMove({ sign }) : undefined}
        tick={view}
        reveal={reveal}
      />
    </div>
  );
}
