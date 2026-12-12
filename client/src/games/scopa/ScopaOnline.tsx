import { scopaCurrent, scopaSide, type ScopaView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { TurnBanner } from '../../components/TurnBanner';
import { ScopaTable, sideColor, SummaryDialog, useSummary } from './ScopaTable';

export function ScopaOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as ScopaView | null;
  if (!view) return null;
  return <ScopaOnlineGame view={view} room={room} me={me} sendMove={sendMove} />;
}

function ScopaOnlineGame({ view, room, me, sendMove }: OnlineGameProps & { view: ScopaView }) {
  const summary = useSummary(view.summary, view.winner !== null);
  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const name = (seat: number) => nameOf(view.players[seat]);
  const current = scopaCurrent(view);

  return (
    <div className="game-area">
      <ScopaTable view={view} name={name} canPlay={!!me && current === me} onMove={sendMove} />
      {!summary.open && (
        <TurnBanner
          current={current}
          you={me}
          name={nameOf}
          color={(id) => sideColor(scopaSide(view.players.indexOf(id)))}
        />
      )}
      {summary.open && <SummaryDialog view={view} name={name} onClose={summary.close} />}
    </div>
  );
}
