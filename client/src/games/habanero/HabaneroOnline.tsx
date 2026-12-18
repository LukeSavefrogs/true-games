import type { HabaneroView } from '@veroplay/shared';
import type { OnlineGameProps } from '..';
import { RulesButton } from '../../components/RulesButton';
import { HabaneroRules } from './HabaneroRules';
import { HabaneroTable } from './HabaneroTable';
import './habanero.css';

export function HabaneroOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as HabaneroView | null;
  if (!view) return null;

  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '?';
  return (
    <div className="game-area hb-area">
      <HabaneroTable
        view={view}
        name={name}
        canAct={me !== null && view.me >= 0}
        you={me}
        onMove={sendMove}
        tick={view}
      />
      <RulesButton Rules={HabaneroRules} title="Habanero" />
    </div>
  );
}
