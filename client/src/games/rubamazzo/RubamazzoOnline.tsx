import type { RubamazzoView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { matchKey, useHandSummary } from '../../components/cards/match';
import { RubamazzoMatchDialog, RubamazzoTable } from './RubamazzoTable';

export function RubamazzoOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as RubamazzoView | null;
  if (!view) return null;
  return <RubamazzoOnlineGame view={view} room={room} me={me} sendMove={sendMove} />;
}

function RubamazzoOnlineGame({ view, room, me, sendMove }: OnlineGameProps & { view: RubamazzoView }) {
  // "Best of 3": summary after each hand. Spectators have no end screen (and no "Dettagli"), so they get the last one at once.
  const summary = useHandSummary(matchKey(view.match), view.finished, view.finished && me !== null);
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const myTurn = me !== null && !view.finished && view.players[view.turn] === me;
  return (
    <div className="game-area rm-area">
      <RubamazzoTable view={view} name={name} you={me} canPlay={myTurn} onMove={sendMove} paused={summary.open} />
      {summary.open && <RubamazzoMatchDialog view={view} name={name} you={me} onClose={summary.close} />}
    </div>
  );
}
