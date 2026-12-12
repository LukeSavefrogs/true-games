import type { RubamazzoView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { RubamazzoTable } from './RubamazzoTable';

export function RubamazzoOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as RubamazzoView | null;
  if (!view) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const myTurn = me !== null && !view.finished && view.players[view.turn] === me;
  return (
    <div className="game-area rm-area">
      <RubamazzoTable view={view} name={name} you={me} canPlay={myTurn} onMove={sendMove} />
    </div>
  );
}
