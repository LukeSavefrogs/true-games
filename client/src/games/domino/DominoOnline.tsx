import { dominoCurrent, dominoSide, type DominoView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { useTurnGap } from '../../components/cards/useTurnGap';
import { TurnBanner } from '../../components/TurnBanner';
import { DominoTable, sideColor, SummaryDialog, useSummary } from './DominoTable';

export function DominoOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as DominoView | null;
  if (!view) return null;
  return <DominoOnlineGame view={view} room={room} me={me} sendMove={sendMove} />;
}

function DominoOnlineGame({ view, room, me, sendMove }: OnlineGameProps & { view: DominoView }) {
  const over = view.winners !== null;
  // Spectators have no end screen (and no "Dettagli"), so they get the last summary at once.
  const summary = useSummary(view.summary, over, over && me !== null);
  const nameOf = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  const name = (seat: number) => nameOf(view.players[seat]);
  const current = dominoCurrent(view);
  const settling = useTurnGap(view.turn);

  return (
    <div className="game-area">
      <DominoTable
        view={view}
        name={name}
        canPlay={!!me && current === me && !summary.open}
        onMove={sendMove}
        you={me}
      />
      {!summary.open && (
        <TurnBanner
          current={current}
          you={me}
          settling={settling}
          name={nameOf}
          color={(id) => sideColor(dominoSide(view, view.players.indexOf(id)))}
        />
      )}
      {summary.open && <SummaryDialog view={view} name={name} onClose={summary.close} />}
    </div>
  );
}
