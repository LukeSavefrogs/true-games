import type { BriscolaView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { BriscolaTable } from './BriscolaTable';

export function BriscolaOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as BriscolaView | null;
  if (!view) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const canPlay = !view.over && me !== null && view.players[view.turn] === me;
  return (
    <div className="game-area bc-area">
      <BriscolaTable view={view} name={name} you={me} canPlay={canPlay} onPlay={(card) => sendMove({ card })} />
    </div>
  );
}
