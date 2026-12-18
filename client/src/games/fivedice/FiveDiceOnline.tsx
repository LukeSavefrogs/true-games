import type { FiveDiceMove, FiveDiceState } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { FiveDiceRules } from './FiveDiceRules';
import { FiveDiceTable } from './FiveDiceTable';

export function FiveDiceOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as FiveDiceState | null;
  if (!view) return null;
  return (
    <div className="game-area">
      <FiveDiceTable
        view={view}
        players={room.players}
        you={me}
        onMove={(m: FiveDiceMove) => sendMove(m)}
        Rules={FiveDiceRules}
      />
    </div>
  );
}
