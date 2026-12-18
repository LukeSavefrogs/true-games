import type { BattleshipView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { BattleshipTable } from './BattleshipTable';

export function BattleshipOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as BattleshipView | null;
  if (!view) return null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const mine = me !== null && !view.placing && view.winner === null && view.players[view.turn] === me;
  return (
    <div className="game-area">
      <BattleshipTable
        view={view}
        name={name}
        you={me}
        tagYou
        canFire={mine}
        onFire={(cell) => sendMove({ fire: cell })}
        onPlace={(place) => sendMove({ place })}
        tick={view}
      />
    </div>
  );
}
