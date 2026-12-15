import type { OcaState } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { OcaTable } from './OcaTable';

export function OcaOnline({ room, me, sendMove }: OnlineGameProps) {
  const state = room.state as OcaState | null;
  if (!state) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area oca-area">
      <OcaTable state={state} name={name} controls={(id) => id === me} you={me ?? undefined} onMove={sendMove} />
    </div>
  );
}
