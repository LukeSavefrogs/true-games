import type { BriscolaView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { matchKey, useHandSummary } from '../../components/cards/match';
import { BriscolaMatchDialog, BriscolaTable } from './BriscolaTable';

export function BriscolaOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as BriscolaView | null;
  if (!view) return null;
  return <BriscolaOnlineGame view={view} room={room} me={me} sendMove={sendMove} />;
}

function BriscolaOnlineGame({ view, room, me, sendMove }: OnlineGameProps & { view: BriscolaView }) {
  // "Best of 3": summary after each hand. Spectators have no end screen (and no "Dettagli"), so they get the last one at once.
  const summary = useHandSummary(matchKey(view.match), view.over, view.over && me !== null);
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const canPlay = !view.over && me !== null && view.players[view.turn] === me;
  return (
    <div className="game-area bc-area">
      <BriscolaTable
        view={view}
        name={name}
        you={me}
        canPlay={canPlay}
        onPlay={(card) => sendMove({ card })}
        paused={summary.open}
      />
      {summary.open && <BriscolaMatchDialog view={view} name={name} you={me} onClose={summary.close} />}
    </div>
  );
}
